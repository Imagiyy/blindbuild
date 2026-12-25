import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { GameHeader } from "../game/GameHeader.js";
import { CheckIcon, CopyIcon, UsersIcon } from "../game/Icons.js";
import { QrCode } from "../game/QrCode.js";
import { loadViHintsPref, saveViHintsPref } from "../i18n.js";
import { createTeacherClass } from "../teacher/api.js";
import { AlertIcon, ArrowLeftIcon } from "../teacher/TeacherIcons.js";
import type { CreateClassResponse } from "../teacher/types.js";

export function Teacher() {
  const [viHints, setViHints] = useState(() => loadViHintsPref());
  const [className, setClassName] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateClassResponse | null>(null);
  const [copiedField, setCopiedField] = useState<"url" | "code" | null>(null);

  const toggleVi = () => {
    setViHints((prev) => {
      const next = !prev;
      saveViHintsPref(next);
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedClass = className.trim();
    const trimmedTeacher = teacherName.trim();
    if (!trimmedClass || !trimmedTeacher) {
      setError("Please enter both a class name and your name.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await createTeacherClass(trimmedClass, trimmedTeacher);
      setCreated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create class. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (value: string, field: "url" | "code") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    } catch {
      // clipboard blocked — text stays selectable
    }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const fullTeacherUrl = created ? `${origin}${created.teacherUrl}` : "";
  const studentJoinUrl = created ? `${origin}/?classCode=${created.classCode}` : "";

  return (
    <div className="min-h-screen flex flex-col">
      <GameHeader viHints={viHints} onToggleViHints={toggleVi} />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="btn-neutral min-h-[42px] px-4 py-1.5 text-sm">
            <ArrowLeftIcon className="w-4 h-4" />
            Back to game
          </Link>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-grape-soft border-2 border-line text-xs font-bold text-grape">
            <UsersIcon className="w-4 h-4" />
            Teacher dashboard • No student accounts
          </span>
        </div>

        <section className="space-y-2 text-center sm:text-left">
          <h1 className="text-4xl sm:text-5xl font-display font-bold text-ink drop-shadow-[0_2px_0_#FFC83D]">
            Teacher hub
          </h1>
          <p className="text-base sm:text-lg font-medium text-ink-muted max-w-2xl">
            Create a class code in seconds. Every pair tagged with your code streams scores,
            speaking errors, and replays into your private dashboard.
          </p>
        </section>

        {!created ? (
          <section className="card-chunky p-6 sm:p-7 bg-surface space-y-5">
            <h2 className="text-2xl font-display font-bold text-ink">Create a class</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="teacher-class-name"
                    className="block font-display font-bold text-sm text-ink"
                  >
                    Class name
                  </label>
                  <input
                    id="teacher-class-name"
                    type="text"
                    maxLength={80}
                    value={className}
                    onChange={(e) => {
                      setClassName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Evening A2 — Room 3"
                    className="input-chunky w-full"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="teacher-name"
                    className="block font-display font-bold text-sm text-ink"
                  >
                    Teacher name
                  </label>
                  <input
                    id="teacher-name"
                    type="text"
                    maxLength={60}
                    value={teacherName}
                    onChange={(e) => {
                      setTeacherName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Ms. Lan"
                    className="input-chunky w-full"
                    required
                  />
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl bg-error-soft border-2 border-error px-4 py-2.5 text-sm font-bold text-error-dark"
                >
                  {error}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs font-medium text-ink-muted">
                  No passwords required — we give you a secret bookmark link.
                </p>
                <button type="submit" disabled={busy} className="btn-describer px-7 text-lg">
                  {busy ? "Creating..." : "Create class"}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section className="card-chunky p-6 sm:p-7 bg-surface space-y-6 animate-pop-in">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-success-soft text-success-dark border-2 border-success text-xs font-bold mb-2">
                  Class ready!
                </span>
                <h2 className="text-3xl font-display font-bold text-ink">{created.name}</h2>
                <p className="text-sm font-medium text-ink-muted">Teacher: {created.teacherName}</p>
              </div>
              <Link to={created.teacherUrl} className="btn-describer px-6">
                Open dashboard →
              </Link>
            </div>

            <div className="rounded-2xl bg-sunny-soft border-[2.5px] border-line p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-sunny border-2 border-line flex items-center justify-center shrink-0">
                <AlertIcon className="w-5 h-5 text-ink" />
              </div>
              <div className="space-y-1 min-w-0 flex-1">
                <p className="font-display font-bold text-base text-ink">
                  Bookmark this private teacher link!
                </p>
                <p className="text-xs font-medium text-ink-muted">
                  Blind Build uses no passwords. Anyone with this link can view your class results
                  and transcripts, so keep it private and do not share it with students.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  <code className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-surface border-2 border-line/30 text-xs font-mono text-ink break-all">
                    {fullTeacherUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopy(fullTeacherUrl, "url")}
                    className="btn-neutral min-h-[40px] px-3.5 py-1.5 text-xs"
                  >
                    {copiedField === "url" ? (
                      <>
                        <CheckIcon className="w-4 h-4 text-success" />
                        Copied
                      </>
                    ) : (
                      <>
                        <CopyIcon className="w-4 h-4" />
                        Copy link
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="rounded-2xl bg-builder-soft border-[2.5px] border-line p-5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-builder-dark">
                  Share this public code with students
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-4 py-2 rounded-2xl bg-surface border-[3px] border-line font-display font-bold text-3xl tracking-[0.18em] text-ink">
                    {created.classCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(created.classCode, "code")}
                    className="btn-builder min-h-[44px] px-4 text-sm"
                  >
                    {copiedField === "code" ? (
                      <>
                        <CheckIcon className="w-4 h-4" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <CopyIcon className="w-4 h-4" />
                        Copy code
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs font-medium text-ink-muted">
                  Students tap <strong>“Playing with a class?”</strong> on Home and enter{" "}
                  <strong>{created.classCode}</strong> before creating or joining a room.
                </p>
              </div>

              <div className="rounded-2xl bg-canvas border-[2.5px] border-line p-4 flex items-center gap-4">
                <QrCode value={studentJoinUrl} size={120} className="shrink-0" />
                <div className="space-y-1">
                  <h3 className="font-display font-bold text-base text-ink">Student QR code</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Project this on the whiteboard so pairs open Blind Build on their phones right
                    away.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-line/10">
              <button
                type="button"
                onClick={() => {
                  setCreated(null);
                  setClassName("");
                  setTeacherName("");
                }}
                className="text-sm font-bold text-ink-muted hover:text-ink underline"
              >
                Create another class
              </button>
              <Link
                to={created.teacherUrl}
                className="text-sm font-bold text-grape hover:underline"
              >
                Go to dashboard →
              </Link>
            </div>
          </section>
        )}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="card-chunky-sm p-4 bg-describer-soft space-y-1">
            <h3 className="font-display font-bold text-base text-ink">1. Share the 6-char code</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Pairs keep playing without accounts — just display names plus your class code.
            </p>
          </div>
          <div className="card-chunky-sm p-4 bg-builder-soft space-y-1">
            <h3 className="font-display font-bold text-base text-ink">2. Spot class patterns</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              See whether students struggle with left/right, colors, front/back, or missing details.
            </p>
          </div>
          <div className="card-chunky-sm p-4 bg-sunny-soft space-y-1">
            <h3 className="font-display font-bold text-base text-ink">3. Replay any pair</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Scrub through the build step-by-step and review the exact speaking cue that caused a
              mix-up.
            </p>
          </div>
        </section>
        <p className="text-sm text-ink-muted">
          What is stored and what is not:{" "}
          <Link to="/privacy" className="font-bold text-grape hover:underline">
            privacy in plain words
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
