# Plan — Spec 011: Christmas City Theme, Church Square, and Nativity Mission

## Architecture & Key Changes
1. **Map & Content (`src/content/`)**
   - `schema.ts`: Add `'church'` and `'xmastree'` to `BuildingKind`.
   - `sea.json`: Extend width `72 → 78`, keep height `68` and all existing tiles/islands/buoys.
   - `church.json` (`19 × 14` at `ox: 54, oy: 46`): Placed east of Parkside, joining Parkside's
     east-west 2-lane roads at `y=47..48` and `y=57..58` (`x=54..70` loop). All buildings/props sit
     at world `gx >= 55`.
   - Add the 7 other `nativity-spot-*` markers in `plaza.json`, `downtown.json`, `heights.json`,
     and `harbor.json` without changing any existing tile rows.
   - `world.ts`: Merge `church.json` after `parkside.json`.
   - `missions.json` & `voice.json`: Append `nativity-mission` (`tier: 'special'`, `collectSet` +
     `goTo pastor`, 40 coins, unlocks `nativity-done`) and Christmas/Nativity voice lines alongside
     Parkside's errand lines.

2. **Christmas Art & Nativity Baking (`src/art/`, `src/audio/`)**
   - Add `christmas.ts`, `nativity.ts`, and `jingle` SFX preset.
   - `icons.ts` & `menu.ts`: Add `'church'` and 8 Nativity icons using `Pen`.
   - `ground.ts`: Layer winter palette, snow slab lips, icy pond, snow tufts/sparkles, and snow
     kerbs inside PR #11's screen-aligned tile baker.
   - `boats.ts`, `buildings.ts`, `parkside.ts`, `props.ts`, `missionProps.ts`, `characters.ts`,
     and `hud.ts`: Apply cohesive Christmas styling (including Parkside buildings) while keeping
     spec 009 outline/baking conventions.

3. **Mission System & Scenes (`src/systems/`, `src/missions/`, `src/scenes/`, `src/debug.ts`)**
   - `systems/missions.ts`: Add `'special'` tier, `specialOffer()`, `collectSet` goal, `collected`
     event, and `goalParts` / `partFor` handling.
   - `missions/handlers.ts` & `MissionDirector.ts`: Add `CollectSetHandler`, `pastor: 'hint-church'`,
     `special()`, `updatePastor()`, and `EV.nativitySetup`.
   - `scenes/keys.ts`, `BootScene.ts`, `CityScene.ts`, `HudScene.ts`, `TitleScene.ts`, `debug.ts`:
     Port Nativity courtyard/setup, Church shortcut button, pooled falling snow, Nativity progress
     bar, twilight starlight glow, winterized `TitleScene`, and `goToChurch()` debug hook.

4. **Verification**
   - Update `cop.test.ts` and `home.test.ts` to exclude `'special'`.
   - Port `tests/unit/christmas.test.ts` (updated for `ox: 54, oy: 46` road loop) and
     `tests/e2e/christmas.spec.ts` (checking Church Square at `gx > 54, gy > 48`).
   - Run `npm run build`, `npm test`, `npm run lint`, and Playwright E2E tests.
