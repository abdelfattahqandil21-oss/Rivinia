import { expect, test } from '@playwright/test';

test('round-trips the four existing Angular Forms fixture styles', async ({ page }) => {
  await page.goto('/forms');

  const cases = [
    { name: 'Reactive city', output: 'reactive-value' },
    { name: 'Builder city', output: 'builder-value' },
    { name: 'Template city', output: 'template-value' },
    { name: 'Signal city', output: 'signal-value' },
  ];

  for (const item of cases) {
    const listbox = page.getByRole('listbox', { name: item.name });
    await listbox.getByRole('option', { name: 'Beta' }).click();
    await expect(page.getByTestId(item.output)).toHaveText('beta');
  }

  await page.getByTestId('reset-reactive').click();
  await expect(page.getByTestId('reactive-value')).toHaveText('alpha');
});
