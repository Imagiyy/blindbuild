import crypto from "node:crypto";
import express, { type Router } from "express";
import { buildPlaytestReport, formatPlaytestReport } from "../db/playtest.js";
import type { Repository } from "../db/sqlite.js";

function tokenMatches(given: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Operator-only playtest export. On Render's free plan SQLite resets on every
 * restart, so download this before redeploying. Disabled (404) unless
 * ADMIN_TOKEN is set; send it as `Authorization: Bearer <token>`.
 *
 *   GET /api/admin/playtest-report            -> JSON (PlaytestReport)
 *   GET /api/admin/playtest-report?format=text -> the same text as `npm run playtest:report`
 *   ?since=2026-12-25 limits to rounds started on/after that date (UTC).
 */
export function createAdminRouter(repo: Repository): Router {
  const router = express.Router();

  router.use((req, res, next) => {
    const expected = process.env.ADMIN_TOKEN?.trim();
    if (!expected) {
      res.status(404).json({ ok: false, error: "Not found" });
      return;
    }
    const header = req.get("authorization") ?? "";
    const given = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!given || !tokenMatches(given, expected)) {
      res.status(401).json({ ok: false, error: "Unauthorized" });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  router.get("/playtest-report", (req, res) => {
    const sinceRaw = typeof req.query.since === "string" ? req.query.since : "";
    const since = sinceRaw ? Date.parse(sinceRaw) : 0;
    if (Number.isNaN(since)) {
      res.status(400).json({ ok: false, error: "since must be a date like 2026-12-25" });
      return;
    }
    const report = buildPlaytestReport(repo.db, since);
    const stamp = new Date().toISOString().slice(0, 10);
    if (req.query.format === "text") {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="blindbuild-playtest-${stamp}.txt"`,
      );
      res.send(formatPlaytestReport(report));
      return;
    }
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="blindbuild-playtest-${stamp}.json"`,
    );
    res.json(report);
  });

  return router;
}
