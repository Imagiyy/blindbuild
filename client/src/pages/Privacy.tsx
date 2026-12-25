import { useState } from "react";
import { Link } from "react-router-dom";
import { GameHeader } from "../game/GameHeader.js";
import { loadViHintsPref, saveViHintsPref } from "../i18n.js";
import { ArrowLeftIcon } from "../teacher/TeacherIcons.js";

interface Row {
  what: string;
  detail: string;
}

const STORED: Row[] = [
  {
    what: "Display names",
    detail: "Whatever name a student types. No email, no account, no password.",
  },
  {
    what: "Round results",
    detail:
      "Scene, score, which objects were wrong, and the typed or recognised words of that round.",
  },
  {
    what: "Class info",
    detail: "Class name, teacher name and a hashed teacher key (never the key itself).",
  },
  {
    what: "Optional survey",
    detail: "The 1-5 rating, play-again answer and short comment, if a player sends it.",
  },
];

const NOT_STORED: Row[] = [
  {
    what: "Voice audio",
    detail:
      "The voice call goes directly between the two players' browsers. It never passes through or is saved on our server.",
  },
  {
    what: "Accounts or contact details",
    detail: "There are no student accounts, emails or phone numbers.",
  },
  { what: "Tracking", detail: "No ads, no analytics, no tracking cookies." },
];

const SHARED: Row[] = [
  {
    what: "Speech recognition",
    detail:
      "Push-to-talk uses the browser's built-in speech recognition. In Chrome this audio is processed by Google's speech service. Students can type instead.",
  },
  {
    what: "AI feedback (only if enabled)",
    detail:
      "If the operator turns on AI feedback, the round's words and mistakes are sent to the AI provider to write the coaching text. With a local model, nothing leaves the operator's computer. Without either, a built-in template writes the feedback and nothing is sent.",
  },
  {
    what: "Fonts",
    detail:
      "The page fonts load from Google Fonts, which sees the visitor's IP address like any website request.",
  },
  {
    what: "Replays",
    detail:
      "Public replay links hide what was said. Only the two players and the class teacher see the words.",
  },
];

function Section({ title, rows, tone }: { title: string; rows: Row[]; tone: string }) {
  return (
    <section className={`card-chunky-sm p-4 sm:p-5 ${tone} space-y-3`}>
      <h2 className="font-display font-bold text-xl text-ink">{title}</h2>
      <dl className="space-y-2">
        {rows.map((r) => (
          <div key={r.what}>
            <dt className="font-bold text-sm text-ink">{r.what}</dt>
            <dd className="text-sm text-ink-muted leading-relaxed">{r.detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Privacy() {
  const [viHints, setViHints] = useState(loadViHintsPref);
  const toggleVi = () => {
    const nextValue = !viHints;
    setViHints(nextValue);
    saveViHintsPref(nextValue);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <GameHeader viHints={viHints} onToggleViHints={toggleVi} />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-5">
        <Link to="/" className="btn-neutral min-h-[42px] px-4 py-1.5 text-sm w-fit">
          <ArrowLeftIcon className="w-4 h-4" />
          Back to game
        </Link>
        <header className="space-y-1">
          <h1 className="font-display font-bold text-3xl text-ink">Privacy, in plain words</h1>
          <p className="text-ink-muted">
            Blind Build is built for classrooms, so it collects as little as it can.
          </p>
        </header>
        <Section title="What we keep" rows={STORED} tone="bg-surface" />
        <Section title="What we never keep" rows={NOT_STORED} tone="bg-success-soft" />
        <Section title="What other services see" rows={SHARED} tone="bg-sunny-soft" />
        <p className="text-sm text-ink-muted">
          Teachers: to remove a class and its rounds, contact whoever runs this site. On the free
          demo hosting, all saved data is cleared whenever the server restarts.
        </p>
      </main>
    </div>
  );
}
