import type { ScoreTrendPoint } from "./types.js";

interface ScoreTrendChartProps {
  points: ScoreTrendPoint[];
}

export function ScoreTrendChart({ points }: ScoreTrendChartProps) {
  const hasAnyScore = points.some((p) => p.avgScore !== null);
  if (!hasAnyScore) {
    return (
      <div className="rounded-2xl bg-canvas border-2 border-dashed border-line/25 p-8 text-center">
        <p className="font-display font-bold text-base text-ink">No trend data yet</p>
        <p className="text-xs text-ink-muted mt-1">
          Daily average scores show up after rounds finish.
        </p>
      </div>
    );
  }

  const width = 340;
  const height = 210;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 24;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const barSlot = innerW / Math.max(points.length, 1);
  const barW = Math.min(28, Math.max(16, barSlot - 14));
  const goalY = padTop + innerH * (1 - 75 / 100);

  const lineCoords = points
    .map((p, idx) => {
      if (p.avgScore === null) return null;
      const cx = padLeft + idx * barSlot + barSlot / 2;
      const cy = padTop + innerH * (1 - p.avgScore / 100);
      return { cx, cy, score: p.avgScore };
    })
    .filter((pt): pt is { cx: number; cy: number; score: number } => pt !== null);

  const polyline = lineCoords.map((pt) => `${pt.cx},${pt.cy}`).join(" ");

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label="Average team score over the last 7 days"
      >
        {[0, 50, 100].map((tick) => {
          const ty = padTop + innerH * (1 - tick / 100);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={ty}
                x2={width - padRight}
                y2={ty}
                stroke="#2A2536"
                strokeOpacity="0.12"
                strokeWidth="1.5"
              />
              <text
                x={padLeft - 6}
                y={ty + 4}
                textAnchor="end"
                fill="#5E586E"
                fontSize="10.5"
                fontWeight="600"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Goal reference line at 75 */}
        <line
          x1={padLeft}
          y1={goalY}
          x2={width - padRight}
          y2={goalY}
          stroke="#16A34A"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />

        {points.map((point, idx) => {
          const cx = padLeft + idx * barSlot + barSlot / 2;
          const x = cx - barW / 2;
          const hasData = point.avgScore !== null;
          const barH = hasData ? Math.max(8, (point.avgScore! / 100) * innerH) : 4;
          const y = padTop + innerH - barH;
          const fill = !hasData
            ? "#E5E7EB"
            : point.avgScore! >= 80
              ? "#16A34A"
              : point.avgScore! >= 65
                ? "#0EA5A4"
                : "#FFC83D";

          return (
            <g key={point.date}>
              <title>
                {hasData
                  ? `${point.label} (${point.date}): avg ${point.avgScore}, ${point.rounds} rounds`
                  : `${point.label} (${point.date}): no rounds`}
              </title>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={7}
                fill={fill}
                fillOpacity={hasData ? 0.85 : 0.6}
                stroke="#2A2536"
                strokeOpacity={hasData ? 1 : 0.25}
                strokeWidth="1.8"
              />
              {hasData ? (
                <text
                  x={cx}
                  y={Math.max(13, y - 6)}
                  textAnchor="middle"
                  fill="#231F2E"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="Fredoka, system-ui, sans-serif"
                >
                  {point.avgScore}
                </text>
              ) : null}
              <text
                x={cx}
                y={height - 16}
                textAnchor="middle"
                fill="#231F2E"
                fontSize="11.5"
                fontWeight="700"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {point.label}
              </text>
              <text
                x={cx}
                y={height - 4}
                textAnchor="middle"
                fill="#5E586E"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {point.rounds > 0 ? `${point.rounds}r` : "—"}
              </text>
            </g>
          );
        })}

        {lineCoords.length >= 2 ? (
          <polyline
            points={polyline}
            fill="none"
            stroke="#231F2E"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {lineCoords.map((pt, i) => (
          <circle
            key={i}
            cx={pt.cx}
            cy={pt.cy}
            r="3.8"
            fill="#FFFFFF"
            stroke="#231F2E"
            strokeWidth="2.2"
          />
        ))}
      </svg>
      <p className="text-[11px] font-medium text-ink-muted text-right mt-1.5">
        Dashed line: 75 goal • <span className="font-semibold">r</span> = rounds played
      </p>
    </div>
  );
}
