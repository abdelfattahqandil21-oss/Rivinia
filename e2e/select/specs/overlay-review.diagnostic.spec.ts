import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/overlay-review');
});

test('closes the nested Select before the native dialog and restores focus', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Open dialog' });
  await opener.click();
  const dialog = page.getByRole('dialog');
  const select = dialog.getByRole('combobox');
  await select.click();
  await expect(select).toHaveAttribute('aria-expanded', 'true');
  await select.press('Escape');
  await expect(select).toHaveAttribute('aria-expanded', 'false');
  await expect(select).toBeFocused();
  await expect(dialog).toBeVisible();
  await select.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

for (const [order, older, newer] of [
  ['A then B', 'a', 'b'],
  ['B then A', 'b', 'a'],
] as const) {
  test(`records sibling dismissal with ${order} registration`, async ({ page }) => {
    await page.getByRole('button', { name: 'Open dialog' }).click();
    await page.getByRole('button', { name: `Open ${order}` }).click();
    const first = page.getByTestId(`overlay-${older}`);
    const second = page.getByTestId(`overlay-${newer}`);
    await expect(first).toBeVisible();
    await expect(second).toBeVisible();
    await second.getByRole('button').click();
    await expect(first).toBeVisible();
    await expect(second).toBeVisible();
    await first.getByRole('button').click();
    await expect(first).toBeVisible();
    await expect(second).toBeHidden();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
}

test('dismisses on a stable mouse up and preserves a menu through a drag', async ({ page }) => {
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await page.getByRole('button', { name: 'Open A then B' }).click();
  const latest = page.getByTestId('overlay-b');
  const surface = await page.getByTestId('dialog-surface').boundingBox();
  if (!surface) throw new Error('Missing dialog surface');
  const x = surface.x + surface.width / 2;
  const y = surface.y + surface.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(latest).toBeVisible();
  await page.mouse.move(x + 32, y);
  await page.mouse.up();
  await expect(latest).toBeVisible();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(latest).toBeVisible();
  await page.mouse.up();
  await expect(latest).toBeHidden();
  await expect(page.getByTestId('overlay-a')).toBeVisible();
});

test('dismisses the latest menu on an outside touchscreen tap', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ ...(baseURL ? { baseURL } : {}), hasTouch: true });
  try {
    const page = await context.newPage();
    await page.goto('/overlay-review');
    await page.getByRole('button', { name: 'Open dialog' }).tap();
    await page.getByRole('button', { name: 'Open A then B' }).tap();
    await expect(page.getByTestId('overlay-b')).toBeVisible();
    await page.getByTestId('dialog-surface').tap();
    await expect(page.getByTestId('overlay-b')).toBeHidden();
    await expect(page.getByTestId('overlay-a')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('retires a hidden Select and reopens cleanly after repeated dialog cycles', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  const opener = page.getByRole('button', { name: 'Open dialog' });
  const dialog = page.getByRole('dialog');
  const select = dialog.getByRole('combobox');
  for (let cycle = 0; cycle < 5; cycle++) {
    await opener.click();
    await select.click();
    await expect(dialog.getByRole('listbox')).toBeInViewport({ ratio: 1 });
    const host = dialog.locator('rv-select');
    await host.evaluate((element) => {
      element.style.visibility = 'hidden';
    });
    await expect(host.locator('input')).toHaveAttribute('aria-expanded', 'false');
    await host.evaluate((element) => {
      element.style.removeProperty('visibility');
    });
    await expect(select).toHaveAttribute('aria-expanded', 'false');
    await select.click();
    await expect(select).toHaveAttribute('aria-expanded', 'true');
    await select.press('Escape');
    await select.press('Escape');
    await expect(opener).toBeFocused();
  }
});
