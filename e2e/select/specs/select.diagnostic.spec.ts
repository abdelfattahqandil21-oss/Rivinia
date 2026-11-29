import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Floating Select · diagnostic, not release acceptance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/floating-diagnostic');
  });

  test('keeps query separate from the committed value across close and reopen', async ({
    page,
  }) => {
    const trigger = page.getByRole('combobox', { name: 'City' });

    await expect(trigger).toHaveValue('Giza');
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    const search = trigger;
    await search.fill('Cairo');

    const listbox = page.getByRole('listbox', { name: 'City' });
    await expect(listbox.getByRole('option')).toHaveCount(1);
    const match = listbox.getByRole('option', { name: 'Cairo' });
    await search.press('ArrowDown');
    await expect(search).toBeFocused();
    await expect(search).toHaveAttribute(
      'aria-activedescendant',
      (await match.getAttribute('id')) ?? '',
    );
    await search.press('Enter');

    await expect(page.getByTestId('floating-value')).toHaveText('cairo');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await expect(trigger).toHaveValue('Cairo');
    await trigger.press('G');
    await expect(trigger).toHaveValue('G');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('floating-value')).toHaveText('cairo');
    await trigger.press('Escape');
    await expect(trigger).toHaveValue('Cairo');
    await trigger.click();
    await expect(trigger).toHaveValue('');
    await expect(page.getByRole('listbox', { name: 'City' }).getByRole('option')).toHaveCount(3);
    await expect(page.getByRole('option', { name: 'Cairo' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await trigger.fill('Giza');
    await trigger.fill('');
    await expect(page.getByTestId('floating-value')).toHaveText('cairo');
    await page.getByRole('button', { name: 'Clear city' }).click();
    await expect(page.getByTestId('floating-value')).toHaveText('∅');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  test('opens from an input press and respects the theme motion tokens', async ({ page }) => {
    await page.addStyleTag({ path: 'projects/theme/theme.css' });
    const field = page.getByRole('combobox', { name: 'City' });
    const panel = page.getByRole('listbox', { name: 'City' });
    const surface = page.locator('rv-select').filter({ has: field }).locator('.rv-select-panel');
    const box = await field.boundingBox();
    if (!box) throw new Error('Missing field bounds');
    await page.mouse.move(box.x + 8, box.y + box.height / 2);
    await page.mouse.down();
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    await expect(surface).toHaveCSS('animation-duration', '0.28s');
    await page.mouse.up();
    await expect(field).toBeFocused();
    await field.press('Escape');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await field.press('G');
    await expect(field).toHaveValue('G');
    await expect(panel).toBeVisible();
    await expect(surface).toHaveCSS('animation-name', 'none');
  });

  test('returns focus to the field when Clear removes its own button', async ({ page }) => {
    const field = page.getByRole('combobox', { name: 'City' });
    await field.click();
    const clear = page.getByRole('button', { name: 'Clear city' });
    await clear.focus();
    await clear.press('Enter');
    await expect(clear).toHaveCount(0);
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('floating-value')).toHaveText('∅');
  });

  test('keeps the editable field reachable on a narrow RTL viewport', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.locator('html').evaluate((root) => {
      root.setAttribute('dir', 'rtl');
    });
    const field = page.getByRole('combobox', { name: 'City' });
    await field.click();
    await field.press('ArrowDown');
    await expect(field).toBeFocused();
    const panel = page.getByRole('listbox', { name: 'City' });
    await expect(panel).toBeInViewport({ ratio: 1 });
    const surface = page.locator('rv-select').filter({ has: field }).locator('.rv-select-panel');
    await expect(surface).toHaveCSS('opacity', '1');
    const results = await new AxeBuilder({ page })
      .include('[data-testid="floating-fixture"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((n) => n.target) })),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('inherits light and dark selected colors from Rivinia Theme', async ({ page }) => {
    await page.addStyleTag({ path: 'projects/theme/theme.css' });
    await page.addStyleTag({
      content: 'rv-select { --rv-select-selected-bg: initial; }',
    });
    const field = page.getByRole('combobox', { name: 'City' });
    await field.click();
    const row = page.getByRole('option', { name: 'Giza', selected: true });
    const colors = [];
    for (const theme of ['light', 'dark']) {
      await page
        .locator('rv-select')
        .filter({ has: field })
        .evaluate((host, value) => {
          host.setAttribute('data-rv-theme', value);
        }, theme);
      colors.push(await row.evaluate((option) => getComputedStyle(option).backgroundColor));
    }
    expect(colors[0]).toBeTruthy();
    expect(colors[1]).toBeTruthy();
    expect(colors[0]).not.toBe(colors[1]);
  });

  test('removes a chip independently while filtering and navigates remaining options', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    const section = page.getByTestId('floating-multi');
    const field = section.getByRole('combobox', { name: 'Cities' });
    await field.click();
    await field.fill('Alex');
    const remove = section.getByRole('button', { name: 'Remove Cairo' });
    await remove.focus();
    await remove.press('Enter');
    await expect(section.getByTestId('floating-multi-value')).toHaveText('giza');
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('Alex');
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    await field.press('ArrowDown');
    await field.press('Enter');
    await expect(section.getByTestId('floating-multi-value')).toHaveText('giza,alexandria');
    await expect(field).toHaveValue('');
    await expect(section.getByRole('button', { name: 'Remove Alexandria' })).toBeVisible();
    await expect(section.getByRole('option', { name: 'Alexandria' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('dismisses from a non-focusable outside pointer target', async ({ page }) => {
    const trigger = page.getByRole('combobox', { name: 'City' });
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await page.getByTestId('floating-outside-surface').click();

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('closes on Escape and restores focus to the trigger when it owned focus', async ({
    page,
  }) => {
    const trigger = page.getByRole('combobox', { name: 'City' });
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await page.keyboard.press('Escape');

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });
});
