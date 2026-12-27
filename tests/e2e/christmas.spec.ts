import { expect, test, type Page } from '@playwright/test';

type Hook = NonNullable<Window['__jbc']>;
type State = NonNullable<ReturnType<Hook['player']>>;

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function st(page: Page): Promise<State> {
  const s = await page.evaluate(() => window.__jbc!.player());
  expect(s).not.toBeNull();
  return s!;
}

async function boot(page: Page, play = true): Promise<void> {
  await page.goto(play ? './?play' : './');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForFunction((p) => window.__jbc?.scenes().includes(p ? 'Hud' : 'Title'), play);
}

const NATIVITY_SPOTS = [
  'nativity-spot-manger',
  'nativity-spot-mary',
  'nativity-spot-joseph',
  'nativity-spot-wisemen',
  'nativity-spot-shepherd',
  'nativity-spot-lamb',
  'nativity-spot-angel',
  'nativity-spot-star',
];

test('Christmas title screen renders with zero errors (AC2)', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page, false);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__jbc?.scenes())).toContain('Title');
  expect(errors).toEqual([]);
});

test('Church button visits Church Square; Pastor starts Nativity mission; collecting all 8 sets up Nativity and persists (AC5–AC8)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await boot(page, true);

  // Tap the festive Church button (top-right, anchored to viewport edge).
  const btn = (await page.evaluate(() => window.__jbc!.hudButtonClient('church')))!;
  expect(btn).not.toBeNull();
  await page.mouse.click(btn.x, btn.y);
  await expect.poll(async () => (await st(page)).gx, { timeout: 10_000 }).toBeGreaterThan(54);
  expect((await st(page)).gy).toBeGreaterThan(48);
  expect((await st(page)).nativityDone).toBe(false);
  expect((await st(page)).nativitySetupCount).toBe(0);

  // Walk to the Pastor: starts the Nativity mission!
  await page.evaluate(() => window.__jbc!.walkTo('pastor'));
  await expect
    .poll(async () => (await st(page)).mission?.id ?? null, { timeout: 10_000 })
    .toBe('nativity-mission');
  expect((await st(page)).mission?.goal).toBe('collectSet');

  // Collect all 8 Nativity pieces scattered around the snowy city.
  for (let i = 0; i < NATIVITY_SPOTS.length; i++) {
    const spot = NATIVITY_SPOTS[i]!;
    await page.evaluate((m) => window.__jbc!.walkTo(m), spot);
    if (i < NATIVITY_SPOTS.length - 1) {
      await expect
        .poll(async () => (await st(page)).nativityCollected.length, { timeout: 10_000 })
        .toBe(i + 1);
    } else {
      await expect
        .poll(async () => (await st(page)).mission?.goal ?? null, { timeout: 10_000 })
        .toBe('goTo');
    }
  }

  // Return to the Pastor at the church -> mission completes & sets up the Nativity!
  await page.evaluate(() => window.__jbc!.walkTo('pastor'));
  await expect.poll(async () => (await st(page)).nativityDone, { timeout: 10_000 }).toBe(true);
  await expect.poll(async () => (await st(page)).coins, { timeout: 10_000 }).toBe(40);
  await expect.poll(async () => (await st(page)).nativitySetupCount, { timeout: 10_000 }).toBe(11);
  expect((await st(page)).stars['nativity-mission']).toBeGreaterThanOrEqual(1);

  // Reload the game: Nativity scene remains permanently set up in front of the church!
  await page.reload();
  await page.waitForFunction(() => window.__jbc?.scenes().includes('Hud'));
  await expect.poll(async () => (await st(page)).nativityDone, { timeout: 10_000 }).toBe(true);
  expect((await st(page)).nativitySetupCount).toBe(11);
  expect(errors).toEqual([]);
});
