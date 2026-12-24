import { scoreToneClass } from "./format.js";
import type { StudentStatRow } from "./types.js";

interface StudentsTableProps {
  students: StudentStatRow[];
}

function ScorePill({ score }: { score: number | null }) {
  return (
    <span
      className={`inline-flex items-center justify-center min-w-[44px] px-2.5 py-0.5 rounded-full border-2 font-display font-bold text-xs ${scoreToneClass(score)}`}
    >
      {score === null ? "—" : score}
    </span>
  );
}

export function StudentsTable({ students }: StudentsTableProps) {
  if (students.length === 0) {
    return (
      <div className="rounded-2xl bg-canvas border-2 border-dashed border-line/25 p-8 text-center">
        <p className="font-display font-bold text-lg text-ink">No students yet</p>
        <p className="text-sm text-ink-muted mt-1">
          Share your class code so students appear here after joining a room.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-separate border-spacing-y-2 min-w-[480px]">
        <thead>
          <tr className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            <th className="px-2.5 pb-1">Student</th>
            <th className="px-2 pb-1 text-center">Rounds</th>
            <th className="px-2 pb-1 text-center">Describer</th>
            <th className="px-2 pb-1 text-center">Builder</th>
            <th className="px-2.5 pb-1">Top weakness</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student.id} className="bg-canvas hover:bg-sunny-soft/40 transition-colors">
              <td className="px-2.5 py-2 rounded-l-xl border-y-2 border-l-2 border-line/15 font-display font-bold text-sm text-ink whitespace-nowrap">
                {student.name}
              </td>
              <td className="px-2 py-2 border-y-2 border-line/15 text-center text-sm font-bold text-ink whitespace-nowrap">
                {student.roundsPlayed}
                <span className="block text-[10px] font-medium text-ink-muted">
                  {student.roundsAsDescriber}D / {student.roundsAsBuilder}B
                </span>
              </td>
              <td className="px-2 py-2 border-y-2 border-line/15 text-center">
                <ScorePill score={student.avgAsDescriber} />
              </td>
              <td className="px-2 py-2 border-y-2 border-line/15 text-center">
                <ScorePill score={student.avgAsBuilder} />
              </td>
              <td className="px-2.5 py-2 rounded-r-xl border-y-2 border-r-2 border-line/15">
                {student.topWeakness ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface border-[1.5px] border-line/30 text-[11px] font-semibold text-ink">
                    <span>{student.topWeakness.label}</span>
                    <span className="text-[10px] font-bold text-ink-muted shrink-0">
                      ({student.topWeakness.count})
                    </span>
                  </span>
                ) : (
                  <span className="text-xs font-medium text-success-dark">No errors yet</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
