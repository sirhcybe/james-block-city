import { describe, expect, it } from 'vitest';
import {
  emptyGamepadFrame,
  GamepadInput,
  readBrowserGamepad,
  selectGamepad,
  type GamepadSnapshot,
} from '../../src/input/GamepadInput';
import { InputMapper } from '../../src/input/InputMapper';

function makePad(
  overrides: {
    mapping?: string;
    connected?: boolean;
    axes?: number[];
    pressed?: number[];
    values?: Record<number, number>;
  } = {},
): GamepadSnapshot {
  const buttons = Array.from({ length: 16 }, (_, i) => {
    const val = overrides.values?.[i];
    const isDown = overrides.pressed?.includes(i) ?? false;
    return { pressed: isDown, value: val ?? (isDown ? 1 : 0) };
  });
  return {
    mapping: overrides.mapping ?? 'standard',
    connected: overrides.connected ?? true,
    axes: overrides.axes ?? [0, 0, 0, 0],
    buttons,
  };
}

describe('GamepadInput (spec 012)', () => {
  it('applies radial dead zone to left analog stick and clamps length to 1', () => {
    const gp = new GamepadInput(0.2);
    expect(gp.poll(makePad({ axes: [0.1, -0.1] })).move).toEqual({ x: 0, y: 0 });
    const right = gp.poll(makePad({ axes: [1, 0] })).move;
    expect(right.x).toBeCloseTo(1);
    expect(right.y).toBeCloseTo(0);
    const diag = gp.poll(makePad({ axes: [1, 1] })).move;
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1);
    expect(diag.x).toBeCloseTo(Math.SQRT1_2);
    expect(diag.y).toBeCloseTo(Math.SQRT1_2);
  });

  it('D-pad moves in 8 screen directions and overrides stick noise', () => {
    const gp = new GamepadInput(0.2);
    const up = gp.poll(makePad({ axes: [0.8, 0.2], pressed: [12] })).move;
    expect(up).toEqual({ x: 0, y: -1 });
    const downRight = gp.poll(makePad({ pressed: [13, 15] })).move;
    expect(downRight.x).toBeCloseTo(Math.SQRT1_2);
    expect(downRight.y).toBeCloseTo(Math.SQRT1_2);
    const cancel = gp.poll(makePad({ pressed: [14, 15] })).move;
    expect(cancel).toEqual({ x: 0, y: 0 });
  });

  it('handles missing or non-finite axes safely', () => {
    const gp = new GamepadInput();
    expect(gp.poll(makePad({ axes: [] })).move).toEqual({ x: 0, y: 0 });
    expect(gp.poll(makePad({ axes: [Number.NaN, Number.POSITIVE_INFINITY] })).move).toEqual({
      x: 0,
      y: 0,
    });
  });

  it('emits rising-edge presses for action (A/RT), siren (X/LB/RB), back (B), and switchJob (Y/Start)', () => {
    const gp = new GamepadInput();
    // Action via A (0) and held across frames.
    expect(gp.poll(makePad({ pressed: [0] })).action).toBe(true);
    expect(gp.poll(makePad({ pressed: [0] })).action).toBe(false);
    expect(gp.poll(makePad()).action).toBe(false);
    // Action via analog RT (7) > 0.5.
    expect(gp.poll(makePad({ values: { 7: 0.3 } })).action).toBe(false);
    expect(gp.poll(makePad({ values: { 7: 0.8 } })).action).toBe(true);
    expect(gp.poll(makePad({ values: { 7: 0.9 } })).action).toBe(false);
    // Siren via X (2), LB (4), RB (5).
    expect(gp.poll(makePad({ pressed: [2] })).siren).toBe(true);
    expect(gp.poll(makePad({ pressed: [2] })).siren).toBe(false);
    expect(gp.poll(makePad({ pressed: [4] })).siren).toBe(false); // same logical siren held
    expect(gp.poll(makePad()).siren).toBe(false);
    expect(gp.poll(makePad({ pressed: [4] })).siren).toBe(true);
    expect(gp.poll(makePad({ pressed: [5] })).siren).toBe(false); // same logical siren held
    expect(gp.poll(makePad()).siren).toBe(false);
    expect(gp.poll(makePad({ pressed: [5] })).siren).toBe(true);
    // Back via B (1).
    expect(gp.poll(makePad({ pressed: [1] })).back).toBe(true);
    expect(gp.poll(makePad({ pressed: [1] })).back).toBe(false);
    // Switch job via Y (3) and Start (9).
    expect(gp.poll(makePad({ pressed: [3] })).switchJob).toBe(true);
    expect(gp.poll(makePad()).switchJob).toBe(false);
    expect(gp.poll(makePad({ pressed: [9] })).switchJob).toBe(true);
  });

  it('fires on the first waking press before any pad connected, and suppresses after reset() or disconnect', () => {
    const fresh = new GamepadInput();
    expect(fresh.poll(null)).toEqual(emptyGamepadFrame());
    expect(fresh.poll(makePad({ pressed: [0] })).action).toBe(true);

    const gp = new GamepadInput();
    gp.reset();
    const synced = gp.poll(makePad({ pressed: [0, 1, 2, 3], axes: [0, -1] }));
    expect(synced.action).toBe(false);
    expect(synced.back).toBe(false);
    expect(synced.siren).toBe(false);
    expect(synced.switchJob).toBe(false);
    expect(synced.move).toEqual({ x: 0, y: -1 });
    // After release and fresh press, action fires again.
    gp.poll(makePad());
    expect(gp.poll(makePad({ pressed: [0] })).action).toBe(true);
    // Disconnect resets state; reconnect with held button suppresses spurious press.
    expect(gp.poll(null)).toEqual(emptyGamepadFrame());
    expect(gp.poll(makePad({ pressed: [0] })).action).toBe(false);
    gp.poll(makePad());
    expect(gp.poll(makePad({ pressed: [0] })).action).toBe(true);
  });

  it('selectGamepad prefers the first connected standard pad and falls back cleanly', () => {
    const generic = makePad({ mapping: '', connected: true });
    const std = makePad({ mapping: 'standard', connected: true });
    const disconnected = makePad({ mapping: 'standard', connected: false });
    expect(selectGamepad([null, disconnected, generic, std])).toBe(std);
    expect(selectGamepad([null, disconnected, generic])).toBe(generic);
    expect(selectGamepad([null, disconnected])).toBeNull();
    // Node environment without navigator.getGamepads never throws.
    expect(readBrowserGamepad()).toBeNull();
  });
});

describe('InputMapper gamepad integration', () => {
  const origin = { x: 0, y: 0 };

  it('merges gamepad movement and one-frame presses; keyboard and touch take priority', () => {
    const m = new InputMapper();
    m.applyGamepad({
      move: { x: 0, y: -1 },
      action: true,
      siren: true,
      back: false,
      switchJob: true,
    });
    const a = m.update(0, origin);
    expect(a.move).toEqual({ x: 0, y: -1 });
    expect(a.action).toBe(true);
    expect(a.siren).toBe(true);
    expect(a.switchJob).toBe(true);

    // One-frame flags clear on the next frame.
    m.applyGamepad(emptyGamepadFrame());
    const b = m.update(16, origin);
    expect(b.action).toBe(false);
    expect(b.siren).toBe(false);
    expect(b.switchJob).toBe(false);

    // Keyboard overrides gamepad movement when pressed.
    m.applyGamepad({
      move: { x: 0, y: -1 },
      action: false,
      siren: false,
      back: false,
      switchJob: false,
    });
    m.keyDown('ArrowRight');
    expect(m.update(32, origin).move).toEqual({ x: 1, y: 0 });
    m.keyUp('ArrowRight');
    expect(m.update(48, origin).move).toEqual({ x: 0, y: -1 });

    // reset() clears gamepadMove and pendingSwitchJob.
    m.applyGamepad({
      move: { x: 1, y: 0 },
      action: false,
      siren: false,
      back: false,
      switchJob: true,
    });
    m.reset();
    const c = m.update(64, origin);
    expect(c.move).toEqual({ x: 0, y: 0 });
    expect(c.switchJob).toBe(false);
  });
});
