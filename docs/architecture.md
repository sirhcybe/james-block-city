# Architecture

## Stack
Phaser 3, TypeScript (strict), Vite, Vitest, Playwright, ESLint + Prettier. See ADR-001.

## Folder layout (target)
```
src/
  main.ts                 # Phaser game config, scale, scenes
  config.ts               # constants: tile size, speeds, palette import
  iso/                    # pure TS: projection, depth, grid, pathfinding wrapper  (unit-tested)
  input/                  # InputMapper: keyboard/mouse/touch -> GameActions          (unit-tested)
  art/                    # drawIsoBlock, character/vehicle builders, texture cache
    bake.ts               # canvas baking with rounded joins; bakeCanvas for curves + clipping (ADR-012)
    characters.ts         # people: faceLayout, 3 frames per facing, walkFrame (spec 009)
    icons.ts              # every picture icon, one pen and one outline rule (spec 009)
    scenery.ts            # baked side-on scenery for minigames (spec 009)
    anim.ts               # landSquash: squash on landing (spec 009)
  audio/                  # sfx presets, Voice (speechSynthesis wrapper), music
  scenes/
    BootScene.ts          # generate textures, load content JSON
    TitleScene.ts         # picture menu (no text required)
    CityScene.ts          # the isometric world
    HudScene.ts           # overlay: coins, buttons, joystick, hints
    minigames/            # one scene per minigame, launched over CityScene
  entities/               # Player, Vehicle, Robber, Townsperson, Bumpable, Fire, BuildSpot
  missions/               # MissionDirector + one GoalHandler per goal type (ADR-005)
  systems/                # pure-ish TS state + logic                                 (unit-tested)
    economy.ts            # coins, rewards, shop purchases
    jobs.ts               # JOBS table (boss, vehicle, tool, outfit), switching rules (ADR-006)
    missions.ts           # mission state machine driven by JSON goals
    errands.ts            # errand lifecycle
    save.ts               # versioned localStorage save
    hints.ts              # idle detection -> arrow + voice hint
    guide.ts              # objective arrow: stuck detection + where to draw it (spec 008)
    boat.ts               # free-steering boat model (spec 008)
    buildJob.ts           # Build It! model + blueprint schema (spec 008)
    round.ts              # minigame hearts, levels, streaks, star meter (spec 008)
  content/                # JSON: map, missions, errands, minigames, shop, voice lines
tests/
  unit/                   # Vitest
  e2e/                    # Playwright smoke (desktop Chrome + Pixel 7 emulation)
```

## Core concepts

### Isometric projection (`src/iso/`)
- Grid coords `(gx, gy)` in tiles, `gz` in height units. Tile 64×32.
- `gridToScreen(gx, gy, gz) = { x: (gx - gy) * 32, y: (gx + gy) * 16 - gz * 32 }`
- `screenToGrid` is the inverse (gz = 0).
- Depth: `depth = (gx + gy) * 100 + gz` (plus small per-entity offsets). Recompute for moving sprites
  every frame. Multi-tile buildings sort by their front-most (max gx+gy) tile.
- Occlusion fade: if a building's screen bounds overlap the player and its depth is greater than the
  player's, tween its alpha to 0.35.

### Input (`src/input/`)
All devices map to one `GameActions` object read once per frame:
```ts
interface GameActions {
  move: { x: number; y: number };   // screen-relative, length 0..1
  goTo: { gx: number; gy: number } | null; // tap/click destination (one frame)
  action: boolean;                  // pressed this frame
  siren: boolean;                   // held
  aim: { x: number; y: number } | null; // screen point
  switchJob: boolean;
}
```
`screenDirToGrid(move)` rotates the screen vector by the iso transform so "up" moves up the screen.
Touch: floating joystick on the left half (appears where the thumb lands); buttons ≥ 64 CSS px.
Gamepad (`GamepadInput.ts`, spec 012): polls the standard Web Gamepad API (`navigator.getGamepads()`),
merging D-pad/left stick (radial dead zone `0.2`) and rising-edge button presses into `InputMapper`,
and closing menus on `B` (ADR-015).

### World map (spec 008, Parkside in spec 010)
Six JSON pieces merged by `content/world.ts`: `sea.json` (72 × 68 background: open water, islands,
sea markers) with the four districts laid over it, and `parkside.json` (55 × 23 at row 39) laid
last, over the old south grass edge. The first four district files were widened by
`scripts/stretch-map.mjs` (a one-off migration; it documents the rule); Parkside is hand-editable
JSON like them (ADR-013). Tile kind `sand` is walkable beach. The ground is baked once into
screen-aligned 1024 × 512 textures that sit edge to edge (`art/ground.ts`); only those on camera
are drawn.

### Movement
- On foot: free movement on walkable tiles, collision with buildings.
- Vehicles: **road assist** — the vehicle snaps to the nearest lane centerline and only chooses
  direction at intersections; joystick picks the branch closest to the input direction *as seen on
  screen*, rounding corners with short curves (ADR-003, ADR-004).
- The boat (spec 008) is the exception: free steering on water tiles (`systems/boat.ts`), sliding
  along shores; `entities/Boat.ts` exposes the same surface as `Vehicle` so `riding()` users work.
- `goTo`: A* (EasyStar.js) over the walk/road grid; follow the path; any manual input cancels it.

### Content-driven systems
Missions, errands, minigame tuning and shop items are JSON, validated at load (zod).

```ts
// content/missions.json  (zod: src/systems/missions.ts; ADR-005)
type Goal =
  | { type: 'goTo'; target: string; carry?: 'kitten' | 'sailboat' } // named map marker or a vehicle id; `carry` follows you after
  | { type: 'catch'; robbers: { id: string; vehicle: 'car' | 'scooter'; start: string; drops?: string }[]; bumps: number }
  | { type: 'checkpoints'; flags: string[]; look?: 'flag' | 'floaty' } // reach every point (any order)
  | { type: 'siren' }                                // press the siren while driving
  | { type: 'escort'; group: string; from: string; to: string } // lead the ducks
  | { type: 'find'; item: string; spots: string[] }  // follow barks; it's in the last spot
  | { type: 'minigame'; id: string }
  | { type: 'errand'; id: string }
  | { type: 'build'; spot: string }                 // Build It! at a build spot (ADR-007, ADR-011)
  | { type: 'spray'; fires: string[] }
  | { type: 'rescue'; pet: string; at: string; perch: string } // ladder up to a perch
  | { type: 'inside'; at: string; room: string };   // walk in through a door to a room scene
interface Mission {
  id: string; job: 'cop' | 'fire' | 'builder';
  tier: 'rookie' | 'pro' | 'finale' | 'rescue';      // rescue = lifeguard's boat missions (spec 008)
  icon: string;                  // picture on the boss's bubble and the mission board
  voiceIntro: string; voiceDone: string; // voice line ids
  goals: Goal[];                 // in order
  reward: { coins: number; unlocks?: string[] };
  requires?: string[];           // mission ids / 'badge:<job>' / 'owned:<item>'
  bonus?: StarBonus[];           // each adds a star (finishing = 1)
}

// content/errands.json
interface Errand {
  id: string; kind: 'find' | 'deliver' | 'return';
  giver: string;                 // townsperson marker id
  icon: string;                  // bubble picture key
  item: string; destination?: string; // deliver: who gets it
  spot?: string;                 // find: where the lost thing lies
  reward: number;                // coins
  job?: 'cop' | 'fire' | 'builder';
  after?: string;                // offered once this mission is done (none + not 'return' = from the start)
  voice?: string;                // what the giver says (spec 006)
}

// content/shop.json
interface ShopItem {
  id: string; icon: string; price: number; job?: string;
  tab: 'job' | 'hats' | 'car' | 'home';   // spec 006
  requires: string[];                      // also 'badge:any'
}

// content/minigames.json
interface MinigameDef {
  id: string; job: 'cop' | 'fire' | 'builder';
  durationSec: number; tiers: [number, number, number]; // score thresholds -> 5/15/30 coins
  difficultyStepPerReplay: number;
  hearts: number;                // spec 008: 0 = can't be lost
  levelEvery: number;            // points per level inside a round
}

// content/blueprints.json (spec 008)
interface Blueprint { id: string /* build spot */; pieces: { material: 'wood'|'brick'|'steel'; x; y; w; h }[] }
```

### Save (`src/systems/save.ts`)
```ts
interface SaveV1 {
  version: 1; coins: number; job: 'cop'|'fire'|'builder'|null;
  badges: string[]; missionsDone: Record<string, number /*stars*/>;
  errandsDone: string[]; owned: string[]; minigamePlays: Record<string, number>;
  apartment: { item: string; gx: number; gy: number }[];
}
```
Key `jbc.save`. Write after every mission, minigame, errand, purchase. Migrate by version.
SaveV2 (spec 006, ADR-009) adds `hat: string | null` and `paint: string | null`; v1 saves step up.

### Voice (`src/audio/voice.ts`)
`Voice.say(lineId)` looks up text in `content/voice.json` and speaks via `speechSynthesis`.
Later, if `public/voice/<lineId>.mp3` exists, play that instead. Never show the text on screen.

## Offline and install (spec 007, ADR-010)
`public/manifest.webmanifest` + icons; the build writes `sw.js` (precache of every built file,
cache named by a hash of the list); `src/pwa.ts` registers it in production only. Grown-up settings
(sound/voice levels) live in `jbc.settings`, apart from the save.

## Performance budget
60 fps on a mid-range Android phone in Chrome. Bake all block art into textures at boot; avoid
per-frame Graphics redraws. Cull off-screen sprites. Target initial download < 3 MB.

## Testing
- Unit (Vitest): iso math, input mapping, road assist lane choice, economy, save migration,
  mission/errand state machines.
- E2E (Playwright): boots without console errors in desktop Chrome and Pixel 7 emulation;
  canvas present; a scripted input drives the police car.
