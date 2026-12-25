# Plan — Spec 012: Gamepad Support

## Architecture
1. **`src/config.ts`**: Add `GAMEPAD_DEAD_ZONE = 0.2`.
2. **`src/input/GamepadInput.ts`** (pure TS, zero Phaser imports):
   - Export `GamepadSnapshot`, `GamepadFrame`, `emptyGamepadFrame()`, `readBrowserGamepad()`, and
     `GamepadInput`.
   - Prefer the first connected controller with `mapping === 'standard'`, falling back to any
     connected controller.
   - D-pad (`buttons[12..15]`) takes priority over left analog stick (`axes[0..1]` via
     `applyDeadZone`).
   - Rising-edge detection on logical buttons (`action`, `siren`, `back`, `switchJob`) with
     `needsSync` after `reset()` so already-held buttons never fire spuriously on reconnect or
     scene changes.
3. **`src/input/InputMapper.ts`**:
   - Add `applyGamepad(frame)` feeding `gamepadMove` and pending one-frame flags (`pendingAction`,
     `pendingSiren`, `pendingSwitchJob`).
   - Priority: keyboard → touch joystick → gamepad → mouse hold-to-steer → `debugMove`.
   - Emit `switchJob` in `GameActions`.
4. **Scenes**:
   - `CityScene`: Poll `this.gamepad` each frame, reset on blur/pause/resume, include `a.switchJob`
     in `hadInput`, open `JobCenter` on `a.switchJob` when all 3 badges are earned and on foot.
   - `TitleScene`: Poll `GamepadInput` in `update()`; `action` or `switchJob` triggers `start()`.
   - Menu scenes (`ShopScene`, `MissionBoardScene`, `JobCenterScene`, `ApartmentScene`,
     `GrownUpScene`): Poll `GamepadInput` in `update()`; `back` closes the menu (`MissionBoard`
     also closes on `action`).
5. **Docs & Tests**:
   - Update `docs/game-design.md` and `docs/architecture.md`.
   - Unit tests in `tests/unit/gamepad.test.ts` (stick dead zone, D-pad priority, edge detection,
     reconnect/reset sync, disconnect/null safety, `readBrowserGamepad` selection, `InputMapper`
     integration).
   - Playwright E2E in `tests/e2e/gamepad.spec.ts` mocking `navigator.getGamepads()` to test Title
     start, walking/driving, action/siren presses, and menu closing with zero errors.
