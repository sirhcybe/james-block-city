# 014 — Plan

## Architecture overview

```
Play tap (TitleScene)
  ├─► fullscreen.enterIfTouch()  ──► requestFullscreen + orientation.lock('landscape')
  ├─► sfx.unlock()               ──► AudioContext + compressor + short IR reverb
  └─► voice.unlock()             ──► lazy-fetch ./voice/manifest.json + Web Speech unlock

voice.say(id, opts)
  ├─► captions.show(id, text, speaker, estMs)  ──► DOM pill (pointer-events: none)
  ├─► if voice.level > 0:
  │     ├─► MP3 in manifest? fetch/decode AudioBuffer (LRU cache) ─► play on shared AudioContext
  │     │     └─► onended ─► captions.hideAfter(1000 ms)
  │     └─► missing/offline? Web Speech fallback (Chrome macOS cancel delay preserved)
  └─► else (muted):
        └─► captions.hideAfter(readingMs)

Build / authoring (offline, one-off)
  scripts/generate-voice.mjs  ──► Google Cloud TTS REST (Chirp 3: HD)
                              ──► optional ffmpeg (-ac 1 -ar 24000 -b:a 48k, loudnorm, trim)
                              ──► public/voice/<id>.mp3 + public/voice/manifest.json

Service Worker (vite.config.ts)
  ├─► jbc-<hash>   : precaches app shell & non-voice public files (no voice/*.mp3!)
  └─► jbc-voice-v1 : runtime cache-first for voice/*.mp3; network-first for voice/manifest.json
```

## File-by-file design

### 1. Fullscreen (`src/ui/fullscreen.ts`, `index.html`, `src/scenes/TitleScene.ts`, `src/scenes/HudScene.ts`)
- Update `index.html`: use `width: 100%; height: 100dvh;` (with `100%` fallback) so Android Chrome
  dynamic URL bars never clip the canvas.
- New pure-friendly module `src/ui/fullscreen.ts`:
  - `isFullscreenSupported(doc)`, `isFullscreen(doc)`, `isTouchDevice(win)`.
  - `enterFullscreen(doc, screen)`: calls `requestFullscreen({ navigationUI: 'hide' })` (or
    `webkitRequestFullscreen`), then tries `screen.orientation?.lock?.('landscape')`. Swallows
    platform rejections cleanly.
  - `toggleFullscreen(doc, screen)`: exits if active, otherwise enters.
  - `mountFullscreenButton()`: mounts a tiny, crisp, icon-only DOM button (`pointer-events: auto`)
    visible only when `isFullscreenSupported()` is true, with a `64×64 CSS px` transparent hit area
    and a compact `36×36` rounded outline icon (matching `#2B2D42` style) that switches between
    expand and exit icons on `fullscreenchange`.
  - **Safe position:** check exact top-edge coordinates across `TitleScene` (`gear` is at
    `x: GAME_W - 60, y: 60`), `HudScene` (`coin` is at `x: 54, y: 50`, `uniform` at
    `x: GAME_W - 80, y: 70`, `churchBtn` at `x: GAME_W - 210, y: 76`), and minigames (`back` is
    bottom-left or top-left, hearts/score top-center, `BuildIt` pegboard starts near `x: 980, y: 90`).
    Placing the button at **`top: max(6px, env(safe-area-inset-top)); left: max(6px, env(safe-area-inset-left));`**
    would hit coins/back — instead **`top: max(8px, env(safe-area-inset-top)); left: 50%`** collides
    with top-center tracker/hearts. Best collision-free spot across screens: let's expose a small
    `setCorner(corner)` helper or hide in `BuildIt` top-right / place inside `TitleScene` next to
    the gear (`x: GAME_W - 140, y: 60`) and inside `HudScene` below `uniform`? Even cleaner:
    - DOM button defaults to `top-right` inset (`top: 6px; right: 6px`) on Title/minigames, shifted
      via `fullscreenButton.setVisible/setPlacement('title' | 'hud' | 'minigame' | 'hidden')` so it
      never overlaps `gear`, `uniform`, `churchBtn`, or the `BuildIt` pegboard. Wait — `right: 8px;
      top: 120px` in `HudScene`? Let's verify in screenshots (`1280×720` and `915×412`) during T7!
- On `TitleScene` Play tap: call `void enterFullscreenIfTouch()` inside the `pointerup` user
  gesture right alongside `sfx.unlock()` and `voice.unlock()`.

### 2. Captions (`src/ui/captions.ts`, `src/systems/settings.ts`, `src/scenes/GrownUpScene.ts`)
- Extend `Settings` in `src/systems/settings.ts`:
  - `captions: boolean` (`DEFAULT_SETTINGS = { sound: 1, voice: 1, captions: true }`).
  - `loadSettings()` treats missing/non-boolean `raw.captions` as `true` so existing `jbc.settings`
    stays valid.
- New module `src/ui/captions.ts`:
  - Exports pure timing helper `estimateCaptionMs(text: string): number` (e.g.
    `Math.min(7500, Math.max(2000, words * 330 + 900))`) for unit testing.
  - Exports `CaptionBar` controller (`show`, `hold`, `release`, `hide`, `setEnabled`) plus a
    singleton mounted once by `src/main.ts` inside `#game` (or `document.body`) with
    `pointer-events: none`.
  - Clean pill layout:
    - Centered bottom: `bottom: max(10px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%);`
    - `max-width: min(56vw, 660px)` so it stays cleanly between the bottom-left joystick and
      bottom-right Action button, even at `915×412` (`512px` wide max!).
    - Style: `#FFFDF5` background (`rgba(255, 253, 245, 0.94)`), `3px solid #2B2D42` border,
      `border-radius: 18px`, soft drop shadow, `font-family: system-ui, sans-serif`, `font-weight: 700`,
      `color: #2B2D42`, `font-size: clamp(13px, 1.85vw, 19px)`, crisp compact inline SVG speaker
      badge matching the speaker role (`copChief`, `fireChief`, `foreman`, `robber`, `mayor`, etc.).
    - Smooth opacity + tiny vertical rise CSS transition (`160ms`).
- Update `src/scenes/GrownUpScene.ts`:
  - Add a **Captions** row (`On` / `Off`) matching the existing `Sound effects` / `Voice` rows
    (adjust Y spacing slightly so `Unlock everything`, `Reset save`, and `Back` still fit cleanly
    inside `1280×720` with generous `>= 64px` touch targets).
- Wire `voice.ts` -> `captions`:
  - `voice.captionsEnabled` synced from `settings.captions` in `BootScene` and `GrownUpScene`.
  - Whenever `voice.say()` passes `minGapMs` gating, trigger `onCaption` with `{ id, text, speaker, estMs }`
    even when `voice.level === 0`.
  - When audio clip finishes playing (or utterance fires `end`), release the caption with a `1000ms`
    fade-out grace; when a new line interrupts, immediately replace the caption and cancel pending
    hide timers.

### 3. Layered Web Audio SFX (`src/audio/synth.ts`, `src/audio/sfx.ts`)
- New pure Web Audio builder `src/audio/synth.ts`:
  - Builds a warm master chain once per `AudioContext`:
    `sfxBus -> DynamicsCompressorNode (threshold -14, knee 18, ratio 4) -> masterGain -> destination`
    plus a lightweight stereo procedural impulse-response `ConvolverNode` (`0.18s` exponentially
    decayed filtered noise, subtle ~`0.16` wet send) for sparkle/chimes/coins/tada/jingle/whistle.
  - Reusable voice primitives:
    - `tone()` (sine/triangle/sawtooth + optional lowpass envelope + pitch glide + ADSR)
    - `noiseBurst()` (cached 1s white noise buffer -> bandpass/lowpass/highpass swept filter + ADSR)
    - `bell()` (fundamental + harmonic overtone + gentle detune + reverb send)
    - `randRange(min, max)` for subtle organic pitch/gain variation (disabled/tightened on musical
      chimes so streaks stay cleanly in tune!).
  - Crafted presets for all 17 sounds:
    - `coin`: sparkling two-note FM/bell arpeggio (major 3rd/5th shimmer) with streak pitch climb.
    - `pop`: tight woodblock/bubble pitch-drop sine + tiny air transient.
    - `boing`: playful elastic sine FM wobble with soft lowpass tail.
    - `bump`: punchy low membrane thud + short muffled rattle burst.
    - `quack`: formant-bandpass swept sawtooth double-quack envelope!
    - `horn`: warm dual-detuned brass-like filtered chord (classic friendly cartoon car horn).
    - `honk`: shorter punchier single horn tap.
    - `tada`: joyful warm brass/marimba major triad fanfare arpeggio with light reverb.
    - `sputter`: rhythmic low chug-puff filtered noise + engine thumps.
    - `woof`: warm formant pitch-dropping bark + tiny breath transient.
    - `whoosh`: smooth sweeping bandpass wind swoosh.
    - `whistle`: clean sine pea-whistle with rapid light AM trill + airy noise breath.
    - `sparkle`: twinkling ascending high bell cluster into the short reverb.
    - `shrug`: playful "uh-oh" gentle marimba two-note step (down-slightly-quirky).
    - `splash`: bright filtered water burst + bubbly random high-passed droplet blips!
    - `thunk`: crisp wooden mallet/hammer knock (low body + snappy mid transient).
    - `jingle`: bright sleigh-bell harmonic cluster with tiny shimmer tail.
    - `sirenBlast()`: smooth dual-tone filtered triangle/sawtooth blend alternating `880 Hz` /
      `660 Hz` with subtle rounded glide (no harsh raw square buzz), clean fade-out and restart.
- `src/audio/sfx.ts` wraps `synth.ts` and preserves `sfx.unlock()`, `sfx.play()`, `sfx.coin()`,
  `sfx.sirenBlast()`, `sfx.muted`, `sfx.level`, `sfx.played`, and adds `get context(): AudioContext | null`.
- Remove `jsfxr` from `package.json` after confirming zero remaining imports.

### 4. Google Cloud TTS Pipeline & Voice Runtime (`src/content/voiceCast.json`, `scripts/generate-voice.mjs`, `src/audio/voice.ts`, `vite.config.ts`)
- **`src/content/voiceCast.json`:**
  - Defines `roles` mapping role name -> `{ voice, speakingRate, label, icon }` using official
    **Google Cloud Chirp 3: HD** `en-US` voices (e.g. `Zephyr` narrator, `Charon` copChief, `Orus`
    fireChief, `Fenrir` foreman, `Puck` robber, `Kore` mayor/pastor, `Leda` shopkeeper/townsperson)
    and a `neural2` fallback map (`en-US-Neural2-*`).
  - Maps all 213 line IDs in `src/content/voice.json` to a role (validated by a Vitest unit test!).
- **`scripts/generate-voice.mjs`:**
  - Uses Node 22 built-in `fetch` + `node:crypto` + `node:child_process` (zero new npm deps!).
  - Reads `GOOGLE_TTS_API_KEY` from `process.env`. Refuses to run without a key unless `--dry-run`.
  - Calls `POST https://texttospeech.googleapis.com/v1/text:synthesize?key=...` with:
    `{ input: { text }, voice: { languageCode: 'en-US', name }, audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 24000, speakingRate } }`.
    *(Note: omits `pitch` for Chirp 3: HD because Google ignores/rejects it on Chirp 3: HD.)*
  - If `ffmpeg` is available on `PATH`, optionally runs `-af silenceremove=... , loudnorm=I=-16:TP=-1.5:LRA=11 -ac 1 -ar 24000 -b:a 48k` so every clip is crisp, evenly loud, and tiny (~20–30 KB).
  - Writes `public/voice/<id>.mp3` and `public/voice/manifest.json` (`{ version: 1, family, lines: { [id]: { file, hash, bytes, speaker } } }`).
  - Skips any line whose SHA-256 of `(text, voice, speakingRate, family)` matches `manifest.json` unless `--force`.
  - Supports `--dry-run`, `--only id1,id2`, `--limit N`, `--family chirp3|neural2`, `--force`.
- **`src/audio/voice.ts`:**
  - Keeps existing `VoiceBox` Web Speech logic intact as fallback (all existing macOS Chrome tests
    stay green!).
  - Adds:
    - `setCast(cast)` / `onCaption(cb)` / `captionsEnabled`.
    - `loadManifest()` kicked off non-blocking in `unlock()` (`fetch('./voice/manifest.json')`,
      swallows 404/errors cleanly).
    - `playClip(id, seq)`: fetches `./voice/<file>`, decodes into `AudioBuffer` on `sfx.context`
      (cached in a 32-entry LRU `Map`), plays via `GainNode` set to `this.level`.
      - If a newer `interrupt` line starts (`seq !== this.activeSeq`), ramps the old clip down over
        `30ms` and stops cleanly (zero click/pop!).
      - Fires caption release (`+1000ms`) on `onended`.
    - `prefetch(ids)`: low-priority background fetch into browser/SW cache (max 2 concurrent) for
      upcoming scene/mission lines.
    - Note on initial missing manifest: while MP3s haven't been generated yet, `voice.ts` silently
      falls back to Web Speech + captions with zero console errors (only checks manifest once).
- **`vite.config.ts`:**
  - Update `serviceWorker()` plugin:
    - Filter `voice/*.mp3` out of `FILES` precache list (keep `voice/manifest.json` out too, or
      handle it network-first).
    - Add `VOICE_CACHE = 'jbc-voice-v1'` inside `sw.js` fetch handler:
      - If pathname matches `/voice/.*\.mp3$/`: **cache-first**, fetch + `cache.put()` on miss.
      - If pathname ends with `/voice/manifest.json`: **network-first**, cache fallback offline.

### 5. Docs & ADR
- `docs/decisions/ADR-016-fullscreen-captions-audio.md`: document fullscreen strategy, DOM captions
  accessibility tradeoff, layered Web Audio SFX replacing `jsfxr`, Google Cloud Chirp 3: HD static
  voice pipeline, and runtime-cached SW audio bucket.
- Update `docs/art-style.md` Sound section and `src/audio/voice.ts` comment.

## Risks & mitigations
- **Caption pill overlapping gameplay on `915×412` phone landscape:** Use compact `clamp` sizing,
  `max-width: min(56vw, 660px)`, `pointer-events: none`, and visually inspect screenshots of
  `CityScene`, `TrafficHelper`, `BuildIt`, and `Kitchen` at both `1280×720` and `915×412`.
- **Fullscreen button colliding with top-corner HUD buttons:** Use per-context placement (or
  clean collision-free corner coordinates verified visually across Title, City/HUD, Minigame, and
  Build It!).
- **Missing MP3s before Google TTS key is run:** `voice.ts` gracefully falls back to Web Speech
  with zero errors; the user gets immediate value from fullscreen, captions, and upgraded SFX, and
  can generate all 213 MP3s in one command via `GOOGLE_TTS_API_KEY=... node scripts/generate-voice.mjs`.
- **Node/Vitest environment without `AudioContext`:** Keep pure helpers/timing/cast validation
  dependency-free and inject fake `AudioContext` in unit tests.
