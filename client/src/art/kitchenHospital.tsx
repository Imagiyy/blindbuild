import { OUTLINE, getTone } from "./palette.js";
import type { ObjectArtProps } from "./types.js";

/** Fridge (1x1, orientable): solid back (y=0), front door bevel + metallic handle at bottom (y+). */
export function FridgeArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "white");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <rect
        x="12"
        y="10"
        width="76"
        height="76"
        rx="16"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Top sheen */}
      <rect x="24" y="20" width="52" height="20" rx="8" fill={tone.light} opacity="0.85" />
      {/* Rear hinge dots */}
      <circle cx="24" cy="18" r="4" fill={tone.dark} />
      <circle cx="76" cy="18" r="4" fill={tone.dark} />
      {/* Front curved door edge (orientation cue y+) */}
      <rect
        x="14"
        y="72"
        width="72"
        height="16"
        rx="7"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      {/* Door handle */}
      <rect
        x="58"
        y="80"
        width="20"
        height="10"
        rx="5"
        fill="#CBD5E1"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Stove (2x1, orientable): back splash panel (y=0), 4 burners + oven handle on front (y+). */
export function StoveArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "white");
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
      <rect
        x="10"
        y="12"
        width="180"
        height="76"
        rx="12"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Back control guard */}
      <rect x="16" y="14" width="168" height="12" rx="5" fill={tone.dark} opacity="0.65" />
      {/* Four burners */}
      <circle cx="56" cy="40" r="14" fill="#3F3D4D" stroke={OUTLINE} strokeWidth="3.5" />
      <circle cx="56" cy="40" r="6" fill="#EF5350" />
      <circle cx="144" cy="40" r="14" fill="#3F3D4D" stroke={OUTLINE} strokeWidth="3.5" />
      <circle cx="144" cy="40" r="6" fill="#94A3B8" />
      <circle cx="56" cy="68" r="12" fill="#3F3D4D" stroke={OUTLINE} strokeWidth="3.5" />
      <circle cx="56" cy="68" r="5" fill="#94A3B8" />
      <circle cx="144" cy="68" r="12" fill="#3F3D4D" stroke={OUTLINE} strokeWidth="3.5" />
      <circle cx="144" cy="68" r="5" fill="#EF5350" />
      {/* Front oven door handle (y+) */}
      <rect
        x="48"
        y="83"
        width="104"
        height="10"
        rx="5"
        fill="#CBD5E1"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Sink (2x1, orientable): faucet deck at top (y=0), double basins + drain facing front (y+). */
export function SinkArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "white");
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
      <rect
        x="10"
        y="12"
        width="180"
        height="76"
        rx="12"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Left & right water basins */}
      <rect
        x="24"
        y="28"
        width="70"
        height="50"
        rx="10"
        fill="#93C5FD"
        stroke={OUTLINE}
        strokeWidth="4"
      />
      <rect
        x="106"
        y="28"
        width="70"
        height="50"
        rx="10"
        fill="#BFDBFE"
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Drains */}
      <circle cx="59" cy="54" r="7" fill="#475569" stroke={OUTLINE} strokeWidth="2.5" />
      <circle cx="141" cy="54" r="7" fill="#475569" stroke={OUTLINE} strokeWidth="2.5" />
      {/* Faucet base mounted at back wall (y=0), spout pointing toward front (y+) */}
      <rect
        x="86"
        y="14"
        width="28"
        height="14"
        rx="5"
        fill="#94A3B8"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="94"
        y="20"
        width="12"
        height="24"
        rx="6"
        fill="#CBD5E1"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Reception desk (3x1, orientable): back workspace (y=0), curved counter lip + brass bell facing front (y+). */
export function ReceptionDeskArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 300 100" className={className} aria-hidden="true">
      <rect
        x="10"
        y="12"
        width="280"
        height="76"
        rx="20"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Raised front counter lip on y+ */}
      <rect
        x="14"
        y="52"
        width="272"
        height="34"
        rx="14"
        fill={tone.light}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      {/* Brass service bell */}
      <circle cx="236" cy="68" r="11" fill="#FFC83D" stroke={OUTLINE} strokeWidth="3.5" />
      <circle cx="236" cy="68" r="3.5" fill={OUTLINE} />
      {/* Guestbook */}
      <rect
        x="46"
        y="58"
        width="44"
        height="22"
        rx="4"
        fill="#FFFFFF"
        stroke={OUTLINE}
        strokeWidth="3"
      />
      <line x1="68" y1="58" x2="68" y2="80" stroke="#CBD5E1" strokeWidth="2.5" />
      {/* Welcome mat accent */}
      <rect x="116" y="64" width="68" height="10" rx="5" fill={tone.dark} opacity="0.45" />
    </svg>
  );
}

/** Suitcase (1x1, orientable): luggage shell, molded ribs, handle facing front (y+). */
export function SuitcaseArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "red");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Main hard shell */}
      <rect
        x="16"
        y="14"
        width="68"
        height="68"
        rx="14"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Rib lines */}
      <line
        x1="34"
        y1="24"
        x2="34"
        y2="72"
        stroke={tone.dark}
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.55"
      />
      <line
        x1="50"
        y1="24"
        x2="50"
        y2="72"
        stroke={tone.dark}
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.55"
      />
      <line
        x1="66"
        y1="24"
        x2="66"
        y2="72"
        stroke={tone.dark}
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.55"
      />
      {/* Travel sticker */}
      <rect
        x="52"
        y="34"
        width="20"
        height="14"
        rx="4"
        fill="#FFC83D"
        stroke={OUTLINE}
        strokeWidth="2.5"
      />
      {/* Front pull handle (orientation cue y+) */}
      <path
        d="M36 82 L36 91 L64 91 L64 82"
        fill="none"
        stroke={OUTLINE}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Hospital bed (2x3, orientable): headboard + pillow at back (y=0), side rails, medical cross blanket (y+). */
export function HospitalBedArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "blue");
  return (
    <svg viewBox="0 0 200 300" className={className} aria-hidden="true">
      {/* Wheels peeking at corners */}
      <circle cx="22" cy="36" r="10" fill="#475569" stroke={OUTLINE} strokeWidth="4" />
      <circle cx="178" cy="36" r="10" fill="#475569" stroke={OUTLINE} strokeWidth="4" />
      <circle cx="22" cy="264" r="10" fill="#475569" stroke={OUTLINE} strokeWidth="4" />
      <circle cx="178" cy="264" r="10" fill="#475569" stroke={OUTLINE} strokeWidth="4" />
      {/* Steel bed frame */}
      <rect
        x="18"
        y="14"
        width="164"
        height="272"
        rx="18"
        fill="#CBD5E1"
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Headboard */}
      <rect
        x="18"
        y="12"
        width="164"
        height="22"
        rx="10"
        fill="#64748B"
        stroke={OUTLINE}
        strokeWidth="5"
      />
      {/* Side safety rails */}
      <rect
        x="10"
        y="70"
        width="12"
        height="128"
        rx="6"
        fill="#E2E8F0"
        stroke={OUTLINE}
        strokeWidth="4"
      />
      <rect
        x="178"
        y="70"
        width="12"
        height="128"
        rx="6"
        fill="#E2E8F0"
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Crisp sheet */}
      <rect
        x="30"
        y="42"
        width="140"
        height="232"
        rx="12"
        fill="#FFFFFF"
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Single wide pillow */}
      <rect
        x="42"
        y="52"
        width="116"
        height="48"
        rx="14"
        fill="#F1F5F9"
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      {/* Clinical blanket */}
      <rect
        x="30"
        y="122"
        width="140"
        height="152"
        rx="10"
        fill={tone.light}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <rect
        x="30"
        y="120"
        width="140"
        height="28"
        rx="8"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Medical cross badge */}
      <rect x="88" y="176" width="24" height="58" rx="6" fill="#FFFFFF" />
      <rect x="71" y="193" width="58" height="24" rx="6" fill="#FFFFFF" />
      <rect x="93" y="182" width="14" height="46" rx="4" fill="#EF5350" />
      <rect x="77" y="198" width="46" height="14" rx="4" fill="#EF5350" />
      {/* Footboard */}
      <rect
        x="22"
        y="268"
        width="156"
        height="18"
        rx="8"
        fill="#64748B"
        stroke={OUTLINE}
        strokeWidth="5"
      />
    </svg>
  );
}

/** IV stand (1x1, non-orientable): 5-spoke rolling base, steel pole, hanging blue saline bag. */
export function IvStandArt({ className }: ObjectArtProps) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* 5-star caster legs */}
      {[0, 72, 144, 216, 288].map((deg) => (
        <g key={deg} transform={`translate(50 50) rotate(${deg})`}>
          <rect
            x="-5"
            y="0"
            width="10"
            height="36"
            rx="5"
            fill="#94A3B8"
            stroke={OUTLINE}
            strokeWidth="4"
          />
          <circle cx="0" cy="36" r="5" fill="#334155" />
        </g>
      ))}
      {/* Saline bag offset top */}
      <rect
        x="52"
        y="16"
        width="24"
        height="34"
        rx="8"
        fill="#93C5FD"
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <rect x="57" y="28" width="14" height="16" rx="4" fill="#3B82F6" opacity="0.7" />
      {/* Center steel pole */}
      <circle cx="50" cy="50" r="13" fill="#E2E8F0" stroke={OUTLINE} strokeWidth="5" />
      <circle cx="50" cy="50" r="5" fill="#475569" />
    </svg>
  );
}
