import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('hydrates, confirms typed results and restores focus and scroll', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  const response = await page.goto('/');
  expect(await response?.text()).toContain('ngh=');
  const trigger = page.getByRole('button', { name: 'Open editor', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Edit project' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('overflow-x', 'hidden');
  await dialog.getByRole('textbox', { name: 'Project name' }).fill('New project');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('result')).toHaveText('New project');
  await expect(trigger).toBeFocused();
  expect(await page.locator('body').evaluate((element) => element.style.overflowX)).toBe('');
  expect(errors).toEqual([]);
});

test('nested confirmation denies and later permits parent dismissal', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open guarded editor' });
  await trigger.click();
  const parent = page.locator('dialog[data-modal-id]').filter({ hasText: 'Edit project' });
  await expect(parent).toBeVisible();
  await page.keyboard.press('Escape');
  const child = page.getByRole('dialog', { name: 'Confirm discard' });
  await expect(child).toBeVisible();
  await child.getByRole('button', { name: 'Keep editing' }).click();
  await expect(child).toHaveCount(0);
  await expect(parent).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(child).toBeVisible();
  await child.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.locator('dialog[data-modal-id]')).toHaveCount(0);
  await expect(page.getByTestId('result')).toHaveText('dismissed');
  await expect(trigger).toBeFocused();
});

test('native focus and Escape remain modal-owned with Toast visible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open editor', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit project' });
  await dialog.getByRole('button', { name: 'Notify', exact: true }).click();
  await expect(page.locator('[data-kind="info"]')).toBeVisible();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(
        () =>
          Boolean(document.activeElement?.closest('dialog')) ||
          document.activeElement === document.body,
      ),
    ).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-kind="info"]')).toBeVisible();
});

test('static dismissal and consumer-owned disclosure actions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open static dialog' }).click();
  const staticDialog = page.getByRole('dialog', { name: 'Static dialog' });
  await page.keyboard.press('Escape');
  await expect(staticDialog).toBeVisible();
  await staticDialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(staticDialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Open actions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Report actions' });
  await dialog.getByText('More actions', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Export report' }).click();
  await expect(page.getByTestId('actions')).toHaveText('1');
  await dialog.getByText('More actions', { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('details')).toHaveJSProperty('open', false);
});

test('mobile RTL dark and automated accessibility', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle direction' }).click();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('button', { name: 'Open editor', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit project' });
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box?.width ?? Infinity).toBeLessThan(390);
  expect((await new AxeBuilder({ page }).include('dialog').analyze()).violations).toEqual([]);
  await page.screenshot({ path: test.info().outputPath('modal-mobile-rtl-dark.png') });
});
