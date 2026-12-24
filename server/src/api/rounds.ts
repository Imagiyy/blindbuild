import type { RoundRecord } from "@bb/shared";
import { Router, type Request } from "express";
import type { Repository, StoredRound } from "../db/sqlite.js";

function readSingleParam(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  return undefined;
}

function isAuthorizedForTranscript(req: Request, round: StoredRound, repo: Repository): boolean {
  const playerId =
    readSingleParam(req.header("x-player-id")) ?? readSingleParam(req.query.playerId);
  if (playerId && (playerId === round.describerId || playerId === round.builderId)) {
    return true;
  }

  const teacherKey =
    readSingleParam(req.header("x-teacher-key")) ?? readSingleParam(req.query.teacherKey);
  if (teacherKey && round.classId && repo.verifyTeacherKey(round.classId, teacherKey)) {
    return true;
  }

  return false;
}

function redactTranscript(record: RoundRecord): RoundRecord {
  return {
    ...record,
    utterances: [],
    evidence: record.evidence.map((ev) => ({
      ...ev,
      quotes: [],
    })),
    debrief: {
      ...record.debrief,
      praise: [],
      items: record.debrief.items.map((item) => ({
        ...item,
        said: "",
      })),
    },
  };
}

export function createRoundsRouter(repo: Repository): Router {
  const router = Router();

  router.get("/:id", (req, res) => {
    const id = req.params.id?.trim();
    if (!id) {
      res.status(400).json({ error: "Round id is required" });
      return;
    }

    const round = repo.getRound(id);
    if (!round) {
      res.status(404).json({ error: "Round not found" });
      return;
    }

    const transcriptIncluded = isAuthorizedForTranscript(req, round, repo);
    res.json({
      id: round.id,
      classId: round.classId,
      roomCode: round.roomCode,
      transcriptIncluded,
      record: transcriptIncluded ? round.record : redactTranscript(round.record),
    });
  });

  return router;
}
