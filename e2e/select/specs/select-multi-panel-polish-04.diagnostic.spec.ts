import { expect, test } from '@playwright/test';

test('VIS-P04: multiple selected rows form a continuous surface in every appearance', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/floating-diagnostic');
  const host = page.getByTestId('floating-multi');
  const field = host.getByRole('combobox', { name: 'Cities' });
  const surface = host.locator('.rv-select-field');
  const list = host.getByRole('listbox');
  await field.click();
  await expect(list).toHaveAttribute('aria-multiselectable', 'true');
  await list.getByRole('option', { name: 'Alexandria', exact: true }).click();
  const cairo = list.getByRole('option', { name: 'Cairo', exact: true, selected: true });
  const alexandria = list.getByRole('option', { name: 'Alexandria', exact: true, selected: true });
  const giza = list.getByRole('option', { name: 'Giza', exact: true, selected: true });
  await expect(cairo).toBeVisible();
  await expect(alexandria).toBeVisible();
  await expect(giza).toBeVisible();
  for (const appearance of ['outline', 'filled', 'underline', 'plain']) {
    await surface.evaluate((element, value) => {
      element.setAttribute('data-appearance', value);
    }, appearance);
    await expect(list).toHaveCSS('padding-left', '0px');
    await expect(list).toHaveCSS('padding-right', '0px');
    await expect(list).toHaveCSS('padding-top', '0px');
    await expect(cairo).toHaveCSS('margin-bottom', '0px');
    await expect(giza).toHaveCSS('margin-top', '0px');
    await expect(cairo).toHaveCSS('border-top-left-radius', '0px');
    await expect
      .poll(async () => {
        const first = await cairo.boundingBox();
        const second = await alexandria.boundingBox();
        const third = await giza.boundingBox();
        return first && second && third
          ? Math.max(
              Math.abs(second.y - first.y - first.height),
              Math.abs(third.y - second.y - second.height),
            )
          : Infinity;
      })
      .toBeLessThanOrEqual(1);
    await expect(cairo).toHaveAttribute('aria-selected', 'true');
    await expect(giza).toHaveAttribute('aria-selected', 'true');
    await expect(field).toBeFocused();
  }
  await surface.evaluate((element) => {
    element.setAttribute('data-appearance', 'outline');
  });
  await host.evaluate((element) => {
    element.style.setProperty('--rv-select-multi-list-padding', '4px');
    element.style.setProperty('--rv-select-multi-option-radius', '6px');
  });
  await expect(list).toHaveCSS('padding-left', '4px');
  await expect(cairo).toHaveCSS('border-top-left-radius', '6px');
  await field.press('Escape');
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await expect(host.getByTestId('floating-multi-value')).toHaveText('cairo,giza,alexandria');
});
