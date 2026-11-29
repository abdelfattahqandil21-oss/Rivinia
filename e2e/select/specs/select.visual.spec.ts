import { expect, test } from '@playwright/test';

test('captures inline, narrow RTL, floating and editable states', async ({ page }, testInfo) => {
  const capture = async (name: string, fullPage = true): Promise<void> => {
    const path = testInfo.outputPath(`${name}.png`);
    await page.screenshot({ path, fullPage });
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
  await page.getByRole('combobox', { name: 'City' }).click();
  await expect(page.getByRole('listbox', { name: 'City' })).toBeVisible();
  await capture('floating-select-open-desktop-diagnostic');

  await page.setViewportSize({ width: 320, height: 640 });
  await capture('floating-select-open-mobile-diagnostic');

  await page.getByRole('combobox', { name: 'City', exact: true }).press('Escape');
  const multiField = page.getByRole('combobox', { name: 'Cities' });
  await multiField.click();
  await expect(page.getByRole('button', { name: 'Remove Cairo' })).toBeVisible();
  await expect(page.getByRole('listbox', { name: 'Cities' })).toBeVisible();
  await capture('floating-multi-chips-open-mobile');

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/combobox-diagnostic');
  await page.getByRole('combobox', { name: 'Editable city' }).click();
  await expect(page.getByRole('listbox', { name: 'Editable city' })).toBeVisible();
  await capture('editable-combobox-open-diagnostic');
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/select-review');
  await expect(page.getByRole('img', { name: /more selected/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Alexandria' })).toBeVisible();
  await capture('select-review-summary-mobile');
  const tree = page.getByRole('combobox', { name: 'Location' });
  await tree.click();
  await tree.fill('Helio');
  await expect(page.getByRole('treeitem', { name: 'Heliopolis' })).toBeVisible();
  await capture('select-review-tree-search-mobile', false);
  await tree.press('Escape');
  await page.getByRole('combobox', { name: 'Remote cities' }).click();
  await expect(page.locator('.rv-select-skeleton')).toBeVisible();
  await capture('select-review-initial-loading-mobile', false);
});
