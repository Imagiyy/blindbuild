import type { Role } from "@bb/shared";
import { useSyncExternalStore } from "react";
import { isSpeechRecognitionSupported, type SpeechStatus } from "./speechTypes.js";

export interface SharedSpeechSnapshot {
  status: SpeechStatus;
  localInterim: string;
  activeRole: Role | null;
  ownerId: string | null;
}

function defaultSnapshot(): SharedSpeechSnapshot {
  return {
    status: isSpeechRecognitionSupported() ? "idle" : "unsupported",
    localInterim: "",
    activeRole: null,
    ownerId: null,
  };
}

let snapshot: SharedSpeechSnapshot = defaultSnapshot();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getSpeechSnapshot(): SharedSpeechSnapshot {
  return snapshot;
}

export function subscribeSpeechStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function updateSharedSpeechStatus(
  ownerId: string,
  patch: Partial<Pick<SharedSpeechSnapshot, "status" | "localInterim" | "activeRole">>,
): void {
  const next: SharedSpeechSnapshot = {
    status: patch.status ?? snapshot.status,
    localInterim: patch.localInterim ?? snapshot.localInterim,
    activeRole: patch.activeRole !== undefined ? patch.activeRole : snapshot.activeRole,
    ownerId,
  };
  if (
    next.status === snapshot.status &&
    next.localInterim === snapshot.localInterim &&
    next.activeRole === snapshot.activeRole &&
    next.ownerId === snapshot.ownerId
  ) {
    return;
  }
  snapshot = next;
  notify();
}

export function clearSharedSpeechOwner(ownerId: string): void {
  if (snapshot.ownerId !== ownerId) return;
  snapshot = defaultSnapshot();
  notify();
}

export function resetSharedSpeechStatus(): void {
  snapshot = defaultSnapshot();
  notify();
}

export function useSharedSpeechSnapshot(): SharedSpeechSnapshot {
  return useSyncExternalStore(subscribeSpeechStatus, getSpeechSnapshot, defaultSnapshot);
}
