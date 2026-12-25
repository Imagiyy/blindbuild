import type { Role } from "@bb/shared";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { UI_STRINGS } from "../i18n.js";

interface GameHeaderProps {
  roomCode?: string;
  role?: Role | null;
  viHints: boolean;
  onToggleViHints: () => void;
  isDemo?: boolean;
  isMock?: boolean;
  connected?: boolean;
  rightSlot?: ReactNode;
  compact?: boolean;
}

export function GameHeader({
  roomCode,
  role,
  viHints,
  onToggleViHints,
  isDemo = false,
  isMock = false,
  connected = true,
  rightSlot,
  compact = false,
}: GameHeaderProps) {
  return (
    <header
      className={`w-full flex items-center justify-between gap-2 px-3 sm:px-5 ${
        compact ? "py-1.5" : "py-2.5"
      } bg-surface/90 backdrop-blur border-b-[3px] border-line`}
    >
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 overflow-hidden">
        <Link
          to="/"
          className="inline-flex items-center gap-2 min-h-[44px] sm:pr-2 font-display font-bold text-lg sm:text-xl text-ink hover:opacity-85 shrink-0"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-describer text-white border-[2.5px] border-line shadow-chunky-pressed text-sm font-black">
            B
          </span>
          <span className="hidden sm:inline">{UI_STRINGS.appName}</span>
        </Link>

        {roomCode ? (
          <span
            className={`${role ? "hidden min-[480px]:inline" : ""} px-2.5 py-1 rounded-xl bg-sunny-soft border-2 border-line font-display font-bold text-sm tracking-widest text-ink`}
          >
            {roomCode}
          </span>
        ) : null}

        {role ? (
          <span
            className={`shrink-0 px-2 sm:px-2.5 py-1 rounded-xl border-2 border-line font-display font-bold text-xs sm:text-sm ${
              role === "describer" ? "bg-describer text-white" : "bg-builder text-white"
            }`}
          >
            {role === "describer" ? UI_STRINGS.roles.describer : UI_STRINGS.roles.builder}
          </span>
        ) : null}

        {isDemo ? (
          <span className="px-2 py-0.5 rounded-full bg-grape text-white text-[11px] font-bold border-2 border-line">
            {UI_STRINGS.demoBadge}
          </span>
        ) : null}

        {isMock ? (
          <span className="hidden md:inline-block px-2 py-0.5 rounded-full bg-sunny text-ink text-[11px] font-bold border-2 border-line">
            {UI_STRINGS.mockBadge}
          </span>
        ) : null}

        {!connected ? (
          <span className="px-2 py-0.5 rounded-full bg-error-soft text-error text-[11px] font-bold border border-error">
            Offline
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {rightSlot}
        <button
          type="button"
          onClick={onToggleViHints}
          aria-pressed={viHints}
          title={UI_STRINGS.viToggleTitle}
          className={`min-h-[44px] px-3 rounded-xl border-[2.5px] border-line font-display font-semibold text-xs sm:text-sm transition flex items-center gap-1.5 ${
            viHints
              ? "bg-sunny text-ink shadow-chunky-pressed"
              : "bg-canvas text-ink-muted hover:bg-surface"
          }`}
        >
          <span
            className={`inline-block w-2.5 h-2.5 rounded-full border border-line ${
              viHints ? "bg-success" : "bg-slate-300"
            }`}
          />
          <span className="hidden sm:inline">{UI_STRINGS.viToggleLabel}</span>
          <span className="sm:hidden" aria-hidden="true">
            VI
          </span>
          <span className="sr-only sm:hidden">{UI_STRINGS.viToggleLabel}</span>
        </button>
      </div>
    </header>
  );
}
