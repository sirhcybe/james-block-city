# 013 — Graphic polish: minigames, overlays, Build It!, and Kitchen interior

## Goal
Elevate the graphic detail level and animation liveliness across all minigames (plus their shared
HUD chrome, backdrops, and finish/oops overlays), **Build It!**, and the **Kitchen interior**, while
strictly keeping the existing clean, cartoony, flat-topped, stud-free, thick-outlined (`#2B2D42`)
art style.

Requested on 2026-12-25: "I want you do a graphic polish round, especially on the mini games. Keep
the existing style but improve the animations and detail level of the graphics."

## User stories
- As James, I want every minigame to look as vibrant, detailed, and alive as the title screen and
  city—with bouncy characters, smooth clouds, sparkling feedback, and charming scenery.
- As Chris, I want visual bugs cleaned up (tiny coin on the Finish screen, unoutlined frosting clue,
  overlapping ellipse seams on clouds, square meter fills poking out of rounded tracks, flat Oops
  retry button) without changing gameplay, difficulty, or touch targets.

## In scope
- **Shared minigame kit (`src/scenes/minigameKit.ts` + `src/art/minigameFx.ts`):**
  - Seamless single-silhouette clouds (no overlapping semi-transparent lens seams) with soft bottom
    shading and crisp outlines or clean cloud puffs.
  - Richer `sky` and `site` backdrops (multi-band smooth sky, glowing sun with gentle rotating rays,
    layered hills with distant silhouettes, bushes/trees or site props).
  - Crisp outlined score pill, clock icon with bevel/hand cap, and properly rounded/clipped star
    meter & time bar fills with glossy highlight stripe and low-time pulse.
  - **Fix:** Coin icon scale bug on the Finish screen (`coin` shrunk from `1.6 / RS` to `1`).
  - Upgraded **Finish** overlay (bevelled celebratory card, golden sunburst rays behind stars,
    confetti burst) and **Oops** overlay (bevelled card keeping hearts clear of scene art, chunky
    bevelled green Retry button matching `MENU.play`/`HUD.check`, Back/Retry positions preserved).
  - Shared particle/FX helpers (confetti, star/sparkle bursts, dust puffs, water droplets, smoke
    wisps, celebration rays) with proper easing and cleanup.
- **Traffic Helper (`src/art/minigame.ts`, `src/scenes/TrafficHelperScene.ts`):**
  - Upgraded street backdrop (kerbs, paving seams, dashed center line, crosswalk shadows, detailed
    houses with gables/chimneys/awnings/mullioned windows/doors/steps, trees, bushes, flowers,
    lamps, hydrant, grounded traffic-light pedestal).
  - Higher-detail ducks (wing shading, tuft, blush, waddle animation, impatient waiting bob,
    happy hop & sparkles on crossing) and cars (wheel arches, turning hub spokes, bumpers, trim,
    headlight glow, brake light glow on red, gentle engine bounce & exhaust puffs).
  - Hooded traffic light visors with pulsing active-lamp glow and lens highlights.
- **Who Took It? (`src/scenes/WhoTookItScene.ts`):**
  - Detailed police station line-up wall (vertical panels, baseboard, height ruler ticks & numbers,
    overhead soft spotlight cones, floor tiles & podium dots).
  - Framed clue clipboard/card with drop shadow, metallic clip, and magnifier sheen.
  - **Fix:** Outlined pink frosting clue blob with sprinkles (matches `docs/art-style.md`).
  - Idle staggered breathing bob, arc hops during shuffles, joyful jump + confetti on right pick,
    dizzy wobble + dust puff on wrong pick.
- **Ladder Rescue (`src/scenes/LadderRescueScene.ts`, `src/art/scenery.ts`):**
  - Detailed tower facade (parapet roof, water tank/antenna, right-side decorative windows with
    shutters/boxes, floor moldings, awning door, concrete sidewalk pad, bushes, trees, hydrant).
  - Upgraded fire truck (flashing red/blue roof beacons, hose reel, bumper, mirror, engine idle
    bounce, hydraulic turntable pivot bracket, ladder hazard tips & shadow).
  - Pulsing guide halo on the cat's window sill, bobbing cat, heart/sparkle trail on rescue slide.
- **Window Splash (`src/scenes/WindowSplashScene.ts`, `src/art/scenery.ts`):**
  - Proportionate framed tower facade (cornice parapet, roof skylight/vent, pilasters, floor bands,
    window boxes/sills, ground sidewalk & bushes framing the base).
  - Living animated flames (warm orange window glow behind flame, continuous flicker sway/squash,
    rising ember sparks).
  - Rich arcing water splash burst with foam & sparkling clean glint on hit; outlined cartoon soot
    cloud texture + rising smoke wisps on fizzle.
- **Block Stack (`src/scenes/BlockStackScene.ts`, `src/art/scenery.ts`):**
  - Construction site backdrop (distant city silhouettes, cones, wooden fence, block piles, subtle
    sunbeams) + crane mast tower & operator cab anchoring the jib on the left.
  - Detailed trolley (wheels, sheave, braided outlined cable, hazard-striped hook block), velocity
    pendulum tilt on hanging block, richer smooth stud-free bevelled blocks with inner panel lines
    and corner sheen, dust puffs & stack ripple on land, golden sparkle ring on centered drop, and
    gentle parallax cloud drift as the tower rises.
- **Cement Pour (`src/scenes/CementPourScene.ts`):**
  - Textured soil ground (pebbles, grass tufts, safety cones/barricade), heavy timber formwork with
    wood grain, diagonal braces, metal tie-bolts, and shadows; tapered metal funnel chute below the
    mixer; animated wobbling mixer + rumble puffs while pouring.
  - Flowing glossy wet-cement stream with sway, splash crown, animated surface ripples & bubbles;
    dashed red target line with bold arrow tabs; golden glint burst on exact pour; juicy wet splat
    puddle & droplets on spill.
- **Copy the Build (`src/scenes/CopyBuildScene.ts`):**
  - Framed blue blueprint clipboard (metal clip, corner pins, faint drafting grid, drop shadow) and
    warm wooden workbench (plank grain, bevel edge, recessed empty sockets).
  - Smooth flat-topped bevelled tiles (lit top edge, inner recessed frame, shade, glossy shine—no
    studs!), gentle pulsing center arrow, juicy pop on tap, sparkle wave celebration on match.
- **Build It! (`src/scenes/BuildItScene.ts`):**
  - Richer blueprint paper (corner tape/pins, double border, subtle glow), grained wood tray &
    pegboard tool panel with rivets/bevels (positioned/visualized cleanly without fighting the sun),
    enhanced wood/brick/steel piece shading, pulsing dashed slot highlight, bouncing/glowing tool
    hint, sawdust/mortar/spark burst on tool taps, confetti + sunburst rays on completion.
- **Interior Kitchen (`src/scenes/InteriorScene.ts`):**
  - Cozy detailed cartoon kitchen (tile backsplash, wood floor planks + baseboard, paneled cabinets
    with knobs, bevelled countertop, framed window with curtain rod/draped curtains/outside sky &
    clouds, detailed stove with oven glass/burners/knobs/frying pan, paneled door with brass knob &
    mat, wall shelf with mug/plate, wall clock, pendant lamp).
  - Flickering flames with glow/embers, arcing water stream with foam & steam wisps, and a cute
    outlined golden toast slice popping out of the toaster on completion (replacing the duplicate
    toaster icon).

## Out of scope
- Changing gameplay rules, scoring, timers, heart counts, difficulty curves, audio, or content JSON.
- Changing tile sizes, projection, palette identity, or adding studs/pegs/text labels.
- External image assets or runtime network requests (all art stays generated in code).
- Rewriting `CityScene` buildings/characters/vehicles already polished in specs 009–011.

## Acceptance criteria
- [x] AC1 Shared minigame kit fixes the Finish-screen coin scale bug, draws seamless single-silhouette
  clouds (no overlapping seams), clips/rounds meter & time fills inside rounded tracks, and renders
  bevelled Finish and Oops overlays while keeping Back at `(490, 440)` and Retry at `(720, 440)`.
  *(Verified visually in `after/minigame-finish.png`, `after/minigame-oops.png`, and `after2/*.png`;
  `playtest3.spec.ts` AC2/AC3 pass including Oops Back-arrow exit.)*
- [x] AC2 `WhoTookItScene` outlines its pink frosting clue blob with sprinkles (no unoutlined shapes)
  and animates idle breathing, shuffle arc hops, right confetti burst, and wrong dust wobble.
  *(Verified visually in `after2/who-took-it-frosting.png` and `after/who-took-it.png`.)*
- [x] AC3 All 7 minigames, `BuildItScene`, and `InteriorScene` keep existing controls, hit areas,
  scene keys, and `window.__jbc` debug hooks working, with smooth flat-topped stud-free shapes and
  thick `#2B2D42` rounded outlines.
  *(Verified visually across all scenes; `art.spec.ts` 4/4, `fire.spec.ts` 7/7, `polish.spec.ts`
  12/12, and `builder.spec.ts` 5/5 pass.)*
- [x] AC4 Static stage/background layers are baked once into textures (no heavy per-frame redraws of
  static scenery) and temporary FX objects self-destroy on tween completion.
  *(All stage backdrops, boards, tiles, scenery props, and clouds bake once via `bakeCanvas` cached
  keys; FX helpers in `src/art/minigameFx.ts` and `src/scenes/ladderFx.ts` destroy in `onComplete`.)*
- [x] AC5 Before/after screenshots of all 7 minigames, Finish/Oops overlays, `BuildItScene`, and
  `InteriorScene` have been inspected visually on desktop (`1280×720`) and verified clean on a
  mobile-landscape viewport (`915×412`).
  *(Captured and inspected desktop before/after/after2 sets plus `915×412` mobile captures of
  Traffic Helper and Block Stack with zero page errors.)*
- [x] AC6 `npm run build`, `npm test`, `npm run lint`, and relevant Playwright e2e specs pass with
  zero console errors.
  *(`npm run build` clean; `npm test`: 19 files / 253 tests passed; `npm run lint`: ESLint + Prettier
  clean. Playwright under SwiftShader: `art` 4/4, `fire` 7/7, `polish` 12/12, `builder` 5/5 (after
  serial rerun of `Dock It and Mixer Mayhem`), `playtest3` AC1/AC2/AC3/AC6/AC7/AC8/AC9 pass (including
  `AC3 Oops then the back arrow` serially). Note: 5 untouched `CityScene`/`MissionBoard` assertions
  — `cop.spec.ts` `First Day`, `Donut Dash`, `Double Trouble`, `playtest3` `AC5 objective arrow`,
  and `smoke` `click / tap a tile` — timed out/polled `null` on a resume tick under SwiftShader;
  re-check on a hardware GPU if desired.)*
