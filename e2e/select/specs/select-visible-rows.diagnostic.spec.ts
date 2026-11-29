import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';

async function fullyVisibleRows(list: Locator): Promise<number> {
  return list.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return Array.from(element.querySelectorAll('[role="option"]')).filter((option) => {
      const row = option.getBoundingClientRect();
      return row.top >= bounds.top - 1 && row.bottom <= bounds.bottom + 1;
    }).length;
  });
}

test('ROWS-H01: target rows grow and shrink; filtering and footer stay usable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 1600 });
  await page.goto('/select-review');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const section = page.getByTestId('visible-rows-review');
  await section.evaluate((element) => {
    element.style.position = 'fixed';
    element.style.inset = '12px 12px auto';
    element.style.zIndex = '1';
  });
  const field = section.getByRole('combobox', { name: 'Visible rows collection' });
  const list = section.getByRole('listbox', { name: 'Visible rows collection' });
  await field.click();
  await expect.poll(() => fullyVisibleRows(list)).toBe(5);
  await field.press('Escape');
  await section.getByLabel('Visible rows', { exact: true }).selectOption('20');
  await field.click();
  await expect.poll(() => fullyVisibleRows(list)).toBe(20);
  await expect(section.getByRole('button', { name: 'Apply', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await field.fill('Option 40');
  await expect(list.getByRole('option')).toHaveCount(1);
  await expect.poll(() => fullyVisibleRows(list)).toBe(1);
  await field.press('Escape');
});

test('ROWS-H02: viewport cap and virtual active descendant on resize', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 1600 });
  await page.goto('/select-review');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const section = page.getByTestId('visible-rows-review');
  await section.evaluate((element) => {
    element.style.position = 'fixed';
    element.style.inset = '12px 12px auto';
    element.style.zIndex = '1';
  });
  await section.getByLabel('Visible rows', { exact: true }).selectOption('20');
  const field = section.getByRole('combobox', { name: 'Visible virtual collection' });
  const list = section.getByRole('listbox', { name: 'Visible virtual collection' });
  const panel = section
    .locator('rv-select')
    .filter({ has: page.getByRole('combobox', { name: 'Visible virtual collection' }) })
    .locator('.rv-select-panel');
  await field.click();
  await expect.poll(() => fullyVisibleRows(list)).toBe(20);
  // Validate the relative locator before changing viewport, then require the same open session.
  await expect(panel).toHaveCount(1);
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 320, height: 480 });
  await expect(panel).toHaveCount(1);
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect.poll(() => fullyVisibleRows(list)).toBeLessThan(20);
  await expect.poll(() => fullyVisibleRows(list)).toBeGreaterThan(0);
  for (let index = 0; index < 35; index++) await field.press('ArrowDown');
  const active = list.getByRole('option', { name: 'Option 36', exact: true });
  await expect(active).toBeInViewport();
  await expect(field).toHaveAttribute(
    'aria-activedescendant',
    (await active.getAttribute('id')) ?? 'missing',
  );
  await expect.poll(() => list.getByRole('option').count()).toBeLessThan(32);
  await field.press('Escape');
});
