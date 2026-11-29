import { expect, test } from '@playwright/test';

test('POLISH-H01: editable field padding and chip body open without losing input focus', async ({
  page,
}) => {
  await page.goto('/floating-diagnostic');
  for (const direction of ['ltr', 'rtl']) {
    await page.locator('html').evaluate((element, value) => {
      element.setAttribute('dir', value);
    }, direction);
    const field = page.getByRole('combobox', { name: 'City', exact: true });
    const trigger = page.locator('rv-select').filter({ has: field }).locator('.rv-select-editable');
    await trigger.click({ position: { x: 3, y: 3 } });
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    await expect(field).toBeFocused();
    await field.press('Escape');
    await expect(field).toHaveAttribute('aria-expanded', 'false');
    const multi = page.getByTestId('floating-multi');
    const input = multi.getByRole('combobox', { name: 'Cities' });
    await multi.locator('.rv-select-chip-text').first().click();
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await expect(input).toBeFocused();
    await input.press('Escape');
  }
});

test('POLISH-H02: empty-query Backspace removes the last chip and preserves text editing', async ({
  page,
}) => {
  await page.goto('/floating-diagnostic');
  const multi = page.getByTestId('floating-multi');
  const input = multi.getByRole('combobox', { name: 'Cities' });
  const value = multi.getByTestId('floating-multi-value');
  await input.click();
  await input.fill('Gi');
  await input.press('Backspace');
  await expect(input).toHaveValue('G');
  await expect(value).toHaveText('cairo,giza');
  await input.fill('');
  await input.press('Backspace');
  await expect(value).toHaveText('cairo');
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await expect(input).toBeFocused();
  await input.press('Backspace');
  await expect(value).toHaveText('');
  await input.press('Backspace');
  await expect(value).toHaveText('');
  await expect(input).toHaveAttribute('aria-expanded', 'true');
});

test('POLISH-H03: underline and plain focus do not draw a full field outline', async ({ page }) => {
  await page.goto('/floating-diagnostic');
  const field = page.getByRole('combobox', { name: 'City', exact: true });
  const host = page.locator('rv-select').filter({ has: field });
  const surface = host.locator('.rv-select-field');
  const trigger = host.locator('.rv-select-editable');
  await field.click();
  for (const appearance of ['underline', 'plain']) {
    // Exercise the actual component stylesheet on its rendered appearance attribute.
    await surface.evaluate((element, value) => {
      element.setAttribute('data-appearance', value);
    }, appearance);
    await expect(trigger).toHaveCSS('outline-style', 'none');
    await expect(trigger).toHaveCSS('border-bottom-width', '2px');
    await expect(field).toBeFocused();
  }
  await surface.evaluate((element) => {
    element.setAttribute('data-appearance', 'outline');
  });
  await expect(trigger).toHaveCSS('outline-style', 'solid');
  const active = host.locator('.rv-select-option[data-active]');
  await expect(active).toHaveCSS('outline-style', 'none');
  await expect(active).toHaveCSS('border-inline-start-width', '3px');
  await expect(active).toHaveAttribute('aria-selected', 'true');
  await field.press('ArrowUp');
  await expect(active).toHaveAttribute('aria-selected', 'false');
  await expect(host.getByRole('option', { name: 'Giza' })).toHaveAttribute('aria-selected', 'true');
});
