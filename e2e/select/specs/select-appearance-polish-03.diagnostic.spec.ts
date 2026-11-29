import { expect, test } from '@playwright/test';

for (const mode of ['single', 'multiple'] as const) {
  test(`VIS-P03: ${mode} appearance coordinates field, panel and rows`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/floating-diagnostic');
    const field = page.getByRole('combobox', {
      name: mode === 'single' ? 'City' : 'Cities',
      exact: true,
    });
    const host = page.locator('rv-select').filter({ has: field });
    const surface = host.locator('.rv-select-field');
    const trigger = host.locator('.rv-select-trigger');
    const panel = host.locator('.rv-select-panel');
    await host.evaluate((element) => {
      element.style.setProperty('--rv-select-radius', '9px');
      element.style.setProperty('--rv-select-panel-radius', '9px');
      element.style.setProperty('--rv-select-option-radius', '9px');
      element.style.setProperty('--rv-select-single-selected-bg', 'rgb(6, 71, 124)');
      element.style.setProperty('--rv-select-underline-selected-bg', 'rgb(232, 240, 248)');
      element.style.setProperty('--rv-select-underline-selected-line', 'rgb(6, 71, 124)');
      element.style.setProperty('--rv-select-underline-option-line', 'rgb(210, 220, 230)');
      element.style.setProperty('--rv-select-plain-selected-bg', 'rgb(232, 240, 248)');
      element.style.setProperty('--rv-select-flat-active-line', 'rgb(6, 71, 124)');
      element.style.setProperty('--rv-select-underline-option-hover-bg', 'rgb(241, 245, 249)');
      element.style.setProperty('--rv-select-underline-option-active-bg', 'rgb(241, 245, 249)');
    });
    await field.click();
    const selected = host.getByRole('option', { name: 'Giza', exact: true, selected: true });
    const unselected = host.getByRole('option', {
      name: 'Alexandria',
      exact: true,
      selected: false,
    });
    for (const appearance of ['outline', 'filled', 'underline', 'plain']) {
      await surface.evaluate((element, value) => {
        element.setAttribute('data-appearance', value);
      }, appearance);
      const flat = appearance === 'underline' || appearance === 'plain';
      await expect(trigger).toHaveCSS('border-top-left-radius', flat ? '0px' : '9px');
      await expect(panel).toHaveCSS('border-top-left-radius', flat ? '0px' : '9px');
      await expect(selected).toHaveCSS(
        'border-top-left-radius',
        flat || mode === 'multiple' ? '0px' : '9px',
      );
      await expect(panel).toHaveCSS('border-top-width', appearance === 'outline' ? '1px' : '0px');
      await expect(panel).toHaveCSS('border-left-width', appearance === 'outline' ? '1px' : '0px');
      await expect(panel).toHaveCSS(
        'border-bottom-width',
        appearance === 'outline' || appearance === 'underline' ? '1px' : '0px',
      );
      if (flat) {
        await expect(selected).toHaveCSS('background-color', 'rgb(232, 240, 248)');
        await expect(selected).toHaveCSS(
          'border-bottom-width',
          appearance === 'underline' ? '1px' : '0px',
        );
        if (appearance === 'underline') {
          await expect(selected).toHaveCSS('border-bottom-color', 'rgb(6, 71, 124)');
          await expect(unselected).toHaveCSS('border-bottom-color', 'rgb(210, 220, 230)');
          await unselected.hover();
          await expect(unselected).toHaveCSS('background-color', 'rgb(241, 245, 249)');
          await page.mouse.move(0, 0);
        }
      } else if (mode === 'single') {
        await expect(selected).toHaveCSS('background-color', 'rgb(6, 71, 124)');
      }
      await expect(field).toBeFocused();
      await expect(selected).toHaveAttribute('aria-selected', 'true');
    }
    await surface.evaluate((element) => {
      element.setAttribute('data-appearance', 'underline');
    });
    for (const direction of ['ltr', 'rtl']) {
      await page.locator('html').evaluate((element, value) => {
        element.setAttribute('dir', value);
      }, direction);
      await field.press('ArrowDown');
      const active = host.locator('.rv-select-option[data-active]');
      await expect(active).toHaveCSS(
        direction === 'rtl' ? 'border-right-color' : 'border-left-color',
        'rgb(6, 71, 124)',
      );
      await expect(active).toHaveCSS('outline-style', 'none');
    }
    await field.press('Escape');
    await expect(field).toHaveAttribute('aria-expanded', 'false');
  });
}
