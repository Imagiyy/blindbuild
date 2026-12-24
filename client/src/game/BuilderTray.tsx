import { CATALOG, type Color, type RoomSceneView } from "@bb/shared";
import type { PointerEvent as ReactPointerEvent } from "react";
import { OBJECT_ART, getColorSwatchHex } from "../art/index.js";
import { UI_STRINGS } from "../i18n.js";
import { trayKey } from "./placementUtils.js";

export interface TrayEntry {
  kind: string;
  color?: Color;
  count: number;
  remaining: number;
  key: string;
}

interface BuilderTrayProps {
  tray: RoomSceneView["tray"];
  remainingMap: Map<string, number>;
  selectedTrayKey: string | null;
  onSelectTrayItem: (entry: TrayEntry) => void;
  onStartTrayDrag: (e: ReactPointerEvent<HTMLButtonElement>, entry: TrayEntry) => void;
}

export function BuilderTray({
  tray,
  remainingMap,
  selectedTrayKey,
  onSelectTrayItem,
  onStartTrayDrag,
}: BuilderTrayProps) {
  const entries: TrayEntry[] = tray.map((item) => {
    const key = trayKey(item.kind, item.color);
    return {
      ...item,
      key,
      remaining: remainingMap.get(key) ?? 0,
    };
  });

  const anyLeft = entries.some((e) => e.remaining > 0);

  return (
    <section
      aria-label={UI_STRINGS.builder.trayTitle}
      className="bg-surface border-t-[3px] border-line px-2 sm:px-4 py-1.5 shadow-inner shrink-0"
    >
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 pt-1">
        {!anyLeft ? (
          <div className="w-full py-2 text-center font-display font-bold text-success">
            {UI_STRINGS.builder.trayEmpty}
          </div>
        ) : (
          entries.map((entry) => {
            const Art = OBJECT_ART[entry.kind];
            const def = CATALOG[entry.kind];
            const label = def?.label ?? entry.kind;
            const isSelected = selectedTrayKey === entry.key;
            const disabled = entry.remaining <= 0;

            return (
              <button
                key={entry.key}
                type="button"
                disabled={disabled}
                onPointerDown={(e) => {
                  if (disabled) return;
                  onStartTrayDrag(e, entry);
                }}
                onClick={() => {
                  if (disabled) return;
                  onSelectTrayItem(entry);
                }}
                aria-pressed={isSelected}
                aria-label={`${entry.color ? `${entry.color} ` : ""}${label}, ${entry.remaining} left`}
                className={`touch-none-drag relative shrink-0 min-w-[70px] sm:min-w-[84px] min-h-[60px] sm:min-h-[76px] px-1.5 pt-1.5 pb-1 rounded-2xl border-[2.5px] flex flex-col items-center justify-between transition-transform ${
                  disabled
                    ? "bg-canvas/60 border-line/20 opacity-40 cursor-not-allowed"
                    : isSelected
                      ? "bg-builder-soft border-builder shadow-chunky-pressed -translate-y-0.5 ring-2 ring-builder/40"
                      : "bg-canvas border-line shadow-chunky-sm hover:-translate-y-0.5"
                }`}
              >
                {/* Remaining count badge */}
                <span
                  className={`absolute -top-2 -right-1.5 min-w-[22px] h-5 px-1 rounded-full border-2 border-line font-display font-bold text-[11px] flex items-center justify-center ${
                    disabled ? "bg-slate-200 text-slate-500" : "bg-sunny text-ink"
                  }`}
                >
                  ×{entry.remaining}
                </span>

                <div className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center pointer-events-none">
                  {Art ? (
                    <Art color={entry.color} className="max-w-full max-h-full" />
                  ) : (
                    <span className="text-xs font-bold">{label}</span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 max-w-[76px] text-[11px] font-bold text-ink truncate leading-tight pointer-events-none">
                  {entry.color ? (
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-full border border-line shrink-0"
                      style={{ backgroundColor: getColorSwatchHex(entry.color) }}
                    />
                  ) : null}
                  <span className="truncate">{label}</span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
