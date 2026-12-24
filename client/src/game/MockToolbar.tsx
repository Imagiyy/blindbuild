import { useState } from "react";
import { mockControls } from "./mockStore.js";

/** Compact floating switcher visible ONLY in mock mode for rapid visual QA. */
export function MockToolbar() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-[96px] lg:bottom-3 right-3 z-50 flex flex-col items-end gap-2">
      {open ? (
        <div className="card-chunky-sm p-3 bg-surface/95 backdrop-blur flex flex-col gap-2 w-60 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-sm text-ink">Mock Inspector</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-2 py-0.5 rounded-lg bg-canvas border border-line/30 font-bold"
            >
              ×
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => mockControls.jumpToPhase("lobby")}
              className="px-2 py-1.5 rounded-lg bg-canvas border border-line font-semibold hover:bg-sunny-soft"
            >
              Lobby
            </button>
            <button
              type="button"
              onClick={() => mockControls.jumpToPhase("playing", "describer")}
              className="px-2 py-1.5 rounded-lg bg-describer-soft border border-describer font-semibold"
            >
              Describer
            </button>
            <button
              type="button"
              onClick={() => mockControls.jumpToPhase("playing", "builder")}
              className="px-2 py-1.5 rounded-lg bg-builder-soft border border-builder font-semibold"
            >
              Builder
            </button>
            <button
              type="button"
              onClick={() => mockControls.setTimerSec(28)}
              className="px-2 py-1.5 rounded-lg bg-error-soft border border-error font-semibold"
            >
              Timer 28s
            </button>
            <button
              type="button"
              onClick={() => mockControls.jumpToPhase("debrief")}
              className="px-2 py-1.5 rounded-lg bg-grape-soft border border-grape font-semibold"
            >
              Reveal Diff
            </button>
            <button
              type="button"
              onClick={() => mockControls.jumpToPerfectReveal()}
              className="px-2 py-1.5 rounded-lg bg-success-soft border border-success font-semibold"
            >
              3★ Reveal
            </button>
          </div>
          <button
            type="button"
            onClick={() => mockControls.togglePause()}
            className="px-2 py-1.5 rounded-lg bg-warn-soft border border-warn font-semibold"
          >
            Toggle Pause Banner
          </button>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="px-3 min-h-[38px] rounded-full bg-sunny text-ink border-[2.5px] border-line shadow-chunky-sm font-display font-bold text-xs"
      >
        MOCK {open ? "▾" : "▴"}
      </button>
    </div>
  );
}
