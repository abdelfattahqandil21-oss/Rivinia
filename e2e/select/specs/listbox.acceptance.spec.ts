import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Inline Listbox — proposed first presentation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/listbox');
  });

  test('commits a pointer selection once and keeps external writes separate', async ({ page }) => {
    const listbox = page.getByRole('listbox', { name: 'Single city' });
    await listbox.getByRole('option', { name: 'Cairo' }).click();

    await expect(listbox.getByRole('option', { name: 'Cairo' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByTestId('single-value')).toHaveText('value=cairo');
    await expect(page.getByTestId('single-commits')).toHaveText('commits=1');

    await page.getByTestId('set-external').click();
    await expect(page.getByTestId('single-value')).toHaveText('value=alexandria');
    await expect(page.getByTestId('single-commits')).toHaveText('commits=1');
  });

  test('supports multiple values and exposes multiselect semantics', async ({ page }) => {
    const listbox = page.getByRole('listbox', { name: 'Multiple cities' });
    await expect(listbox).toHaveAttribute('aria-multiselectable', 'true');

    await listbox.getByRole('option', { name: 'Cairo' }).click();
    await listbox.getByRole('option', { name: 'Giza' }).click();

    await expect(page.getByTestId('multiple-value')).toHaveText('value=cairo,giza');
    await expect(page.getByTestId('multiple-commits')).toHaveText('commits=2');
    await expect(listbox.getByRole('option', { name: 'Cairo' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(listbox.getByRole('option', { name: 'Giza' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('filters Arabic labels without changing the selected value', async ({ page }) => {
    const listbox = page.getByRole('listbox', { name: 'Single city' });
    const search = page.getByRole('searchbox', { name: 'Search single cities' });

    await search.fill('اسكندرية');

    await expect(listbox.getByRole('option')).toHaveCount(1);
    await expect(listbox.getByRole('option').first()).toContainText('أَسْكَنْدَرِيَّة');
    await expect(page.getByTestId('single-value')).toHaveText('value=∅');
    await expect(page.getByTestId('single-commits')).toHaveText('commits=0');
  });

  test('resets transient query after leaving the logical control boundary', async ({ page }) => {
    const listbox = page.getByRole('listbox', { name: 'Single city' });
    const search = page.getByRole('searchbox', { name: 'Search single cities' });

    await search.fill('Cairo');
    await expect(listbox.getByRole('option')).toHaveCount(1);

    await page.getByTestId('outside').click();

    await expect(search).toHaveValue('');
    await expect(listbox.getByRole('option')).toHaveCount(4);
  });

  test('uses active descendant for keyboard navigation and commits only on activation', async ({
    page,
  }) => {
    const listbox = page.getByRole('listbox', { name: 'Single city' });
    await listbox.focus();
    await page.keyboard.press('ArrowDown');

    const activeOption = listbox.getByRole('option', { name: 'أَسْكَنْدَرِيَّة' });
    const optionId = await activeOption.getAttribute('id');
    expect(optionId).toBeTruthy();

    // Wait for Angular's rendered ARIA projection before comparing it.
    await expect(listbox).toHaveAttribute('aria-activedescendant', optionId ?? '');
    await expect(activeOption).toHaveAttribute('data-active', '');
    await expect(page.getByTestId('single-value')).toHaveText('value=∅');

    await page.keyboard.press('Enter');
    await expect(page.getByTestId('single-value')).toHaveText('value=alexandria');
    await expect(page.getByTestId('single-commits')).toHaveText('commits=1');
  });

  test('does not commit a disabled option', async ({ page }) => {
    const listbox = page.getByRole('listbox', { name: 'Single city' });
    const disabled = listbox.getByRole('option', { name: 'Disabled city' });

    await expect(disabled).toHaveAttribute('aria-disabled', 'true');

    // A role locator correctly refuses to click aria-disabled options.
    // Use real pointer coordinates to exercise the component's disabled guard.
    const bounds = await disabled.boundingBox();
    expect(bounds).not.toBeNull();
    if (bounds === null) throw new Error('Disabled option is not rendered');

    await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);

    await expect(page.getByTestId('single-value')).toHaveText('value=∅');
    await expect(page.getByTestId('single-commits')).toHaveText('commits=0');

    // Keyboard navigation must skip the disabled row as well.
    await listbox.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');

    const activeOption = listbox.locator('[data-active]');
    await expect(activeOption).toHaveCount(1);
    await expect(activeOption).toContainText('Giza');

    await page.keyboard.press('Enter');
    await expect(page.getByTestId('single-value')).toHaveText('value=giza');
    await expect(page.getByTestId('single-commits')).toHaveText('commits=1');
  });

  test('keeps the inline fixture within a narrow RTL viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.getByTestId('toggle-direction').click();

    await expect(page.getByTestId('listbox-fixture')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('direction')).toHaveText('direction=rtl');

    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
    }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  });

  test('has no axe violations in the inline single-listbox fixture', async ({ page }) => {
    const results = await new AxeBuilder({ page })
      .include('[data-testid="single-section"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    expect(
      results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
});
