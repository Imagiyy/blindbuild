import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getSpeechRecognitionConstructor,
  type SpeechController,
  type SpeechPermissionState,
  type SpeechRecognitionErrorEventLike,
  type SpeechRecognitionEventLike,
  type SpeechRecognitionInstance,
  type SpeechStatus,
  type UseSpeechOptions,
} from "./speechTypes.js";

const DEFAULT_LANG = "en-US";
const DEFAULT_MAX_INTERIM_PER_SEC = 4;
const BASE_BACKOFF_MS = 500;
const MIN_RESTART_DELAY_MS = 180;
const MAX_BACKOFF_MS = 10_000;
const MAX_CONSECUTIVE_ERRORS = 6;

function normalizeConfidence(raw: number | undefined): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  if (raw < 0) return 0;
  if (raw > 1) return 1;
  return raw;
}

export function useSpeech(options: UseSpeechOptions = {}): SpeechController {
  const {
    enabled = true,
    lang = DEFAULT_LANG,
    autoRestart = true,
    maxInterimPerSec = DEFAULT_MAX_INTERIM_PER_SEC,
    onFinal,
    onInterim,
  } = options;

  const isSupported = useMemo(() => getSpeechRecognitionConstructor() !== null, []);
  const [isListening, setIsListening] = useState(false);
  const [permissionState, setPermissionState] = useState<SpeechPermissionState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [interim, setInterim] = useState("");

  const onFinalRef = useRef(onFinal);
  const onInterimRef = useRef(onInterim);
  const enabledRef = useRef(enabled);
  const autoRestartRef = useRef(autoRestart);
  const langRef = useRef(lang);
  const permissionRef = useRef<SpeechPermissionState>("idle");
  const minInterimIntervalMs = Math.max(100, Math.floor(1000 / Math.max(1, maxInterimPerSec)));

  onFinalRef.current = onFinal;
  onInterimRef.current = onInterim;
  enabledRef.current = enabled;
  autoRestartRef.current = autoRestart;
  langRef.current = lang;
  permissionRef.current = permissionState;

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mountedRef = useRef(false);
  const shouldListenRef = useRef(false);
  const activeRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const throttleTimerRef = useRef<number | null>(null);
  const lastInterimEmitRef = useRef(0);
  const pendingInterimRef = useRef<string | null>(null);
  const errorCountRef = useRef(0);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const clearThrottleTimer = useCallback(() => {
    if (throttleTimerRef.current !== null) {
      window.clearTimeout(throttleTimerRef.current);
      throttleTimerRef.current = null;
    }
    pendingInterimRef.current = null;
  }, []);

  const emitInterimThrottled = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const now = Date.now();
      const elapsed = now - lastInterimEmitRef.current;

      if (elapsed >= minInterimIntervalMs) {
        clearThrottleTimer();
        lastInterimEmitRef.current = now;
        onInterimRef.current?.(trimmed);
        return;
      }

      pendingInterimRef.current = trimmed;
      if (throttleTimerRef.current === null) {
        throttleTimerRef.current = window.setTimeout(() => {
          throttleTimerRef.current = null;
          const queued = pendingInterimRef.current;
          pendingInterimRef.current = null;
          if (queued && shouldListenRef.current && mountedRef.current) {
            lastInterimEmitRef.current = Date.now();
            onInterimRef.current?.(queued);
          }
        }, minInterimIntervalMs - elapsed);
      }
    },
    [clearThrottleTimer, minInterimIntervalMs],
  );

  const startRecognitionRef = useRef<() => void>(() => {});

  const scheduleRestart = useCallback(
    (delayMs: number) => {
      clearRestartTimer();
      restartTimerRef.current = window.setTimeout(() => {
        restartTimerRef.current = null;
        if (
          !mountedRef.current ||
          !shouldListenRef.current ||
          !enabledRef.current ||
          !autoRestartRef.current ||
          permissionRef.current === "denied"
        ) {
          return;
        }
        startRecognitionRef.current();
      }, delayMs);
    },
    [clearRestartTimer],
  );

  const teardownInstance = useCallback((instance: SpeechRecognitionInstance | null) => {
    if (!instance) return;
    instance.onstart = null;
    instance.onend = null;
    instance.onresult = null;
    instance.onerror = null;
    try {
      instance.abort();
    } catch {
      // ignore invalid state errors during teardown
    }
  }, []);

  const startRecognition = useCallback(() => {
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor || !mountedRef.current || !enabledRef.current || permissionRef.current === "denied") {
      return;
    }
    if (activeRef.current) return;

    clearRestartTimer();
    let instance = recognitionRef.current;
    if (!instance) {
      instance = new Ctor();
      recognitionRef.current = instance;
    }

    instance.continuous = true;
    instance.interimResults = true;
    instance.lang = langRef.current;

    instance.onstart = () => {
      activeRef.current = true;
      if (!mountedRef.current) return;
      setIsListening(true);
      setError(null);
      if (permissionRef.current !== "granted") {
        permissionRef.current = "granted";
        setPermissionState("granted");
      }
    };

    instance.onresult = (event: SpeechRecognitionEventLike) => {
      if (!mountedRef.current) return;
      errorCountRef.current = 0;

      let interimBuffer = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alt = result?.[0];
        if (!result || !alt) continue;
        const transcript = alt.transcript;
        if (result.isFinal) {
          const finalText = transcript.trim();
          if (finalText) {
            clearThrottleTimer();
            setInterim("");
            onFinalRef.current?.(finalText, normalizeConfidence(alt.confidence));
          }
        } else {
          interimBuffer += transcript;
        }
      }

      const trimmedInterim = interimBuffer.trim();
      setInterim(trimmedInterim);
      if (trimmedInterim) {
        emitInterimThrottled(trimmedInterim);
      }
    };

    instance.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (!mountedRef.current) return;
      const code = event.error;

      if (code === "not-allowed" || code === "service-not-allowed") {
        permissionRef.current = "denied";
        shouldListenRef.current = false;
        activeRef.current = false;
        clearRestartTimer();
        clearThrottleTimer();
        setPermissionState("denied");
        setIsListening(false);
        setInterim("");
        setError("Microphone permission denied.");
        return;
      }

      if (code === "no-speech" || code === "aborted") {
        return;
      }

      errorCountRef.current += 1;
      if (code === "audio-capture") {
        setError("No microphone found.");
      } else if (code === "network") {
        setError("Speech network error. Retrying...");
      } else {
        setError(`Speech error (${code}).`);
      }

      if (errorCountRef.current >= MAX_CONSECUTIVE_ERRORS) {
        shouldListenRef.current = false;
        clearRestartTimer();
      }
    };

    instance.onend = () => {
      activeRef.current = false;
      if (!mountedRef.current) return;
      setIsListening(false);
      setInterim("");
      clearThrottleTimer();

      if (
        shouldListenRef.current &&
        enabledRef.current &&
        autoRestartRef.current &&
        permissionRef.current !== "denied" &&
        errorCountRef.current < MAX_CONSECUTIVE_ERRORS
      ) {
        const delay =
          errorCountRef.current > 0
            ? Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** (errorCountRef.current - 1))
            : MIN_RESTART_DELAY_MS;
        scheduleRestart(delay);
      }
    };

    try {
      activeRef.current = true;
      instance.start();
    } catch {
      activeRef.current = false;
      errorCountRef.current += 1;
      if (shouldListenRef.current && errorCountRef.current < MAX_CONSECUTIVE_ERRORS) {
        const delay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** (errorCountRef.current - 1));
        scheduleRestart(delay);
      }
    }
  }, [clearRestartTimer, clearThrottleTimer, emitInterimThrottled, scheduleRestart]);

  startRecognitionRef.current = startRecognition;

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    clearRestartTimer();
    clearThrottleTimer();
    if (mountedRef.current) {
      setInterim("");
    }

    const instance = recognitionRef.current;
    if (instance && activeRef.current) {
      try {
        instance.stop();
      } catch {
        activeRef.current = false;
        if (mountedRef.current) {
          setIsListening(false);
        }
      }
    } else if (mountedRef.current) {
      setIsListening(false);
    }
  }, [clearRestartTimer, clearThrottleTimer]);

  const start = useCallback(() => {
    if (!isSupported || !enabledRef.current || permissionRef.current === "denied") {
      return;
    }
    errorCountRef.current = 0;
    shouldListenRef.current = true;
    setError(null);
    startRecognition();
  }, [isSupported, startRecognition]);

  // Stop listening automatically whenever `enabled` turns false (e.g. phase leaves playing).
  useEffect(() => {
    if (!enabled && (shouldListenRef.current || activeRef.current)) {
      stop();
    }
  }, [enabled, stop]);

  // Track mount lifetime (React 18 StrictMode safe) and clean up on unmount.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      shouldListenRef.current = false;
      activeRef.current = false;
      clearRestartTimer();
      clearThrottleTimer();
      teardownInstance(recognitionRef.current);
      recognitionRef.current = null;
    };
  }, [clearRestartTimer, clearThrottleTimer, teardownInstance]);

  const status: SpeechStatus = !isSupported
    ? "unsupported"
    : permissionState === "denied"
      ? "denied"
      : isListening
        ? "listening"
        : "idle";

  return {
    isSupported,
    isListening,
    permissionState,
    status,
    error,
    interim,
    start,
    stop,
  };
}
