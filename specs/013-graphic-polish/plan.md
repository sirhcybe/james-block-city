# 013 — Plan

## Approach
Keep all gameplay models, scene keys, layout constants, tap hitboxes, and `window.__jbc` debug hooks
intact while upgrading baked Canvas2D textures (`bakeCanvas` from `src/art/bake.ts`) and adding crisp,
lightweight Phaser tween/particle animations.

1. **Shared FX & texture helpers (`src/art/minigameFx.ts` — new):**
   - Pure helper functions for one-shot celebratory/impact FX using lightweight Phaser graphics/images
     that self-destroy on completion: `burstConfetti`, `burstStars`, `burstPuff`, `burstDroplets`,
     `burstSparks`, `sprayArc`, `floatingGlow`, `sunburst`.
   - Shared Canvas2D drawing primitives for seamless multi-puff clouds (filled as one combined path
     before shading/outlining so no lens seams appear), rounded bushes, pine/blossom trees, bevelled
     flat-topped tiles, wood grain, hazard stripes, and bevelled round buttons.
2. **Shared kit & overlays (`src/scenes/minigameKit.ts`):**
   - Bake `mg-backdrop-sky` and `mg-backdrop-site` via `bakeCanvas` (stepped sky bands, sun halo,
     layered hills, distant trees/buildings/props); add softly rotating sun rays behind the top bar.
   - Bake `mg-cloud` as a seamless shaded cloud silhouette (drawn via `bakeCanvas` with unified
     path + soft underside shade).
   - Upgrade `mg-topbar` with outlined bevelled score pill, gloss tracks, and polished clock icon;
     use rounded `Graphics` or mask-clipped rounded bars for `meterFill` and `timeFill` so corners
     never poke outside tracks (keeping `meterFill` and `timeFill` truthy for `debugRound().bar`).
   - Add a `mg-oops-retry` bevelled round green button texture (matching `MENU.play` / `HUD.check`)
     with a crisp seamless curved arrow; fix the Finish coin scale tween bug (`scale: 1.6 / RS`);
     add card panels, sunburst rays, and confetti burst to Finish, and card panel to Oops.
3. **Scenery textures (`src/art/scenery.ts` & `src/art/minigame.ts`):**
   - Upgrade `wallTexture` (subtle pilasters, horizontal floor moldings, cornice parapet, rooftop
     details optional helper), `paneTexture` (deeper sill shadow, corner shine, optional flower box),
     `fireTruckTexture` (hose reel, side mirror, chrome accents, wheel spokes), `stackBlockTexture`
     (richer smooth stud-free bevels, inner recessed border, corner shine), `jibTexture` (cleaner
     truss & end caps), `slabTexture` (chamfered joints & warning stripes), plus new optional helpers:
     `sootTexture`, `craneMastTexture`, `bushesTexture`, `hydrantTexture`, `coneTexture`,
     `toastTexture`.
   - Upgrade `bakeMinigameArt` (`MG.bg`, `MG.duck`, `MG.duckSad`, `MG.car(i)`, `MG.light`,
     `MG.lightRed`, `MG.flag`) using `bakeCanvas` for crisp houses, kerbs, street props, seamless
     clouds, grounded traffic-light pedestal with visors/halos, richer ducks, and detailed cars
     (separate wheel-spoke rotation animation in `TrafficHelperScene` or subtle car bounce/exhaust).
4. **Scene-by-scene polish & animation:**
   - `TrafficHelperScene`: remove duplicate overlapping-ellipse clouds (use seamless `MG_CLOUD` or
     baked clouds above the houses); add duck waddle bob, impatience sweat/bounce, happy crossing
     sparkles, car idle/drive bounce, headlight cone, brake glow on red, exhaust puffs, light halo
     pulse.
   - `WhoTookItScene`: bake detailed lineup wall & floor (`wti-bg`) + clue clipboard; outline the
     frosting clue blob + sprinkles; add staggered breathing bob, arc shuffle hops, spotlight glow,
     confetti on right, dust puff + dizzy wobble on wrong.
   - `LadderRescueScene`: add right-side decorative tower windows/balcony rail/roof water tank,
     sidewalk pad, bushes/hydrant, flashing cab beacon glow, hydraulic turntable bracket, pulsing
     window guide ring, cat gentle bob & heart/sparkle trail on slide.
   - `WindowSplashScene`: refine tower framing (pilasters, roof parapet, cornice vent, sidewalk &
     bushes), warm flickering window glow + rising ember sparks + swaying flame idle, arcing water
     stream + foam splash + clean window sparkle, cartoon outlined soot cloud + smoke puffs.
   - `BlockStackScene`: add distant skyline silhouettes, crane mast/cab anchoring the jib, ground
     cones/fence/block stacks, trolley wheels/pulley/hazard hook block, pendulum swing tilt, dust
     puffs & stack compress ripple, golden ring on centered land, parallax cloud drift.
   - `CementPourScene`: bake detailed dirt ground + props + heavy timber formwork with grain/braces/
     tie-bolts; tapered metal funnel chute; rattling mixer & rumble puffs; glossy wavy cement
     surface, animated stream/splash crown/bubbles; bold chevron red target line; sweet-spot glint
     & juicy spill splat.
   - `CopyBuildScene`: bake blueprint clipboard & wooden workbench; upgrade cells to bevelled flat
     smooth block tiles (re-baked cleanly per color via `bakeCanvas` cached textures!); pulsing
     center arrow; juicy pop/squash + wave sparkle burst on match.
   - `BuildItScene`: richer blueprint paper (tape, double border, grid), grained tray & pegboard
     tool panel with rivets, enhanced wood/brick/steel textures, pulsing dashed slot highlight,
     bouncing arrow/ring on active tool, sawdust/mortar/spark bursts on tool taps, confetti +
     sunburst finish.
   - `InteriorScene`: bake cozy detailed cartoon kitchen (`interior-kitchen-bg`); flickering flames
     with glow & embers; arcing water stream + foam + steam wisps; cute baked golden toast slice
     popping from the toaster on completion.

## Risks & mitigations
- **Existing tests relying on coordinates/properties:**
  - Keep `QUIT_POS`, `BAR` geometry, Oops Back `(490, 440)` and Retry `(720, 440)`, `round().bar`
    (`scoreLabel`, `meterFill`, `timeFill`), and all `window.__jbc` hooks unchanged.
- **Texture baking cost & memory:**
  - Reuse cached keys (`if (!scene.textures.exists(key))`), bake static scenery once per scene key,
    and avoid baking huge unused duplicates. Keep `drawBackdrop` clouds and sunrays lightweight.
- **No accidental studs/pegs or text:**
  - All block tiles remain strictly smooth & flat-topped. Numbers only on score/coins/level/ruler.
- **Rounding / outlines:**
  - Use `bakeCanvas` (via `softCanvas` -> `round/round` joins & caps) for all new baked textures.

## Test approach
- Capture before/after screenshots for all 7 minigames, Finish/Oops overlays, `BuildItScene`, and
  `InteriorScene` (desktop `1280×720`) plus mobile-landscape spot check (`915×412`), inspecting
  every image directly.
- Add small unit tests for any pure helpers if extracted (e.g., if none needed, verify existing 253
  unit tests pass).
- Run `npm run build`, `npm test`, `npm run lint`, and Playwright e2e tests (`art`, `playtest3`,
  `smoke`, `cop`, `fire`, `builder`, `polish`).
