# Spec 012 — Gamepad Support

## Goal
Add standard Web Gamepad API support (Xbox, PlayStation, Switch Pro, and generic USB/Bluetooth
controllers in Chrome on laptops and Android) so James can move, drive, sail, trigger actions, sound
the siren/horn, switch uniforms, start the game, and close menus using a controller.

## User stories
- As James, I can plug in or pair a gamepad and immediately walk, drive, or sail using the left
  analog stick or the D-pad (screen-relative directions, same as keyboard/touch).
- As James, I can press `A` (Cross) or `RT` to perform Action (enter/exit vehicles, throw nets,
  spray the hose, open Build It!, start from the title screen).
- As James, I can press `X` (Square), `LB`, or `RB` to sound the siren, horn, or whistle.
- As James, once I have earned all three badges and am on foot, I can press `Y` (Triangle) or
  `Start` to open the Job Center (same as `J`).
- As James, I can press `B` (Circle) to close open menus (Shop, Mission Board, Job Center,
  Apartment, Grown-Up Corner), matching `ESC`.

## Scope
- Pure TS module `src/input/GamepadInput.ts` with radial dead zone (`GAMEPAD_DEAD_ZONE = 0.2`),
  D-pad support, standard button mapping, rising-edge press detection, `needsSync` protection across
  scene transitions/reconnects, and safe `readBrowserGamepad()` helper.
- Integrate gamepad state into `src/input/InputMapper.ts` via `applyGamepad()`, keeping
  `InputMapper` pure TS (no Phaser dependency) and preserving existing keyboard/touch/mouse
  behavior.
- Poll the gamepad in `CityScene`, `TitleScene`, and menu scenes (`ShopScene`, `MissionBoardScene`,
  `JobCenterScene`, `ApartmentScene`, `GrownUpScene`), resetting state on blur/pause/resume.
- Update `docs/game-design.md` and `docs/architecture.md` with gamepad controls.
- Unit tests in `tests/unit/gamepad.test.ts` and `tests/unit/input.test.ts`, plus Playwright E2E
  verification in `tests/e2e/gamepad.spec.ts` using a mocked `navigator.getGamepads()`.

## Out of scope
- Controller button glyph overlays, rumble/haptics, or custom button remapping UI.
- Full D-pad focus cursor inside shop/apartment drag-and-drop menus (touch/mouse stays primary
  for menu cards and minigames).

## Acceptance Criteria
- [x] AC1: Left analog stick uses a radial dead zone (`0.2`) and outputs screen-relative move
  vectors clamped to length ≤ 1; D-pad moves in 8 screen directions and overrides stick noise when
  pressed. *(Verified in `tests/unit/gamepad.test.ts` and `tests/e2e/gamepad.spec.ts`.)*
- [x] AC2: `A`/`RT` triggers one-frame Action presses; `X`/`LB`/`RB` triggers one-frame Siren
  presses; `Y`/`Start` triggers one-frame `switchJob` presses (opens Job Center when all 3 badges
  earned on foot); `B` triggers one-frame `back` presses to close menus. *(Verified in
  `tests/unit/gamepad.test.ts` and `tests/e2e/gamepad.spec.ts`.)*
- [x] AC3: Holding a button across frames fires only once; holding a button across scene
  transitions, reconnects, or pause/resume never emits a spurious press after `reset()`. Also wakes
  immediately on the first button press before any pad was connected. *(Verified in
  `tests/unit/gamepad.test.ts` and `tests/e2e/gamepad.spec.ts`.)*
- [x] AC4: Disconnecting a controller or running where `navigator.getGamepads` is absent returns
  neutral input without errors. *(Verified in `tests/unit/gamepad.test.ts`.)*
- [x] AC5: `TitleScene` starts on `A`/`RT`/`Start`, and menu scenes close on `B` (`MissionBoard`
  also closes on `A`). *(Verified in `tests/e2e/gamepad.spec.ts` on `desktop-chrome` & `pixel-7`.)*
- [x] AC6: `npm run build`, `npm test`, `npm run lint`, and Playwright E2E (`gamepad`, `smoke`)
  pass with zero console errors. *(Build: pass; `npm test`: pass; ESLint + Prettier: pass;
  Playwright `gamepad`: 2/2 passed; `smoke`: 10 passed, 2 skipped on desktop, 0 failed.)*
