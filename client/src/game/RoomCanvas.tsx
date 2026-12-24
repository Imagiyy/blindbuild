import type { Fixture, Placement, Scene, ScoreResult } from "@bb/shared";
import { useId, useMemo, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { FIXTURE_ART, OBJECT_ART } from "../art/index.js";
import { UI_STRINGS } from "../i18n.js";
import { computeOverlayDiff, getPlacementFootprint, type DiffStatus } from "./placementUtils.js";

export type RoomCanvasMode = "target" | "build" | "overlay" | "thumbnail" | "diff";

export interface RoomCanvasProps {
  grid: { cols: number; rows: number };
  fixtures: Fixture[];
  placements: Placement[];
  mode: RoomCanvasMode;
  theme?: Scene["theme"];
  /** Target placements for `overlay` and `diff` modes. */
  targetPlacements?: Placement[];
  score?: ScoreResult;
  selectedId?: string | null;
  ghostPlacement?: Placement | null;
  ghostValid?: boolean;
  ghostStackLabel?: string | null;
  onCellClick?: (x: number, y: number) => void;
  onItemPointerDown?: (e: ReactPointerEvent<SVGGElement>, placement: Placement) => void;
  onBoardPointerMove?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onBoardPointerUp?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  svgRef?: RefObject<SVGSVGElement>;
  className?: string;
  showLabels?: boolean;
}

const CELL = 100;

const FLOOR_PALETTES: Record<
  Scene["theme"],
  { base: string; stripe: string; border: string; wall: string }
> = {
  bedroom: { base: "#F6E7CB", stripe: "#EDD8B4", border: "#9C7A52", wall: "#D8C19C" },
  classroom: { base: "#F3EEDB", stripe: "#E6DEC3", border: "#7C6F5B", wall: "#C7D8D0" },
  kitchen: { base: "#FBF8F1", stripe: "#EDE9DE", border: "#6E6A60", wall: "#DDE7E5" },
  living_room: { base: "#F8EEE1", stripe: "#EEDFC9", border: "#8A6247", wall: "#DDD0BC" },
  hotel_lobby: { base: "#F7EFE4", stripe: "#EADFCE", border: "#7C5A3D", wall: "#E5D2BA" },
  hospital_ward: { base: "#EFF7F8", stripe: "#E0EFF1", border: "#4F7580", wall: "#CFE3E6" },
  office: { base: "#F0F1F5", stripe: "#E3E5EE", border: "#5A6072", wall: "#D3D8E6" },
};

const BADGE_STYLE: Record<DiffStatus, { fill: string; stroke: string; label: string }> = {
  exact: { fill: "#16A34A", stroke: "#FFFFFF", label: "✓" },
  close: { fill: "#D97706", stroke: "#FFFFFF", label: "~" },
  wrong: { fill: "#DC2626", stroke: "#FFFFFF", label: "✗" },
};

function renderPlacementArt(placement: Placement, cellSize: number, opacity = 1) {
  const Art = OBJECT_ART[placement.kind];
  const baseFp = getPlacementFootprint(placement.kind, 0);
  const rotFp = getPlacementFootprint(placement.kind, placement.rotation);
  const cx = (placement.x + rotFp.w / 2) * cellSize;
  const cy = (placement.y + rotFp.h / 2) * cellSize;
  const bw = baseFp.w * cellSize;
  const bh = baseFp.h * cellSize;

  /**
   * Rotation convention from `shared/src/catalog.ts`:
   * 0° = front/bottom (y+), 90° = right (x+), 180° = back/top (y-), 270° = left (x-).
   * In SVG y-down coordinates, rotating y+ to x+ is `-90°`, so we use `rotate(-rotation)`.
   */
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${-placement.rotation})`} opacity={opacity}>
      {Art ? (
        <svg x={-bw / 2} y={-bh / 2} width={bw} height={bh} style={{ overflow: "visible" }}>
          <Art color={placement.color} className="w-full h-full" />
        </svg>
      ) : (
        <rect
          x={-bw / 2 + 6}
          y={-bh / 2 + 6}
          width={bw - 12}
          height={bh - 12}
          rx={16}
          fill="#CBD5E1"
          stroke="#2A2536"
          strokeWidth={5}
        />
      )}
    </g>
  );
}

export function RoomCanvas({
  grid,
  fixtures,
  placements,
  mode,
  theme = "bedroom",
  targetPlacements,
  score,
  selectedId,
  ghostPlacement,
  ghostValid = true,
  ghostStackLabel,
  onCellClick,
  onItemPointerDown,
  onBoardPointerMove,
  onBoardPointerUp,
  svgRef,
  className,
  showLabels = mode !== "thumbnail",
}: RoomCanvasProps) {
  const palette = FLOOR_PALETTES[theme];
  const boardW = grid.cols * CELL;
  const boardH = grid.rows * CELL;
  const padX = showLabels ? 44 : 16;
  const padTop = showLabels ? 56 : 16;
  const padBottom = showLabels ? 56 : 16;
  const vbW = boardW + padX * 2;
  const vbH = boardH + padTop + padBottom;
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const patternId = `bb-floor-${uid}`;
  const shadowId = `bb-shadow-${uid}`;
  const arrowWrongId = `bb-arrow-wrong-${uid}`;
  const arrowCloseId = `bb-arrow-close-${uid}`;

  const sortedPlacements = useMemo(() => {
    const floor = placements
      .filter((p) => !p.onTopOf)
      .sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
    const stacked = placements
      .filter((p) => Boolean(p.onTopOf))
      .sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
    return { floor, stacked };
  }, [placements]);

  const rugs = useMemo(() => fixtures.filter((f) => f.kind === "rug"), [fixtures]);
  const solidFixtures = useMemo(() => fixtures.filter((f) => f.kind !== "rug"), [fixtures]);

  const overlayDiff = useMemo(() => {
    if ((mode !== "overlay" && mode !== "diff") || !targetPlacements) return null;
    return computeOverlayDiff(targetPlacements, placements, score);
  }, [mode, targetPlacements, placements, score]);

  const handleSvgClick = (
    e: ReactPointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>,
  ) => {
    if (!onCellClick || mode !== "build") return;
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const local = pt.matrixTransform(ctm.inverse());
    const gx = Math.floor((local.x - padX) / CELL);
    const gy = Math.floor((local.y - padTop) / CELL);
    if (gx >= 0 && gx < grid.cols && gy >= 0 && gy < grid.rows) {
      onCellClick(gx, gy);
    }
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${vbW} ${vbH}`}
      preserveAspectRatio="xMidYMid meet"
      className={`block select-none ${mode === "build" ? "touch-none-drag" : ""} ${className ?? "w-full h-full"}`}
      role="img"
      aria-label={
        mode === "target"
          ? "Target room layout"
          : mode === "build"
            ? "Your room building board"
            : mode === "overlay" || mode === "diff"
              ? "Overlay comparison of target and built rooms"
              : "Room preview thumbnail"
      }
      data-board-pad-x={padX}
      data-board-pad-y={padTop}
      data-board-cell={CELL}
      onClick={handleSvgClick}
      onPointerMove={onBoardPointerMove}
      onPointerUp={onBoardPointerUp}
      onPointerCancel={onBoardPointerUp}
    >
      <defs>
        <pattern id={patternId} width="100" height="100" patternUnits="userSpaceOnUse">
          <rect width="100" height="100" fill={palette.base} />
          <rect x="0" y="0" width="100" height="25" fill={palette.stripe} opacity="0.35" />
          <rect x="0" y="50" width="100" height="25" fill={palette.stripe} opacity="0.22" />
          <path
            d="M100 0 L0 0 0 100"
            fill="none"
            stroke={palette.border}
            strokeOpacity="0.16"
            strokeWidth="2.5"
          />
        </pattern>
        <filter id={shadowId} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#231F2E" floodOpacity="0.28" />
        </filter>
        <marker
          id={arrowWrongId}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
        </marker>
        <marker
          id={arrowCloseId}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
        </marker>
      </defs>

      {/* Outer wall shell frame */}
      <rect
        x={padX - 14}
        y={padTop - 16}
        width={boardW + 28}
        height={boardH + 32}
        rx={28}
        fill={palette.wall}
        stroke="#2A2536"
        strokeWidth={mode === "thumbnail" ? 6 : 8}
      />

      {/* Labeled orientation bands */}
      {showLabels ? (
        <>
          <text
            x={padX + boardW / 2}
            y={padTop - 28}
            textAnchor="middle"
            fill="#4A4358"
            fontSize="22"
            fontWeight="700"
            fontFamily="Fredoka, system-ui, sans-serif"
            letterSpacing="1.2"
          >
            {UI_STRINGS.board.backWall}
          </text>
          <text
            x={padX + boardW / 2}
            y={padTop + boardH + 42}
            textAnchor="middle"
            fill="#4A4358"
            fontSize="22"
            fontWeight="700"
            fontFamily="Fredoka, system-ui, sans-serif"
            letterSpacing="1.2"
          >
            {UI_STRINGS.board.frontWall}
          </text>
          <text
            x={16}
            y={padTop + boardH / 2}
            textAnchor="middle"
            fill="#6E677D"
            fontSize="16"
            fontWeight="700"
            fontFamily="Fredoka, system-ui, sans-serif"
            transform={`rotate(-90 16 ${padTop + boardH / 2})`}
          >
            {UI_STRINGS.board.leftEdge}
          </text>
          <text
            x={vbW - 16}
            y={padTop + boardH / 2}
            textAnchor="middle"
            fill="#6E677D"
            fontSize="16"
            fontWeight="700"
            fontFamily="Fredoka, system-ui, sans-serif"
            transform={`rotate(90 ${vbW - 16} ${padTop + boardH / 2})`}
          >
            {UI_STRINGS.board.rightEdge}
          </text>
        </>
      ) : null}

      {/* Floor grid */}
      <g transform={`translate(${padX} ${padTop})`}>
        <rect
          x="0"
          y="0"
          width={boardW}
          height={boardH}
          rx={14}
          fill={`url(#${patternId})`}
          stroke="#2A2536"
          strokeWidth={mode === "thumbnail" ? 4 : 6}
        />

        {/* Subtle cell coordinate dots / faint lines */}
        {mode === "build"
          ? Array.from({ length: grid.rows }, (_, ry) =>
              Array.from({ length: grid.cols }, (_, rx) => (
                <rect
                  key={`c-${rx}-${ry}`}
                  x={rx * CELL}
                  y={ry * CELL}
                  width={CELL}
                  height={CELL}
                  fill="transparent"
                  stroke="#9C7A52"
                  strokeOpacity="0.18"
                  strokeWidth="2"
                  data-grid-cell={`${rx},${ry}`}
                />
              )),
            )
          : null}

        {/* Rug fixtures (under everything) */}
        {rugs.map((fixture) => {
          const FixtureArt = FIXTURE_ART[fixture.kind];
          return (
            <svg
              key={fixture.id}
              x={fixture.x * CELL}
              y={fixture.y * CELL}
              width={fixture.w * CELL}
              height={fixture.h * CELL}
              style={{ pointerEvents: "none" }}
            >
              <FixtureArt w={fixture.w} h={fixture.h} className="w-full h-full" />
            </svg>
          );
        })}

        {/* Target ghost silhouettes in overlay / diff modes */}
        {(mode === "overlay" || mode === "diff") && targetPlacements
          ? targetPlacements.map((t) => {
              const fp = getPlacementFootprint(t.kind, t.rotation);
              return (
                <g key={`ghost-target-${t.id}`} style={{ pointerEvents: "none" }}>
                  <rect
                    x={t.x * CELL + 4}
                    y={t.y * CELL + 4}
                    width={fp.w * CELL - 8}
                    height={fp.h * CELL - 8}
                    rx={14}
                    fill="#6D5DF6"
                    fillOpacity="0.1"
                    stroke="#6D5DF6"
                    strokeWidth="5"
                    strokeDasharray="12 8"
                  />
                  {renderPlacementArt(t, CELL, 0.34)}
                </g>
              );
            })
          : null}

        {/* Solid fixtures */}
        {solidFixtures.map((fixture) => {
          const FixtureArt = FIXTURE_ART[fixture.kind];
          return (
            <svg
              key={fixture.id}
              x={fixture.x * CELL}
              y={fixture.y * CELL}
              width={fixture.w * CELL}
              height={fixture.h * CELL}
              style={{ pointerEvents: "none" }}
            >
              <FixtureArt w={fixture.w} h={fixture.h} className="w-full h-full" />
            </svg>
          );
        })}

        {/* Floor placements */}
        {sortedPlacements.floor.map((p) => {
          const isSelected = selectedId === p.id;
          const fp = getPlacementFootprint(p.kind, p.rotation);
          return (
            <g
              key={p.id}
              data-placement-id={p.id}
              className={mode === "build" ? "cursor-grab active:cursor-grabbing" : undefined}
              onPointerDown={
                onItemPointerDown
                  ? (e) => {
                      e.stopPropagation();
                      onItemPointerDown(e, p);
                    }
                  : undefined
              }
              onClick={
                mode === "build"
                  ? (e) => {
                      e.stopPropagation();
                    }
                  : undefined
              }
            >
              {isSelected ? (
                <rect
                  x={p.x * CELL - 4}
                  y={p.y * CELL - 4}
                  width={fp.w * CELL + 8}
                  height={fp.h * CELL + 8}
                  rx={18}
                  fill="#0EA5A4"
                  fillOpacity="0.16"
                  stroke="#0EA5A4"
                  strokeWidth="8"
                  strokeDasharray="14 8"
                />
              ) : null}
              {renderPlacementArt(p, CELL, 1)}
            </g>
          );
        })}

        {/* Stacked placements (elevated slightly with drop shadow) */}
        {sortedPlacements.stacked.map((p) => {
          const isSelected = selectedId === p.id;
          const fp = getPlacementFootprint(p.kind, p.rotation);
          return (
            <g
              key={p.id}
              data-placement-id={p.id}
              filter={`url(#${shadowId})`}
              className={mode === "build" ? "cursor-grab active:cursor-grabbing" : undefined}
              onPointerDown={
                onItemPointerDown
                  ? (e) => {
                      e.stopPropagation();
                      onItemPointerDown(e, p);
                    }
                  : undefined
              }
              onClick={
                mode === "build"
                  ? (e) => {
                      e.stopPropagation();
                    }
                  : undefined
              }
            >
              {isSelected ? (
                <rect
                  x={p.x * CELL - 4}
                  y={p.y * CELL - 4}
                  width={fp.w * CELL + 8}
                  height={fp.h * CELL + 8}
                  rx={18}
                  fill="#0EA5A4"
                  fillOpacity="0.18"
                  stroke="#0EA5A4"
                  strokeWidth="8"
                  strokeDasharray="14 8"
                />
              ) : null}
              {renderPlacementArt(p, CELL, 1)}
            </g>
          );
        })}

        {/* Drag / tap ghost preview */}
        {ghostPlacement ? (
          <g style={{ pointerEvents: "none" }}>
            {(() => {
              const fp = getPlacementFootprint(ghostPlacement.kind, ghostPlacement.rotation);
              const color = !ghostValid ? "#DC2626" : ghostStackLabel ? "#0EA5A4" : "#16A34A";
              return (
                <>
                  <rect
                    x={ghostPlacement.x * CELL + 2}
                    y={ghostPlacement.y * CELL + 2}
                    width={fp.w * CELL - 4}
                    height={fp.h * CELL - 4}
                    rx={14}
                    fill={color}
                    fillOpacity={ghostValid ? 0.18 : 0.34}
                    stroke={color}
                    strokeWidth="7"
                    strokeDasharray="12 8"
                  />
                  {renderPlacementArt(ghostPlacement, CELL, ghostValid ? 0.65 : 0.45)}
                  {!ghostValid ? (
                    <g
                      transform={`translate(${(ghostPlacement.x + fp.w / 2) * CELL} ${(ghostPlacement.y + fp.h / 2) * CELL})`}
                    >
                      <circle r="22" fill="#DC2626" stroke="#FFFFFF" strokeWidth="5" />
                      <path
                        d="M-8 -8 L8 8 M8 -8 L-8 8"
                        stroke="#FFFFFF"
                        strokeWidth="6"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : ghostStackLabel ? (
                    <g
                      transform={`translate(${(ghostPlacement.x + fp.w / 2) * CELL} ${ghostPlacement.y * CELL - 12})`}
                    >
                      <rect
                        x="-56"
                        y="-16"
                        width="112"
                        height="30"
                        rx="15"
                        fill="#0EA5A4"
                        stroke="#2A2536"
                        strokeWidth="3.5"
                      />
                      <text
                        textAnchor="middle"
                        y="5"
                        fill="#FFFFFF"
                        fontSize="16"
                        fontWeight="700"
                        fontFamily="Fredoka, system-ui, sans-serif"
                      >
                        ON TOP
                      </text>
                    </g>
                  ) : null}
                </>
              );
            })()}
          </g>
        ) : null}

        {/* Overlay / diff displacement arrows & color-blind safe badges */}
        {overlayDiff ? (
          <g style={{ pointerEvents: "none" }}>
            {overlayDiff.arrows.map((arrow) => (
              <g key={arrow.id}>
                <line
                  x1={arrow.x1 * CELL}
                  y1={arrow.y1 * CELL}
                  x2={arrow.x2 * CELL}
                  y2={arrow.y2 * CELL}
                  stroke="#FFFFFF"
                  strokeWidth="12"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                <line
                  x1={arrow.x1 * CELL}
                  y1={arrow.y1 * CELL}
                  x2={arrow.x2 * CELL}
                  y2={arrow.y2 * CELL}
                  stroke={arrow.status === "close" ? "#D97706" : "#DC2626"}
                  strokeWidth="7"
                  strokeDasharray="12 8"
                  strokeLinecap="round"
                  markerEnd={
                    arrow.status === "close" ? `url(#${arrowCloseId})` : `url(#${arrowWrongId})`
                  }
                />
              </g>
            ))}
            {overlayDiff.annotations.map((ann) => {
              const badge = BADGE_STYLE[ann.status];
              return (
                <g
                  key={`badge-${ann.source}-${ann.placementId}`}
                  transform={`translate(${ann.badgeX * CELL} ${ann.badgeY * CELL})`}
                >
                  <circle r="21" fill={badge.fill} stroke={badge.stroke} strokeWidth="5" />
                  <circle r="21" fill="none" stroke="#2A2536" strokeWidth="2.5" />
                  <text
                    textAnchor="middle"
                    y="8"
                    fill="#FFFFFF"
                    fontSize="25"
                    fontWeight="800"
                    fontFamily="Inter, system-ui, sans-serif"
                  >
                    {badge.label}
                  </text>
                </g>
              );
            })}
          </g>
        ) : null}
      </g>
    </svg>
  );
}
