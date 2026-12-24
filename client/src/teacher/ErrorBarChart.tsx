import type { ErrorType } from "@bb/shared";
import type { ErrorBreakdownItem } from "./types.js";

const BAR_COLORS: Record<ErrorType, string> = {
  wrong_side: "#FF6B35",
  wrong_color: "#6D5DF6",
  wrong_depth: "#0EA5A4",
  wrong_support: "#FFC83D",
  missing: "#DC2626",
  extra: "#EC4899",
  wrong_position: "#3B82F6",
  wrong_rotation: "#14B8A6",
};

interface ErrorBarChartProps {
  items: ErrorBreakdownItem[];
  totalErrors: number;
}

export function ErrorBarChart({ items, totalErrors }: ErrorBarChartProps) {
  if (items.length === 0 || totalErrors === 0) {
    return (
      <div className="rounded-2xl bg-canvas border-2 border-dashed border-line/25 p-8 text-center">
        <p className="font-display font-bold text-lg text-ink">No errors logged yet</p>
        <p className="text-sm text-ink-muted mt-1">
          As pairs finish rounds, their top speaking mix-ups appear here.
        </p>
      </div>
    );
  }

  const maxCount = Math.max(...items.map((item) => item.count), 1);
  const rowHeight = 52;
  const labelWidth = 268;
  const trackWidth = 250;
  const rightPadding = 94;
  const svgWidth = labelWidth + trackWidth + rightPadding;
  const svgHeight = items.length * rowHeight + 12;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full h-auto min-w-[460px]"
        role="img"
        aria-label={`Class error breakdown across ${totalErrors} total errors`}
      >
        {items.map((item, idx) => {
          const y = idx * rowHeight + 8;
          const barW = Math.max(12, Math.round((item.count / maxCount) * trackWidth));
          const fill = BAR_COLORS[item.type] ?? "#6D5DF6";
          const displayLabel = item.label.charAt(0).toUpperCase() + item.label.slice(1);
          const accessibleLabel = `${displayLabel}: ${item.percentage}% (${item.count} errors)`;

          return (
            <g key={item.type} role="listitem" aria-label={accessibleLabel}>
              <title>{accessibleLabel}</title>
              <text
                x={0}
                y={y + 20}
                fill="#231F2E"
                fontSize="14.5"
                fontWeight="700"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {displayLabel}
              </text>
              <text
                x={0}
                y={y + 37}
                fill="#5E586E"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {item.type.replaceAll("_", " ")}
              </text>

              <rect
                x={labelWidth}
                y={y + 9}
                width={trackWidth}
                height={26}
                rx={13}
                fill="#F4EDE0"
                stroke="#2A2536"
                strokeWidth="2"
              />
              <rect
                x={labelWidth}
                y={y + 9}
                width={barW}
                height={26}
                rx={13}
                fill={fill}
                stroke="#2A2536"
                strokeWidth="2"
              />

              <text
                x={labelWidth + trackWidth + 14}
                y={y + 22}
                fill="#231F2E"
                fontSize="15"
                fontWeight="700"
                fontFamily="Fredoka, system-ui, sans-serif"
              >
                {item.percentage}%
              </text>
              <text
                x={labelWidth + trackWidth + 14}
                y={y + 37}
                fill="#5E586E"
                fontSize="11"
                fontWeight="600"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {item.count} {item.count === 1 ? "error" : "errors"}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
