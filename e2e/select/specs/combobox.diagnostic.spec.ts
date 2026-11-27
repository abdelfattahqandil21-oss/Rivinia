import { expect, test } from '@playwright/test';

test.describe('Editable single · diagnostic, not release acceptance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/combobox-diagnostic');
  });

  test('keeps the editable query separate from the selected value', async ({ page }) => {
    const input = page.getByRole('combobox', { name: 'Editable city' });

    await input.click();
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await input.fill('Cairo');

    const listbox = page.getByRole('listbox', { name: 'Editable city' });
    const option = listbox.getByRole('option', { name: 'Cairo' });
    await expect(option).toBeVisible();

    const activeId = await input.getAttribute('aria-activedescendant');
    if (!activeId) {
      throw new Error('Expected an active descendant after typing a matching query.');
    }
    await expect(page.locator(`[id="${activeId}"]`)).toContainText('Cairo');

    await option.click();
    await expect(page.getByTestId('combobox-value')).toHaveText('cairo');
    await expect(input).toHaveValue('Cairo');

    await input.click();
    await expect(input).toHaveValue('');
    await expect(listbox.getByRole('option')).toHaveCount(3);
  });
});
