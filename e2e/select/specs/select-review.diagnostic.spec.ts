import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/select-review');
});

test('shows a measured overflow summary without losing selected values', async ({ page }) => {
  const section = page.getByTestId('summary-review');
  const field = section.getByRole('combobox');
  await page.setViewportSize({ width: 320, height: 700 });
  const count = section.getByRole('img', { name: /more selected/ });
  await expect(count).toBeVisible();
  await expect(section.getByRole('button', { name: 'Remove Alexandria' })).toBeVisible();
  const narrow = await count.textContent();
  await expect(field).toHaveAccessibleDescription('Choose the governorates to include 6 selected');
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(count).toHaveCount(0);
  await expect(section.getByRole('button', { name: 'Remove Port Said' })).toBeVisible();
  await expect(field).toHaveValue('');
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(count).toHaveText(narrow ?? '');
});

test('keeps virtual rows bounded and the active descendant mounted', async ({ page }) => {
  const section = page.getByTestId('virtual-review');
  const field = section.getByRole('combobox');
  await field.click();
  const panel = section.getByRole('listbox');
  for (let index = 0; index < 26; index++) await field.press('ArrowDown');
  const active = section.getByRole('option', { name: 'Option 27', exact: true });
  await expect(active).toBeInViewport();
  await expect(active).toHaveAttribute('aria-setsize', '1000');
  await expect(active).toHaveAttribute('aria-posinset', '27');
  await expect(field).toHaveAttribute(
    'aria-activedescendant',
    (await active.getAttribute('id')) ?? '',
  );
  expect(await panel.getByRole('option').count()).toBeLessThan(24);
  await field.press('Enter');
  await expect(field).toHaveValue('Option 27');
});

test('shows matching tree ancestors, selects independently and restores focus', async ({
  page,
}) => {
  const section = page.getByTestId('tree-review');
  const field = section.getByRole('combobox', { name: 'Location' });
  await page.setViewportSize({ width: 320, height: 740 });
  const layout = await section.evaluate((container) => {
    const row = container.querySelector('.tree-input-row');
    return {
      row: row?.getBoundingClientRect().right ?? Infinity,
      section: container.getBoundingClientRect().right,
    };
  });
  expect(layout.row).toBeLessThanOrEqual(layout.section);
  await field.click();
  await expect(section.getByRole('treeitem', { name: 'Egypt' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await field.press('Shift+ArrowRight');
  await expect(section.getByRole('treeitem', { name: 'Cairo' })).toBeVisible();
  await field.fill('Helio');
  await expect(section.getByRole('treeitem')).toHaveCount(3);
  await expect(section.getByRole('treeitem', { name: 'Egypt' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await section.getByRole('treeitem', { name: 'Heliopolis' }).click();
  await expect(section.getByRole('treeitem', { name: 'Heliopolis' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(section.getByRole('treeitem', { name: 'Cairo' })).toHaveAttribute(
    'aria-selected',
    'false',
  );
  await expect(field).toBeFocused();
  const results = await new AxeBuilder({ page }).include('[data-testid="tree-review"]').analyze();
  expect(
    results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
  ).toEqual([]);
  await field.press('Escape');
  await expect(field).toHaveValue('Heliopolis');
});

test('separates initial, searching, append and retry presentation', async ({ page }) => {
  const section = page.getByTestId('loading-review');
  const field = section.getByRole('combobox');
  await field.click();
  await expect(section.locator('.rv-select-skeleton')).toBeVisible();
  await expect(section.getByRole('option')).toHaveCount(3);
  await section.getByRole('button', { name: 'Load more' }).click();
  await expect(section.getByText('Loading more…')).toBeVisible();
  await expect(section.getByRole('option')).toHaveCount(3);
  await expect(section.getByRole('option')).toHaveCount(6);
  await field.fill('fail');
  await expect(section.getByText('Searching…')).toBeVisible();
  await expect(section.getByText('Unable to load options')).toBeVisible();
  await section.getByRole('button', { name: 'Retry' }).click();
  await expect(section.getByRole('option')).toHaveCount(3);
  await expect(field).toBeFocused();
});
