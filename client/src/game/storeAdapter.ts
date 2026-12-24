import { useGameStore as useRealGameStore } from "../store.js";
import { isMockMode, useMockGameStore } from "./mockStore.js";
import type { GameStoreState } from "./storeTypes.js";

const ACTIVE_STORE = isMockMode() ? useMockGameStore : useRealGameStore;

/**
 * Single adapter import point for game pages.
 * Uses Lane A's live Socket.IO Zustand store by default, and switches to `mockStore.ts`
 * when `VITE_MOCK=1` or `?mock=1` is active.
 */
export function useGameStore(): GameStoreState {
  return ACTIVE_STORE();
}

export { isMockMode };
