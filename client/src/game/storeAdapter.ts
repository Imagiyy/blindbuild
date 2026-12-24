import { useMockGameStore, isMockMode } from "./mockStore.js";
import type { GameStoreState } from "./storeTypes.js";

/**
 * Single adapter import point for game pages.
 * After Lane A's `client/src/store.ts` merges, replace the non-mock branch with `useGameStore`
 * from `../store.js` when `!isMockMode()`.
 */
export function useGameStore(): GameStoreState {
  return useMockGameStore();
}

export { isMockMode };
