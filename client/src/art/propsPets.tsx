import { OUTLINE, getTone } from "./palette.js";
import type { ObjectArtProps } from "./types.js";

/** Lamp (1x1, non-orientable): bright round shade, soft inner halo, top finial. */
export function LampArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "yellow");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Subtle outer halo */}
      <circle cx="50" cy="50" r="40" fill={tone.light} opacity="0.45" />
      {/* Lampshade */}
      <circle cx="50" cy="50" r="32" fill={tone.base} stroke={OUTLINE} strokeWidth="6" />
      {/* Highlight crescent */}
      <path
        d="M28 42 A24 24 0 0 1 68 30"
        fill="none"
        stroke={tone.light}
        strokeWidth="7"
        strokeLinecap="round"
        opacity="0.75"
      />
      {/* Warm inner bulb ring */}
      <circle cx="50" cy="50" r="13" fill="#FFF7D6" stroke={OUTLINE} strokeWidth="4" />
      {/* Top finial knob */}
      <circle cx="50" cy="50" r="5" fill={tone.dark} />
    </svg>
  );
}

/** Plant (1x1, non-orientable): terracotta pot + layered leafy crown. */
export function PlantArt({ className }: ObjectArtProps) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Outer terracotta pot rim */}
      <circle cx="50" cy="50" r="34" fill="#D97742" stroke={OUTLINE} strokeWidth="6" />
      <circle cx="50" cy="50" r="26" fill="#6D4C41" />
      {/* Lush layered leaves */}
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="50"
          cy="26"
          rx="12"
          ry="21"
          fill={deg % 144 === 0 ? "#22C55E" : "#16A34A"}
          stroke={OUTLINE}
          strokeWidth="4.5"
          transform={`rotate(${deg} 50 50)`}
        />
      ))}
      <circle cx="50" cy="50" r="10" fill="#86EFAC" stroke={OUTLINE} strokeWidth="4" />
    </svg>
  );
}

/** Clock (1x1, non-orientable): chunky dial rim, clean ticks, bold hands. */
export function ClockArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "white");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="36" fill={tone.base} stroke={OUTLINE} strokeWidth="6" />
      <circle cx="50" cy="50" r="28" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="3.5" />
      {/* Hour ticks */}
      <line
        x1="50"
        y1="26"
        x2="50"
        y2="31"
        stroke={OUTLINE}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <line
        x1="50"
        y1="69"
        x2="50"
        y2="74"
        stroke={OUTLINE}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <line
        x1="26"
        y1="50"
        x2="31"
        y2="50"
        stroke={OUTLINE}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <line
        x1="69"
        y1="50"
        x2="74"
        y2="50"
        stroke={OUTLINE}
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Hands */}
      <line
        x1="50"
        y1="50"
        x2="50"
        y2="35"
        stroke={OUTLINE}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <line
        x1="50"
        y1="50"
        x2="64"
        y2="56"
        stroke="#EF5350"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="50" cy="50" r="5" fill={OUTLINE} />
    </svg>
  );
}

/** Cat (1x1, orientable): cozy kitty body with tail behind (y=0), pointy ears & face pointing front (y+). */
export function CatArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "yellow");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Tail curling behind */}
      <path
        d="M50 22 Q74 8 80 28"
        fill="none"
        stroke={OUTLINE}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M50 22 Q74 8 80 28"
        fill="none"
        stroke={tone.base}
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Body */}
      <ellipse
        cx="50"
        cy="42"
        rx="26"
        ry="24"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="5.5"
      />
      {/* Head facing front (y+) */}
      <polygon
        points="28,60 24,42 40,52"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <polygon
        points="72,60 76,42 60,52"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="64" r="22" fill={tone.light} stroke={OUTLINE} strokeWidth="5.5" />
      {/* Eyes + pink nose */}
      <circle cx="42" cy="65" r="3.8" fill={OUTLINE} />
      <circle cx="58" cy="65" r="3.8" fill={OUTLINE} />
      <polygon points="46,72 54,72 50,77" fill="#F472B6" />
      {/* Whiskers */}
      <line
        x1="22"
        y1="69"
        x2="36"
        y2="71"
        stroke={OUTLINE}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <line
        x1="64"
        y1="71"
        x2="78"
        y2="69"
        stroke={OUTLINE}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Dog (1x1, orientable): wagging tail behind (y=0), floppy ears & snout pointing front (y+). */
export function DogArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Tail at top/back */}
      <line
        x1="50"
        y1="22"
        x2="36"
        y2="10"
        stroke={OUTLINE}
        strokeWidth="11"
        strokeLinecap="round"
      />
      <line
        x1="50"
        y1="22"
        x2="36"
        y2="10"
        stroke={tone.base}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      {/* Body */}
      <ellipse
        cx="50"
        cy="40"
        rx="26"
        ry="23"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="5.5"
      />
      {/* Floppy ears */}
      <ellipse
        cx="26"
        cy="62"
        rx="10"
        ry="18"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      <ellipse
        cx="74"
        cy="62"
        rx="10"
        ry="18"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="4.5"
      />
      {/* Head & snout facing front (y+) */}
      <circle cx="50" cy="62" r="22" fill={tone.light} stroke={OUTLINE} strokeWidth="5.5" />
      <ellipse
        cx="50"
        cy="76"
        rx="12"
        ry="9"
        fill={tone.accent}
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <circle cx="42" cy="58" r="3.8" fill={OUTLINE} />
      <circle cx="58" cy="58" r="3.8" fill={OUTLINE} />
      <circle cx="50" cy="75" r="4.5" fill={OUTLINE} />
      {/* Happy tongue */}
      <path d="M46 82 Q50 92 54 82" fill="#FB7185" stroke={OUTLINE} strokeWidth="2.5" />
    </svg>
  );
}

/** Ball (1x1, non-orientable): sporty round ball with curved seams and sheen. */
export function BallArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "red");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="34" fill={tone.base} stroke={OUTLINE} strokeWidth="6" />
      {/* Bold curved panel stripe */}
      <path
        d="M22 36 Q50 54 78 36"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="8"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M22 66 Q50 48 78 66"
        fill="none"
        stroke={tone.dark}
        strokeWidth="6"
        strokeLinecap="round"
        opacity="0.45"
      />
      {/* Shine */}
      <ellipse
        cx="38"
        cy="30"
        rx="10"
        ry="6"
        fill="#FFFFFF"
        opacity="0.65"
        transform="rotate(-20 38 30)"
      />
    </svg>
  );
}

/** Guitar (1x2, orientable): acoustic body at top/back (y=0), neck & headstock pointing front (y+). */
export function GuitarArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 100 200" className={className} aria-hidden="true">
      {/* Lower bout */}
      <circle cx="50" cy="48" r="36" fill={tone.base} stroke={OUTLINE} strokeWidth="6" />
      {/* Upper bout */}
      <circle cx="50" cy="92" r="26" fill={tone.base} stroke={OUTLINE} strokeWidth="6" />
      {/* Mask seam between bouts */}
      <rect x="28" y="64" width="44" height="32" fill={tone.base} />
      {/* Sound hole */}
      <circle cx="50" cy="70" r="14" fill="#3F2E21" stroke="#F0D5B8" strokeWidth="4" />
      {/* Bridge */}
      <rect x="34" y="34" width="32" height="9" rx="4" fill="#3F2E21" />
      {/* Fretboard neck pointing down/front */}
      <rect
        x="42"
        y="84"
        width="16"
        height="86"
        rx="4"
        fill="#4B3621"
        stroke={OUTLINE}
        strokeWidth="5"
      />
      {/* Headstock */}
      <rect
        x="38"
        y="164"
        width="24"
        height="28"
        rx="6"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="5"
      />
      {/* Strings */}
      <line x1="47" y1="43" x2="47" y2="170" stroke="#F8FAFC" strokeWidth="2" opacity="0.85" />
      <line x1="53" y1="43" x2="53" y2="170" stroke="#F8FAFC" strokeWidth="2" opacity="0.85" />
    </svg>
  );
}

/** Cup (1x1, non-orientable): cozy ceramic mug with warm coffee inside + side handle. */
export function CupArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "red");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Side handle */}
      <path
        d="M72 40 H86 A10 10 0 0 1 86 60 H72"
        fill="none"
        stroke={tone.base}
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M72 40 H86 A10 10 0 0 1 86 60 H72"
        fill="none"
        stroke={OUTLINE}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Outer mug rim */}
      <circle cx="46" cy="50" r="30" fill={tone.base} stroke={OUTLINE} strokeWidth="6" />
      {/* Warm drink */}
      <circle cx="46" cy="50" r="20" fill="#6D4C41" stroke={OUTLINE} strokeWidth="3" />
      {/* Latte swirl */}
      <path
        d="M36 46 Q46 38 54 48"
        fill="none"
        stroke="#F0D5B8"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
