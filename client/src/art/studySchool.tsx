import { OUTLINE, getTone } from "./palette.js";
import type { ObjectArtProps } from "./types.js";

/** Desk (2x1, orientable): back cable strip at top (y=0), front lip + drawer pulls at bottom (y+). */
export function DeskArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
      <rect
        x="8"
        y="12"
        width="184"
        height="76"
        rx="14"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Subtle desk pad */}
      <rect x="64" y="26" width="72" height="48" rx="8" fill={tone.light} opacity="0.55" />
      {/* Back rail */}
      <rect x="18" y="16" width="164" height="10" rx="5" fill={tone.dark} opacity="0.45" />
      {/* Front drawers indicator on y+ edge */}
      <rect
        x="18"
        y="78"
        width="44"
        height="10"
        rx="4"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="138"
        y="78"
        width="44"
        height="10"
        rx="4"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Bookshelf (2x1, orientable): solid back panel at top (y=0), colorful book spines facing front (y+). */
export function BookshelfArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
      {/* Frame */}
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
      {/* Top solid back board */}
      <rect x="18" y="20" width="164" height="22" rx="6" fill={tone.dark} opacity="0.55" />
      {/* Exposed colorful book tops/spines facing front */}
      <rect
        x="20"
        y="54"
        width="22"
        height="30"
        rx="4"
        fill="#EF5350"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="44"
        y="48"
        width="18"
        height="36"
        rx="4"
        fill="#3B82F6"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="64"
        y="58"
        width="24"
        height="26"
        rx="4"
        fill="#FACC15"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="94"
        y="50"
        width="20"
        height="34"
        rx="4"
        fill="#34A853"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="116"
        y="56"
        width="26"
        height="28"
        rx="4"
        fill="#8B5CF6"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="144"
        y="48"
        width="18"
        height="36"
        rx="4"
        fill="#FB923C"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="164"
        y="56"
        width="16"
        height="28"
        rx="4"
        fill="#F4F5F7"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Teacher's desk (3x1, orientable): wide modesty panel at top (y=0), front mat + drawers + apple (y+). */
export function TeacherDeskArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 300 100" className={className} aria-hidden="true">
      <rect
        x="8"
        y="12"
        width="284"
        height="76"
        rx="14"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Modesty panel along back edge */}
      <rect x="18" y="16" width="264" height="12" rx="6" fill={tone.dark} opacity="0.5" />
      {/* Desk blotter */}
      <rect
        x="104"
        y="34"
        width="92"
        height="42"
        rx="8"
        fill="#1E3A5F"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      {/* Open notebook */}
      <rect
        x="116"
        y="42"
        width="38"
        height="26"
        rx="4"
        fill="#FFFFFF"
        stroke={OUTLINE}
        strokeWidth="2.5"
      />
      <line x1="135" y1="42" x2="135" y2="68" stroke="#CBD5E1" strokeWidth="2.5" />
      {/* Red apple on side */}
      <circle cx="242" cy="48" r="12" fill="#EF5350" stroke={OUTLINE} strokeWidth="3.5" />
      <path
        d="M242 36 Q248 28 254 32"
        stroke="#15803D"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      {/* Front drawers on y+ edge */}
      <rect
        x="20"
        y="78"
        width="60"
        height="10"
        rx="4"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      <rect
        x="220"
        y="78"
        width="60"
        height="10"
        rx="4"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Student desk (2x1, orientable): pencil groove at top (y=0), front seat notch/edge at bottom (y+). */
export function StudentDeskArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "blue");
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
      <rect
        x="12"
        y="14"
        width="176"
        height="70"
        rx="12"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Metal rim accent */}
      <rect x="22" y="24" width="156" height="48" rx="8" fill={tone.light} opacity="0.45" />
      {/* Pencil tray groove at top/back */}
      <rect x="52" y="24" width="96" height="10" rx="5" fill={tone.dark} opacity="0.6" />
      {/* Front tray lip pointing y+ */}
      <rect
        x="44"
        y="74"
        width="112"
        height="12"
        rx="6"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Whiteboard (3x1, orientable): rail at back (y=0), dry-erase board + colorful markers facing front (y+). */
export function WhiteboardArt({ className }: ObjectArtProps) {
  return (
    <svg viewBox="0 0 300 100" className={className} aria-hidden="true">
      {/* Frame */}
      <rect
        x="10"
        y="16"
        width="280"
        height="58"
        rx="10"
        fill="#CBD5E1"
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* White dry-erase surface */}
      <rect x="22" y="26" width="256" height="38" rx="6" fill="#FFFFFF" />
      {/* Little sketch lines */}
      <line
        x1="40"
        y1="38"
        x2="112"
        y2="38"
        stroke="#3B82F6"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <line
        x1="40"
        y1="52"
        x2="88"
        y2="52"
        stroke="#EF5350"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <line
        x1="150"
        y1="45"
        x2="246"
        y2="45"
        stroke="#34A853"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Marker tray along front edge (y+) */}
      <rect
        x="38"
        y="70"
        width="224"
        height="18"
        rx="7"
        fill="#94A3B8"
        stroke={OUTLINE}
        strokeWidth="5"
      />
      <rect
        x="64"
        y="74"
        width="28"
        height="10"
        rx="4"
        fill="#EF5350"
        stroke={OUTLINE}
        strokeWidth="2.5"
      />
      <rect
        x="100"
        y="74"
        width="28"
        height="10"
        rx="4"
        fill="#3B82F6"
        stroke={OUTLINE}
        strokeWidth="2.5"
      />
      <rect x="200" y="73" width="36" height="12" rx="4" fill="#23212E" />
    </svg>
  );
}

/** Laptop (1x1, orientable): screen hinge at back (y=0), keyboard & trackpad facing front (y+). */
export function LaptopArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "black");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Screen lid angled at top/back */}
      <rect
        x="14"
        y="10"
        width="72"
        height="22"
        rx="6"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="5"
      />
      <rect x="22" y="16" width="56" height="10" rx="3" fill="#60A5FA" />
      {/* Keyboard deck */}
      <rect
        x="10"
        y="30"
        width="80"
        height="58"
        rx="10"
        fill={tone.light}
        stroke={OUTLINE}
        strokeWidth="5.5"
      />
      {/* Keyboard area */}
      <rect x="18" y="38" width="64" height="28" rx="4" fill={tone.dark} />
      <line
        x1="22"
        y1="47"
        x2="78"
        y2="47"
        stroke={tone.accent}
        strokeWidth="3"
        strokeDasharray="6 4"
      />
      <line
        x1="22"
        y1="57"
        x2="78"
        y2="57"
        stroke={tone.accent}
        strokeWidth="3"
        strokeDasharray="6 4"
      />
      {/* Trackpad */}
      <rect
        x="38"
        y="71"
        width="24"
        height="12"
        rx="3"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="2.5"
      />
    </svg>
  );
}

/** Picture frame (1x1, orientable): chunky frame with sunny mountain painting upright facing front. */
export function PictureFrameArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "brown");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <rect
        x="12"
        y="14"
        width="76"
        height="72"
        rx="10"
        fill={tone.base}
        stroke={OUTLINE}
        strokeWidth="6"
      />
      {/* Sky */}
      <rect
        x="24"
        y="26"
        width="52"
        height="48"
        rx="5"
        fill="#93C5FD"
        stroke={OUTLINE}
        strokeWidth="3.5"
      />
      {/* Sun */}
      <circle cx="62" cy="40" r="8" fill="#FACC15" />
      {/* Mountains */}
      <polygon points="24,74 44,44 64,74" fill="#34A853" />
      <polygon points="46,74 62,52 76,74" fill="#15803D" />
      {/* Stand lip at front (y+) */}
      <rect
        x="24"
        y="80"
        width="52"
        height="8"
        rx="4"
        fill={tone.dark}
        stroke={OUTLINE}
        strokeWidth="3"
      />
    </svg>
  );
}

/** Bin (1x1, non-orientable): round top-down open wastebasket with dark ribbed interior. */
export function BinArt({ color, className }: ObjectArtProps) {
  const tone = getTone(color, "black");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="36" fill={tone.base} stroke={OUTLINE} strokeWidth="6" />
      <circle cx="50" cy="50" r="26" fill={tone.dark} stroke={OUTLINE} strokeWidth="3.5" />
      {/* Subtle rim highlight */}
      <path
        d="M28 32 A28 28 0 0 1 70 30"
        fill="none"
        stroke={tone.light}
        strokeWidth="4.5"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Tiny crumpled paper inside */}
      <polygon points="40,46 54,40 60,52 46,60" fill="#F4F5F7" stroke={OUTLINE} strokeWidth="2.5" />
    </svg>
  );
}
