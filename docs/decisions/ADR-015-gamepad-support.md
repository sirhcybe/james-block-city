# ADR-015: Web Gamepad API support via pure TS `GamepadInput`

**Status:** accepted · 2026-12-25 · spec 012

## Context
Players on laptops and Android Chrome may plug in or pair Xbox, PlayStation, Switch Pro, or generic
Bluetooth controllers. Previously `InputMapper` handled only keyboard, mouse, and touch.

## Decision
- **Use the browser's Web Gamepad API directly** via a small pure-TS `GamepadInput` module
  (`src/input/GamepadInput.ts`) rather than enabling Phaser's gamepad plugin. This keeps all input
  logic testable under Vitest without Phaser, avoids extra plugin config, and works identically in
  `CityScene`, `TitleScene`, and menu scenes.
- **Standard mapping with forgiving button bindings for a 6-year-old:**
  - Move/drive/sail: D-pad (`12–15`) or left analog stick (`axes[0..1]`, radial dead zone `0.2`).
  - Action: `A`/Cross (`0`) or `RT` (`7`).
  - Siren/horn: `X`/Square (`2`), `LB` (`4`), or `RB` (`5`).
  - Job Center (once all 3 badges are earned, on foot): `Y`/Triangle (`3`) or `Start` (`9`).
  - Close menus (`ESC` equivalent): `B`/Circle (`1`).
- **Rising-edge sync guard:** `reset()` sets `needsSync = true`, so the first snapshot polled after
  a scene transition, pause/resume, blur, or reconnect seeds the previous button states without
  emitting spurious one-frame presses (for example, holding `A` on the title screen never triggers an
  immediate action on frame 1 in the city).
- **No controller UI overlays or remapping yet:** Keeps scope small and follows the non-reader UI
  rule without cluttering the screen.

## Consequences
- Any standard controller works automatically with walking, driving, boat sailing, title start, and
  closing menus.
- Playwright E2E can exercise the exact browser polling path by stubbing `navigator.getGamepads()`.
