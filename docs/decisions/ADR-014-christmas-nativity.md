# ADR-014: Christmas theme, Church Square, and Nativity mission (ported onto Parkside + baked ground)

**Status:** accepted · 2026-12-25 · spec 011

## Context
The Christmas city theme, Church Square district, and special Nativity mission were originally drafted
against `0b3dc89` (spec 010 / ADR-013). On `origin/main` (`d4a6b8e`), PR #11 had already merged
**Parkside** as spec 010 (`ADR-013-parkside.md`, occupying rows 39–61 along the south coast with
`sea.json` extended to `72 × 68`) plus screen-aligned ground tile baking (`b644ffb`), and PR #12
had fixed Chrome macOS voice playback. This ADR records the port cleanly onto `d4a6b8e` as spec 011.

## Decision
- **Renumbered as spec 011 / ADR-014** so `specs/010-parkside/` and `docs/decisions/ADR-013-parkside.md`
  remain untouched.
- **Church Square (`src/content/church.json`, `19 × 14` at `ox: 54, oy: 46`):**
  - Instead of occupying rows 40–54 south of Downtown (now Parkside's ground), Church Square sits
    east of Parkside (`x=54..72, y=46..59`) and connects straight onto Parkside's existing east-west
    2-lane roads at `y=47..48` and `y=57..58`, forming a closed driving loop (`x=54..70`, `y=47..58`)
    without shifting any existing district coordinate.
  - All Church Square buildings and props sit at world `gx >= 55`, preserving Parkside's boundary
    invariant (`tests/unit/parkside.test.ts` AC4).
  - `sea.json` keeps `height: 68` and extends `width: 72 → 78`, keeping every existing island, buoy,
    sandbar, barge, and south-coast boat route untouched while leaving 5 tiles of open water
    (`x=73..77`) east of Church Square for the rescue boat.
- **No save schema bump needed:** Completion uses `owned.includes('nativity-done')` and stars in
  `missionsDone['nativity-mission']`.
- **`tier: 'special'` and `collectSet` goal type:**
  - `nativity-mission` uses `tier: 'special'`, so `isJobMission(m)` excludes it from job boards,
    `nextMission`, `lockedOnlyByShop`, `finaleOffer`, `rescueOffer`, and unlock-all lists.
  - Starting a `'special'` mission never calls `forceJob` or hands out starter hats.
  - `updatePastor()` uses `this.talkDist()` so driving up to the Pastor works just like other
    townspeople.
- **Screen-aligned ground baking preserved (`src/art/ground.ts`):**
  - Keeps `GROUND_TILE_W` / `GROUND_TILE_H`, `groundTiles()`, `keep`, `runsX`, `runsY`, kerbs,
    coastline outlines, and sand speckles while applying the `XMAS` winter palette, snow slab lips,
    frozen-edged pond, snow tufts/sparkles, and snow-dusted kerbs.
- **Parkside winter harmony (`src/art/parkside.ts`):**
  - Adds warm glowing windows, snow roofs/caps, and festive eaves string lights to Parkside homes,
    shops, library, school, and playground roof so the whole city shares one winter look.
- **HUD overlap avoidance & winterized `TitleScene`:**
  - When `nativity-mission` is active, `HudScene` hides the top-center dot tracker so the 8-piece
    Nativity bar occupies the top center cleanly.
  - `TitleScene` preserves spec 008's showcase layout with winter sky, string lights, snowy island,
    Church & flanking hero trees, and pooled falling snow.

## Consequences
- Parkside (`parkside.test.ts`), driving invariants (`driving.test.ts`), boat rescue routes
  (`playtest3.test.ts`), and the new Church Square / Nativity mission coexist cleanly.
- Future seasonal or bonus missions can reuse `tier: 'special'` and `collectSet`.
- All Christmas color constants stay centralized in `src/art/christmas.ts`.
