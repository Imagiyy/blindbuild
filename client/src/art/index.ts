import type { Fixture } from "@bb/shared";
import type { ComponentType } from "react";
import {
  ArmchairArt,
  BedArt,
  ChairArt,
  RugArt,
  SofaArt,
  TableArt,
  TvArt,
  WardrobeArt,
} from "./bedroomLiving.js";
import {
  BoardFixtureArt,
  DoorFixtureArt,
  RugFixtureArt,
  WallShelfFixtureArt,
  WindowFixtureArt,
} from "./fixtures.js";
import {
  FridgeArt,
  HospitalBedArt,
  IvStandArt,
  ReceptionDeskArt,
  SinkArt,
  StoveArt,
  SuitcaseArt,
} from "./kitchenHospital.js";
import {
  BallArt,
  CatArt,
  ClockArt,
  CupArt,
  DogArt,
  GuitarArt,
  LampArt,
  PlantArt,
} from "./propsPets.js";
import {
  BinArt,
  BookshelfArt,
  DeskArt,
  LaptopArt,
  PictureFrameArt,
  StudentDeskArt,
  TeacherDeskArt,
  WhiteboardArt,
} from "./studySchool.js";
import type { FixtureArtProps, ObjectArtProps } from "./types.js";

export type { ObjectArtProps, FixtureArtProps } from "./types.js";
export { getColorSwatchHex, getTone, OUTLINE } from "./palette.js";

/**
 * Registry mapping every `CATALOG` kind (31 total) to its hand-coded flat top-down SVG component.
 * Orientation convention matches `shared/src/catalog.ts`:
 *   0 deg = facing front/bottom (y+)
 */
export const OBJECT_ART: Record<string, ComponentType<ObjectArtProps>> = {
  bed: BedArt,
  desk: DeskArt,
  chair: ChairArt,
  lamp: LampArt,
  sofa: SofaArt,
  armchair: ArmchairArt,
  table: TableArt,
  plant: PlantArt,
  bookshelf: BookshelfArt,
  wardrobe: WardrobeArt,
  rug: RugArt,
  tv: TvArt,
  clock: ClockArt,
  cat: CatArt,
  dog: DogArt,
  ball: BallArt,
  guitar: GuitarArt,
  laptop: LaptopArt,
  cup: CupArt,
  picture_frame: PictureFrameArt,
  bin: BinArt,
  teacher_desk: TeacherDeskArt,
  student_desk: StudentDeskArt,
  whiteboard: WhiteboardArt,
  fridge: FridgeArt,
  stove: StoveArt,
  sink: SinkArt,
  reception_desk: ReceptionDeskArt,
  suitcase: SuitcaseArt,
  hospital_bed: HospitalBedArt,
  iv_stand: IvStandArt,
};

export const FIXTURE_ART: Record<Fixture["kind"], ComponentType<FixtureArtProps>> = {
  door: DoorFixtureArt,
  window: WindowFixtureArt,
  rug: RugFixtureArt,
  wall_shelf: WallShelfFixtureArt,
  board: BoardFixtureArt,
};
