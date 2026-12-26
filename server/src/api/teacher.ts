import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import type { Repository } from "../db/sqlite.js";
import {
  assignPackToClass,
  buildClassCsv,
  ensureTeacherTables,
  getClassErrors,
  getClassPacks,
  getClassRounds,
  getClassStudents,
  getClassSummary,
  isValidPackId,
} from "../db/teacherQueries.js";

const CreateClassBodySchema = z.object({
  name: z.string().trim().min(1, { error: "Class name is required" }).max(80),
  teacherName: z.string().trim().min(1, { error: "Teacher name is required" }).max(60),
});

const AssignPackBodySchema = z.object({
  packId: z.string().trim().min(1, { error: "packId is required" }).max(64),
});

function readSingleString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  return undefined;
}

function readTeacherKey(req: Request): string | undefined {
  // Header only: a key in the query string would land in proxy and host request logs.
  return readSingleString(req.header("x-teacher-key"));
}

function sanitizeFilenameSegment(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24) || "class";
}

export function createTeacherRouter(repo: Repository): Router {
  ensureTeacherTables(repo.db);
  const router = Router();

  router.post("/classes", (req, res) => {
    const parsed = CreateClassBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request body",
        details: z.flattenError(parsed.error),
      });
      return;
    }

    const { classRecord, teacherKey } = repo.createClass({
      name: parsed.data.name,
      teacherName: parsed.data.teacherName,
    });

    res.status(201).json({
      classId: classRecord.id,
      classCode: classRecord.code,
      name: classRecord.name,
      teacherName: classRecord.teacher_name,
      teacherKey,
      teacherUrl: `/teacher/${classRecord.id}#key=${encodeURIComponent(teacherKey)}`,
    });
  });

  const requireTeacherAuth = (req: Request, res: Response, next: NextFunction): void => {
    const classId = readSingleString(req.params.id);
    const key = readTeacherKey(req);
    if (!classId || !key || !repo.verifyTeacherKey(classId, key)) {
      res.status(401).json({ error: "Unauthorized: missing or invalid teacher key" });
      return;
    }
    res.locals.classId = classId;
    next();
  };

  const getAuthedClassId = (res: Response): string => String(res.locals.classId ?? "");

  router.get("/classes/:id/summary", requireTeacherAuth, (_req, res) => {
    const classId = getAuthedClassId(res);
    const summary = getClassSummary(repo.db, classId);
    if (!summary) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    res.json(summary);
  });

  router.get("/classes/:id/errors", requireTeacherAuth, (_req, res) => {
    const classId = getAuthedClassId(res);
    res.json(getClassErrors(repo.db, classId));
  });

  router.get("/classes/:id/students", requireTeacherAuth, (_req, res) => {
    const classId = getAuthedClassId(res);
    res.json({ students: getClassStudents(repo.db, classId) });
  });

  router.get("/classes/:id/rounds", requireTeacherAuth, (_req, res) => {
    const classId = getAuthedClassId(res);
    res.json({ rounds: getClassRounds(repo.db, classId) });
  });

  router.get("/classes/:id/packs", requireTeacherAuth, (_req, res) => {
    const classId = getAuthedClassId(res);
    res.json({ packs: getClassPacks(repo.db, classId) });
  });

  router.post("/classes/:id/assign-pack", requireTeacherAuth, (req, res) => {
    const classId = getAuthedClassId(res);
    const parsed = AssignPackBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request body",
        details: z.flattenError(parsed.error),
      });
      return;
    }

    if (!isValidPackId(parsed.data.packId)) {
      res.status(400).json({ error: `Unknown lesson pack "${parsed.data.packId}"` });
      return;
    }

    const packs = assignPackToClass(repo.db, classId, parsed.data.packId);
    res.json({
      ok: true,
      packId: parsed.data.packId,
      packs,
    });
  });

  router.get("/classes/:id/export.csv", requireTeacherAuth, (_req, res) => {
    const classId = getAuthedClassId(res);
    const classRow = repo.getClassById(classId);
    const csv = buildClassCsv(repo.db, classId);
    const fileCode = sanitizeFilenameSegment(classRow?.code ?? classId);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="blindbuild-${fileCode}.csv"`);
    res.send(csv);
  });

  return router;
}
