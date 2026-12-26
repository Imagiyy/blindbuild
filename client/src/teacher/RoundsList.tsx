import { Link } from "react-router-dom";
import { StarIcon } from "../game/Icons.js";
import { teacherKeyHash } from "./key.js";
import { formatDurationSec, formatShortTimestamp, scoreToneClass } from "./format.js";
import { PlayIcon } from "./TeacherIcons.js";
import type { ClassRoundRow } from "./types.js";

interface RoundsListProps {
  rounds: ClassRoundRow[];
  teacherKey: string;
}

export function RoundsList({ rounds, teacherKey }: RoundsListProps) {
  if (rounds.length === 0) {
    return (
      <div className="rounded-2xl bg-canvas border-2 border-dashed border-line/25 p-8 text-center">
        <p className="font-display font-bold text-lg text-ink">No rounds played yet</p>
        <p className="text-sm text-ink-muted mt-1">
          Every completed pair round tagged with this class code appears here with a replay.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {rounds.map((round) => {
        const replayHref = `/replay/${encodeURIComponent(round.id)}${teacherKeyHash(teacherKey)}`;
        return (
          <div
            key={round.id}
            className="rounded-2xl bg-canvas border-2 border-line/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:border-line/50 transition-colors"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-bold text-ink">
                  {round.describerName}{" "}
                  <span className="text-xs font-sans font-semibold text-describer-dark">
                    (Describer)
                  </span>{" "}
                  <span className="text-ink-muted">→</span> {round.builderName}{" "}
                  <span className="text-xs font-sans font-semibold text-builder-dark">
                    (Builder)
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted">
                <span className="font-semibold text-ink">{round.sceneTitle}</span>
                {round.sceneLevel ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-grape-soft text-grape font-bold text-[10px]">
                    {round.sceneLevel}
                  </span>
                ) : null}
                <span>•</span>
                <span>{formatShortTimestamp(round.startedAt)}</span>
                <span>•</span>
                <span>{formatDurationSec(round.durationSec)}</span>
                <span>•</span>
                <span>
                  {round.errorCount} {round.errorCount === 1 ? "error" : "errors"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div
                className="flex items-center gap-0.5"
                aria-label={`${round.stars} out of 3 stars`}
              >
                {[1, 2, 3].map((n) => (
                  <StarIcon key={n} filled={n <= round.stars} className="w-4 h-4" />
                ))}
              </div>
              <span
                className={`inline-flex items-center justify-center min-w-[46px] px-2.5 py-1 rounded-full border-2 font-display font-bold text-sm ${scoreToneClass(round.scoreTotal)}`}
              >
                {round.scoreTotal}
              </span>
              <Link
                to={replayHref}
                className="btn-neutral min-h-[40px] px-3 py-1.5 text-xs sm:text-sm"
              >
                <PlayIcon className="w-3.5 h-3.5 text-grape" />
                Replay
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
