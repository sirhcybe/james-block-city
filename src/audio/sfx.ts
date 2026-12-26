import {
  createSynthBus,
  startSiren,
  triggerSfx,
  type ActiveSiren,
  type SfxName,
  type SynthBus,
} from './synth';

export type { SfxName };

/**
 * Sound effects backed by layered Web Audio synthesis (spec 014).
 * Zero audio downloads, instant playback, warm mastering via compressor + short reverb.
 * Everything stays silent until unlock() runs inside a user gesture (Android/Chrome rules).
 */
class SoundBoard {
  private ctx: AudioContext | null = null;
  private bus: SynthBus | null = null;
  private siren: ActiveSiren | null = null;
  private lastCoinAt = -Infinity;
  private coinStreak = 0;
  private _muted = false;
  /** Grown-up corner sound level (0 / 0.5 / 1, spec 007). */
  private _level = 1;
  /** Counts for tests/debugging. */
  readonly played: Record<string, number> = {};

  get muted(): boolean {
    return this._muted;
  }

  set muted(v: boolean) {
    this._muted = v;
    this.syncMasterGain();
  }

  get level(): number {
    return this._level;
  }

  set level(v: number) {
    this._level = Math.max(0, Math.min(1, v));
    this.syncMasterGain();
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  get unlocked(): boolean {
    return this.ctx?.state === 'running';
  }

  private syncMasterGain(): void {
    if (!this.bus) return;
    const target = this._muted ? 0 : this._level;
    this.bus.master.gain.value = target;
  }

  /** Call from inside a user gesture (e.g. the Play tap). Safe to call repeatedly. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const Ctx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.bus = createSynthBus(this.ctx);
        this.syncMasterGain();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null; // no audio available: play silently
      this.bus = null;
    }
  }

  private count(name: string): void {
    this.played[name] = (this.played[name] ?? 0) + 1;
  }

  play(name: SfxName, rate = 1, volume = 1): void {
    this.count(name);
    if (!this.bus || this._muted || this._level <= 0) return;
    try {
      this.syncMasterGain();
      triggerSfx(this.bus, name, rate, volume);
    } catch {
      // AudioContext closed or unavailable
    }
  }

  /** Coin ding whose pitch rises while coins keep coming (streak). */
  coin(): void {
    const now = performance.now();
    this.coinStreak = now - this.lastCoinAt < 600 ? Math.min(this.coinStreak + 1, 12) : 0;
    this.lastCoinAt = now;
    this.play('coin', 1 + this.coinStreak * 0.055);
  }

  /** Wee-oo! Restarts cleanly on repeated presses so sirens never stack. */
  sirenBlast(): void {
    this.count('siren');
    if (!this.bus || this._muted || this._level <= 0) return;
    this.stopSiren();
    try {
      this.syncMasterGain();
      const s = startSiren(this.bus, () => {
        if (this.siren === s) this.siren = null;
      });
      this.siren = s;
    } catch {
      this.siren = null;
    }
  }

  private stopSiren(): void {
    if (!this.siren) return;
    this.siren.stop();
    this.siren = null;
  }
}

export const sfx = new SoundBoard();
