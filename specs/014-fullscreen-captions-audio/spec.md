# 014 — Phone landscape fullscreen, voice captions, and static audio overhaul

## Goal

Make **James's Block City** feel polished and effortless on phones and with sound turned off, while
upgrading voice and sound effects to high quality without degrading startup load time, runtime
performance, or offline static hosting:

1. **Full screen in phone landscape** — enter fullscreen and lock landscape on tapping **Play** on
   touch devices, with a small corner button to re-enter if the player exits fullscreen.
2. **Text captions for spoken lines** — show what characters say in a compact rounded bottom pill
   (with a speaker icon) so the game is playable with sound off, toggleable in the Grown-up corner.
3. **Static high-quality audio overhaul** — replace raw `jsfxr` blips with layered Web Audio
   synthesis (`0 KB` download, `0 ms` latency), and upgrade `voice.ts` to lazily stream and cache
   pre-generated **Google Cloud Text-to-Speech (Chirp 3: HD)** MP3 clips under `public/voice/` via an
   offline generator script, keeping Web Speech API as a fallback and avoiding any blocking precache
   at startup.

## User stories

- As James playing on an Android phone in landscape, tapping **Play** fills the whole screen with no
  browser bars getting in the way, and if I swipe out there's a small button to go full screen again.
- As a parent or player playing with sound off (in the car, at a restaurant, or quietly at home),
  short readable captions show what people are saying, while icons, arrows, and pictures still let
  a 6-year-old non-reader play without reading.
- As James, coins, splashes, sirens, ducks, dogs, and fanfares sound warm, playful, and crisp, and
  characters speak with natural distinct voices instead of robotic browser speech.
- As the site owner hosting statically, first load stays fast (no 4–6 MB audio download blocking
  startup), offline play keeps working via the Service Worker, and there are zero runtime network
  calls to external TTS APIs.

## In scope

- **Phone fullscreen (`src/ui/fullscreen.ts`, `index.html`, `src/scenes/TitleScene.ts`,
  `src/scenes/HudScene.ts`):**
  - Use `100dvh` / `100dvw` viewport sizing alongside existing `viewport-fit=cover` and
    `manifest.webmanifest` (`display: "fullscreen"`, `orientation: "landscape"`).
  - On Play tap on touch/coarse-pointer devices, call
    `document.documentElement.requestFullscreen({ navigationUI: 'hide' })` (with webkit fallback if
    available) and `screen.orientation?.lock?.('landscape')`.
  - Small icon-only fullscreen toggle button (touch hit area `>= 64 CSS px`, subtle visual icon)
    shown only when Fullscreen API is supported (e.g., Android Chrome), letting players re-enter or
    exit fullscreen without colliding with HUD controls.
  - Graceful silent no-op on browsers that disallow Fullscreen API (e.g., iOS Safari tabs; Home
    Screen standalone remains supported via `manifest.webmanifest`).
- **Voice captions (`src/ui/captions.ts`, `src/systems/settings.ts`, `src/scenes/GrownUpScene.ts`,
  `src/audio/voice.ts`):**
  - Compact DOM pill overlay (`pointer-events: none`) rendered above the canvas so it works
    automatically in every scene at crisp native DPR without blocking touches or Phaser hit areas.
  - **On by default**, with a **Captions: On / Off** toggle saved in `jbc.settings` inside the
    Grown-up corner (`DEFAULT_SETTINGS.captions = true`, backwards-compatible with old saved JSON).
  - Shows speaker badge icon + short text from `src/content/voice.json`, triggered by `voice.say()`
    even when `voice.level === 0` (sound off).
  - Auto-fades cleanly after clip playback ends + brief grace period (or reading-time estimate when
    muted / using fallback), and immediately replaces on new/interrupting lines.
  - Styled to match Block City (soft cream pill, thick `#2B2D42` outline, rounded corners, shadow).
  - Positioned bottom-center, safe from floating joystick (bottom-left), Action button
    (bottom-right), and phone safe-area insets.
  - Update docs/comments (`docs/art-style.md`, `src/audio/voice.ts`) to clarify that captions are an
    optional sound-off accessibility aid; **no reading is required to play**.
- **Layered Web Audio SFX (`src/audio/synth.ts`, `src/audio/sfx.ts`):**
  - Replace all 17 `jsfxr` presets (`coin`, `boing`, `bump`, `quack`, `horn`, `pop`, `tada`, `honk`,
    `sputter`, `woof`, `whoosh`, `whistle`, `sparkle`, `shrug`, `splash`, `thunk`, `jingle`) and
    the harsh square-wave siren with warm, layered Web Audio synthesis:
    - Master bus: `masterGain` -> gentle `DynamicsCompressorNode` -> `destination`, plus a short
      synthesized impulse-response reverb send for chimes/sparkle/coins/fanfares/whistle.
    - Filtered noise, FM/harmonic bells & marimba tones, pitch envelopes, multi-voice chords, and
      subtle random pitch/gain micro-variation on repeated hits.
    - Smooth dual-tone filtered police siren with soft envelope and clean restart (never stacks).
  - Keep existing `sfx` public API intact (`unlock`, `play`, `coin`, `sirenBlast`, `muted`, `level`,
    `played`, plus expose `context` for `voice.ts`).
  - Remove `jsfxr` from `package.json` if nothing else imports it.
- **Static Google Cloud TTS voice pipeline (`src/content/voiceCast.json`,
  `scripts/generate-voice.mjs`, `src/audio/voice.ts`, `vite.config.ts`):**
  - Character cast mapping (`src/content/voiceCast.json`) assigning every `voice.json` line ID to a
    speaker role (`narrator`, `copChief`, `fireChief`, `foreman`, `robber`, `mayor`, `shopkeeper`,
    `townsperson`, `pastor`, `animal`) mapped to **Google Cloud Chirp 3: HD** `en-US` voices (with
    optional `--family neural2` override).
  - Offline Node script `scripts/generate-voice.mjs` calling Google Cloud Text-to-Speech REST API
    (`GOOGLE_TTS_API_KEY` env var — never committed, never called at runtime) to generate
    `public/voice/<id>.mp3` (`MP3`, `24 kHz` mono, optional `ffmpeg` `48 kbps` loudness/silence
    pass) plus `public/voice/manifest.json` with SHA-256 hashes for incremental regeneration.
    Supports `--dry-run`, `--only`, `--family`, `--limit`, `--force`.
  - Upgrade `src/audio/voice.ts`:
    - Lazy-load `./voice/manifest.json` after unlock (zero startup cost when absent or present).
    - Play MP3 clips via shared `AudioContext` + decoded `AudioBuffer` (smooth fade-out on
      `interrupt`, bounded LRU buffer cache for mobile RAM).
    - Support `voice.prefetch(ids)` so scenes can warm upcoming lines when idle.
    - Clean fallback chain: MP3 clip -> Web Speech API (preserving existing Chrome-on-macOS fixes) ->
      caption-only when muted/offline/unavailable.
  - Update `vite.config.ts` `serviceWorker()` plugin so `voice/*.mp3` is **excluded** from install
    precache and instead uses a dedicated runtime cache-first bucket (`jbc-voice-v1`).
    `voice/manifest.json` uses network-first with cache fallback.
- **Documentation / ADR:**
  - Add `docs/decisions/ADR-016-fullscreen-captions-audio.md`.
  - Update `docs/art-style.md` Sound section.

## Out of scope

- Changing gameplay rules, missions, economy, touch target sizes, or existing visual art.
- Adding background music tracks in this spec (can be a separate spec later).
- Runtime calls to external TTS APIs or committing API keys.
- Breaking offline play or `window.__jbc.voiceLog()`.
- Generating MP3s without a configured Google Cloud TTS key (the script, cast map, and player will
  ship ready; MP3 synthesis runs once credentials are provided via env var or run locally).

## Acceptance criteria

- [x] AC1 Touch fullscreen helper attempts `requestFullscreen({ navigationUI: 'hide' })` +
  `screen.orientation?.lock?.('landscape')` on tapping **Play** (touch devices), silently handles
  unsupported browsers, and a corner button (`>= 64 CSS px` hit area) toggles fullscreen cleanly
  without overlapping existing HUD/minigame controls on `1280×720` and `915×412`.
  *(Verified by unit tests in `tests/unit/audioAndUi.test.ts`, geometry check `64×64`, and desktop +
  mobile screenshots; button hides in `GrownUpScene` to keep the header clear.)*
- [x] AC2 Captions pill appears on `voice.say()` across scenes (including when `voice.level === 0`),
  shows speaker icon + line text, uses `pointer-events: none`, auto-hides cleanly, replaces cleanly
  on interrupt, and respects the Grown-up corner **Captions** toggle persisted in `jbc.settings`.
  *(Verified by `CaptionController` + `voice` unit tests, `home.test.ts` settings migration, and
  screenshots of City, Build It!, Grown-up corner, and mobile Traffic Helper with full 3-line text.)*
- [x] AC3 Unit tests cover fullscreen capability/fallback logic, `settings.ts` captions persistence
  & migration, caption controller timing/interrupt/toggle, layered synth buffer/node wiring, and
  `voice.ts` MP3 playback + fallback + Web Speech macOS regression tests.
  *(`tests/unit/audioAndUi.test.ts`, `tests/unit/home.test.ts`, `tests/unit/voice.test.ts` pass.)*
- [x] AC4 `sfx.ts` plays all 17 `SfxName`s plus `sirenBlast()` via layered Web Audio synthesis with
  master compressor + short reverb send (`0 KB` audio download), and `jsfxr` is no longer needed.
  *(`jsfxr` uninstalled and `src/types/jsfxr.d.ts` removed; `synth.ts` unit test exercises all 17
  names + siren.)*
- [x] AC5 `src/content/voiceCast.json` covers 100% of line IDs in `src/content/voice.json`, and
  `scripts/generate-voice.mjs --dry-run` validates every line, voice mapping, and output path with
  zero errors.
  *(Dry run: 213/213 lines matched across 10 roles, 9,674 chars, ~\$0.290 list price on Chirp 3: HD.)*
- [x] AC6 `vite.config.ts` generates a `sw.js` that does **not** precache `voice/*.mp3` during
  `install` and serves `voice/*.mp3` runtime cache-first (`jbc-voice-v1`) and `voice/manifest.json`
  network-first.
  *(Inspected generated `dist/sw.js`: `FILES` excludes `voice/`; runtime `VOICE_CACHE` handles
  `/voice/manifest.json` network-first and `/voice/*.mp3` cache-first.)*
- [x] AC7 `npm run build`, `npm run lint`, `npm test`, and relevant Playwright e2e checks pass, and
  desktop (`1280×720`) + mobile-landscape (`915×412`) screenshots confirm caption pill and
  fullscreen button placement look crisp with no overlaps or console errors.
  *(Build, lint, 20/20 unit test files / 262 tests, 10/10 Playwright e2e checks, and zero-error
  desktop/mobile screenshots verified.)*
