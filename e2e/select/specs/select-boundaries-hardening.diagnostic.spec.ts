import { expect, test } from '@playwright/test';

test('COMBO-H01: synthetic composition defers search and selection until composition ends', async ({
  page,
}) => {
  await page.goto('/combobox-diagnostic');
  const input = page.getByRole('combobox', { name: 'Editable city' });
  const list = page.getByRole('listbox', { name: 'Editable city' });
  await input.click();
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await expect(list.getByRole('option')).toHaveCount(3);
  // Use one consistent synthetic event sequence in every browser. Do not mix
  // synthetic composition with Playwright fill's browser-specific input path.
  await input.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) throw new Error('Expected an input element.');
    element.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }));
    element.value = 'Cairo';
    element.dispatchEvent(
      new CompositionEvent('compositionupdate', { bubbles: true, data: 'Cairo' }),
    );
    element.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        composed: true,
        data: 'Cairo',
        inputType: 'insertCompositionText',
        isComposing: true,
      }),
    );
    element.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(page.getByTestId('combobox-value')).toHaveText('giza');
  await expect(list.getByRole('option')).toHaveCount(3);
  // A committed composition supplies its final text in the input before ending.
  await input.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) throw new Error('Expected an input element.');
    element.value = 'Cairo';
    element.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'Cairo' }));
  });
  await expect(list.getByRole('option')).toHaveCount(1);
  await expect(list.getByRole('option', { name: 'Cairo' })).toBeVisible();
  await expect(page.getByTestId('combobox-value')).toHaveText('giza');
  await input.press('Enter');
  await expect(page.getByTestId('combobox-value')).toHaveText('cairo');
  await expect(input).toBeFocused();
});

test('FORM-H01: repeated reactive reset leaves the other three form models untouched', async ({
  page,
}) => {
  await page.goto('/forms');
  const reactive = page.getByRole('listbox', { name: 'Reactive city' });
  const cases = [
    { name: 'Builder city', output: 'builder-value' },
    { name: 'Template city', output: 'template-value' },
    { name: 'Signal city', output: 'signal-value' },
  ];
  for (const item of cases)
    await page
      .getByRole('listbox', { name: item.name })
      .getByRole('option', { name: 'Beta' })
      .click();
  for (let i = 0; i < 5; i++) {
    await reactive.getByRole('option', { name: 'Beta' }).click();
    await expect(page.getByTestId('reactive-value')).toHaveText('beta');
    await page.getByTestId('reset-reactive').click();
    await expect(page.getByTestId('reactive-value')).toHaveText('alpha');
    await expect(reactive.getByRole('option', { name: 'Alpha' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    for (const item of cases) await expect(page.getByTestId(item.output)).toHaveText('beta');
  }
});

test('OVL-H01: repeated nested Escape releases only the top overlay and restores focus', async ({
  page,
}) => {
  await page.goto('/overlay-review');
  const opener = page.getByRole('button', { name: 'Open dialog' });
  const dialog = page.getByRole('dialog');
  const input = dialog.getByRole('combobox');
  for (let i = 0; i < 10; i++) {
    await opener.click();
    await input.click();
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await input.press('Escape');
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(input).toBeFocused();
    await expect(dialog).toBeVisible();
    await input.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  }
});
