import { expect, test } from '@playwright/test';

test.describe('Floating Select · diagnostic, not release acceptance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/floating-diagnostic');
  });

  test('keeps query separate from the committed value across close and reopen', async ({
    page,
  }) => {
    const trigger = page.locator('.rv-select-trigger');

    await expect(trigger).toHaveAccessibleName('City: Giza');
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    const search = page.getByRole('searchbox', { name: 'Search cities' });
    await search.fill('Cairo');

    const listbox = page.getByRole('listbox', { name: 'City' });
    await expect(listbox.getByRole('option')).toHaveCount(1);
    await listbox.getByRole('option', { name: 'Cairo' }).click();

    await expect(page.getByTestId('floating-value')).toHaveText('cairo');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await expect(trigger).toHaveAccessibleName('City: Cairo');
    await trigger.click();
    await expect(page.getByRole('searchbox', { name: 'Search cities' })).toHaveValue('');
    await expect(page.getByRole('listbox', { name: 'City' }).getByRole('option')).toHaveCount(3);
  });

  test('dismisses from a non-focusable outside pointer target', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'City: Giza' });
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await page.getByTestId('floating-outside-surface').click();

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('closes on Escape and restores focus to the trigger when it owned focus', async ({
    page,
  }) => {
    const trigger = page.getByRole('button', { name: 'City: Giza' });
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await page.keyboard.press('Escape');

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });
});
