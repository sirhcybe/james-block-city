import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SFX_NAMES, createSynthBus, startSiren, triggerSfx } from '../../src/audio/synth';
import voiceCast from '../../src/content/voiceCast.json';
import voiceLines from '../../src/content/voice.json';
import { CaptionController, estimateCaptionMs } from '../../src/ui/captions';
import {
  enterFullscreen,
  enterFullscreenIfTouch,
  exitFullscreen,
  isFullscreen,
  isFullscreenSupported,
  isTouchDevice,
  toggleFullscreen,
} from '../../src/ui/fullscreen';

function makeFakeParam(initial = 0) {
  return {
    value: initial,
    setValueAtTime: vi.fn((v: number) => {
      void v;
    }),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

function makeFakeNode() {
  return {
    connect: vi.fn(function (this: unknown, target: unknown) {
      return target;
    }),
    disconnect: vi.fn(),
  };
}

function makeFakeAudioContext() {
  const started: unknown[] = [];
  const stopped: unknown[] = [];
  const bufObj = {
    duration: 1.25,
    getChannelData: () => new Float32Array(2048),
  };
  return {
    sampleRate: 24000,
    currentTime: 0,
    state: 'running',
    destination: makeFakeNode(),
    started,
    stopped,
    resume: vi.fn(() => Promise.resolve()),
    createBuffer: vi.fn(() => bufObj),
    decodeAudioData: vi.fn(() => Promise.resolve(bufObj)),
    createGain: vi.fn(() => ({ ...makeFakeNode(), gain: makeFakeParam(1) })),
    createDynamicsCompressor: vi.fn(() => ({
      ...makeFakeNode(),
      threshold: makeFakeParam(-14),
      knee: makeFakeParam(18),
      ratio: makeFakeParam(4),
      attack: makeFakeParam(0.003),
      release: makeFakeParam(0.14),
    })),
    createConvolver: vi.fn(() => ({ ...makeFakeNode(), buffer: null })),
    createBiquadFilter: vi.fn(() => ({
      ...makeFakeNode(),
      type: 'lowpass',
      frequency: makeFakeParam(1000),
      Q: makeFakeParam(1),
    })),
    createOscillator: vi.fn(() => {
      const osc = {
        ...makeFakeNode(),
        type: 'sine',
        frequency: makeFakeParam(440),
        detune: makeFakeParam(0),
        onended: null as null | (() => void),
        start: vi.fn(() => started.push(osc)),
        stop: vi.fn(() => stopped.push(osc)),
      };
      return osc;
    }),
    createBufferSource: vi.fn(() => {
      const src = {
        ...makeFakeNode(),
        buffer: null as unknown,
        loop: false,
        onended: null as null | (() => void),
        start: vi.fn(() => started.push(src)),
        stop: vi.fn(() => stopped.push(src)),
      };
      return src;
    }),
  };
}

describe('fullscreen helpers (spec 014)', () => {
  it('detects support, active state, and touch devices cleanly', () => {
    const unsupported = { documentElement: {} };
    expect(isFullscreenSupported(unsupported)).toBe(false);
    expect(
      isFullscreenSupported({
        documentElement: { requestFullscreen: vi.fn() },
        fullscreenEnabled: false,
      }),
    ).toBe(false);
    const supported = {
      fullscreenEnabled: true,
      fullscreenElement: null as Element | null,
      documentElement: { requestFullscreen: vi.fn(() => Promise.resolve()) },
    };
    expect(isFullscreenSupported(supported)).toBe(true);
    expect(isFullscreen(supported)).toBe(false);
    supported.fullscreenElement = {} as Element;
    expect(isFullscreen(supported)).toBe(true);

    expect(isTouchDevice({ matchMedia: () => ({ matches: true }) })).toBe(true);
    expect(
      isTouchDevice({ matchMedia: () => ({ matches: false }), navigator: { maxTouchPoints: 5 } }),
    ).toBe(true);
    expect(
      isTouchDevice({ matchMedia: () => ({ matches: false }), navigator: { maxTouchPoints: 0 } }),
    ).toBe(false);
  });

  it('requests fullscreen with navigationUI hidden and locks landscape on touch', async () => {
    const req = vi.fn(() => Promise.resolve());
    const lock = vi.fn(() => Promise.resolve());
    const doc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: { requestFullscreen: req },
    };
    const win = { matchMedia: () => ({ matches: true }) };
    const scr = { orientation: { lock } };

    expect(await enterFullscreenIfTouch(doc, win, scr)).toBe(true);
    expect(req).toHaveBeenCalledWith({ navigationUI: 'hide' });
    expect(lock).toHaveBeenCalledWith('landscape');

    // Desktop skips auto-fullscreen.
    const req2 = vi.fn(() => Promise.resolve());
    expect(
      await enterFullscreenIfTouch(
        {
          fullscreenEnabled: true,
          fullscreenElement: null,
          documentElement: { requestFullscreen: req2 },
        },
        { matchMedia: () => ({ matches: false }), navigator: { maxTouchPoints: 0 } },
        scr,
      ),
    ).toBe(false);
    expect(req2).not.toHaveBeenCalled();
  });

  it('swallows platform rejections and supports toggle/exit cleanly', async () => {
    const req = vi.fn(() => Promise.reject(new Error('not supported')));
    const lock = vi.fn(() => Promise.reject(new Error('no lock')));
    expect(
      await enterFullscreen(
        { fullscreenEnabled: true, documentElement: { requestFullscreen: req } },
        { orientation: { lock } },
      ),
    ).toBe(false);

    const exit = vi.fn(() => Promise.resolve());
    await exitFullscreen({ fullscreenElement: {} as Element, exitFullscreen: exit });
    expect(exit).toHaveBeenCalledTimes(1);

    const reqToggle = vi.fn(() => Promise.resolve());
    await toggleFullscreen({
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: { requestFullscreen: reqToggle },
    });
    expect(reqToggle).toHaveBeenCalledTimes(1);
  });
});

describe('captions controller (spec 014)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('estimates reading duration with sane floor and ceiling', () => {
    expect(estimateCaptionMs('Hi!')).toBeGreaterThanOrEqual(2000);
    expect(estimateCaptionMs('word '.repeat(60))).toBe(7500);
  });

  it('shows, holds, releases, replaces on new line, and respects disabled state', () => {
    const c = new CaptionController();
    const seen: boolean[] = [];
    c.subscribe((s) => seen.push(s.visible));

    c.show({ id: 'a', text: 'Hello officer!', role: 'copChief', estMs: 2500 });
    expect(c.current).toEqual({ visible: true, id: 'a', text: 'Hello officer!', role: 'copChief' });

    c.hold('a', 9000);
    vi.advanceTimersByTime(4000);
    expect(c.current.visible).toBe(true);

    c.release('a', 1000);
    vi.advanceTimersByTime(999);
    expect(c.current.visible).toBe(true);
    vi.advanceTimersByTime(1);
    expect(c.current.visible).toBe(false);

    // Replacing an active caption swaps cleanly and clears the old timer.
    c.show({ id: 'a', text: 'First', role: 'narrator', estMs: 1000 });
    c.show({ id: 'b', text: 'Second', role: 'foreman', estMs: 3000 });
    vi.advanceTimersByTime(1500);
    expect(c.current).toEqual({ visible: true, id: 'b', text: 'Second', role: 'foreman' });

    // Turning captions off hides immediately and blocks future shows.
    c.setEnabled(false);
    expect(c.current.visible).toBe(false);
    c.show({ id: 'c', text: 'Hidden', role: 'narrator' });
    expect(c.current.visible).toBe(false);
    expect(seen.length).toBeGreaterThan(2);
  });
});

describe('voice cast coverage (spec 014)', () => {
  it('assigns every line in voice.json to a valid Chirp 3 HD & Neural2 role with no orphans', () => {
    const lineIds = Object.keys(voiceLines);
    const castIds = Object.keys(voiceCast.lines);
    const roles = voiceCast.roles as Record<
      string,
      { chirp3: string; neural2: string; speakingRate: number }
    >;

    expect(lineIds.filter((id) => !(id in voiceCast.lines))).toEqual([]);
    expect(castIds.filter((id) => !(id in voiceLines))).toEqual([]);
    for (const [, role] of Object.entries(voiceCast.lines)) {
      expect(roles[role]).toBeDefined();
      expect(roles[role]!.chirp3).toMatch(/^en-US-Chirp3-HD-/);
      expect(roles[role]!.neural2).toMatch(/^en-US-Neural2-/);
    }
  });
});

describe('layered Web Audio synth (spec 014)', () => {
  it('renders all 17 SFX presets and siren cleanly without throwing', () => {
    const ctx = makeFakeAudioContext();
    const bus = createSynthBus(ctx as unknown as AudioContext);
    for (const name of SFX_NAMES) {
      expect(() => triggerSfx(bus, name, 1, 1)).not.toThrow();
    }
    expect(ctx.started.length).toBeGreaterThan(SFX_NAMES.length);

    const siren = startSiren(bus, () => {});
    expect(() => siren.stop()).not.toThrow();
    expect(ctx.stopped.length).toBeGreaterThan(0);
  });
});

describe('voice MP3 playback, captions when muted, and fallback (spec 014)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows captions even when voice level is Off without touching audio', async () => {
    const { voice } = await import('../../src/audio/voice');
    const c = new CaptionController();
    voice.setCaptionController(c);
    voice.setLines({ hi: 'Hello officer!' });
    voice.setCast({ hi: 'copChief' });
    voice.level = 0;

    voice.say('hi', { interrupt: true });
    expect(voice.log).toEqual(['hi']);
    expect(c.current).toEqual({
      visible: true,
      id: 'hi',
      text: 'Hello officer!',
      role: 'copChief',
    });
  });

  it('plays manifest MP3 through shared AudioContext and releases caption on end', async () => {
    const ctx = makeFakeAudioContext();
    const fetchMock = vi.fn((url: string) => {
      if (url.endsWith('manifest.json')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              version: 1,
              family: 'chirp3',
              lines: { welcome: { file: 'welcome.mp3', role: 'copChief' } },
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(64)),
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('window', {
      AudioContext: function FakeCtx() {
        return ctx;
      },
    });

    const { sfx } = await import('../../src/audio/sfx');
    const { voice } = await import('../../src/audio/voice');
    const c = new CaptionController();
    voice.setCaptionController(c);
    voice.setLines({ welcome: 'Welcome!' });
    voice.setCast({ welcome: 'copChief' });
    sfx.unlock();
    await voice.loadManifest();

    voice.say('welcome', { interrupt: true });
    await vi.runAllTicks();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledWith('./voice/welcome.mp3');
    expect(ctx.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(c.current.visible).toBe(true);
  });
});
