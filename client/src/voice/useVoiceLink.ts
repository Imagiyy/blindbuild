import {
  CLIENT_EVENTS,
  SERVER_EVENTS,
  type RtcSignalPayload,
  type RtcSignalRelayPayload,
} from "@bb/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { socket } from "../net/socket.js";
import { clearPartnerLevels, recordPartnerLevel } from "./voiceActivity.js";

/**
 * Peer-to-peer voice between the two players (WebRTC audio).
 *
 * - Signalling goes through the game socket (`rtc:signal`); the server relays it to the partner only.
 * - Audio never touches our server.
 * - Uses the "perfect negotiation" pattern, so both sides may offer at once without glare bugs.
 *   The polite peer is the one with the larger playerId.
 * - Every signal carries `conn` (the sender's peer-connection id) and `to` (the receiver's, once
 *   known). Signals meant for a connection we already closed are dropped, and a remote connection
 *   the partner replaced is never adopted again. Without this, offers and ICE candidates still in
 *   flight from a closed connection could land on the new one after a "hello" and fail the call.
 * - Signals are handled one at a time, in arrival order.
 * - Speech-to-text (Web Speech API) runs separately on each player's own mic, so transcripts stay
 *   attributed to the right speaker.
 */

export type VoiceStatus =
  | "off"
  | "waiting" // enabled, but the partner isn't here yet
  | "requesting" // asking for mic permission
  | "connecting"
  | "connected"
  | "reconnecting"
  | "failed"
  | "denied"
  | "unsupported";

export interface VoiceLinkOptions {
  enabled: boolean;
  selfId: string | null;
  partnerId: string | null;
  partnerConnected: boolean;
}

export interface VoiceLink {
  status: VoiceStatus;
  muted: boolean;
  partnerSpeaking: boolean;
  needsAudioUnlock: boolean;
  toggleMute: () => void;
  unlockAudio: () => void;
}

type IceConfig = { iceServers: RTCIceServer[] };
let iceConfigPromise: Promise<IceConfig> | null = null;

function loadIceConfig(): Promise<IceConfig> {
  if (!iceConfigPromise) {
    iceConfigPromise = fetch("/api/rtc-config")
      .then((r) =>
        r.ok ? (r.json() as Promise<IceConfig>) : Promise.reject(new Error("rtc-config")),
      )
      .catch(() => ({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] }));
  }
  return iceConfigPromise;
}

export function isVoiceSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.RTCPeerConnection === "function" &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

const SPEAKING_RMS_THRESHOLD = 0.035;

function newConnId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function useVoiceLink({
  enabled,
  selfId,
  partnerId,
  partnerConnected,
}: VoiceLinkOptions): VoiceLink {
  const [status, setStatus] = useState<VoiceStatus>("off");
  const [muted, setMuted] = useState(false);
  const [partnerSpeaking, setPartnerSpeaking] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);
  const queueRef = useRef<RtcSignalRelayPayload[]>([]);
  const mutedRef = useRef(false);
  const sessionRef = useRef(0);
  const localConnRef = useRef<string | null>(null);
  const remoteConnRef = useRef<string | null>(null);
  const retiredRemoteRef = useRef<Set<string>>(new Set());
  const signalChainRef = useRef<Promise<void>>(Promise.resolve());

  const active = enabled && Boolean(selfId) && Boolean(partnerId) && partnerConnected;
  const polite = Boolean(selfId && partnerId && selfId > partnerId);

  const send = useCallback((payload: RtcSignalPayload, conn = localConnRef.current) => {
    socket.emit(CLIENT_EVENTS.RTC_SIGNAL, {
      ...payload,
      ...(conn ? { conn } : {}),
      ...(remoteConnRef.current ? { to: remoteConnRef.current } : {}),
    });
  }, []);

  const stopMeter = useCallback(() => {
    if (meterTimerRef.current !== null) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    void audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    clearPartnerLevels();
    setPartnerSpeaking(false);
  }, []);

  const startMeter = useCallback(
    (stream: MediaStream) => {
      stopMeter();
      try {
        const Ctx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Float32Array(analyser.fftSize);
        audioCtxRef.current = ctx;
        meterTimerRef.current = window.setInterval(() => {
          if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += v * v;
          const rms = Math.sqrt(sum / buf.length);
          const speaking = rms > SPEAKING_RMS_THRESHOLD;
          recordPartnerLevel(speaking);
          setPartnerSpeaking(speaking);
        }, 150);
      } catch {
        // The meter is cosmetic: ignore failures.
      }
    },
    [stopMeter],
  );

  const closePeer = useCallback(() => {
    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onnegotiationneeded = null;
      pc.onconnectionstatechange = null;
      pc.close();
    }
    if (audioElRef.current) audioElRef.current.srcObject = null;
    stopMeter();
    makingOfferRef.current = false;
    ignoreOfferRef.current = false;
  }, [stopMeter]);

  const handleSignalRef = useRef<(msg: RtcSignalRelayPayload) => Promise<void>>(async () => {});

  const createPeer = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    closePeer();
    const session = sessionRef.current;
    const config = await loadIceConfig();
    if (session !== sessionRef.current) return;

    const pc = new RTCPeerConnection(config);
    pcRef.current = pc;
    const conn = newConnId();
    localConnRef.current = conn;
    // A new local connection is not paired with any remote one until the partner answers it.
    remoteConnRef.current = null;

    pc.onicecandidate = ({ candidate }) => {
      send({ candidate: candidate ? candidate.toJSON() : null } as RtcSignalPayload, conn);
    };

    pc.onnegotiationneeded = async () => {
      try {
        makingOfferRef.current = true;
        await pc.setLocalDescription();
        const desc = pc.localDescription;
        if (desc && (desc.type === "offer" || desc.type === "answer")) {
          send({ description: { type: desc.type, sdp: desc.sdp } }, conn);
        }
      } catch (err) {
        console.warn("[voice] negotiation failed", err);
      } finally {
        makingOfferRef.current = false;
      }
    };

    pc.ontrack = ({ streams, track }) => {
      const remote = streams[0] ?? new MediaStream([track]);
      let el = audioElRef.current;
      if (!el) {
        el = document.createElement("audio");
        el.autoplay = true;
        el.setAttribute("playsinline", "true");
        el.style.display = "none";
        document.body.appendChild(el);
        audioElRef.current = el;
      }
      el.srcObject = remote;
      el.play()
        .then(() => setNeedsAudioUnlock(false))
        .catch(() => setNeedsAudioUnlock(true));
      startMeter(remote);
    };

    pc.onconnectionstatechange = () => {
      switch (pc.connectionState) {
        case "connected":
          setStatus("connected");
          break;
        case "disconnected":
          setStatus("reconnecting");
          break;
        case "failed":
          setStatus("failed");
          pc.restartIce();
          break;
        default:
          break;
      }
    };

    for (const track of stream.getAudioTracks()) {
      track.enabled = !mutedRef.current;
      pc.addTrack(track, stream);
    }
    setStatus("connecting");

    // Drain signals that arrived while we were still asking for the mic.
    const queued = queueRef.current;
    queueRef.current = [];
    for (const msg of queued) await handleSignalRef.current(msg);
  }, [closePeer, send, startMeter]);

  handleSignalRef.current = async (msg: RtcSignalRelayPayload) => {
    if (!partnerId || msg.fromPlayerId !== partnerId) return;
    if (msg.conn && retiredRemoteRef.current.has(msg.conn)) return; // from a replaced connection

    if (!pcRef.current) {
      if (!msg.hello) queueRef.current.push(msg);
      return;
    }
    // Meant for one of our connections that is already closed.
    if (msg.to && msg.to !== localConnRef.current) return;

    if (msg.conn && msg.conn !== remoteConnRef.current) {
      if (remoteConnRef.current) {
        retiredRemoteRef.current.add(remoteConnRef.current);
        // Addressed to our current connection: the partner built a new one for us, so just pair.
        // Not addressed to us: they replaced theirs (reload, rejoin, voice toggled) and ours is
        // still paired with the old one, so start fresh before handling this signal.
        if (!msg.to) await createPeer();
      }
      remoteConnRef.current = msg.conn;
    } else if (msg.hello && !msg.conn && pcRef.current.remoteDescription) {
      // Older client without connection ids: keep the previous behaviour.
      await createPeer();
    }
    if (msg.hello) return;

    const pc = pcRef.current;
    if (!pc) return;

    try {
      if (msg.description) {
        const offerCollision =
          msg.description.type === "offer" &&
          (makingOfferRef.current || pc.signalingState !== "stable");
        ignoreOfferRef.current = !polite && offerCollision;
        if (ignoreOfferRef.current) return;
        await pc.setRemoteDescription(msg.description);
        if (msg.description.type === "offer") {
          await pc.setLocalDescription();
          const desc = pc.localDescription;
          if (desc && (desc.type === "offer" || desc.type === "answer")) {
            send({ description: { type: desc.type, sdp: desc.sdp } });
          }
        }
      } else if (msg.candidate !== undefined) {
        try {
          await pc.addIceCandidate(msg.candidate ?? undefined);
        } catch (err) {
          if (!ignoreOfferRef.current) console.warn("[voice] bad ICE candidate", err);
        }
      }
    } catch (err) {
      console.warn("[voice] signal handling failed", err);
    }
  };

  // Listen for relayed signals for the whole lifetime of the hook.
  useEffect(() => {
    const onSignal = (msg: RtcSignalRelayPayload) => {
      // One at a time: handling can await (createPeer, setRemoteDescription), and overlapping
      // handlers would apply signals out of order.
      signalChainRef.current = signalChainRef.current
        .then(() => handleSignalRef.current(msg))
        .catch((err) => console.warn("[voice] signal handling failed", err));
    };
    socket.on(SERVER_EVENTS.RTC_SIGNAL, onSignal);
    return () => {
      socket.off(SERVER_EVENTS.RTC_SIGNAL, onSignal);
    };
  }, []);

  // Start/stop the link as the room changes.
  useEffect(() => {
    if (!enabled) {
      setStatus("off");
      return;
    }
    if (!isVoiceSupported()) {
      setStatus("unsupported");
      return;
    }
    if (!active) {
      setStatus("waiting");
      return;
    }

    const session = ++sessionRef.current;
    let cancelled = false;

    (async () => {
      try {
        if (!localStreamRef.current) {
          setStatus("requesting");
          localStreamRef.current = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false,
          });
        }
        if (cancelled || session !== sessionRef.current) return;
        await createPeer();
        if (cancelled || session !== sessionRef.current) return;
        send({ hello: true });
      } catch (err) {
        if (cancelled) return;
        const name = (err as { name?: string })?.name;
        setStatus(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "failed");
      }
    })();

    return () => {
      cancelled = true;
      closePeer();
    };
  }, [enabled, active, partnerId, createPeer, closePeer, send]);

  // Release the mic when the hook unmounts or voice is switched off.
  useEffect(() => {
    if (enabled) return;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
  }, [enabled]);

  useEffect(
    () => () => {
      sessionRef.current += 1;
      closePeer();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      audioElRef.current?.remove();
      audioElRef.current = null;
    },
    [closePeer],
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      localStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
      return next;
    });
  }, []);

  const unlockAudio = useCallback(() => {
    void audioElRef.current
      ?.play()
      .then(() => setNeedsAudioUnlock(false))
      .catch(() => setNeedsAudioUnlock(true));
    void audioCtxRef.current?.resume().catch(() => undefined);
  }, []);

  return { status, muted, partnerSpeaking, needsAudioUnlock, toggleMute, unlockAudio };
}
