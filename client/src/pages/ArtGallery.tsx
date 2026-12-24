import { CATALOG_LIST, type Color, type Fixture, type Rotation } from "@bb/shared";
import { useState } from "react";
import { Link } from "react-router-dom";
import { FIXTURE_ART, OBJECT_ART, getColorSwatchHex } from "../art/index.js";

const ROTATIONS: Rotation[] = [0, 90, 180, 270];
const FIXTURES: Fixture["kind"][] = ["door", "window", "rug", "wall_shelf", "board"];

export function ArtGallery() {
  const [rotation, setRotation] = useState<Rotation>(0);

  return (
    <main className="min-h-screen px-4 py-8 md:px-8 max-w-7xl mx-auto">
      <header className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <Link to="/" className="text-sm font-bold text-describer hover:underline">
            ← Back to Blind Build
          </Link>
          <h1 className="text-4xl font-display font-bold text-ink mt-1">
            Art Gallery ({CATALOG_LIST.length} kinds + 5 fixtures)
          </h1>
          <p className="text-ink-muted text-sm mt-1">
            Hand-coded flat top-down SVGs. Convention: 0° faces front (y+), 90° faces right (x+),
            180° faces back (y-), 270° faces left (x-).
          </p>
        </div>

        <div className="flex items-center gap-2 card-chunky-sm p-2">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-muted px-2">
            Rotation
          </span>
          {ROTATIONS.map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => setRotation(deg)}
              className={`min-h-[40px] px-3 rounded-xl font-display font-semibold text-sm border-2 transition ${
                rotation === deg
                  ? "bg-describer text-white border-line shadow-chunky-pressed"
                  : "bg-canvas text-ink border-transparent hover:border-line/40"
              }`}
            >
              {deg}°
            </button>
          ))}
        </div>
      </header>

      {/* 40px readability check strip */}
      <section className="card-chunky p-5 mb-8">
        <h2 className="text-xl font-display font-bold mb-3">40px Readability Strip</h2>
        <div className="flex flex-wrap gap-2.5 items-center justify-center bg-[#F3E5CE] p-4 rounded-2xl border-2 border-line/20">
          {CATALOG_LIST.map((obj) => {
            const Art = OBJECT_ART[obj.kind];
            if (!Art) return null;
            const defaultColor: Color | undefined = obj.colors?.[0];
            return (
              <div
                key={obj.kind}
                title={`${obj.label} (${obj.footprint.w}×${obj.footprint.h})`}
                className="flex flex-col items-center gap-1"
              >
                <div
                  className="flex items-center justify-center"
                  style={{
                    width: obj.footprint.w * 36,
                    height: obj.footprint.h * 36,
                    maxWidth: 78,
                    maxHeight: 68,
                  }}
                >
                  <Art color={defaultColor} className="w-full h-full object-contain" />
                </div>
                <span className="text-[10px] font-semibold text-ink-muted leading-none">
                  {obj.kind}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Fixtures */}
      <section className="card-chunky p-5 mb-8">
        <h2 className="text-xl font-display font-bold mb-4">Room Fixtures (5)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {FIXTURES.map((kind) => {
            const FixtureArt = FIXTURE_ART[kind];
            const dims =
              kind === "rug"
                ? { w: 3, h: 2 }
                : kind === "window" || kind === "board"
                  ? { w: 3, h: 1 }
                  : { w: 2, h: 1 };
            return (
              <div
                key={kind}
                className="flex flex-col items-center justify-between gap-2 p-4 rounded-2xl bg-canvas border-2 border-line/20"
              >
                <div className="w-full h-24 flex items-center justify-center">
                  <FixtureArt w={dims.w} h={dims.h} className="max-w-full max-h-full" />
                </div>
                <span className="font-display font-semibold text-sm">{kind}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Full Catalog across colors & rotations */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {CATALOG_LIST.map((obj) => {
          const Art = OBJECT_ART[obj.kind];
          const colors: (Color | undefined)[] = obj.colors?.length ? obj.colors : [undefined];
          return (
            <article key={obj.kind} className="card-chunky p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-display font-bold leading-tight">{obj.label}</h3>
                  <p className="text-xs font-mono text-ink-muted">{obj.kind}</p>
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-canvas border border-line/30">
                    {obj.footprint.w}×{obj.footprint.h}
                  </span>
                  {obj.orientable ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-describer-soft text-describer-dark border border-describer/30">
                      orientable
                    </span>
                  ) : null}
                  {obj.canStackOn ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-builder-soft text-builder-dark border border-builder/30">
                      stackable
                    </span>
                  ) : null}
                </div>
              </div>

              {!Art ? (
                <div className="p-4 bg-error-soft text-error rounded-xl text-sm font-bold">
                  Missing SVG art component!
                </div>
              ) : (
                <>
                  {/* Color variants */}
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 bg-[#F3E5CE] p-2.5 rounded-2xl border border-line/15">
                    {colors.map((c) => (
                      <div
                        key={c ?? "default"}
                        className="flex flex-col items-center gap-1 bg-white/60 rounded-xl p-1.5"
                      >
                        <div className="w-14 h-14 flex items-center justify-center">
                          <div
                            className="w-12 h-12 flex items-center justify-center"
                            style={{ transform: `rotate(${-rotation}deg)` }}
                          >
                            <Art color={c} className="max-w-full max-h-full" />
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ink">
                          {c ? (
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full border border-line"
                              style={{ backgroundColor: getColorSwatchHex(c) }}
                            />
                          ) : null}
                          {c ?? "default"}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* All 4 rotations preview for orientable items */}
                  {obj.orientable ? (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-line/10">
                      {ROTATIONS.map((deg) => (
                        <div key={deg} className="flex flex-col items-center gap-1 flex-1">
                          <div className="w-10 h-10 flex items-center justify-center bg-canvas rounded-lg border border-line/15">
                            <div
                              className="w-8 h-8 flex items-center justify-center"
                              style={{ transform: `rotate(${-deg}deg)` }}
                            >
                              <Art color={colors[0]} className="max-w-full max-h-full" />
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-ink-muted">{deg}°</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </>
              )}
            </article>
          );
        })}
      </section>
    </main>
  );
}
