# ADR-016: Phone fullscreen, voice captions, and static Google TTS + Web Audio audio stack

**Status:** accepted · 2026-12-26 · spec 014

## Context

Three user requests build on the existing PWA/audio setup (ADR-010):

- Play full screen on phones in landscape (not just when installed as a PWA).
- Show spoken lines as text captions so the game can be played with sound off, while still keeping
  reading non-required for a 6-year-old.
- Upgrade sound effects and voices to high quality while keeping the game a fast-loading, static,
  offline-capable site with zero external runtime network calls.

Currently `src/audio/sfx.ts` uses 8-bit `jsfxr` square/sawtooth presets and a raw square-wave
siren, `src/audio/voice.ts` uses browser `speechSynthesis`, and `vite.config.ts` precaches every
file under `public/` during Service Worker `install`. `src/content/voice.json` contains 213 lines
(1,901 words, 9,674 characters, ~13.1 min of speech).

## Decision

1. **Fullscreen on phone landscape:**
   - Keep `manifest.webmanifest` (`display: "fullscreen"`, `orientation: "landscape"`) and
     `viewport-fit=cover`, plus use `100dvh` in `index.html`.
   - On touch devices, call `requestFullscreen({ navigationUI: 'hide' })` and
     `screen.orientation?.lock?.('landscape')` inside the Play tap user gesture, silently handling
     unsupported browsers (e.g., iOS Safari tabs).
   - Provide an icon-only fullscreen toggle button (`>= 64 CSS px` touch hit area) whenever the
     Fullscreen API is supported.
2. **Accessible DOM captions:**
   - Render a single compact rounded caption pill (`pointer-events: none`) above the canvas so it
     works across all scenes at native DPR without altering Phaser hit areas or blocking touches.
   - Default to **On**, with a **Captions: On / Off** toggle in the Grown-up corner saved in
     `jbc.settings` (backwards-compatible default `true`).
   - Show captions whenever `voice.say()` fires (even when `voice.level === 0`), with a speaker
     role icon and auto-fade after clip end or estimated reading time.
   - Product rule preserved: captions supplement voice and icons; no reading is required to play.
3. **Layered Web Audio SFX (`src/audio/synth.ts`):**
   - Replace `jsfxr` presets with layered Web Audio synthesis (filtered noise, harmonic/FM chimes,
     pitch envelopes, subtle variation, master `DynamicsCompressorNode`, and a short synthesized
     impulse-response reverb send).
   - Keeps SFX at `0 KB` download and `0 ms` latency.
4. **Static Google Cloud TTS (Chirp 3: HD) voice pipeline + lazy runtime caching:**
   - Assign all 213 lines in `src/content/voiceCast.json` to character roles backed by Google Cloud
     **Chirp 3: HD** `en-US` voices (with optional `--family neural2` flag).
   - Generate `public/voice/<id>.mp3` (24 kHz mono, optional `ffmpeg` 48 kbps + trim + loudness
     pass) and `public/voice/manifest.json` (SHA-256 incremental hashing) **offline** via
     `scripts/generate-voice.mjs` (`GOOGLE_TTS_API_KEY`). No runtime API calls to Google TTS.
   - `voice.ts` lazily loads `voice/manifest.json` after unlock, decodes MP3s via Web Audio
     `AudioBuffer` (shared `AudioContext`, 32-entry LRU cache, smooth interrupt fade-out), and
     supports background prefetching. Falls back cleanly to Web Speech API (preserving existing
     Chrome-on-macOS fixes) and caption-only mode when missing/offline/muted.
   - `vite.config.ts` excludes `voice/*.mp3` from install precache; `sw.js` caches `voice/*.mp3`
     runtime cache-first (`jbc-voice-v1`) and `voice/manifest.json` network-first.

## Consequences

- Startup load cost for audio stays `0 KB` (SFX synthesized in code; voice clips loaded on demand
  and cached after first play).
- Total optional runtime voice cache is roughly ~4.6–6 MB for all 213 lines at 48–64 kbps mono MP3
  — never blocking initial install.
- Re-running `scripts/generate-voice.mjs` after editing a single line only synthesizes that line.
- Existing games without generated MP3s continue to work with upgraded SFX, captions, and Web
  Speech fallback with zero console errors.
