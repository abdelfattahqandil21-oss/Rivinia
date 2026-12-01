import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('hydrates, queues, dismisses and updates with stable identity', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  const response = await page.goto('/');
  expect(await response?.text()).toContain('ngh=');
  await page.getByRole('button', { name: 'Loading', exact: true }).click();
  const item = page.locator('[data-kind="loading"]');
  await expect(item).toBeVisible();
  const id = await item.getAttribute('data-toast-id');
  await page.getByRole('button', { name: 'Finish loading' }).click();
  await expect(page.locator('[data-kind="success"]')).toHaveAttribute(
    'data-toast-id',
    id ?? 'missing',
  );
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Info', exact: true }).click();
  await expect(page.getByTestId('visible')).toHaveText('4');
  await expect(page.getByTestId('queued')).toHaveText('2');
  await page.getByRole('button', { name: 'Dismiss notification' }).first().click();
  await expect(page.getByTestId('queued')).toHaveText('1');
  await page.getByRole('button', { name: 'Dismiss all' }).click();
  await expect(page.getByTestId('visible')).toHaveText('0');
  await expect(page.getByTestId('queued')).toHaveText('0');
  expect(errors).toEqual([]);
});

test('invokes action once and keeps keyboard focus outside new notifications', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Error with retry' });
  await trigger.focus();
  await trigger.press('Enter');
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('alert')).toContainText('Unable to save');
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByTestId('retries')).toHaveText('1');
  await expect(page.locator('[data-kind="error"]')).toHaveCount(0);
  await expect(page.getByRole('alert')).toBeEmpty();
});

test('keeps timer paused while hovered and focused', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Short timer' }).click();
  const item = page.locator('[data-toast-id]');
  await item.hover();
  await item.getByRole('button').focus();
  await page.mouse.move(1, 1);
  // Deliberate wall-clock interval: longer than the configured 1500 ms duration.
  await page.waitForTimeout(1700);
  await expect(item).toBeVisible();
  await page.getByRole('button', { name: 'Short timer' }).focus();
  await expect(item).toHaveCount(0, { timeout: 5000 });
});

test('native modal retains keyboard and Escape ownership', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open dialog' }).click();
  const dialog = page.getByRole('dialog');
  const notify = dialog.getByRole('button', { name: 'Notify from dialog' });
  await notify.focus();
  await notify.press('Enter');
  await expect(notify).toBeFocused();
  await expect(page.locator('.rv-toast-viewport')).toHaveJSProperty('popover', 'manual');
  await expect(page.locator('.rv-toast-viewport:popover-open')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('native-dialog.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText('Update available', { exact: true })).toBeVisible();
});

test('renders RTL, dark theme, mobile and accessible controls', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Success', exact: true }).click();
  await page.getByRole('button', { name: 'Error with retry' }).click();
  await page.getByRole('button', { name: 'Warning', exact: true }).click();
  await page.getByRole('button', { name: 'Info', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('light.png') });
  await page.getByRole('button', { name: 'Toggle direction' }).click();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  const panel = page.locator('.rv-toast-viewport');
  await expect(panel).toBeVisible();
  const rect = await panel.boundingBox();
  expect(rect?.x).toBeGreaterThanOrEqual(0);
  expect((rect?.x ?? 0) + (rect?.width ?? 0)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath('dark-rtl-mobile.png') });
  const result = await new AxeBuilder({ page }).include('.rv-toast-viewport').analyze();
  expect(result.violations).toEqual([]);
});
