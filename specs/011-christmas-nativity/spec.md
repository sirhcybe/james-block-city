# Spec 011 — Christmas City Theme, Church Square, and Nativity Mission

## Goal
Port the cheerful, snowy Christmas theme, Church Square district, and special Nativity mission onto
`main` (`d4a6b8e`, including spec 010's Parkside neighborhood, screen-aligned ground tile baking,
and PR #12's voice fix).

## User stories
- As James (age 6, non-reader), I see snow, frosted beaches, icy pond, decorated pine trees, holiday
  lights, wreaths, candy cones, festive planters, falling snow, snow-capped Parkside buildings, and
  a winterized `TitleScene` with the Church and Christmas trees in the skyline.
- As James, I can tap the sparkling Star button in the top-right (or drive east from Parkside) to
  visit the Church and meet the Pastor right away, in any job uniform.
- As James, when I walk up to the Pastor (showing a Star of Bethlehem bubble), the Christmas
  mission starts with spoken instructions and a top-center picture bar showing all 8 Nativity
  pieces to find across the city.
- As James, I can collect the 8 Nativity pieces (Baby Jesus in the Manger, Mary, Joseph, Three Wise
  Men, Shepherd, Little Lamb, Angel, and Star of Bethlehem) in any order, on foot or in any vehicle,
  with a rising jingle chime and sparkle burst on each one. If I pause, the objective arrow points
  to the nearest remaining piece.
- As James, once all 8 pieces are collected, the arrow leads me back to the Pastor at the Church.
  When I arrive, the full Nativity scene animates into place right in front of the Church under a
  cozy twilight Starlight glow with cheering townspeople, rewarding 40 coins and 1–3 stars.
- As James, the Nativity scene stays set up in front of the Church every time I come back or reload
  the game.

## Scope
- Full-city Christmas visual theme integrated with Parkside (spec 010) and spec 009's art pipeline:
  - `src/art/ground.ts`: winter tile palette, snow slab lips, frozen-edged duck pond, snow tufts &
    sparkles, frosted winter beaches, crisp snow-dusted kerbs, coastline outlines, and long edge runs
    inside PR #11's screen-aligned ground tile baking.
  - `src/art/boats.ts`: wave tile and floaty water center tuned to `XMAS.winterWater`.
  - `src/art/buildings.ts`: snow roofs, warm glowing windows, string lights, wreaths, festive Shop
    awning, winter fountain, `tree` → pine tree, plus new `church` and `xmastree` kinds (smooth
    flat-topped iso blocks, NO studs/pegs).
  - `src/art/parkside.ts`: warm glowing windows, snow roofs/caps, and eaves string lights on
    Parkside homes, shops, library, school, and playground roof.
  - `src/art/props.ts`: candy-striped cones, pine/red snow-capped trashcans, snow-capped traffic
    lights, snow-dusted benches, warm snow-capped lamps, holly planters, and winter poinsettia
    flowers.
  - `src/art/missionProps.ts`: snow-dusted holly bushes, snow-capped mission board with holly, plus
    `church` and `bethlehemStar` bubbles.
  - `src/art/characters.ts`: `pastor` look (`collar` detail) and optional `scarf` accent on walkers
    using spec 009's 2D-canvas pipeline.
  - `src/art/icons.ts` & `src/art/menu.ts`: add `church` and all 8 Nativity icons using spec 009's
    `Pen` outline conventions.
  - `src/scenes/TitleScene.ts`: winter sky gradient, top string lights, snowy island, Church & hero
    Christmas trees in skyline, and falling snow.
  - `src/scenes/HudScene.ts`: pooled 38 screen-space falling snowflakes, festive 112 px Church
    shortcut button, top-center Nativity picture progress bar (suppressing the dot mission tracker
    while active so nothing overlaps), and `EV.christmasGlow` twilight overlay.
- New `src/content/church.json` district piece (`19 × 14`, merged at `ox: 54, oy: 46`) joined east
  of Parkside via 2-lane roads at `y=47..48` and `y=57..58`, forming a closed driving loop while
  keeping every Parkside landmark, errand, beach, island, and buoy intact.
- Extend `src/content/sea.json` east to `78 × 68` (keeping `height: 68` and all existing coordinates
  untouched) so the rescue boat has 5 tiles of open water east of Church Square to reach the south
  coast.
- New `collectSet` mission goal type, `collected` event, and `'special'` tier so `nativity-mission`
  never affects the 18 job missions, job boards, rescues, badges, or finale.
- Joyful `jingle` SFX preset and Christmas/Nativity voice lines.
- Unit tests (`tests/unit/christmas.test.ts`) and Playwright E2E (`tests/e2e/christmas.spec.ts`).

## Out of scope
- New shop items, new jobs, new minigames, or changes to existing mission progression.
- External image/audio assets or network calls (everything baked in code and playable offline).
- Replays of `nativity-mission` on job boards.

## Acceptance Criteria
- [x] AC1: Whole city (including Parkside) renders with Christmas theme (snowy lawns, frosted
  roads, winter beaches, icy pond, winter sea waves, snow caps, string lights, wreaths, decorated
  pine trees, candy cones, snowy holly bushes, winter scarves, falling snow) with zero studs/pegs,
  preserving screen-aligned ground tile baking, kerbs, coastline outlines, and rounded joins/caps.
  *(Verified visually in `02-church-before.png`, `03-parkside.png`, plus `tests/unit/blocks.test.ts`
  and `tests/e2e/art.spec.ts`.)*
- [x] AC2: `TitleScene` keeps spec 008's layout while displaying winter sky, string lights, snowy
  hill, Church & hero pine trees in the skyline, and falling snow. *(Verified visually in
  `01-title.png` and `tests/e2e/christmas.spec.ts` on `desktop-chrome` & `pixel-7`.)*
- [x] AC3: Church Square (`church.json` at `ox: 54, oy: 46`) connects to Parkside via full 2-lane
  road loops; all Parkside invariants (`parkside.test.ts`), driving invariants (`driving.test.ts`),
  boat rescue routes (`playtest3.test.ts`), and reachability to all 8 Nativity spots pass.
  *(Verified in `tests/unit/christmas.test.ts` (7/7), `tests/unit/parkside.test.ts` (8/8),
  `tests/unit/playtest3.test.ts` (37/37), and `tests/unit/driving.test.ts` (13/13) — 18/18 test
  files, 246/246 tests pass.)*
- [x] AC4: New `church` building and flanking `xmastree` hero Christmas trees render cleanly around
  the courtyard. *(Verified visually in `01-title.png` and `02-church-before.png`.)*
- [x] AC5: Pastor offers `nativity-mission` (`tier: 'special'`) immediately from start without
  altering `nextMission`, job boards, `rescueOffer`, `finaleOffer`, or forcing a uniform switch.
  *(Verified in `tests/unit/christmas.test.ts`, `tests/unit/cop.test.ts`, `tests/unit/home.test.ts`,
  `tests/unit/fire.test.ts`, `tests/unit/builder.test.ts`, and `tests/e2e/christmas.spec.ts`.)*
- [x] AC6: All 8 Nativity pieces spawn across the districts, can be collected in any order on foot
  or in any vehicle, play a rising jingle chime, update the top-center picture progress bar (without
  overlapping the mission dot tracker), and the objective arrow points to the nearest remaining
  piece (then back to the Pastor). *(Verified in `tests/unit/christmas.test.ts` and
  `tests/e2e/christmas.spec.ts` on `desktop-chrome` & `pixel-7`.)*
- [x] AC7: Returning to the Pastor after collecting all 8 pieces completes the mission (40 coins,
  1–3 stars), plays the twilight starlight glow and piece-by-piece Nativity setup animation right in
  front of the church, saves `nativity-done`, and keeps the full Nativity permanently displayed
  across reloads. *(Verified in `tests/e2e/christmas.spec.ts` on `desktop-chrome` & `pixel-7`.)*
- [x] AC8: Top-right festive Church button brings the player safely to Church Square in one tap
  with a touch target ≥ 64 CSS px on desktop & Pixel 7 landscape (`112 × 412/720 ≈ 64.1 px`).
  *(Verified in `tests/e2e/christmas.spec.ts` on `desktop-chrome` & `pixel-7`.)*
- [x] AC9: `npm run build`, `npm test`, `npm run lint`, and Playwright E2E pass with zero console
  errors. *(Build: pass; Vitest: 18/18 files, 246/246 tests pass; ESLint + Prettier: pass;
  Playwright `art` + `christmas` + `parkside` + `smoke` on `desktop-chrome` & `pixel-7`: 30 passed,
  2 skipped on desktop, 0 failed.)*
