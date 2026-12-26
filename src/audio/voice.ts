import type { VoiceLines } from '../content';
import { captionBar, type CaptionController, type SpeakerRole } from '../ui/captions';
import { sfx } from './sfx';

/** How long to wait after cancel() before speak(). Chrome on macOS drops a speak() that follows a
 * cancel() too closely, so an interrupting line would never be heard. */
const AFTER_CANCEL_MS = 80;
const MAX_BUFFER_CACHE = 32;
const FADE_OUT_SEC = 0.03;
const MAX_PREFETCH_CONCURRENCY = 2;

export interface VoiceManifestEntry {
  file: string;
  hash?: string;
  bytes?: number;
  role?: SpeakerRole;
}

export interface VoiceManifest {
  version: number;
  family?: string;
  lines: Record<string, VoiceManifestEntry>;
}

interface ActiveClip {
  src: AudioBufferSourceNode;
  gain: GainNode;
  seq: number;
}

/**
 * Spoken prompts + captions (spec 014, ADR-016).
 * Plays pre-generated Google Cloud TTS MP3 clips from `./voice/<id>.mp3` via the shared Web Audio
 * `AudioContext` (lazy-loaded on demand and cached in an LRU map + Service Worker runtime cache).
 * Falls back cleanly to Web Speech API when a clip is absent or unavailable offline, and drives
 * the optional bottom caption pill so the game stays playable with sound off.
 * Icons, arrows, and pictures still let a 6-year-old non-reader play without reading captions.
 */
class VoiceBox {
  private lines: VoiceLines = {};
  private cast: Record<string, SpeakerRole> = {};
  private lastSaid = new Map<string, number>();
  private captions: CaptionController = captionBar.controller;
  /** Chosen English voice; null lets the browser pick from `lang`. */
  private chosen: SpeechSynthesisVoice | null = null;
  /** Utterances queued or speaking. Holding them stops Chrome garbage-collecting one mid-line
   * (it then goes silent and never fires `end`). */
  private live = new Set<SpeechSynthesisUtterance>();
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  private manifest: Record<string, VoiceManifestEntry> | null = null;
  private manifestPromise: Promise<void> | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private activeClip: ActiveClip | null = null;
  private seq = 0;
  private prefetchQueue: string[] = [];
  private prefetchInFlight = 0;
  /** Line ids spoken, for tests/debugging. */
  readonly log: string[] = [];
  /** Grown-up corner voice level (0 / 0.5 / 1, spec 007). */
  level = 1;

  get captionsEnabled(): boolean {
    return this.captions.isEnabled;
  }

  set captionsEnabled(on: boolean) {
    this.captions.setEnabled(on);
  }

  setCaptionController(ctrl: CaptionController): void {
    this.captions = ctrl;
  }

  setLines(lines: VoiceLines): void {
    this.lines = lines;
    this.watchVoices();
  }

  setCast(cast: Record<string, SpeakerRole>): void {
    this.cast = cast;
  }

  private roleFor(id: string): SpeakerRole {
    return this.cast[id] ?? this.manifest?.[id]?.role ?? 'narrator';
  }

  private get synth(): SpeechSynthesis | null {
    return typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis
      : null;
  }

  /** Voices load late in Chrome (empty list at first), so pick again when they arrive. */
  private watchVoices(): void {
    const s = this.synth;
    if (!s) return;
    this.pickVoice();
    try {
      s.addEventListener('voiceschanged', () => this.pickVoice());
    } catch {
      // older engines: lang alone still works
    }
  }

  /** Prefer an on-device US English voice (works offline and starts fast), then any English one. */
  private pickVoice(): void {
    const s = this.synth;
    if (!s) return;
    let voices: SpeechSynthesisVoice[];
    try {
      voices = s.getVoices();
    } catch {
      return;
    }
    if (voices.length === 0) return;
    const isUS = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase() === 'en-us';
    const isEn = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().startsWith('en');
    this.chosen =
      voices.find((v) => isUS(v) && v.localService && v.default) ??
      voices.find((v) => isUS(v) && v.localService) ??
      voices.find((v) => isUS(v)) ??
      voices.find((v) => isEn(v) && v.localService) ??
      voices.find(isEn) ??
      null;
  }

  /** Lazy-load `./voice/manifest.json` after unlock (zero blocking requests at startup). */
  loadManifest(): Promise<void> {
    if (this.manifestPromise) return this.manifestPromise;
    if (typeof fetch !== 'function') {
      this.manifest = {};
      return Promise.resolve();
    }
    this.manifestPromise = fetch('./voice/manifest.json')
      .then((res) => (res.ok ? (res.json() as Promise<VoiceManifest>) : null))
      .then((data) => {
        this.manifest = data?.lines && typeof data.lines === 'object' ? data.lines : {};
      })
      .catch(() => {
        this.manifest = {};
      });
    return this.manifestPromise;
  }

  /** Quietly warm upcoming voice clips into the browser/Service Worker cache (max 2 concurrent). */
  prefetch(ids: readonly string[]): void {
    if (!this.manifest || typeof fetch !== 'function') return;
    for (const id of ids) {
      if (!this.manifest[id] || this.buffers.has(id) || this.prefetchQueue.includes(id)) continue;
      this.prefetchQueue.push(id);
    }
    this.drainPrefetch();
  }

  private drainPrefetch(): void {
    while (this.prefetchInFlight < MAX_PREFETCH_CONCURRENCY && this.prefetchQueue.length > 0) {
      const id = this.prefetchQueue.shift()!;
      const entry = this.manifest?.[id];
      if (!entry) continue;
      this.prefetchInFlight++;
      fetch(`./voice/${entry.file}`)
        .catch(() => undefined)
        .finally(() => {
          this.prefetchInFlight--;
          this.drainPrefetch();
        });
    }
  }

  /** Must run inside a user gesture once (Android and macOS Chrome need it before any speech). */
  unlock(): void {
    void this.loadManifest();
    const s = this.synth;
    if (!s) return;
    try {
      s.resume();
      // A space, not '': an empty utterance can stall Chrome's speech queue on macOS.
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      this.speakNow(s, u);
    } catch {
      // ignore
    }
  }

  private stopActiveClip(fade = true): void {
    const cur = this.activeClip;
    if (!cur) return;
    this.activeClip = null;
    try {
      const ctx = sfx.context;
      if (ctx && fade) {
        const now = ctx.currentTime;
        cur.gain.gain.cancelScheduledValues(now);
        cur.gain.gain.setValueAtTime(Math.max(0.0001, cur.gain.gain.value), now);
        cur.gain.gain.exponentialRampToValueAtTime(0.0001, now + FADE_OUT_SEC);
        cur.src.stop(now + FADE_OUT_SEC + 0.01);
      } else {
        cur.src.stop();
      }
    } catch {
      // already stopped
    }
  }

  private rememberBuffer(id: string, buf: AudioBuffer): void {
    if (this.buffers.has(id)) this.buffers.delete(id);
    this.buffers.set(id, buf);
    while (this.buffers.size > MAX_BUFFER_CACHE) {
      const oldest = this.buffers.keys().next().value;
      if (oldest === undefined) break;
      this.buffers.delete(oldest);
    }
  }

  private async playClip(id: string, entry: VoiceManifestEntry, seq: number): Promise<boolean> {
    const ctx = sfx.context;
    if (!ctx || typeof fetch !== 'function') return false;
    try {
      let buf = this.buffers.get(id);
      if (buf) {
        this.rememberBuffer(id, buf);
      } else {
        const res = await fetch(`./voice/${entry.file}`);
        if (!res.ok) return false;
        const arr = await res.arrayBuffer();
        buf = await ctx.decodeAudioData(arr);
        this.rememberBuffer(id, buf);
      }
      if (seq !== this.seq || this.level <= 0) return true;
      this.stopActiveClip(true);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = this.level;
      src.connect(gain).connect(ctx.destination);
      const clip: ActiveClip = { src, gain, seq };
      this.activeClip = clip;
      this.captions.hold(id, Math.max(4000, Math.ceil(buf.duration * 1000) + 1500));
      src.onended = () => {
        if (this.activeClip === clip) this.activeClip = null;
        if (seq === this.seq) this.captions.release(id);
      };
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  private speakNow(
    s: SpeechSynthesis,
    u: SpeechSynthesisUtterance,
    id?: string,
    seq?: number,
  ): void {
    this.live.add(u);
    const done = () => {
      this.live.delete(u);
      if (id && seq === this.seq) this.captions.release(id);
    };
    u.onend = done;
    u.onerror = done;
    // Chrome on macOS can be left "paused" (e.g. after the tab was hidden) and then queues forever.
    s.resume();
    s.speak(u);
  }

  private speakFallback(
    id: string,
    text: string,
    opts: { interrupt?: boolean },
    seq: number,
  ): void {
    const s = this.synth;
    if (!s) return;
    try {
      if (!this.chosen) this.pickVoice();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      if (this.chosen) u.voice = this.chosen;
      u.rate = 0.95;
      u.pitch = 1.2;
      u.volume = this.level;

      const busy = this.pendingTimer !== null || s.speaking || s.pending;
      if (opts.interrupt && busy) {
        // Drop any line still waiting from an earlier interrupt; newest wins.
        if (this.pendingTimer !== null) clearTimeout(this.pendingTimer);
        s.cancel();
        this.live.clear();
        this.pendingTimer = setTimeout(() => {
          this.pendingTimer = null;
          if (seq !== this.seq) return;
          try {
            this.speakNow(s, u, id, seq);
          } catch {
            // ignore
          }
        }, AFTER_CANCEL_MS);
        return;
      }
      if (this.pendingTimer !== null) {
        // An interrupting line is about to start; queue behind it rather than jump ahead.
        setTimeout(() => {
          if (seq !== this.seq) return;
          try {
            this.speakNow(s, u, id, seq);
          } catch {
            // ignore
          }
        }, AFTER_CANCEL_MS + 5);
        return;
      }
      this.speakNow(s, u, id, seq);
    } catch {
      // Speech unavailable: the arrows, pictures, and captions still guide the player.
    }
  }

  /**
   * Say a line by id. `interrupt` cuts off whatever is being said (for urgent prompts).
   * `minGapMs` stops the same line repeating too often (e.g. "whoa!").
   */
  say(id: string, opts: { interrupt?: boolean; minGapMs?: number } = {}): void {
    const text = this.lines[id];
    if (!text) return;
    const now = Date.now();
    const last = this.lastSaid.get(id) ?? -Infinity;
    if (opts.minGapMs !== undefined && now - last < opts.minGapMs) return;
    this.lastSaid.set(id, now);
    this.log.push(id);

    const role = this.roleFor(id);
    if (opts.interrupt) {
      this.seq++;
      this.stopActiveClip(true);
    } else if (!this.activeClip && !this.synth?.speaking && !this.pendingTimer) {
      this.seq++;
    }
    const seq = this.seq;

    // Show caption even when voice level is Off so the game stays playable with sound off.
    if (this.captionsEnabled) {
      this.captions.show({ id, text, role });
    }

    if (this.level <= 0) {
      if (opts.interrupt) this.synth?.cancel();
      return;
    }

    const entry = this.manifest?.[id];
    if (entry && sfx.context) {
      if (!opts.interrupt && this.activeClip) return;
      void this.playClip(id, entry, seq).then((ok) => {
        if (!ok && seq === this.seq && this.level > 0) {
          this.speakFallback(id, text, opts, seq);
        }
      });
      return;
    }

    this.speakFallback(id, text, opts, seq);
  }
}

export const voice = new VoiceBox();
