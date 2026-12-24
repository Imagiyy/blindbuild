import { expect, test } from "@playwright/test";
import {
  TUTORIAL_PERFECT_PLACEMENTS,
  attachSocketFrameRecorder,
  createRoomAndJoin,
  finishRound,
  hasKeyDeep,
  selectTutorialAndStart,
  tapPlaceItem,
  type SocketFrameRecorder,
} from "./helpers.js";

test("security: builder never receives target before reveal; describer never receives build during play", async ({
  browser,
}) => {
  const recorders: {
    describer: SocketFrameRecorder | null;
    builder: SocketFrameRecorder | null;
  } = {
    describer: null,
    builder: null,
  };

  const { describerContext, builderContext, describerPage, builderPage } = await createRoomAndJoin(
    browser,
    {
      beforeNavigate: async (dCtx, dPage, bCtx, bPage) => {
        recorders.describer = await attachSocketFrameRecorder(dCtx, dPage);
        recorders.builder = await attachSocketFrameRecorder(bCtx, bPage);
      },
    },
  );

  try {
    const dRec = recorders.describer;
    const bRec = recorders.builder;
    if (!dRec || !bRec) {
      throw new Error("Expected Socket.IO frame recorders to be attached before navigation");
    }

    await selectTutorialAndStart(describerPage, builderPage);

    // Place one item so build:state fires for both players during `playing`.
    await tapPlaceItem(builderPage, TUTORIAL_PERFECT_PLACEMENTS[0]!);
    await expect(describerPage.getByText(/partner has placed 1 object/i)).toBeVisible();

    // Snapshot every frame received BEFORE `game:reveal`.
    const builderPreReveal = [...bRec.events];
    const describerPreReveal = [...dRec.events];

    // Guard against vacuous passes: confirm real Socket.IO events were recorded.
    const builderRoomStates = builderPreReveal.filter((e) => e.event === "room:state");
    expect(builderRoomStates.length).toBeGreaterThan(0);
    expect(
      builderPreReveal.some((e) => e.event === "build:state"),
      "Builder should receive build:state during playing",
    ).toBe(true);

    const describerBuildStates = describerPreReveal.filter((e) => e.event === "build:state");
    expect(
      describerBuildStates.some((e) => {
        const data = e.data as { placedCount?: number } | null;
        return typeof data?.placedCount === "number" && data.placedCount >= 1;
      }),
      "Describer should receive build:state with placedCount >= 1",
    ).toBe(true);

    // 1. Builder MUST NOT receive `target` anywhere in any pre-reveal frame.
    const builderRevealEarly = builderPreReveal.filter(
      (e) => e.event === "game:reveal" || e.event === "game:debrief",
    );
    expect(builderRevealEarly, "Builder received reveal/debrief before Done").toEqual([]);

    for (const frame of builderPreReveal) {
      expect(
        hasKeyDeep(frame.data, "target"),
        `Builder frame "${frame.event}" leaked a "target" field before reveal: ${frame.raw}`,
      ).toBe(false);
    }

    // 2. Describer MUST NOT receive `build` array or `placements` before reveal.
    const describerRevealEarly = describerPreReveal.filter(
      (e) => e.event === "game:reveal" || e.event === "game:debrief",
    );
    expect(describerRevealEarly, "Describer received reveal/debrief before Done").toEqual([]);

    for (const frame of describerPreReveal) {
      if (frame.event === "room:state" || frame.event === "build:state") {
        expect(
          hasKeyDeep(frame.data, "build"),
          `Describer frame "${frame.event}" leaked a "build" field before reveal: ${frame.raw}`,
        ).toBe(false);
        expect(
          hasKeyDeep(frame.data, "placements"),
          `Describer frame "${frame.event}" leaked "placements" before reveal: ${frame.raw}`,
        ).toBe(false);
      }
    }

    // 3. Finish round and prove our frame recorder captures `game:reveal` containing `target` & `build`.
    await finishRound(builderPage);
    await expect
      .poll(() => bRec.events.some((e) => e.event === "game:reveal"), { timeout: 10_000 })
      .toBe(true);
    await expect
      .poll(() => dRec.events.some((e) => e.event === "game:reveal"), { timeout: 10_000 })
      .toBe(true);

    const builderRevealFrame = bRec.events.find((e) => e.event === "game:reveal");
    expect(hasKeyDeep(builderRevealFrame?.data, "target")).toBe(true);
    expect(hasKeyDeep(builderRevealFrame?.data, "build")).toBe(true);
  } finally {
    await recorders.describer?.dispose();
    await recorders.builder?.dispose();
    await describerContext.close();
    await builderContext.close();
  }
});
