import { expect, test } from '@playwright/test';

test('captures inline, narrow RTL, floating and editable states', async ({ page }, testInfo) => {
  const capture = async (name: string): Promise<void> => {
    const path = testInfo.outputPath(`${name}.png`);
    await page.screenshot({ path, fullPage: true });
    await testInfo.attach(name, { path, contentType: 'image/png' });
  };

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/listbox');
  await capture('inline-listbox-desktop-ltr');

  await page.setViewportSize({ width: 320, height: 720 });
  await page.getByTestId('toggle-direction').click();
  await capture('inline-listbox-mobile-rtl');

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/floating-diagnostic');
  await page.getByRole('button', { name: 'City: Giza' }).click();
  await expect(page.getByRole('listbox', { name: 'City' })).toBeVisible();
  await capture('floating-select-open-desktop-diagnostic');

  await page.setViewportSize({ width: 320, height: 640 });
  await capture('floating-select-open-mobile-diagnostic');

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/combobox-diagnostic');
  await page.getByRole('combobox', { name: 'Editable city' }).click();
  await expect(page.getByRole('listbox', { name: 'Editable city' })).toBeVisible();
  await capture('editable-combobox-open-diagnostic');
});
