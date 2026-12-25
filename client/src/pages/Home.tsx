import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BedArt } from "../art/bedroomLiving.js";
import { CatArt, LampArt, PlantArt } from "../art/propsPets.js";
import { ChatIcon, EyeIcon, SparkleIcon } from "../game/Icons.js";
import { GameHeader } from "../game/GameHeader.js";
import { getSavedPlayerName, isDemoQueryActive, isMockMode } from "../game/mockStore.js";
import { useGameStore } from "../game/storeAdapter.js";
import { UI_STRINGS, loadViHintsPref, saveViHintsPref } from "../i18n.js";

export function Home() {
  const navigate = useNavigate();
  const store = useGameStore();
  const [name, setName] = useState(() => getSavedPlayerName());
  const [classCode, setClassCode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("classCode")?.toUpperCase() ?? "";
    } catch {
      return "";
    }
  });
  const [joinCode, setJoinCode] = useState("");
  const [showClassCode, setShowClassCode] = useState(() => {
    try {
      return Boolean(new URLSearchParams(window.location.search).get("classCode"));
    } catch {
      return false;
    }
  });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [viHints, setViHints] = useState(() => loadViHintsPref());

  const toggleVi = () => {
    setViHints((prev) => {
      const next = !prev;
      saveViHintsPref(next);
      return next;
    });
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(UI_STRINGS.home.nameRequired);
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      const ack = await store.createRoom(trimmed, classCode.trim().toUpperCase() || undefined);
      if (!ack.roomCode || ack.roomCode === "TODO") {
        setFormError("Could not create room. Please try again.");
        return;
      }
      const demoSuffix = isDemoQueryActive() ? "?demo=1" : "";
      navigate(`/room/${ack.roomCode}${demoSuffix}`);
    } catch {
      setFormError("Could not create room. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const cleanCode = joinCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, "");
    if (!trimmed) {
      setFormError(UI_STRINGS.home.nameRequired);
      return;
    }
    if (cleanCode.length !== 4) {
      setFormError(UI_STRINGS.home.codeRequired);
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      const ack = await store.joinRoom(
        cleanCode,
        trimmed,
        classCode.trim().toUpperCase() || undefined,
      );
      if (!ack.ok) {
        setFormError(ack.error ?? "Room not found.");
        return;
      }
      const demoSuffix = isDemoQueryActive() ? "?demo=1" : "";
      navigate(`/room/${cleanCode}${demoSuffix}`);
    } catch {
      setFormError("Could not join room. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <GameHeader
        viHints={viHints}
        onToggleViHints={toggleVi}
        isDemo={isDemoQueryActive()}
        isMock={isMockMode()}
        connected={store.connected}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-5 sm:py-7 flex flex-col items-center gap-6">
        {/* Hero with hand-coded SVG logo composition */}
        <section className="text-center flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-3">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-describer border-[3.5px] border-line shadow-chunky flex items-center justify-center -rotate-6 animate-float-soft">
              <div className="w-11 h-11 sm:w-14 sm:h-14">
                <BedArt color="blue" className="w-full h-full" />
              </div>
            </div>
            <h1 className="text-5xl sm:text-7xl font-display font-bold tracking-tight text-ink drop-shadow-[0_3px_0_#FFC83D]">
              {UI_STRINGS.appName}
            </h1>
            <div
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-3xl bg-builder border-[3.5px] border-line shadow-chunky flex items-center justify-center rotate-6 animate-float-soft"
              style={{ animationDelay: "0.7s" }}
            >
              <div className="w-10 h-10 sm:w-12 sm:h-12">
                <CatArt color="yellow" className="w-full h-full" />
              </div>
            </div>
          </div>

          <p className="text-xl sm:text-2xl font-display font-semibold text-ink-muted max-w-xl">
            {UI_STRINGS.tagline}
          </p>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sunny-soft border-2 border-line p-1 -rotate-3">
              <LampArt color="red" className="w-full h-full" />
            </div>
            <span className="px-3 py-1 rounded-full bg-surface border-2 border-line text-xs font-bold text-ink">
              2-player English speaking game • No accounts
            </span>
            <div className="w-10 h-10 rounded-xl bg-success-soft border-2 border-line p-1 rotate-3">
              <PlantArt className="w-full h-full" />
            </div>
          </div>
        </section>

        {/* Main play card */}
        <section className="w-full max-w-2xl card-chunky p-5 sm:p-6 bg-surface space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="bb-player-name"
                className="block font-display font-bold text-sm text-ink"
              >
                {UI_STRINGS.home.nameLabel}
              </label>
              <input
                id="bb-player-name"
                type="text"
                maxLength={32}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder={UI_STRINGS.home.namePlaceholder}
                className="input-chunky w-full text-lg"
                autoComplete="nickname"
              />
            </div>

            {showClassCode ? (
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="bb-class-code"
                  className="block font-display font-bold text-sm text-ink"
                >
                  {UI_STRINGS.home.classCodeLabel}{" "}
                  <span className="font-sans font-medium text-xs text-ink-muted">
                    ({UI_STRINGS.home.classCodeOptional})
                  </span>
                </label>
                <input
                  id="bb-class-code"
                  type="text"
                  maxLength={12}
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                  placeholder={UI_STRINGS.home.classCodePlaceholder}
                  className="input-chunky w-full uppercase tracking-wider font-mono"
                />
              </div>
            ) : (
              <div className="sm:col-span-2 -mt-2">
                <button
                  type="button"
                  onClick={() => setShowClassCode(true)}
                  className="text-xs font-bold text-grape hover:underline"
                >
                  + Playing with a class? Add class code (optional)
                </button>
              </div>
            )}
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-xl bg-error-soft border-2 border-error px-4 py-2.5 text-sm font-bold text-error-dark"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* Create game */}
            <button
              type="button"
              onClick={handleCreate}
              disabled={busy}
              className="btn-describer h-full min-h-[68px] text-xl flex-col gap-0.5 py-4"
            >
              <span>{UI_STRINGS.home.createGame}</span>
              <span className="font-sans text-[11px] font-semibold opacity-90">
                Get a 4-letter room code
              </span>
            </button>

            {/* Join game */}
            <form
              onSubmit={handleJoin}
              className="flex flex-col gap-2 p-3 rounded-2xl bg-builder-soft border-[2.5px] border-line"
            >
              <label
                htmlFor="bb-join-code"
                className="font-display font-bold text-xs uppercase tracking-wide text-builder-dark"
              >
                {UI_STRINGS.home.joinTitle}
              </label>
              <div className="flex gap-2">
                <input
                  id="bb-join-code"
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""));
                    if (formError) setFormError(null);
                  }}
                  placeholder={UI_STRINGS.home.roomCodePlaceholder}
                  className="input-chunky w-28 sm:flex-1 text-center font-display font-bold text-xl tracking-[0.2em] uppercase"
                  autoCapitalize="characters"
                />
                <button type="submit" disabled={busy} className="btn-builder px-5">
                  {UI_STRINGS.home.joinGame}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* 3-step How to play strip */}
        <section aria-label={UI_STRINGS.home.howToTitle} className="w-full space-y-4">
          <h2 className="text-center text-2xl font-display font-bold text-ink">
            {UI_STRINGS.home.howToTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {UI_STRINGS.home.steps.map((step, idx) => {
              const bg =
                idx === 0 ? "bg-describer-soft" : idx === 1 ? "bg-builder-soft" : "bg-sunny-soft";
              const iconBg = idx === 0 ? "bg-describer" : idx === 1 ? "bg-builder" : "bg-sunny";
              return (
                <article
                  key={step.title}
                  className={`card-chunky-sm p-5 ${bg} flex flex-col gap-2.5`}
                >
                  <div
                    className={`w-11 h-11 rounded-2xl ${iconBg} border-[2.5px] border-line flex items-center justify-center ${
                      idx === 2 ? "text-ink" : "text-white"
                    }`}
                  >
                    {idx === 0 ? (
                      <EyeIcon className="w-6 h-6" />
                    ) : idx === 1 ? (
                      <ChatIcon className="w-6 h-6" />
                    ) : (
                      <SparkleIcon className="w-6 h-6" />
                    )}
                  </div>
                  <h3 className="text-xl font-display font-bold text-ink">{step.title}</h3>
                  <p className="text-sm font-medium text-ink-muted leading-relaxed">{step.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Footer links */}
        <footer className="w-full flex flex-wrap items-center justify-between gap-3 pt-4 border-t-2 border-line/15 text-sm">
          <span className="text-ink-muted font-medium">{UI_STRINGS.home.footerNote}</span>
          <nav className="flex items-center gap-4">
            <Link
              to="/teacher"
              className="font-display font-bold text-grape hover:underline min-h-[44px] inline-flex items-center"
            >
              {UI_STRINGS.home.forTeachers} →
            </Link>
            <Link
              to="/privacy"
              className="font-bold text-ink-muted hover:text-ink hover:underline min-h-[44px] inline-flex items-center"
            >
              Privacy
            </Link>
            {import.meta.env.DEV ? (
              <Link
                to="/dev/art"
                className="text-xs font-bold text-ink-muted hover:text-ink underline min-h-[44px] inline-flex items-center"
              >
                {UI_STRINGS.home.artGallery}
              </Link>
            ) : null}
          </nav>
        </footer>
      </main>
    </div>
  );
}
