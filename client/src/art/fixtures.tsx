import { OUTLINE } from "./palette.js";
import type { FixtureArtProps } from "./types.js";

/** Door fixture: wall threshold opening + architectural swing arc pointing into the room. */
export function DoorFixtureArt({ w, h, className }: FixtureArtProps) {
  const vw = w * 100;
  const vh = h * 100;
  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} className={className} aria-hidden="true">
      {/* Threshold bar */}
      <rect
        x="4"
        y={vh - 28}
        width={vw - 8}
        height="22"
        rx="6"
        fill="#A16207"
        stroke={OUTLINE}
        strokeWidth="5"
      />
      {/* Door swing arc inside room */}
      <path
        d={`M 16 ${vh - 28} A ${vw - 32} ${vh - 30} 0 0 1 ${vw - 16} 18`}
        fill="#FEF3C7"
        fillOpacity="0.45"
        stroke="#A16207"
        strokeWidth="4"
        strokeDasharray="10 7"
      />
      {/* Open door leaf */}
      <line
        x1={vw - 16}
        y1={vh - 24}
        x2={vw - 16}
        y2="14"
        stroke="#78350F"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <line
        x1={vw - 16}
        y1={vh - 24}
        x2={vw - 16}
        y2="14"
        stroke="#D97706"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Label pill */}
      <rect x={vw / 2 - 36} y={vh / 2 - 14} width="72" height="28" rx="10" fill="#78350F" />
      <text
        x={vw / 2}
        y={vh / 2 + 6}
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="18"
        fontWeight="700"
        fontFamily="Fredoka, system-ui, sans-serif"
      >
        DOOR
      </text>
    </svg>
  );
}

/** Window fixture: bright sky-blue panes with white frame mullions and soft daylight glow. */
export function WindowFixtureArt({ w, h, className }: FixtureArtProps) {
  const vw = w * 100;
  const vh = h * 100;
  const panes = Math.max(2, w);
  const paneW = (vw - 24 - (panes - 1) * 8) / panes;
  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} className={className} aria-hidden="true">
      {/* Soft sunlight spill onto floor */}
      <rect x="8" y={vh - 18} width={vw - 16} height="18" rx="4" fill="#BAE6FD" opacity="0.55" />
      {/* Window frame */}
      <rect
        x="4"
        y="8"
        width={vw - 8}
        height="58"
        rx="12"
        fill="#FFFFFF"
        stroke={OUTLINE}
        strokeWidth="5"
      />
      {/* Sky panes */}
      {Array.from({ length: panes }, (_, i) => {
        const px = 12 + i * (paneW + 8);
        return (
          <g key={i}>
            <rect
              x={px}
              y="18"
              width={paneW}
              height="38"
              rx="6"
              fill="#7DD3FC"
              stroke={OUTLINE}
              strokeWidth="3.5"
            />
            <line
              x1={px + 10}
              y1="26"
              x2={px + paneW * 0.45}
              y2="46"
              stroke="#E0F2FE"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        );
      })}
      {/* Tiny label pill */}
      <text
        x={vw / 2}
        y={vh - 8}
        textAnchor="middle"
        fill="#0369A1"
        fontSize="16"
        fontWeight="700"
        fontFamily="Fredoka, system-ui, sans-serif"
      >
        WINDOW
      </text>
    </svg>
  );
}

/** Rug fixture: flat cozy woven anchor rug (non-blocking — items can sit on top of it). */
export function RugFixtureArt({ w, h, className }: FixtureArtProps) {
  const vw = w * 100;
  const vh = h * 100;
  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} className={className} aria-hidden="true">
      <rect
        x="10"
        y="10"
        width={vw - 20}
        height={vh - 20}
        rx="22"
        fill="#FDE68A"
        fillOpacity="0.8"
        stroke="#D97706"
        strokeWidth="6"
        strokeDasharray="16 10"
      />
      <rect
        x="26"
        y="26"
        width={vw - 52}
        height={vh - 52}
        rx="14"
        fill="#FEF3C7"
        fillOpacity="0.9"
        stroke="#F59E0B"
        strokeWidth="4"
      />
      <polygon
        points={`${vw / 2},40 ${vw - 52},${vh / 2} ${vw / 2},${vh - 40} 52,${vh / 2}`}
        fill="#FCD34D"
        fillOpacity="0.45"
      />
      <text
        x={vw / 2}
        y={vh / 2 + 7}
        textAnchor="middle"
        fill="#92400E"
        fontSize="20"
        fontWeight="700"
        fontFamily="Fredoka, system-ui, sans-serif"
        opacity="0.7"
      >
        RUG
      </text>
    </svg>
  );
}

/** Wall shelf fixture: timber ledge with tiny books and mini plant. */
export function WallShelfFixtureArt({ w, h, className }: FixtureArtProps) {
  const vw = w * 100;
  const vh = h * 100;
  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} className={className} aria-hidden="true">
      <rect
        x="6"
        y="14"
        width={vw - 12}
        height={vh - 28}
        rx="12"
        fill="#B57845"
        stroke={OUTLINE}
        strokeWidth="5"
      />
      <rect
        x="20"
        y="24"
        width="24"
        height={vh - 48}
        rx="5"
        fill="#EF5350"
        stroke={OUTLINE}
        strokeWidth="3"
      />
      <rect
        x="48"
        y="22"
        width="20"
        height={vh - 44}
        rx="5"
        fill="#3B82F6"
        stroke={OUTLINE}
        strokeWidth="3"
      />
      <circle cx={vw - 38} cy={vh / 2} r="18" fill="#22C55E" stroke={OUTLINE} strokeWidth="3.5" />
    </svg>
  );
}

/** Board fixture: green classroom chalkboard with wood trim & chalk tray. */
export function BoardFixtureArt({ w, h, className }: FixtureArtProps) {
  const vw = w * 100;
  const vh = h * 100;
  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} className={className} aria-hidden="true">
      <rect
        x="6"
        y="12"
        width={vw - 12}
        height={vh - 26}
        rx="10"
        fill="#92400E"
        stroke={OUTLINE}
        strokeWidth="5"
      />
      <rect
        x="18"
        y="22"
        width={vw - 36}
        height={vh - 46}
        rx="6"
        fill="#166534"
        stroke="#0F3D22"
        strokeWidth="3"
      />
      <line
        x1="36"
        y1="42"
        x2={vw * 0.48}
        y2="42"
        stroke="#DCFCE7"
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.85"
      />
      <line
        x1="36"
        y1="58"
        x2={vw * 0.34}
        y2="58"
        stroke="#FDE68A"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.8"
      />
      {/* Chalk tray */}
      <rect
        x={vw * 0.2}
        y={vh - 20}
        width={vw * 0.6}
        height="14"
        rx="5"
        fill="#B45309"
        stroke={OUTLINE}
        strokeWidth="4"
      />
      <rect x={vw * 0.28} y={vh - 16} width="22" height="6" rx="3" fill="#FFFFFF" />
      <text
        x={vw - 58}
        y={vh / 2 + 6}
        textAnchor="middle"
        fill="#DCFCE7"
        fontSize="16"
        fontWeight="700"
        fontFamily="Fredoka, system-ui, sans-serif"
        opacity="0.85"
      >
        BOARD
      </text>
    </svg>
  );
}
