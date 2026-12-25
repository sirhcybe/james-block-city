import { expect, test, type Page } from '@playwright/test';

type MockPad = {
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
  mapping: string;
  connected: boolean;
  index: number;
  id: string;
  timestamp: number;
};

declare global {
  interface Window {
    __setMockGamepad?: (patch: { axes?: number[]; pressed?: number[] } | null) => void;
  }
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function installMockGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let pad: MockPad | null = null;
    window.__setMockGamepad = (patch) => {
      if (!patch) {
        pad = null;
        return;
      }
      const buttons = Array.from({ length: 16 }, (_, i) => {
        const down = patch.pressed?.includes(i) ?? false;
        return { pressed: down, value: down ? 1 : 0 };
      });
      pad = {
        axes: patch.axes ?? [0, 0, 0, 0],
        buttons,
        mapping: 'standard',
        connected: true,
        index: 0,
        id: 'Mock Standard Gamepad',
        timestamp: performance.now(),
      };
    };
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => (pad ? [pad, null, null, null] : [null, null, null, null]),
    });
  });
}

test('gamepad starts title, moves player, sounds siren, opens Job Center, and closes menus with B', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await installMockGamepad(page);

  await page.goto('./');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__jbc?.scenes().includes('Title'));

  // Press A (0) on TitleScene to start the game.
  await page.evaluate(() => window.__setMockGamepad?.({ pressed: [0] }));
  await page.waitForFunction(() => window.__jbc?.scenes().includes('Hud'), undefined, {
    timeout: 15_000,
  });
  // Release A.
  await page.evaluate(() => window.__setMockGamepad?.({ pressed: [] }));
  await page.waitForTimeout(200);

  // Move up the screen using the left analog stick.
  const before = (await page.evaluate(() => window.__jbc!.player()))!;
  await page.evaluate(() => window.__setMockGamepad?.({ axes: [0, -1] }));
  await expect
    .poll(async () => {
      const p = await page.evaluate(() => window.__jbc!.player());
      return p ? p.screen.y : before.screen.y;
    })
    .toBeLessThan(before.screen.y - 8);
  await page.evaluate(() => window.__setMockGamepad?.({ axes: [0, 0] }));

  // Sound siren/whistle with X (2).
  const sirensBefore = (await page.evaluate(() => window.__jbc!.player()!.sirenPresses)) ?? 0;
  await page.evaluate(() => window.__setMockGamepad?.({ pressed: [2] }));
  await expect
    .poll(async () => (await page.evaluate(() => window.__jbc!.player()!.sirenPresses)) ?? 0)
    .toBe(sirensBefore + 1);
  await page.evaluate(() => window.__setMockGamepad?.({ pressed: [] }));

  // Open Shop and close it with B (1).
  await page.evaluate(() => window.__jbc!.openMenu('Shop'));
  await page.waitForFunction(() => window.__jbc?.scenes().includes('Shop'));
  await page.waitForTimeout(150);
  await page.evaluate(() => window.__setMockGamepad?.({ pressed: [1] }));
  await expect
    .poll(async () => (await page.evaluate(() => window.__jbc!.scenes())).includes('Shop'))
    .toBe(false);
  await page.evaluate(() => window.__setMockGamepad?.({ pressed: [] }));

  // With all three badges earned, Y (3) opens JobCenter and B (1) closes it.
  await page.evaluate(() => window.__jbc!.grant({ badges: ['cop', 'fire', 'builder'] }));
  await page.evaluate(() => window.__setMockGamepad?.({ pressed: [3] }));
  await page.waitForFunction(() => window.__jbc?.scenes().includes('JobCenter'), undefined, {
    timeout: 10_000,
  });
  await page.waitForTimeout(150);
  await page.evaluate(() => window.__setMockGamepad?.({ pressed: [1] }));
  await expect
    .poll(async () => (await page.evaluate(() => window.__jbc!.scenes())).includes('JobCenter'))
    .toBe(false);

  expect(errors).toEqual([]);
});
