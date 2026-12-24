import { OUTLINE, getTone } from "./palette.js";
import type { ObjectArtProps } from "./types.js";

/** Bed (2x3, orientable): headboard + pillows at back (y=0), folded blanket facing front (y+). */
export function BedArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "blue");
  return (
    <svg viewBox="0 0 200 300" className={className} aria-hidden="true">
      {/* Headboard */}
      <rect
        x="10"
        y="8"
        width="180"
        height="26"
        rx="10"
        fill="#8D5B34"
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Bed frame */}
      <rect
        x="14"
        y="24"
        width="172"
        height="266"
        rx="18"
        fill="#B57845"
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Mattress sheet */}
      <rect
        x="24"
        y="34"
        width="152"
        height="242"
        rx="14"
        fill="#FAF9F6"
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Two pillows at top/back */}
      <rect
        x="34"
        y="46"
        width="60"
        height="46"
        rx="14"
        fill="#FFFFFF"
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <rect x="44" y="54" width="40" height="14" rx="7" fill="#E8EEF5" />
      <rect
        x="106"
        y="46"
        width="60"
        height="46"
        rx="14"
        fill="#FFFFFF"
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <rect x="116" y="54" width="40" height="14" rx="7" fill="#E8EEF5" />
      {/* Blanket body */}
      <rect
        x="24"
        y="112"
        width="152"
        height="164"
        rx="12"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      {/* Folded blanket cuff (facing top pillows, blanket drapes toward front) */}
      <rect
        x="24"
        y="110"
        width="152"
        height="34"
        rx="10"
        fill={tone.light}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      {/* Cozy stitched stripes */}
      <rect x="40" y="168" width="120" height="14" rx="7" fill={tone.dark} opacity="0.28" />
      <rect x="40" y="204" width="120" height="14" rx="7" fill={tone.dark} opacity="0.28" />
      {/* Front footboard lip */}
      <rect
        x="18"
        y="272"
        width="164"
        height="18"
        rx="8"
        fill="#8D5B34"
        stroke={OUTLINE}
        strokeWidth="5"
      />
    </svg>
  );
}

/** Sofa (3x1, orientable): backrest at top (y=0), 3 cushions facing front (y+). */
export function SofaArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "blue");
  return (
    <svg viewBox="0 0 300 100" className={className} aria-hidden="true">
      {/* Main base & arms */}
      <rect
        x="8"
        y="12"
        width="284"
        height="80"
        rx="18"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Backrest */}
      <rect
        x="20"
        y="12"
        width="260"
        height="28"
        rx="12"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      {/* Three cushions facing front */}
      <rect
        x="34"
        y="36"
        width="74"
        height="48"
        rx="11"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <rect
        x="113"
        y="36"
        width="74"
        height="48"
        rx="11"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <rect
        x="192"
        y="36"
        width="74"
        height="48"
        rx="11"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      {/* Highlight cushion sheen */}
      <rect x="44" y="64" width="54" height="10" rx="5" fill={tone.light} opacity="0.55" />
      <rect x="123" y="64" width="54" height="10" rx="5" fill={tone.light} opacity="0.55" />
      <rect x="202" y="64" width="54" height="10" rx="5" fill={tone.light} opacity="0.55" />
      {/* Left & right armrests */}
      <rect
        x="8"
        y="22"
        width="26"
        height="68"
        rx="11"
        fill={tone.light}
        stroke={OUTLINE}
        strokeWidth="5"
      />
      <rect
        x="266"
        y="22"
        width="26"
        height="68"
        rx="11"
        fill={tone.light}
        stroke={OUTLINE}
        strokeWidth="5"
      />
    </svg>
  );
}

/** Armchair (1x1, orientable): thick backrest at top (y=0), seat open to front (y+). */
export function ArmchairArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "red");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <rect
        x="8"
        y="10"
        width="84"
        height="82"
        rx="18"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Backrest cushion */}
      <rect
        x="16"
        y="12"
        width="68"
        height="24"
        rx="10"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Seat */}
      <rect
        x="24"
        y="34"
        width="52"
        height="50"
        rx="11"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <rect x="31" y="64" width="38" height="12" rx="6" fill={tone.light} opacity="0.6" />
      {/* Armrests */}
      <rect
        x="8"
        y="24"
        width="18"
        height="62"
        rx="8"
        fill={tone.light}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <rect
        x="74"
        y="24"
        width="18"
        height="62"
        rx="8"
        fill={tone.light}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
    </svg>
  );
}

/** Chair (1x1, orientable): slim backrest bar at top (y=0), cushion facing front (y+). */
export function ChairArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Seat */}
      <rect
        x="18"
        y="26"
        width="64"
        height="60"
        rx="14"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Seat highlight */}
      <rect x="28" y="42" width="44" height="32" rx="9" fill={tone.light} opacity="0.55" />
      {/* Rounded backrest at top */}
      <rect
        x="14"
        y="12"
        width="72"
        height="22"
        rx="10"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      <rect x="26" y="18" width="48" height="6" rx="3" fill={tone.light} opacity="0.4" />
    </svg>
  );
}

/** Table (2x2, non-orientable): rounded wood tabletop with inner bevel + subtle grain. */
export function TableArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      {/* Subtle rim */}
      <rect
        x="12"
        y="12"
        width="176"
        height="176"
        rx="24"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Tabletop surface */}
      <rect
        x="22"
        y="22"
        width="156"
        height="156"
        rx="16"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Plank lines */}
      <line x1="22" y1="74" x2="178" y2="74" stroke={tone.dark} strokeWidth="3.5" opacity="0.3" />
      <line x1="22" y1="126" x2="178" y2="126" stroke={tone.dark} strokeWidth="3.5" opacity="0.3" />
      {/* Center sheen */}
      <rect x="74" y="74" width="52" height="52" rx="14" fill={tone.light} opacity="0.38" />
    </svg>
  );
}

/** Wardrobe (2x1, orientable): solid back (y=0), double-door handles facing front (y+). */
export function WardrobeArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
      <rect
        x="10"
        y="14"
        width="180"
        height="68"
        rx="12"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Top molding strip */}
      <rect x="18" y="22" width="164" height="44" rx="7" fill={tone.light} opacity="0.35" />
      {/* Front door panel overhang (orientation cue on bottom edge) */}
      <rect
        x="12"
        y="74"
        width="86"
        height="14"
        rx="5"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="4"
      />
      <rect
        x="102"
        y="74"
        width="86"
        height="14"
        rx="5"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Center seam + brass knobs */}
      <line x1="100" y1="16" x2="100" y2="88" stroke={OUTLINE} strokeWidth="4" />
      <circle cx="84" cy="90" r="6" fill="#FFC83D" stroke={OUTLINE} strokeWidth="3.5" />
      <circle cx="116" cy="90" r="6" fill="#FFC83D" stroke={OUTLINE} strokeWidth="3.5" />
    </svg>
  );
}

/** Rug (3x2, non-orientable): soft woven carpet with geometric border and short-side tassels. */
export function RugArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "red");
  return (
    <svg viewBox="0 0 300 200" className={className} aria-hidden="true">
      {/* Fringe tassels left & right */}
      {[34, 62, 90, 118, 146, 170].map((y) => (
        <g key={y}>
          <rect
            x="6"
            y={y - 4}
            width="16"
            height="8"
            rx="4"
            fill={tone.accent}
            stroke={OUTLINE}
            strokeWidth="3"
          />
          <rect
            x="278"
            y={y - 4}
            width="16"
            height="8"
            rx="4"
            fill={tone.accent}
            stroke={OUTLINE}
            strokeWidth="3"
          />
        </g>
      ))}
      <rect
        x="18"
        y="14"
        width="264"
        height="172"
        rx="18"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      <rect
        x="36"
        y="32"
        width="228"
        height="136"
        rx="12"
        fill="none"
        stroke={tone.light}
        strokeWidth="10"
        strokeDasharray="18 10"
      />
      <polygon
        points="150,52 214,100 150,148 86,100"
        fill={tone.light}
        opacity="0.55"
        stroke={tone.dark}
        strokeWidth="4"
      />
      <circle cx="150" cy="100" r="18" fill={tone.accent} stroke={tone.dark} strokeWidth="4" />
    </svg>
  );
}

/** TV (2x1, orientable): mounting back bar at top (y=0), bright glossy screen facing front (y+). */
export function TvArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "black");
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
      {/* Rear stand base */}
      <rect
        x="52"
        y="18"
        width="96"
        height="34"
        rx="10"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="5"
      />
      {/* Slim curved screen housing */}
      <rect
        x="12"
        y="46"
        width="176"
        height="34"
        rx="10"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Glowing blue screen strip facing front */}
      <rect
        x="22"
        y="66"
        width="156"
        height="14"
        rx="6"
        fill="#60A5FA"
        stroke={OUTLINE}
        strokeWidth="4"
      />
      {/* Screen reflection */}
      <rect x="36" y="70" width="44" height="5" rx="2.5" fill="#DBEAFE" />
      <circle cx="170" cy="57" r="4" fill="#34D399" />
    </svg>
  );
}
