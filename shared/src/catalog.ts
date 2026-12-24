import type { Fixture, ObjectKind } from "./types.js";

/** Human-readable labels for scene fixtures used in relations and error messages. */
export const FIXTURE_LABELS: Record<Fixture["kind"], string> = {
  door: "door",
  window: "window",
  rug: "rug",
  wall_shelf: "wall shelf",
  board: "board",
};

/** Synonyms for fixtures so utterance attribution catches everyday phrasing. */
export const FIXTURE_SYNONYMS: Record<Fixture["kind"], string[]> = {
  door: ["doorway", "entrance", "entryway"],
  window: ["windows"],
  rug: ["carpet", "mat", "area rug"],
  wall_shelf: ["shelf", "shelves", "wall rack"],
  board: ["blackboard", "whiteboard", "chalkboard"],
};

/**
 * Rotation convention (top-down view, row 0 = back wall, highest row = front/door):
 * - 0 deg: default upright orientation, facing front/bottom (y+)
 * - 90 deg: rotated clockwise, facing right (x+)
 * - 180 deg: facing back/top (y-)
 * - 270 deg: facing left (x-)
 *
 * Footprints are specified in grid cells before rotation.
 * Lane C owns ongoing updates to this catalog.
 */
export const CATALOG: Record<string, ObjectKind> = {
  bed: {
    kind: "bed",
    label: "bed",
    synonyms: ["single bed", "double bed", "mattress"],
    footprint: { w: 2, h: 3 },
    orientable: true,
    colors: ["white", "blue", "red", "green", "brown"],
  },
  desk: {
    kind: "desk",
    label: "desk",
    synonyms: ["study table", "work desk", "writing desk"],
    footprint: { w: 2, h: 1 },
    orientable: true,
    colors: ["brown", "white", "black"],
  },
  chair: {
    kind: "chair",
    label: "chair",
    synonyms: ["seat", "desk chair", "stool"],
    footprint: { w: 1, h: 1 },
    orientable: true,
    colors: ["brown", "white", "black", "red", "blue", "green"],
  },
  lamp: {
    kind: "lamp",
    label: "lamp",
    synonyms: ["light", "table lamp", "desk lamp", "floor lamp"],
    footprint: { w: 1, h: 1 },
    orientable: false,
    colors: ["red", "blue", "green", "yellow", "white", "black"],
    canStackOn: ["desk", "table", "reception_desk", "teacher_desk"],
  },
  sofa: {
    kind: "sofa",
    label: "sofa",
    synonyms: ["couch", "settee"],
    footprint: { w: 3, h: 1 },
    orientable: true,
    colors: ["blue", "red", "green", "brown", "white", "black"],
  },
  armchair: {
    kind: "armchair",
    label: "armchair",
    synonyms: ["lounge chair", "big chair", "comfort chair"],
    footprint: { w: 1, h: 1 },
    orientable: true,
    colors: ["red", "blue", "green", "yellow", "brown", "white"],
  },
  table: {
    kind: "table",
    label: "table",
    synonyms: ["dining table", "coffee table", "side table"],
    footprint: { w: 2, h: 2 },
    orientable: false,
    colors: ["brown", "white", "black"],
  },
  plant: {
    kind: "plant",
    label: "plant",
    synonyms: ["potted plant", "flowerpot", "tree", "fern"],
    footprint: { w: 1, h: 1 },
    orientable: false,
  },
  bookshelf: {
    kind: "bookshelf",
    label: "bookshelf",
    synonyms: ["bookcase", "shelf", "shelves"],
    footprint: { w: 2, h: 1 },
    orientable: true,
    colors: ["brown", "white", "black"],
  },
  wardrobe: {
    kind: "wardrobe",
    label: "wardrobe",
    synonyms: ["closet", "cupboard", "cabinet"],
    footprint: { w: 2, h: 1 },
    orientable: true,
    colors: ["brown", "white", "black"],
  },
  rug: {
    kind: "rug",
    label: "rug",
    synonyms: ["carpet", "mat"],
    footprint: { w: 3, h: 2 },
    orientable: false,
    colors: ["red", "blue", "green", "yellow", "white", "brown"],
  },
  tv: {
    kind: "tv",
    label: "TV",
    synonyms: ["television", "screen", "telly"],
    footprint: { w: 2, h: 1 },
    orientable: true,
    canStackOn: ["table", "desk"],
  },
  clock: {
    kind: "clock",
    label: "clock",
    synonyms: ["wall clock", "alarm clock"],
    footprint: { w: 1, h: 1 },
    orientable: false,
    colors: ["white", "black", "red", "blue", "yellow"],
    canStackOn: ["desk", "table", "bookshelf"],
  },
  cat: {
    kind: "cat",
    label: "cat",
    synonyms: ["kitten", "kitty"],
    footprint: { w: 1, h: 1 },
    orientable: true,
    colors: ["white", "black", "brown", "yellow"],
    canStackOn: ["bed", "sofa", "armchair", "rug"],
  },
  dog: {
    kind: "dog",
    label: "dog",
    synonyms: ["puppy", "hound"],
    footprint: { w: 1, h: 1 },
    orientable: true,
    colors: ["brown", "black", "white", "yellow"],
    canStackOn: ["rug", "bed", "sofa"],
  },
  ball: {
    kind: "ball",
    label: "ball",
    synonyms: ["soccer ball", "football", "toy ball"],
    footprint: { w: 1, h: 1 },
    orientable: false,
    colors: ["red", "blue", "green", "yellow", "white"],
  },
  guitar: {
    kind: "guitar",
    label: "guitar",
    synonyms: ["acoustic guitar", "instrument"],
    footprint: { w: 1, h: 2 },
    orientable: true,
    colors: ["brown", "black", "red", "yellow"],
  },
  laptop: {
    kind: "laptop",
    label: "laptop",
    synonyms: ["computer", "notebook"],
    footprint: { w: 1, h: 1 },
    orientable: true,
    colors: ["black", "white", "blue", "red"],
    canStackOn: ["desk", "table", "teacher_desk", "student_desk", "reception_desk"],
  },
  cup: {
    kind: "cup",
    label: "cup",
    synonyms: ["mug", "coffee cup", "tea cup", "glass"],
    footprint: { w: 1, h: 1 },
    orientable: false,
    colors: ["red", "blue", "green", "yellow", "white", "black"],
    canStackOn: ["desk", "table", "teacher_desk", "student_desk", "reception_desk"],
  },
  picture_frame: {
    kind: "picture_frame",
    label: "picture frame",
    synonyms: ["frame", "photo", "painting", "poster"],
    footprint: { w: 1, h: 1 },
    orientable: true,
    colors: ["brown", "black", "white", "yellow"],
    canStackOn: ["desk", "table", "bookshelf"],
  },
  bin: {
    kind: "bin",
    label: "bin",
    synonyms: ["trash can", "rubbish bin", "wastebasket", "garbage bin"],
    footprint: { w: 1, h: 1 },
    orientable: false,
    colors: ["black", "white", "blue", "green", "red"],
  },
  teacher_desk: {
    kind: "teacher_desk",
    label: "teacher's desk",
    synonyms: ["teacher desk", "front desk", "big desk"],
    footprint: { w: 3, h: 1 },
    orientable: true,
    colors: ["brown", "white"],
  },
  student_desk: {
    kind: "student_desk",
    label: "student desk",
    synonyms: ["small desk", "pupil desk", "school desk"],
    footprint: { w: 2, h: 1 },
    orientable: true,
    colors: ["brown", "blue", "white"],
  },
  whiteboard: {
    kind: "whiteboard",
    label: "whiteboard",
    synonyms: ["board", "dry erase board", "marker board"],
    footprint: { w: 3, h: 1 },
    orientable: true,
  },
  fridge: {
    kind: "fridge",
    label: "fridge",
    synonyms: ["refrigerator", "freezer", "icebox"],
    footprint: { w: 1, h: 1 },
    orientable: true,
    colors: ["white", "black", "red", "blue"],
  },
  stove: {
    kind: "stove",
    label: "stove",
    synonyms: ["cooker", "oven", "range"],
    footprint: { w: 2, h: 1 },
    orientable: true,
    colors: ["white", "black"],
  },
  sink: {
    kind: "sink",
    label: "sink",
    synonyms: ["wash basin", "kitchen sink", "basin"],
    footprint: { w: 2, h: 1 },
    orientable: true,
    colors: ["white", "black"],
  },
  reception_desk: {
    kind: "reception_desk",
    label: "reception desk",
    synonyms: ["front desk", "counter", "hotel desk", "check-in desk"],
    footprint: { w: 3, h: 1 },
    orientable: true,
    colors: ["brown", "white", "black"],
  },
  suitcase: {
    kind: "suitcase",
    label: "suitcase",
    synonyms: ["luggage", "bag", "travel bag", "case"],
    footprint: { w: 1, h: 1 },
    orientable: true,
    colors: ["red", "blue", "black", "brown", "green", "yellow"],
  },
  hospital_bed: {
    kind: "hospital_bed",
    label: "hospital bed",
    synonyms: ["patient bed", "medical bed"],
    footprint: { w: 2, h: 3 },
    orientable: true,
    colors: ["white", "blue"],
  },
  iv_stand: {
    kind: "iv_stand",
    label: "IV stand",
    synonyms: ["drip stand", "drip", "IV pole", "infusion stand"],
    footprint: { w: 1, h: 1 },
    orientable: false,
  },
};

export const CATALOG_LIST: ObjectKind[] = Object.values(CATALOG);

export function getRotatedFootprint(
  kind: ObjectKind,
  rotation: 0 | 90 | 180 | 270,
): { w: number; h: number } {
  if (rotation === 90 || rotation === 270) {
    return { w: kind.footprint.h, h: kind.footprint.w };
  }
  return { w: kind.footprint.w, h: kind.footprint.h };
}
