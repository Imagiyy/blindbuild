import { getSceneById } from "@bb/shared";
import { CheckIcon } from "../game/Icons.js";
import { RoomCanvas } from "../game/RoomCanvas.js";
import { CrownIcon } from "./TeacherIcons.js";
import type { ClassPackView } from "./types.js";

interface LessonPacksGridProps {
  packs: ClassPackView[];
  assigningPackId: string | null;
  onAssign: (packId: string) => void;
}

export function LessonPacksGrid({ packs, assigningPackId, onAssign }: LessonPacksGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {packs.map((pack) => {
        const isPro = pack.tier === "pro";
        const previewScene = pack.scenes[0] ? getSceneById(pack.scenes[0].id) : undefined;
        const busy = assigningPackId === pack.id;

        return (
          <article
            key={pack.id}
            className={`card-chunky-sm p-4 flex flex-col gap-3 ${
              isPro ? "bg-grape-soft/45" : "bg-surface"
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-24 h-20 rounded-xl overflow-hidden border-2 border-line bg-canvas shrink-0">
                {previewScene ? (
                  <RoomCanvas
                    grid={previewScene.grid}
                    fixtures={previewScene.fixtures}
                    placements={previewScene.target}
                    theme={previewScene.theme}
                    mode="thumbnail"
                    showLabels={false}
                    className="w-full h-full"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border-[1.5px] border-line ${
                      isPro ? "bg-sunny text-ink" : "bg-success-soft text-success-dark"
                    }`}
                  >
                    {isPro ? <CrownIcon className="w-3 h-3" /> : null}
                    {isPro ? "Pro teaser" : "Free"}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface border border-line/25 text-ink">
                    {pack.level}
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg text-ink leading-tight">
                  {pack.title}
                </h3>
                <p className="text-xs text-ink-muted leading-relaxed">{pack.description}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {pack.scenes.map((scene) => (
                <span
                  key={scene.id}
                  className="px-2 py-0.5 rounded-lg bg-canvas border border-line/20 text-[11px] font-semibold text-ink"
                >
                  {scene.title} ({scene.level})
                </span>
              ))}
            </div>

            <div className="mt-auto pt-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-ink-muted">
                {isPro
                  ? "Preview included in hackathon demo"
                  : `${pack.scenes.length} classroom-ready ${pack.scenes.length === 1 ? "room" : "rooms"}`}
              </span>
              <button
                type="button"
                disabled={busy || pack.assigned}
                onClick={() => onAssign(pack.id)}
                className={
                  pack.assigned
                    ? "btn-chunky min-h-[40px] px-3.5 py-1.5 text-xs bg-success-soft text-success-dark border-success shadow-none disabled:opacity-100"
                    : isPro
                      ? "btn-sunny min-h-[40px] px-3.5 py-1.5 text-xs"
                      : "btn-builder min-h-[40px] px-3.5 py-1.5 text-xs"
                }
              >
                {pack.assigned ? (
                  <>
                    <CheckIcon className="w-4 h-4" />
                    Assigned
                  </>
                ) : busy ? (
                  "Assigning..."
                ) : isPro ? (
                  "Assign preview"
                ) : (
                  "Assign pack"
                )}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
