import type { ErrorType } from "../types.js";

/** Tunable weights and thresholds for deterministic scoring (BUILD_BRIEF §9). */
export const SCORING_CONFIG = {
  position: {
    d0: 1.0,
    d1: 0.7,
    d2: 0.4,
    d3Plus: 0,
  },
  penalties: {
    wrongRotation: 0.7,
    wrongColor: 0.5,
  },
  blend: {
    position: 0.6,
    relation: 0.4,
  },
  stars: {
    three: 85,
    two: 65,
    one: 40,
  },
  relations: {
    nearestAnchors: 2,
    maxAnchorDistance: 3,
    alignThreshold: 0.5,
    betweenAxisTolerance: 1.5,
    betweenMinSpan: 1.0,
  },
  matching: {
    bruteForceLimit: 4,
    bruteForceMaxPool: 6,
    swapMaxDistance: 1,
  },
  /** Highest to lowest priority when deduplicating errors per instance. */
  errorPriority: [
    "wrong_color",
    "wrong_support",
    "wrong_side",
    "wrong_depth",
    "wrong_rotation",
    "wrong_position",
  ] as readonly ErrorType[],
} as const;

/** Tunable window and scoring weights for utterance attribution (BUILD_BRIEF §9.6). */
export const ATTRIBUTION_CONFIG = {
  windowBeforeMs: 25_000,
  windowAfterMs: 3_000,
  maxQuotes: 2,
  weights: {
    objectMention: 3,
    referenceMention: 2,
    spatialPhrase: 2,
    proximityStepMs: 5_000,
  },
} as const;
