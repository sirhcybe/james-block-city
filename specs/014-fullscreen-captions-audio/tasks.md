# 014 — Tasks

- [x] T1 Add `src/ui/fullscreen.ts`, update `index.html` (`100dvh`), wire touch fullscreen +
  landscape lock on **Play** in `src/scenes/TitleScene.ts`, and add a subtle corner fullscreen toggle
  button (`>= 64 CSS px` hit area) with safe placement across scenes.
- [x] T2 Extend `src/systems/settings.ts` with `captions: boolean` (default `true`,
  backwards-compatible), add the **Captions: On / Off** toggle to `src/scenes/GrownUpScene.ts`, and
  add unit tests for settings migration/persistence.
- [x] T3 Add `src/ui/captions.ts` DOM caption pill overlay (`pointer-events: none`, rounded
  `#2B2D42` style, speaker badge icon, auto-hide & interrupt timing) and mount it from `src/main.ts`.
- [x] T4 Build `src/audio/synth.ts` and rewrite `src/audio/sfx.ts` with layered Web Audio synthesis
  (master compressor, short procedural IR reverb send, rich presets for all 17 `SfxName`s + smooth
  filtered siren, slight variation); remove unused `jsfxr` dependency if unreferenced.
- [x] T5 Add `src/content/voiceCast.json` mapping all 213 lines in `src/content/voice.json` to
  Google Cloud Chirp 3: HD (plus Neural2 fallback) speaker roles, and add
  `scripts/generate-voice.mjs` offline generator (incremental SHA-256 manifest, optional `ffmpeg`
  normalization/trim, `--dry-run`, `--only`, `--family`, `--limit`, `--force`).
- [x] T6 Upgrade `src/audio/voice.ts` with lazy `./voice/manifest.json` loading, Web Audio
  `AudioBuffer` playback + LRU cache + smooth interrupt fade + `prefetch()`, caption hooks (even
  when muted), and Web Speech API fallback (keeping existing macOS Chrome tests green); update
  `vite.config.ts` `serviceWorker()` so `voice/*.mp3` is runtime cache-first (`jbc-voice-v1`) and
  `voice/manifest.json` is network-first.
- [x] T7 Add unit tests (fullscreen helper, caption timing/toggle/interrupt, voice cast coverage,
  synth wiring, voice MP3 playback + fallback), run `scripts/generate-voice.mjs --dry-run`, write
  `docs/decisions/ADR-016-fullscreen-captions-audio.md` and update `docs/art-style.md`.
- [x] T8 Verify `npm run build`, `npm run lint`, `npm test`, and relevant Playwright e2e tests;
  inspect desktop (`1280×720`) + mobile-landscape (`915×412`) screenshots confirming caption pill
  and fullscreen button placement; tick ACs in `spec.md` and commit cleanly.
- [x] T9 (Requires `GOOGLE_TTS_API_KEY`) Run `scripts/generate-voice.mjs` to synthesize all 213
  `public/voice/*.mp3` clips + `public/voice/manifest.json`, spot-check size/loudness/playback, and
  commit or verify locally.
  *(Generated 213/213 Chirp 3: HD MP3s, 2.39 MB total, 11.5 KB avg, 32 kbps 24 kHz mono;
  `--dry-run` reports 0 need synth.)*
