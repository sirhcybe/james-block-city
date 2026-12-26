/**
 * Layered Web Audio synthesizer for Block City (spec 014).
 * Zero audio downloads, zero latency, warm kid-friendly mastering (compressor + short reverb).
 */

export const SFX_NAMES = [
  'coin',
  'boing',
  'bump',
  'quack',
  'horn',
  'pop',
  'tada',
  'honk',
  'sputter',
  'woof',
  'whoosh',
  'whistle',
  'sparkle',
  'shrug',
  'splash',
  'thunk',
  'jingle',
] as const;

export type SfxName = (typeof SFX_NAMES)[number];

export interface SynthBus {
  ctx: AudioContext;
  dry: GainNode;
  wet: GainNode;
  master: GainNode;
  noise: AudioBuffer;
}

/** Build a soft stereo impulse response (~0.20 s) so chimes and splashes sit in a warm room. */
function makeImpulse(ctx: AudioContext, sec = 0.2): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.6);
      const raw = Math.random() * 2 - 1;
      // Gentle one-pole lowpass so the tail stays silky, never fizzy.
      lp += (raw - lp) * 0.35;
      data[i] = lp * env;
    }
  }
  return buf;
}

function makeNoiseBuffer(ctx: AudioContext, sec = 1): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function createSynthBus(ctx: AudioContext): SynthBus {
  const dry = ctx.createGain();
  dry.gain.value = 0.92;

  const wet = ctx.createGain();
  wet.gain.value = 0.18;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 18;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.14;

  const master = ctx.createGain();
  master.gain.value = 1;

  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, 0.2);

  dry.connect(comp);
  wet.connect(reverb);
  reverb.connect(comp);
  comp.connect(master);
  master.connect(ctx.destination);

  return { ctx, dry, wet, master, noise: makeNoiseBuffer(ctx, 1) };
}

const jitter = (pct = 0.025) => 1 + (Math.random() * 2 - 1) * pct;

function route(bus: SynthBus, node: AudioNode, gainVal: number, rev = 0): GainNode {
  const g = bus.ctx.createGain();
  g.gain.value = Math.max(0.0001, gainVal);
  node.connect(g);
  g.connect(bus.dry);
  if (rev > 0) {
    const sg = bus.ctx.createGain();
    sg.gain.value = rev;
    g.connect(sg);
    sg.connect(bus.wet);
  }
  return g;
}

interface ToneOpts {
  type?: OscillatorType;
  f0: number;
  f1?: number;
  t: number;
  attack?: number;
  dur: number;
  vol: number;
  detune?: number;
  lpf?: number;
  lpfEnd?: number;
  vibFreq?: number;
  vibAmt?: number;
  rev?: number;
}

function tone(bus: SynthBus, o: ToneOpts): void {
  const ctx = bus.ctx;
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(20, o.f0), o.t);
  if (o.f1 !== undefined)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), o.t + o.dur);
  if (o.detune) osc.detune.value = o.detune;

  if (o.vibFreq && o.vibAmt) {
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = o.vibFreq;
    lg.gain.setValueAtTime(o.vibAmt, o.t);
    lg.gain.exponentialRampToValueAtTime(0.01, o.t + o.dur);
    lfo.connect(lg);
    lg.connect(osc.frequency);
    lfo.start(o.t);
    lfo.stop(o.t + o.dur + 0.03);
  }

  let head: AudioNode = osc;
  if (o.lpf !== undefined) {
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(o.lpf, o.t);
    if (o.lpfEnd !== undefined) flt.frequency.exponentialRampToValueAtTime(o.lpfEnd, o.t + o.dur);
    osc.connect(flt);
    head = flt;
  }

  const atk = o.attack ?? 0.005;
  const g = route(bus, head, 0.0001, o.rev ?? 0);
  g.gain.setValueAtTime(0.0001, o.t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, o.vol), o.t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, o.t + atk + o.dur);

  osc.start(o.t);
  osc.stop(o.t + atk + o.dur + 0.03);
}

interface NoiseOpts {
  t: number;
  attack?: number;
  dur: number;
  vol: number;
  filter: BiquadFilterType;
  f0: number;
  f1?: number;
  q?: number;
  rev?: number;
}

function noiseBurst(bus: SynthBus, o: NoiseOpts): void {
  const ctx = bus.ctx;
  const src = ctx.createBufferSource();
  src.buffer = bus.noise;
  src.loop = true;

  const flt = ctx.createBiquadFilter();
  flt.type = o.filter;
  flt.frequency.setValueAtTime(o.f0, o.t);
  if (o.f1 !== undefined)
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), o.t + o.dur);
  if (o.q !== undefined) flt.Q.value = o.q;

  const atk = o.attack ?? 0.006;
  const g = route(bus, flt, 0.0001, o.rev ?? 0);
  g.gain.setValueAtTime(0.0001, o.t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, o.vol), o.t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, o.t + atk + o.dur);

  src.connect(flt);
  const offset = Math.random() * 0.5;
  src.start(o.t, offset);
  src.stop(o.t + atk + o.dur + 0.03);
}

/** Warm marimba / glockenspiel bell: fundamental + fast-decaying harmonic overtone. */
function bell(bus: SynthBus, f: number, t: number, dur: number, vol: number, rev = 0.55): void {
  tone(bus, { type: 'sine', f0: f, t, attack: 0.004, dur, vol, rev });
  tone(bus, {
    type: 'triangle',
    f0: f * 2,
    t,
    attack: 0.003,
    dur: dur * 0.42,
    vol: vol * 0.28,
    rev,
  });
  tone(bus, {
    type: 'sine',
    f0: f * 3,
    t,
    attack: 0.002,
    dur: dur * 0.18,
    vol: vol * 0.12,
    rev: rev * 0.7,
  });
}

/** Play one crafted sound effect by name into `bus`. */
export function triggerSfx(bus: SynthBus, name: SfxName, rate = 1, volume = 1): void {
  const t0 = bus.ctx.currentTime;
  const r = Math.max(0.4, Math.min(2.4, rate));
  const v = Math.max(0, Math.min(1.5, volume));
  if (v <= 0) return;

  switch (name) {
    case 'coin': {
      // Classic bright two-note bell ding (B5 -> E6).
      bell(bus, 987.77 * r, t0, 0.22, 0.34 * v, 0.65);
      bell(bus, 1318.5 * r, t0 + 0.075, 0.36, 0.38 * v, 0.85);
      return;
    }
    case 'pop': {
      const jr = r * jitter(0.05);
      tone(bus, {
        type: 'sine',
        f0: 290 * jr,
        f1: 680 * jr,
        t: t0,
        attack: 0.003,
        dur: 0.075,
        vol: 0.32 * v,
        rev: 0.2,
      });
      noiseBurst(bus, {
        t: t0,
        attack: 0.002,
        dur: 0.024,
        vol: 0.12 * v,
        filter: 'bandpass',
        f0: 1900 * jr,
        q: 2.2,
      });
      return;
    }
    case 'boing': {
      const jr = r * jitter(0.03);
      tone(bus, {
        type: 'triangle',
        f0: 175 * jr,
        f1: 370 * jr,
        t: t0,
        attack: 0.008,
        dur: 0.38,
        vol: 0.36 * v,
        lpf: 1400,
        vibFreq: 12,
        vibAmt: 42 * jr,
        rev: 0.3,
      });
      tone(bus, {
        type: 'sine',
        f0: 110 * jr,
        f1: 195 * jr,
        t: t0,
        attack: 0.006,
        dur: 0.18,
        vol: 0.18 * v,
      });
      return;
    }
    case 'bump': {
      const jr = r * jitter(0.05);
      tone(bus, {
        type: 'sine',
        f0: 165 * jr,
        f1: 52 * jr,
        t: t0,
        attack: 0.003,
        dur: 0.16,
        vol: 0.44 * v,
      });
      noiseBurst(bus, {
        t: t0,
        attack: 0.002,
        dur: 0.1,
        vol: 0.26 * v,
        filter: 'lowpass',
        f0: 680 * jr,
        f1: 180,
      });
      return;
    }
    case 'quack': {
      const jr = r * jitter(0.04);
      for (const dt of [0, 0.13]) {
        const ts = t0 + dt;
        const osc = bus.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(590 * jr, ts);
        osc.frequency.exponentialRampToValueAtTime(340 * jr, ts + 0.095);
        const flt = bus.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.Q.value = 3.2;
        flt.frequency.setValueAtTime(1450 * jr, ts);
        flt.frequency.exponentialRampToValueAtTime(820 * jr, ts + 0.095);
        const g = route(bus, flt, 0.0001, 0.15);
        g.gain.setValueAtTime(0.0001, ts);
        g.gain.linearRampToValueAtTime(0.32 * v, ts + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.105);
        osc.connect(flt);
        osc.start(ts);
        osc.stop(ts + 0.13);
      }
      return;
    }
    case 'horn': {
      // Friendly warm dual-note car horn (F4 + A4).
      for (const f of [349.23, 440.0]) {
        tone(bus, {
          type: 'sawtooth',
          f0: f * r,
          t: t0,
          attack: 0.015,
          dur: 0.24,
          vol: 0.13 * v,
          lpf: 1250,
          lpfEnd: 950,
          rev: 0.25,
        });
        tone(bus, {
          type: 'triangle',
          f0: f * r,
          detune: 5,
          t: t0,
          attack: 0.012,
          dur: 0.24,
          vol: 0.16 * v,
          lpf: 1100,
          rev: 0.25,
        });
      }
      return;
    }
    case 'honk': {
      for (const f of [311.13, 392.0]) {
        tone(bus, {
          type: 'sawtooth',
          f0: f * r,
          t: t0,
          attack: 0.01,
          dur: 0.13,
          vol: 0.15 * v,
          lpf: 1100,
          rev: 0.2,
        });
        tone(bus, {
          type: 'triangle',
          f0: f * r,
          detune: -4,
          t: t0,
          attack: 0.008,
          dur: 0.13,
          vol: 0.14 * v,
          rev: 0.2,
        });
      }
      return;
    }
    case 'tada': {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        const ts = t0 + i * 0.075;
        const last = i === notes.length - 1;
        bell(bus, f * r, ts, last ? 0.56 : 0.22, (last ? 0.34 : 0.24) * v, 0.8);
        tone(bus, {
          type: 'triangle',
          f0: f * 0.5 * r,
          t: ts,
          attack: 0.01,
          dur: last ? 0.5 : 0.18,
          vol: (last ? 0.18 : 0.1) * v,
          lpf: 1400,
          rev: 0.5,
        });
      });
      return;
    }
    case 'sputter': {
      const jr = r * jitter(0.04);
      for (let i = 0; i < 4; i++) {
        const ts = t0 + i * 0.078;
        const drop = 1 - i * 0.1;
        tone(bus, {
          type: 'triangle',
          f0: 95 * jr * drop,
          f1: 52 * jr * drop,
          t: ts,
          attack: 0.006,
          dur: 0.06,
          vol: 0.24 * v,
        });
        noiseBurst(bus, {
          t: ts,
          attack: 0.004,
          dur: 0.065,
          vol: 0.18 * v,
          filter: 'lowpass',
          f0: 520 * jr,
          f1: 220,
        });
      }
      return;
    }
    case 'woof': {
      const jr = r * jitter(0.04);
      for (const dt of [0, 0.16]) {
        const ts = t0 + dt;
        tone(bus, {
          type: 'sawtooth',
          f0: 470 * jr,
          f1: 215 * jr,
          t: ts,
          attack: 0.01,
          dur: 0.105,
          vol: 0.2 * v,
          lpf: 1100,
          lpfEnd: 460,
          rev: 0.2,
        });
        noiseBurst(bus, {
          t: ts,
          attack: 0.008,
          dur: 0.085,
          vol: 0.12 * v,
          filter: 'bandpass',
          f0: 900 * jr,
          q: 1.8,
        });
      }
      return;
    }
    case 'whoosh': {
      const jr = r * jitter(0.04);
      noiseBurst(bus, {
        t: t0,
        attack: 0.055,
        dur: 0.25,
        vol: 0.28 * v,
        filter: 'bandpass',
        f0: 1750 * jr,
        f1: 380 * jr,
        q: 1.2,
        rev: 0.35,
      });
      return;
    }
    case 'whistle': {
      // Bright referee pea-whistle with rapid trill + soft breath.
      tone(bus, {
        type: 'sine',
        f0: 2480 * r,
        f1: 2560 * r,
        t: t0,
        attack: 0.012,
        dur: 0.32,
        vol: 0.2 * v,
        vibFreq: 34,
        vibAmt: 95 * r,
        rev: 0.6,
      });
      noiseBurst(bus, {
        t: t0,
        attack: 0.01,
        dur: 0.28,
        vol: 0.07 * v,
        filter: 'bandpass',
        f0: 2600 * r,
        q: 6,
        rev: 0.4,
      });
      return;
    }
    case 'sparkle': {
      const freqs = [880, 1108.73, 1318.51, 1760, 1975.53];
      freqs.forEach((f, i) => {
        bell(bus, f * r, t0 + i * 0.042, 0.28, 0.2 * v, 0.95);
      });
      return;
    }
    case 'shrug': {
      // Friendly playful "hmm / oops" two-note step.
      tone(bus, {
        type: 'triangle',
        f0: 392 * r,
        f1: 360 * r,
        t: t0,
        attack: 0.008,
        dur: 0.13,
        vol: 0.26 * v,
        lpf: 1200,
        rev: 0.3,
      });
      tone(bus, {
        type: 'triangle',
        f0: 311.13 * r,
        f1: 277.18 * r,
        t: t0 + 0.12,
        attack: 0.008,
        dur: 0.19,
        vol: 0.26 * v,
        lpf: 1000,
        rev: 0.35,
      });
      return;
    }
    case 'splash': {
      const jr = r * jitter(0.05);
      noiseBurst(bus, {
        t: t0,
        attack: 0.01,
        dur: 0.3,
        vol: 0.26 * v,
        filter: 'bandpass',
        f0: 2100 * jr,
        f1: 680 * jr,
        q: 0.9,
        rev: 0.55,
      });
      // Bubbly water droplets popping upward.
      for (let i = 0; i < 4; i++) {
        const dt = 0.02 + i * 0.048 + Math.random() * 0.02;
        const bf = (520 + Math.random() * 520) * jr;
        tone(bus, {
          type: 'sine',
          f0: bf,
          f1: bf * 1.9,
          t: t0 + dt,
          attack: 0.004,
          dur: 0.065,
          vol: 0.11 * v,
          rev: 0.5,
        });
      }
      return;
    }
    case 'thunk': {
      const jr = r * jitter(0.05);
      tone(bus, {
        type: 'sine',
        f0: 225 * jr,
        f1: 88 * jr,
        t: t0,
        attack: 0.002,
        dur: 0.11,
        vol: 0.42 * v,
      });
      tone(bus, {
        type: 'triangle',
        f0: 490 * jr,
        f1: 190 * jr,
        t: t0,
        attack: 0.002,
        dur: 0.055,
        vol: 0.2 * v,
      });
      noiseBurst(bus, {
        t: t0,
        attack: 0.001,
        dur: 0.032,
        vol: 0.2 * v,
        filter: 'bandpass',
        f0: 1450 * jr,
        q: 1.8,
      });
      return;
    }
    case 'jingle': {
      const freqs = [1567.98, 2093.0, 2637.02, 3135.96, 3951.07];
      freqs.forEach((f, i) => {
        const ts = t0 + (i % 2) * 0.015;
        bell(bus, f * r, ts, 0.34, 0.15 * v, 1.0);
      });
      bell(bus, 2349.32 * r, t0 + 0.09, 0.38, 0.16 * v, 1.0);
      return;
    }
  }
}

export interface ActiveSiren {
  stop: () => void;
}

const SIREN_SEC = 1.6;

/** Warm, smooth dual-oscillator police siren (filtered triangle + soft sawtooth, no harsh buzz). */
export function startSiren(bus: SynthBus, onDone: () => void): ActiveSiren {
  const ctx = bus.ctx;
  const t0 = ctx.currentTime;
  const hi = 880;
  const lo = 640;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc2.type = 'sawtooth';

  const mix2 = ctx.createGain();
  mix2.gain.value = 0.28;

  const flt = ctx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.value = 1550;
  flt.Q.value = 1.4;

  const gain = route(bus, flt, 0.0001, 0.35);

  osc1.connect(flt);
  osc2.connect(mix2);
  mix2.connect(flt);

  for (const osc of [osc1, osc2]) {
    osc.frequency.setValueAtTime(hi, t0);
    for (let i = 0; i < 4; i++) {
      const ts = t0 + i * 0.4;
      const target = i % 2 === 0 ? hi : lo;
      const drift = i % 2 === 0 ? hi * 0.96 : lo * 1.03;
      osc.frequency.linearRampToValueAtTime(target, ts + 0.06);
      osc.frequency.linearRampToValueAtTime(drift, ts + 0.39);
    }
  }

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.04);
  gain.gain.setValueAtTime(0.22, t0 + SIREN_SEC - 0.16);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + SIREN_SEC);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + SIREN_SEC + 0.05);
  osc2.stop(t0 + SIREN_SEC + 0.05);

  let stopped = false;
  osc1.onended = () => {
    if (!stopped) onDone();
  };

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      try {
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
        osc1.stop(now + 0.04);
        osc2.stop(now + 0.04);
      } catch {
        // already stopped
      }
    },
  };
}
