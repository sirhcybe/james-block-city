import { GAMEPAD_DEAD_ZONE } from '../config';
import type { Vec2 } from '../iso/projection';
import { applyDeadZone } from './direction';

/** Minimal Web Gamepad snapshot so polling logic stays pure and unit-testable. */
export interface GamepadButtonState {
  pressed?: boolean;
  value?: number;
}

export interface GamepadSnapshot {
  mapping?: string;
  connected?: boolean;
  axes: readonly number[];
  buttons: readonly (GamepadButtonState | undefined)[];
}

/** One frame of normalized input from a standard gamepad. */
export interface GamepadFrame {
  /** Screen-relative direction, length 0..1. +x = right, +y = down. */
  move: Vec2;
  /** Rising-edge press: A / Cross (0) or RT (7). */
  action: boolean;
  /** Rising-edge press: X / Square (2), LB (4), or RB (5). */
  siren: boolean;
  /** Rising-edge press: B / Circle (1). */
  back: boolean;
  /** Rising-edge press: Y / Triangle (3) or Start (9). */
  switchJob: boolean;
}

export function emptyGamepadFrame(): GamepadFrame {
  return {
    move: { x: 0, y: 0 },
    action: false,
    siren: false,
    back: false,
    switchJob: false,
  };
}

/**
 * Pick the first connected gamepad from a `navigator.getGamepads()` list, preferring one with
 * `mapping === 'standard'`. Returns null when unavailable or none are connected.
 */
export function selectGamepad(
  pads: readonly (GamepadSnapshot | null | undefined)[] | ArrayLike<GamepadSnapshot | null>,
): GamepadSnapshot | null {
  let fallback: GamepadSnapshot | null = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || p.connected === false) continue;
    if (p.mapping === 'standard') return p;
    if (!fallback) fallback = p;
  }
  return fallback;
}

/** Safely read the active browser gamepad (returns null if unsupported or disconnected). */
export function readBrowserGamepad(): GamepadSnapshot | null {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return null;
  }
  try {
    return selectGamepad(navigator.getGamepads());
  } catch {
    return null;
  }
}

interface ButtonFlags {
  action: boolean;
  siren: boolean;
  back: boolean;
  switchJob: boolean;
}

const NO_BUTTONS: ButtonFlags = {
  action: false,
  siren: false,
  back: false,
  switchJob: false,
};

function isPressed(pad: GamepadSnapshot, index: number): boolean {
  const b = pad.buttons[index];
  if (!b) return false;
  return !!b.pressed || (typeof b.value === 'number' && b.value > 0.5);
}

/**
 * Translates standard Web Gamepad snapshots into move vectors and rising-edge button presses
 * (spec 012). Pure TS (no Phaser) so it can be unit-tested directly.
 */
export class GamepadInput {
  private prev: ButtonFlags = { ...NO_BUTTONS };
  private needsSync = false;
  private hadPad = false;

  constructor(private readonly deadZone = GAMEPAD_DEAD_ZONE) {}

  /**
   * Forget held buttons and ignore already-held buttons on the very next poll (prevents spurious
   * presses across scene transitions, pause/resume, window blur, or reconnects).
   */
  reset(): void {
    this.prev = { ...NO_BUTTONS };
    this.needsSync = true;
  }

  poll(pad: GamepadSnapshot | null): GamepadFrame {
    if (!pad) {
      if (this.hadPad) {
        this.hadPad = false;
        this.reset();
      }
      return emptyGamepadFrame();
    }
    this.hadPad = true;

    // D-pad (buttons 12..15) takes priority over analog stick noise when pressed.
    let dx = 0;
    let dy = 0;
    if (isPressed(pad, 12)) dy -= 1;
    if (isPressed(pad, 13)) dy += 1;
    if (isPressed(pad, 14)) dx -= 1;
    if (isPressed(pad, 15)) dx += 1;

    let move: Vec2;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      move = { x: dx / len, y: dy / len };
    } else {
      const ax = pad.axes.length >= 2 && Number.isFinite(pad.axes[0]) ? pad.axes[0]! : 0;
      const ay = pad.axes.length >= 2 && Number.isFinite(pad.axes[1]) ? pad.axes[1]! : 0;
      move = applyDeadZone({ x: ax, y: ay }, this.deadZone);
    }

    const now: ButtonFlags = {
      action: isPressed(pad, 0) || isPressed(pad, 7),
      siren: isPressed(pad, 2) || isPressed(pad, 4) || isPressed(pad, 5),
      back: isPressed(pad, 1),
      switchJob: isPressed(pad, 3) || isPressed(pad, 9),
    };

    if (this.needsSync) {
      this.prev = now;
      this.needsSync = false;
      return { move, action: false, siren: false, back: false, switchJob: false };
    }

    const frame: GamepadFrame = {
      move,
      action: now.action && !this.prev.action,
      siren: now.siren && !this.prev.siren,
      back: now.back && !this.prev.back,
      switchJob: now.switchJob && !this.prev.switchJob,
    };
    this.prev = now;
    return frame;
  }
}
