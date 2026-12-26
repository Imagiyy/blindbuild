import { SCENES, type Color, type Placement, type Rotation, type Scene } from "@bb/shared";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link, useParams } from "react-router-dom";
import { BuilderTray, type TrayEntry } from "../game/BuilderTray.js";
import { GameHeader } from "../game/GameHeader.js";
import {
  ChatIcon,
  CheckIcon,
  CopyIcon,
  LayersIcon,
  RotateIcon,
  TrashIcon,
  UsersIcon,
} from "../game/Icons.js";
import { MockToolbar } from "../game/MockToolbar.js";
import { QrCode } from "../game/QrCode.js";
import { RevealSequence } from "../game/RevealSequence.js";
import { RoomCanvas } from "../game/RoomCanvas.js";
import { TimerBadge } from "../game/TimerBadge.js";
import { getSavedPlayerName, isDemoQueryActive, isMockMode } from "../game/mockStore.js";
import { getStoredSession } from "../net/socket.js";
import {
  getItemLabel,
  getPlacementFootprint,
  getTrayRemaining,
  nextInstanceId,
  rotateClockwiseValue,
  validateClientPlacement,
} from "../game/placementUtils.js";
import { MicButtonSlot, TranscriptPanelSlot } from "../game/slots.js";
import { VoiceControl } from "../voice/VoiceControl.js";
import { useGameStore } from "../game/storeAdapter.js";
import { UI_STRINGS, getViHint, loadViHintsPref, saveViHintsPref } from "../i18n.js";

interface DragState {
  source: "tray" | "board";
  instanceId: string;
  kind: string;
  color?: Color;
  rotation: Rotation;
  startClientX: number;
  startClientY: number;
  moved: boolean;
  ghostX: number;
  ghostY: number;
}

const DRAG_THRESHOLD_PX = 8;

function clientToGridCell(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): { gx: number; gy: number } | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const local = pt.matrixTransform(ctm.inverse());
  const padX = Number(svg.dataset.boardPadX ?? 44);
  const padY = Number(svg.dataset.boardPadY ?? 56);
  const cell = Number(svg.dataset.boardCell ?? 100);
  return {
    gx: Math.floor((local.x - padX) / cell),
    gy: Math.floor((local.y - padY) / cell),
  };
}

/** True on a narrow screen held upright, where the builder board gets small. */
function usePhonePortrait(): boolean {
  const query = "(orientation: portrait) and (max-width: 600px)";
  const [match, setMatch] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.(query).matches === true,
  );
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const onChange = () => setMatch(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return match;
}

export function Room() {
  const { code } = useParams();
  const roomCodeParam = (code ?? "DEMO").toUpperCase();
  const store = useGameStore();
  const { roomState } = store;

  const [viHints, setViHints] = useState(() => loadViHintsPref());
  const [copied, setCopied] = useState(false);
  const [selectedTrayKey, setSelectedTrayKey] = useState<string | null>(null);
  const [pendingRotation, setPendingRotation] = useState<Rotation>(0);
  const [selectedPlacedId, setSelectedPlacedId] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hoverCell, setHoverCell] = useState<{ gx: number; gy: number } | null>(null);
  const [confirmDoneOpen, setConfirmDoneOpen] = useState(false);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 900 && window.innerHeight >= 560 : true,
  );
  const isPhonePortrait = usePhonePortrait();
  const [rotateTipDismissed, setRotateTipDismissed] = useState(false);
  const [liveMessage, setLiveMessage] = useState("");
  const placeFromKeyboardRef = useRef<() => void>(() => {});
  const [invalidFlash, setInvalidFlash] = useState<string | null>(null);
  const [joinName, setJoinName] = useState(() => getSavedPlayerName());
  const [joinClassCode, setJoinClassCode] = useState("");
  const [joinStatus, setJoinStatus] = useState<"checking" | "prompt" | "joining">(() =>
    isMockMode() ? "checking" : "checking",
  );
  const [joinError, setJoinError] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  // Rejoin existing session or prompt for name when opening a shared `/room/:code` invite link
  useEffect(() => {
    if (roomState && roomState.roomCode === roomCodeParam) {
      return;
    }
    if (isMockMode()) {
      void store.rejoinRoom(roomCodeParam, store.playerId ?? "p_you");
      return;
    }
    const stored = getStoredSession();
    if (stored.roomCode === roomCodeParam && stored.playerId) {
      setJoinStatus("checking");
      void store.rejoinRoom(roomCodeParam, stored.playerId).then((ack) => {
        if (!ack.ok) {
          setJoinStatus("prompt");
        }
      });
      return;
    }
    setJoinStatus("prompt");
  }, [roomCodeParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleVi = () => {
    setViHints((prev) => {
      const next = !prev;
      saveViHintsPref(next);
      return next;
    });
  };

  const scene = roomState?.scene ?? null;
  const role = roomState?.you.role ?? null;
  const phase = roomState?.phase ?? "lobby";
  const buildPlacements = useMemo(() => roomState?.build ?? [], [roomState?.build]);

  const remainingMap = useMemo(() => {
    if (!scene) return new Map<string, number>();
    return getTrayRemaining(scene.tray, buildPlacements);
  }, [scene, buildPlacements]);

  const selectedTrayEntry = useMemo<TrayEntry | null>(() => {
    if (!scene || !selectedTrayKey) return null;
    for (const item of scene.tray) {
      const key = `${item.kind}::${item.color ?? ""}`;
      if (key === selectedTrayKey) {
        return { ...item, key, remaining: remainingMap.get(key) ?? 0 };
      }
    }
    return null;
  }, [scene, selectedTrayKey, remainingMap]);

  const selectedPlaced = useMemo(
    () => buildPlacements.find((p) => p.id === selectedPlacedId) ?? null,
    [buildPlacements, selectedPlacedId],
  );

  // Clear builder selection if item was removed or phase changes
  useEffect(() => {
    if (phase !== "playing") {
      setSelectedPlacedId(null);
      setSelectedTrayKey(null);
      setConfirmDoneOpen(false);
      setDrag(null);
    }
  }, [phase]);

  // Clear the selection only once the selected item has been seen and then disappears
  // (removed). A just-placed item is selected before the server echoes it back, so an
  // id that has not arrived yet must not be cleared.
  const seenSelectedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!selectedPlacedId) {
      seenSelectedRef.current = null;
      return;
    }
    const present = buildPlacements.some((p) => p.id === selectedPlacedId);
    if (present) {
      seenSelectedRef.current = selectedPlacedId;
    } else if (seenSelectedRef.current === selectedPlacedId) {
      seenSelectedRef.current = null;
      setSelectedPlacedId(null);
    }
  }, [buildPlacements, selectedPlacedId]);

  const flashInvalid = useCallback((msg: string) => {
    setInvalidFlash(msg);
    window.setTimeout(() => setInvalidFlash((cur) => (cur === msg ? null : cur)), 1400);
  }, []);

  useEffect(() => {
    if (store.error) {
      flashInvalid(store.error.message);
      store.clearError();
    }
  }, [store.error, store.clearError, flashInvalid]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleJoinFromInvite = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = joinName.trim();
    if (!trimmed) {
      setJoinError(UI_STRINGS.home.nameRequired);
      return;
    }
    setJoinError(null);
    setJoinStatus("joining");
    const ack = await store.joinRoom(
      roomCodeParam,
      trimmed,
      joinClassCode.trim().toUpperCase() || undefined,
    );
    if (!ack.ok) {
      setJoinError(ack.error ?? "Room not found.");
      setJoinStatus("prompt");
    }
  };

  const tryCommitPlacement = useCallback(
    (action: "place" | "move" | "rotate", candidate: Placement) => {
      if (!scene) return false;
      const check = validateClientPlacement(candidate, scene.grid, scene.fixtures, buildPlacements);
      if (!check.valid) {
        flashInvalid(UI_STRINGS.builder.invalidSpot);
        return false;
      }
      store.sendBuildAction({
        action,
        instanceId: candidate.id,
        placement: { ...candidate, onTopOf: check.onTopOf },
      });
      return true;
    },
    [scene, buildPlacements, store, flashInvalid],
  );

  const handleRotateSelected = useCallback(() => {
    if (selectedPlaced) {
      const nextRot = rotateClockwiseValue(selectedPlaced.rotation);
      tryCommitPlacement("rotate", { ...selectedPlaced, rotation: nextRot });
    } else if (selectedTrayEntry) {
      setPendingRotation((r) => rotateClockwiseValue(r));
    }
  }, [selectedPlaced, selectedTrayEntry, tryCommitPlacement]);

  const handleRemoveSelected = useCallback(() => {
    if (!selectedPlaced) return;
    store.sendBuildAction({ action: "remove", instanceId: selectedPlaced.id });
    setSelectedPlacedId(null);
  }, [selectedPlaced, store]);

  // Builder keyboard controls: Arrows move, R rotates, Delete removes, Escape clears selection
  useEffect(() => {
    if (phase !== "playing" || role !== "builder") return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Leave browser shortcuts alone (Ctrl/Cmd+P print, Ctrl+R reload...), and don't act
      // behind the "Done?" dialog.
      if (e.ctrlKey || e.metaKey || e.altKey || confirmDoneOpen) {
        if (e.key === "Escape") setConfirmDoneOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "p" || e.key === "P") {
        e.preventDefault();
        placeFromKeyboardRef.current();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        handleRotateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedPlaced) {
          e.preventDefault();
          handleRemoveSelected();
        }
      } else if (e.key === "Escape") {
        setSelectedPlacedId(null);
        setSelectedTrayKey(null);
        setConfirmDoneOpen(false);
      } else if (
        selectedPlaced &&
        (e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown")
      ) {
        e.preventDefault();
        const dx = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        const dy = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
        tryCommitPlacement("move", {
          ...selectedPlaced,
          x: selectedPlaced.x + dx,
          y: selectedPlaced.y + dy,
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    phase,
    role,
    selectedPlaced,
    handleRotateSelected,
    handleRemoveSelected,
    tryCommitPlacement,
    confirmDoneOpen,
  ]);

  // Global pointer tracking for smooth drag-and-drop across tray -> SVG canvas
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startClientX, e.clientY - cur.startClientY);
      const moved = cur.moved || dist > DRAG_THRESHOLD_PX;
      const svg = svgRef.current;
      if (!svg) return;
      const cell = clientToGridCell(svg, e.clientX, e.clientY);
      if (!cell) return;
      const fp = getPlacementFootprint(cur.kind, cur.rotation);
      const gx = cell.gx - Math.floor(fp.w / 2);
      const gy = cell.gy - Math.floor(fp.h / 2);
      setDrag((prev) => (prev ? { ...prev, moved, ghostX: gx, ghostY: gy } : null));
    };

    const onPointerUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      setDrag(null);
      if (!cur.moved) {
        if (cur.source === "board") {
          setSelectedPlacedId((prev) => (prev === cur.instanceId ? null : cur.instanceId));
          setSelectedTrayKey(null);
        }
        return;
      }
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const overBoard =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!overBoard) return;

      const cell = clientToGridCell(svg, e.clientX, e.clientY);
      if (!cell) return;
      const fp = getPlacementFootprint(cur.kind, cur.rotation);
      const candidate: Placement = {
        id: cur.instanceId,
        kind: cur.kind,
        color: cur.color,
        rotation: cur.rotation,
        x: cell.gx - Math.floor(fp.w / 2),
        y: cell.gy - Math.floor(fp.h / 2),
      };
      const ok = tryCommitPlacement(cur.source === "tray" ? "place" : "move", candidate);
      if (ok) {
        setSelectedPlacedId(candidate.id);
        setSelectedTrayKey(null);
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [tryCommitPlacement]);

  const handleStartTrayDrag = (e: ReactPointerEvent<HTMLButtonElement>, entry: TrayEntry) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const id = nextInstanceId(entry.kind, entry.color, buildPlacements);
    setDrag({
      source: "tray",
      instanceId: id,
      kind: entry.kind,
      color: entry.color,
      rotation: pendingRotation,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      ghostX: -99,
      ghostY: -99,
    });
  };

  const handleStartBoardDrag = (e: ReactPointerEvent<SVGGElement>, placement: Placement) => {
    if (role !== "builder" || phase !== "playing") return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    // A tray item is picked up: tapping existing furniture means "put it here" (e.g. a lamp on the
    // desk), not "select the desk". Without this, stacking was impossible with tap-to-place.
    if (selectedTrayEntry && selectedTrayEntry.remaining > 0 && svgRef.current) {
      const cell = clientToGridCell(svgRef.current, e.clientX, e.clientY);
      if (cell) handleCellClick(cell.gx, cell.gy);
      return;
    }
    setDrag({
      source: "board",
      instanceId: placement.id,
      kind: placement.kind,
      color: placement.color,
      rotation: placement.rotation,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      ghostX: placement.x,
      ghostY: placement.y,
    });
  };

  const handleCellClick = (gx: number, gy: number) => {
    if (role !== "builder" || phase !== "playing") return;
    if (selectedTrayEntry && selectedTrayEntry.remaining > 0) {
      const fp = getPlacementFootprint(selectedTrayEntry.kind, pendingRotation);
      const id = nextInstanceId(selectedTrayEntry.kind, selectedTrayEntry.color, buildPlacements);
      const candidate: Placement = {
        id,
        kind: selectedTrayEntry.kind,
        color: selectedTrayEntry.color,
        rotation: pendingRotation,
        x: gx - Math.floor(fp.w / 2),
        y: gy - Math.floor(fp.h / 2),
      };
      const ok = tryCommitPlacement("place", candidate);
      if (ok) {
        setSelectedPlacedId(id);
        if (selectedTrayEntry.remaining <= 1) {
          setSelectedTrayKey(null);
        }
      }
      return;
    }
    setSelectedPlacedId(null);
  };

  // Keyboard placement (P): drop the selected tray item on the free spot nearest the centre,
  // then Arrows / R / Del take over. Lets the builder play without a mouse or touch.
  placeFromKeyboardRef.current = () => {
    if (!scene || role !== "builder" || phase !== "playing") return;
    if (!selectedTrayEntry || selectedTrayEntry.remaining <= 0) return;
    const fp = getPlacementFootprint(selectedTrayEntry.kind, pendingRotation);
    const id = nextInstanceId(selectedTrayEntry.kind, selectedTrayEntry.color, buildPlacements);
    const cx = Math.floor((scene.grid.cols - fp.w) / 2);
    const cy = Math.floor((scene.grid.rows - fp.h) / 2);
    const cells: { x: number; y: number; d: number }[] = [];
    for (let y = 0; y <= scene.grid.rows - fp.h; y += 1) {
      for (let x = 0; x <= scene.grid.cols - fp.w; x += 1) {
        cells.push({ x, y, d: Math.abs(x - cx) + Math.abs(y - cy) });
      }
    }
    cells.sort((a, b) => a.d - b.d);
    for (const cell of cells) {
      const candidate: Placement = {
        id,
        kind: selectedTrayEntry.kind,
        color: selectedTrayEntry.color,
        rotation: pendingRotation,
        x: cell.x,
        y: cell.y,
      };
      if (validateClientPlacement(candidate, scene.grid, scene.fixtures, buildPlacements).valid) {
        if (tryCommitPlacement("place", candidate)) {
          setSelectedPlacedId(id);
          if (selectedTrayEntry.remaining <= 1) setSelectedTrayKey(null);
          setLiveMessage(
            UI_STRINGS.builder.placedAnnouncement(
              getItemLabel(selectedTrayEntry.kind, selectedTrayEntry.color),
            ),
          );
        }
        return;
      }
    }
    flashInvalid(UI_STRINGS.builder.invalidSpot);
  };

  const handleBoardPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (role !== "builder" || !selectedTrayEntry || drag?.moved) {
      if (hoverCell) setHoverCell(null);
      return;
    }
    const cell = clientToGridCell(e.currentTarget, e.clientX, e.clientY);
    setHoverCell(cell);
  };

  // Build ghost preview for either active drag or tap-to-place hover
  const ghostState = useMemo(() => {
    if (!scene || role !== "builder" || phase !== "playing") return null;
    let candidate: Placement | null = null;
    if (drag && drag.moved && drag.ghostX > -50) {
      candidate = {
        id: drag.instanceId,
        kind: drag.kind,
        color: drag.color,
        rotation: drag.rotation,
        x: drag.ghostX,
        y: drag.ghostY,
      };
    } else if (selectedTrayEntry && selectedTrayEntry.remaining > 0 && hoverCell) {
      const fp = getPlacementFootprint(selectedTrayEntry.kind, pendingRotation);
      candidate = {
        id: "__preview__",
        kind: selectedTrayEntry.kind,
        color: selectedTrayEntry.color,
        rotation: pendingRotation,
        x: hoverCell.gx - Math.floor(fp.w / 2),
        y: hoverCell.gy - Math.floor(fp.h / 2),
      };
    }
    if (!candidate) return null;
    const check = validateClientPlacement(candidate, scene.grid, scene.fixtures, buildPlacements);
    return {
      placement: candidate,
      valid: check.valid,
      stackLabel: check.supportLabel ?? null,
    };
  }, [scene, role, phase, drag, selectedTrayEntry, hoverCell, pendingRotation, buildPlacements]);

  const inviteUrl = `${window.location.origin}/room/${roomCodeParam}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  if (!roomState || !scene) {
    if (!isMockMode() && joinStatus !== "checking") {
      return (
        <div className="min-h-screen flex flex-col">
          <GameHeader
            viHints={viHints}
            onToggleViHints={toggleVi}
            isMock={false}
            connected={store.connected}
          />
          <main className="flex-1 flex items-center justify-center p-6">
            <form
              onSubmit={(e) => void handleJoinFromInvite(e)}
              className="card-chunky w-full max-w-md p-6 flex flex-col gap-4 bg-white"
            >
              <div>
                <p className="font-display font-bold text-sm uppercase tracking-wider text-ink-muted">
                  Join room
                </p>
                <h1 className="font-display font-bold text-4xl text-ink tracking-widest mt-1">
                  {roomCodeParam}
                </h1>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-display font-semibold text-sm text-ink">
                  Your display name
                </span>
                <input
                  type="text"
                  maxLength={32}
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="e.g. An, Minh, Linh..."
                  className="input-chunky"
                  autoFocus
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-display font-semibold text-sm text-ink-muted">
                  Class code (optional)
                </span>
                <input
                  type="text"
                  maxLength={12}
                  value={joinClassCode}
                  onChange={(e) => setJoinClassCode(e.target.value.toUpperCase())}
                  placeholder="Optional"
                  className="input-chunky uppercase"
                />
              </label>
              {joinError ? (
                <p role="alert" className="text-sm font-semibold text-error">
                  {joinError}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={joinStatus === "joining"}
                className="btn-builder w-full"
              >
                {joinStatus === "joining" ? "Joining..." : "Join game"}
              </button>
              <Link to="/" className="text-center text-sm font-semibold text-ink-muted underline">
                Back to home
              </Link>
            </form>
          </main>
        </div>
      );
    }
    return (
      <div className="min-h-screen flex flex-col">
        <GameHeader viHints={viHints} onToggleViHints={toggleVi} isMock={isMockMode()} />
        <main className="flex-1 flex items-center justify-center p-8">
          <p className="font-display text-xl text-ink-muted">Joining room {roomCodeParam}...</p>
        </main>
      </div>
    );
  }

  const youPlayer = roomState.players.find((p) => p.id === roomState.you.playerId);
  const partnerPlayer = roomState.players.find((p) => p.id !== roomState.you.playerId);
  const canStartReady = roomState.players.length >= 2 && !roomState.you.isSpectator;

  return (
    <div
      className={`flex flex-col ${
        phase === "playing" && role === "builder" ? "h-[100dvh] overflow-hidden" : "min-h-screen"
      }`}
    >
      <GameHeader
        roomCode={roomState.roomCode}
        role={role}
        viHints={viHints}
        onToggleViHints={toggleVi}
        isDemo={roomState.demo === true || isDemoQueryActive()}
        isMock={isMockMode()}
        connected={store.connected}
        compact={phase === "playing"}
        rightSlot={
          <>
            {!isMockMode() && !roomState.you.isSpectator ? (
              <VoiceControl
                selfId={roomState.you.playerId}
                partnerId={partnerPlayer?.id ?? null}
                partnerName={partnerPlayer?.name}
                partnerConnected={partnerPlayer?.connected ?? false}
                compact={phase === "playing"}
              />
            ) : null}
            {phase === "playing" ? (
              <TimerBadge remainingSec={store.remainingSec} paused={roomState.paused} />
            ) : null}
          </>
        }
      />

      {/* Countdown 3-2-1 overlay */}
      {store.countdown !== null && store.countdown > 0 ? (
        <div
          role="alertdialog"
          aria-live="assertive"
          className="fixed inset-0 z-50 bg-ink/55 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <div className="card-chunky px-14 py-10 bg-sunny text-center animate-pop-in">
            <p className="font-display font-bold text-lg uppercase tracking-wider text-ink/70">
              {UI_STRINGS.countdown.startingIn}
            </p>
            <p className="font-display font-bold text-8xl text-ink leading-none mt-2">
              {store.countdown}
            </p>
          </div>
        </div>
      ) : null}

      {/* Partner disconnect / pause overlay */}
      {roomState.paused ? (
        <div className="bg-warn-soft border-b-[3px] border-line px-4 py-2 text-center">
          <p className="font-display font-bold text-warn-dark text-sm">
            {UI_STRINGS.paused.title} — {UI_STRINGS.paused.body}
          </p>
        </div>
      ) : null}

      {/* LOBBY / READY */}
      {phase === "lobby" || phase === "ready" ? (
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Room code + Share + QR */}
            <section className="lg:col-span-5 card-chunky p-6 bg-surface flex flex-col items-center text-center gap-4">
              <div className="w-full flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-grape-soft text-grape font-display font-bold text-xs border border-grape/40">
                  {UI_STRINGS.lobby.roundBadge(Math.max(1, roomState.roundNo))}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-muted">
                  <UsersIcon className="w-4 h-4" />
                  {roomState.players.length}/2
                </span>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                  {UI_STRINGS.lobby.roomCodeLabel}
                </p>
                <p className="font-display font-bold text-6xl sm:text-7xl tracking-[0.18em] text-ink select-all">
                  {roomState.roomCode}
                </p>
              </div>

              <QrCode value={inviteUrl} size={146} />
              <p className="text-xs font-semibold text-ink-muted">{UI_STRINGS.lobby.scanToJoin}</p>

              <button type="button" onClick={handleCopyInvite} className="btn-sunny w-full">
                {copied ? <CheckIcon className="w-5 h-5" /> : <CopyIcon className="w-5 h-5" />}
                {copied ? UI_STRINGS.lobby.copied : UI_STRINGS.lobby.copyLink}
              </button>
            </section>

            {/* Players + Ready CTA */}
            <section className="lg:col-span-7 flex flex-col gap-5">
              <div className="card-chunky p-5 bg-surface space-y-3">
                <h2 className="text-xl font-display font-bold text-ink">
                  {UI_STRINGS.lobby.playersTitle}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {roomState.players.map((p) => {
                    const isDesc = p.role === "describer";
                    return (
                      <div
                        key={p.id}
                        className={`rounded-2xl p-4 border-[2.5px] border-line flex items-center justify-between gap-2 ${
                          isDesc ? "bg-describer-soft" : "bg-builder-soft"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display font-bold text-lg text-ink truncate">
                              {p.name}
                            </span>
                            {p.isHost ? (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-sunny border border-line">
                                {UI_STRINGS.lobby.hostTag}
                              </span>
                            ) : null}
                          </div>
                          <span
                            className={`text-xs font-bold ${
                              isDesc ? "text-describer-dark" : "text-builder-dark"
                            }`}
                          >
                            {isDesc ? UI_STRINGS.roles.describer : UI_STRINGS.roles.builder}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border-2 border-line shrink-0 ${
                            p.ready ? "bg-success text-white" : "bg-surface text-ink-muted"
                          }`}
                        >
                          {p.ready ? UI_STRINGS.lobby.readyTag : UI_STRINGS.lobby.notReadyTag}
                        </span>
                      </div>
                    );
                  })}

                  {roomState.players.length < 2 ? (
                    <div className="rounded-2xl p-4 border-[2.5px] border-dashed border-line/40 bg-canvas flex items-center justify-center text-sm font-semibold text-ink-muted">
                      {UI_STRINGS.lobby.waitingPartner}
                    </div>
                  ) : null}
                </div>

                {roomState.you.isSpectator ? (
                  <p className="text-sm font-semibold text-grape">
                    {UI_STRINGS.lobby.spectatorNote}
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={!canStartReady || youPlayer?.ready}
                    onClick={() => store.setReady()}
                    className={`w-full min-h-[54px] text-lg ${
                      role === "describer" ? "btn-describer" : "btn-builder"
                    }`}
                  >
                    {youPlayer?.ready
                      ? UI_STRINGS.lobby.waitingReady
                      : canStartReady
                        ? UI_STRINGS.lobby.readyButton
                        : UI_STRINGS.lobby.needTwoPlayers}
                  </button>
                )}
              </div>

              {/* Scene picker cards */}
              <div className="card-chunky p-5 bg-surface space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-display font-bold text-ink">
                    {UI_STRINGS.lobby.pickSceneTitle}
                  </h2>
                  {!roomState.you.isHost ? (
                    <span className="text-xs font-semibold text-ink-muted">
                      {UI_STRINGS.lobby.hostOnlyNote}
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {SCENES.map((candidate: Scene) => {
                    const selected = candidate.id === scene.id;
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        disabled={!roomState.you.isHost}
                        onClick={() => store.selectScene(candidate.id)}
                        className={`text-left rounded-2xl p-2.5 border-[2.5px] flex flex-col gap-2 transition ${
                          selected
                            ? "border-describer bg-describer-soft shadow-chunky-pressed ring-2 ring-describer/30"
                            : "border-line bg-canvas hover:bg-sunny-soft disabled:opacity-75"
                        }`}
                      >
                        <div className="aspect-[10/8] w-full rounded-xl overflow-hidden bg-surface/60">
                          <RoomCanvas
                            grid={candidate.grid}
                            fixtures={candidate.fixtures}
                            placements={candidate.target}
                            mode="thumbnail"
                            theme={candidate.theme}
                          />
                        </div>
                        <div className="flex items-start justify-between gap-1 px-0.5">
                          <span className="font-display font-bold text-sm text-ink leading-tight">
                            {candidate.title}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md bg-surface border border-line text-[10px] font-bold shrink-0">
                            {candidate.level}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-ink-muted px-0.5">
                          <span>{UI_STRINGS.lobby.objectsCount(candidate.target.length)}</span>
                          <span>{Math.round(candidate.timeLimitSec / 60)} min</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        </main>
      ) : null}

      {/* PLAYING: DESCRIBER VIEW */}
      {phase === "playing" && role === "describer" ? (
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-3 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Large read-only target picture */}
          <section className="lg:col-span-8 card-chunky p-3 sm:p-4 bg-surface space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <h1 className="text-xl sm:text-2xl font-display font-bold text-describer-dark leading-tight">
                  {UI_STRINGS.describer.title} — {scene.title}
                </h1>
                <p className="text-xs font-medium text-ink-muted">
                  {UI_STRINGS.board.orientationHint}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-builder-soft border-2 border-builder font-display font-bold text-xs sm:text-sm text-builder-dark">
                <LayersIcon className="w-4 h-4" />
                {UI_STRINGS.describer.partnerPlaced(roomState.placedCount)}
              </span>
            </div>

            <div className="w-full max-h-[68vh] aspect-[10/8] mx-auto">
              <RoomCanvas
                grid={scene.grid}
                fixtures={scene.fixtures}
                placements={scene.target ?? []}
                mode="target"
                theme={scene.theme}
              />
            </div>

            {/* Vocab focus chips + optional VI glosses */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-muted mr-1">
                {UI_STRINGS.describer.vocabTitle}:
              </span>
              {scene.vocabFocus.map((phrase) => {
                const vi = viHints ? getViHint(phrase, scene.hintsVi) : null;
                return (
                  <span
                    key={phrase}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sunny-soft border-2 border-line text-xs font-bold text-ink"
                  >
                    <span>{phrase}</span>
                    {vi ? <span className="text-grape font-semibold">· {vi}</span> : null}
                  </span>
                );
              })}
            </div>
          </section>

          {/* Right rail: Transcript + Mic slots */}
          <aside className="lg:col-span-4 flex flex-col gap-3">
            <TranscriptPanelSlot
              utterances={store.transcript}
              role="describer"
              onSendTyped={(payload) => store.sendUtterance(payload)}
            />
            <MicButtonSlot
              role="describer"
              onSendUtterance={(payload) => store.sendUtterance(payload)}
            />
          </aside>
        </main>
      ) : null}

      {/* PLAYING: BUILDER VIEW (optimized for desktop & phone landscape!) */}
      {phase === "playing" && role === "builder" ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Builder middle area: Board + collapsible chat sidebar */}
          <div className="flex-1 min-h-0 flex gap-2 px-2 sm:px-3 pt-1.5 pb-1">
            <main className="relative flex-1 min-w-0 min-h-0 card-chunky-sm p-1.5 bg-surface flex flex-col items-center justify-center overflow-hidden">
              {/* Top tiny controls bar floating over board frame */}
              <div className="w-full flex flex-wrap items-center justify-between gap-1.5 pb-0.5 px-1 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-display font-bold text-sm sm:text-base text-builder-dark truncate">
                    {scene.title}
                  </span>
                  {selectedTrayEntry ? (
                    <span className="px-2 py-0.5 rounded-full bg-sunny-soft border border-line text-[11px] font-bold text-ink">
                      {UI_STRINGS.builder.tapPlaceHint}:{" "}
                      {getItemLabel(selectedTrayEntry.kind, selectedTrayEntry.color)}
                    </span>
                  ) : buildPlacements.length === 0 ? (
                    <span className="hidden sm:inline text-xs font-medium text-ink-muted">
                      {UI_STRINGS.board.emptyBuildHint}
                    </span>
                  ) : null}
                  {invalidFlash ? (
                    <span className="px-2 py-0.5 rounded-full bg-error text-white text-[11px] font-bold">
                      {invalidFlash}
                    </span>
                  ) : null}
                  {ghostState?.valid && ghostState.stackLabel ? (
                    <span className="px-2 py-0.5 rounded-full bg-builder text-white text-[11px] font-bold">
                      {UI_STRINGS.builder.stackReady(ghostState.stackLabel)}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setChatDrawerOpen((v) => !v)}
                    className="btn-neutral min-h-[38px] px-3 py-1 text-xs"
                  >
                    <ChatIcon className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {chatDrawerOpen ? UI_STRINGS.builder.hidePanel : UI_STRINGS.builder.showPanel}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDoneOpen(true)}
                    className="btn-sunny min-h-[38px] px-4 py-1 text-sm"
                  >
                    <CheckIcon className="w-4 h-4" />
                    {UI_STRINGS.builder.doneButton}
                  </button>
                </div>
              </div>

              <p className="sr-only" aria-live="polite" data-testid="builder-live">
                {liveMessage || invalidFlash || ""}
              </p>
              {isPhonePortrait && !rotateTipDismissed ? (
                <button
                  type="button"
                  data-testid="rotate-tip"
                  onClick={() => setRotateTipDismissed(true)}
                  className="w-full mb-1 px-3 py-1.5 rounded-xl bg-sunny-soft border-2 border-line text-xs font-bold text-ink text-left shrink-0"
                >
                  {UI_STRINGS.builder.rotatePhoneTip} <span className="text-ink-muted">✕</span>
                </button>
              ) : null}

              {/* Responsive SVG Board */}
              <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
                <RoomCanvas
                  svgRef={svgRef}
                  grid={scene.grid}
                  fixtures={scene.fixtures}
                  placements={buildPlacements}
                  mode="build"
                  theme={scene.theme}
                  selectedId={selectedPlacedId}
                  ghostPlacement={ghostState?.placement ?? null}
                  ghostValid={ghostState?.valid ?? true}
                  ghostStackLabel={ghostState?.stackLabel ?? null}
                  onCellClick={handleCellClick}
                  onItemPointerDown={handleStartBoardDrag}
                  onBoardPointerMove={handleBoardPointerMove}
                  className="w-full h-full"
                />
              </div>

              {/* Quick action toolbar when a placed item or tray item is selected */}
              {selectedPlaced || selectedTrayEntry ? (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-2xl bg-canvas border-2 border-line shadow-chunky-pressed shrink-0">
                  <span className="text-xs font-display font-bold text-ink">
                    {selectedPlaced
                      ? getItemLabel(selectedPlaced.kind, selectedPlaced.color)
                      : selectedTrayEntry
                        ? getItemLabel(selectedTrayEntry.kind, selectedTrayEntry.color)
                        : ""}
                  </span>
                  <button
                    type="button"
                    onClick={handleRotateSelected}
                    className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl bg-surface border-2 border-line text-xs font-bold hover:bg-sunny-soft"
                  >
                    <RotateIcon className="w-4 h-4" />
                    {UI_STRINGS.builder.rotateButton} ({UI_STRINGS.builder.rotateKey})
                  </button>
                  {selectedPlaced ? (
                    <button
                      type="button"
                      onClick={handleRemoveSelected}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl bg-error-soft text-error-dark border-2 border-error text-xs font-bold hover:bg-error hover:text-white"
                    >
                      <TrashIcon className="w-4 h-4" />
                      {UI_STRINGS.builder.removeButton} ({UI_STRINGS.builder.removeKey})
                    </button>
                  ) : null}
                  <span className="hidden md:inline text-[11px] font-medium text-ink-muted">
                    {UI_STRINGS.builder.keyboardHint}
                  </span>
                </div>
              ) : null}
            </main>

            {/* Right chat/mic rail (hidden on very small widths unless toggled) */}
            {chatDrawerOpen ? (
              <aside className="hidden md:flex w-72 lg:w-80 shrink-0 flex-col gap-2 min-h-0">
                <div className="flex-1 min-h-0">
                  <TranscriptPanelSlot
                    utterances={store.transcript}
                    role="builder"
                    compact
                    onSendTyped={(payload) => store.sendUtterance(payload)}
                  />
                </div>
                <MicButtonSlot
                  role="builder"
                  onSendUtterance={(payload) => store.sendUtterance(payload)}
                />
              </aside>
            ) : null}
          </div>

          {/* Mobile slide-over chat sheet when toggled on narrow/phone landscape */}
          {chatDrawerOpen ? (
            <div className="md:hidden fixed inset-y-14 right-2 w-72 max-w-[85vw] z-40 flex flex-col gap-2 pointer-events-auto">
              <div className="flex-1 min-h-0 shadow-chunky rounded-2xl">
                <TranscriptPanelSlot
                  utterances={store.transcript}
                  role="builder"
                  compact
                  onSendTyped={(payload) => store.sendUtterance(payload)}
                />
              </div>
              <MicButtonSlot
                role="builder"
                onSendUtterance={(payload) => store.sendUtterance(payload)}
              />
            </div>
          ) : null}

          {/* Grouped Builder Tray */}
          <BuilderTray
            tray={scene.tray}
            remainingMap={remainingMap}
            selectedTrayKey={selectedTrayKey}
            onSelectTrayItem={(entry) => {
              setSelectedTrayKey((prev) => (prev === entry.key ? null : entry.key));
              setSelectedPlacedId(null);
            }}
            onStartTrayDrag={handleStartTrayDrag}
          />

          {/* Done confirmation modal */}
          {confirmDoneOpen ? (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div className="card-chunky max-w-sm w-full p-6 bg-surface text-center space-y-4 animate-pop-in">
                <h2 className="text-2xl font-display font-bold text-ink">
                  {UI_STRINGS.builder.doneConfirmTitle}
                </h2>
                <p className="text-sm font-medium text-ink-muted">
                  {UI_STRINGS.builder.doneConfirmBody(buildPlacements.length)}
                </p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  <button
                    type="button"
                    onClick={() => setConfirmDoneOpen(false)}
                    className="btn-neutral flex-1"
                  >
                    {UI_STRINGS.builder.doneConfirmNo}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDoneOpen(false);
                      store.markDone();
                    }}
                    className="btn-builder flex-1"
                  >
                    {UI_STRINGS.builder.doneConfirmYes}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* REVEAL / DEBRIEF */}
      {(phase === "reveal" || phase === "debrief") && store.reveal ? (
        <main className="flex-1 pb-10">
          <RevealSequence
            scene={scene}
            target={store.reveal.target}
            build={store.reveal.build}
            score={store.reveal.score}
            debrief={store.debrief}
            evidence={store.evidence}
            players={roomState.players}
            viHints={viHints}
            roundId={store.reveal.roundId ?? roomState.roundId}
            onNextRound={() => store.nextRound()}
          />
        </main>
      ) : null}

      {isMockMode() ? <MockToolbar /> : null}
    </div>
  );
}
