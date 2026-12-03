import { expect, test } from '@playwright/test';

test('hydrates grouped and merged cells, preserves ID selection, and commits a numeric edit', async ({
  page,
  browser,
  baseURL,
}) => {
  const serverContext = await browser.newContext({ javaScriptEnabled: false });
  try {
    const server = await serverContext.newPage();
    await server.goto(baseURL ?? '/');
    const report = server.getByRole('table', { name: 'Enterprise report' });
    const customToolbar = server.getByRole('group', { name: 'Custom toolbar filters' });
    await expect(customToolbar).toBeVisible();
    await expect(
      server.getByRole('table', { name: 'Custom toolbar records' }).getByRole('rowheader'),
    ).toHaveText(['Shared services', 'Logistics', 'Compliance']);
    await expect(report.locator('thead tr')).toHaveCount(3);
    await expect(report.getByRole('columnheader', { name: 'Organization' })).toHaveAttribute(
      'scope',
      'colgroup',
    );
    const anchor = report.getByRole('cell', { name: 'Operations', exact: true });
    await expect(anchor).toHaveAttribute('rowspan', '2');
    await expect(anchor).toHaveAttribute('colspan', '2');
    expect(
      await anchor.evaluate((cell) => {
        const refs = (cell.getAttribute('headers') ?? '').split(' ');
        return (
          refs.length > 1 &&
          refs.every(
            (id) =>
              cell.closest('table')?.querySelectorAll('th[id]').length &&
              cell.ownerDocument.getElementById(id)?.closest('table') === cell.closest('table'),
          )
        );
      }),
    ).toBe(true);
    await expect(report.locator('tfoot')).toContainText('Operations budget');
  } finally {
    await serverContext.close();
  }
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const enterprise = page.locator('table-enterprise');
  const report = enterprise.getByRole('table', { name: 'Enterprise report' });
  const pager = enterprise
    .locator('rv-table')
    .filter({ has: page.getByRole('table', { name: 'Enterprise report', exact: true }) })
    .getByRole('navigation', { name: /pagination$/ });
  await report.getByRole('checkbox', { name: 'Select row 1' }).check();
  await pager.getByRole('button', { name: 'Next' }).click();
  await expect(report.getByRole('rowheader', { name: 'Compliance' })).toBeVisible();
  await expect(enterprise.getByLabel('Selected rows', { exact: true })).toHaveText('1');
  await report.getByRole('checkbox', { name: 'Select row 3' }).focus();
  await enterprise.getByRole('button', { name: 'Hide compliance' }).evaluate((button) => {
    if (!(button instanceof HTMLButtonElement)) throw new Error('Missing delete action');
    button.click();
  });
  await expect(report.getByRole('rowheader', { name: 'Compliance' })).toHaveCount(0);
  await expect(pager.getByRole('button', { name: 'Previous' })).toBeFocused();
  await pager.getByRole('button', { name: 'Previous' }).click();
  await enterprise.getByRole('button', { name: 'Reject deletion' }).click();
  await expect(report.getByRole('rowheader', { name: 'Compliance' })).toHaveCount(0);
  await pager.getByRole('button', { name: 'Next' }).click();
  await expect(report.getByRole('rowheader', { name: 'Compliance' })).toBeVisible();
  await pager.getByRole('button', { name: 'Previous' }).click();
  await expect(report.getByRole('checkbox', { name: 'Select row 1' })).toBeChecked();
  await report.locator('[data-rv-editable]').first().dblclick();
  const editor = report.getByRole('textbox', { name: 'Edit Budget' });
  await expect(editor).toBeFocused();
  await editor.fill('15');
  await editor.press('Enter');
  await expect(report.locator('tfoot')).toContainText('65');
  await expect(report.locator('[data-rv-editable]').first()).toBeFocused();

  const details = enterprise.getByRole('table', { name: 'Contract details' });
  await expect(details.locator(':scope > tbody')).toHaveCount(2);
  await expect(details.locator('th[scope="rowgroup"]')).toHaveText(['Operations', 'Governance']);
  await details.getByRole('button', { name: 'Edit row', exact: true }).first().click();
  const rowEditor = details.getByRole('group', { name: 'Edit row', exact: true });
  const rowBudget = rowEditor.getByRole('textbox', { name: 'Budget' });
  await expect(rowBudget).toBeFocused();
  await rowBudget.fill('not a number');
  await rowEditor.getByRole('button', { name: 'Save row' }).click();
  await expect(rowBudget).toHaveAttribute('aria-invalid', 'true');
  await rowBudget.fill('17');
  await rowEditor.getByRole('button', { name: 'Save row' }).click();
  await expect(report.locator('tfoot')).toContainText('67');
  const target = details.getByRole('row', { name: /Shared services/ });
  await target.locator('[data-rv-editable]').dblclick();
  const draft = target.getByRole('textbox', { name: 'Edit Budget' });
  await draft.fill('19');
  const sort = details.getByRole('button', { name: 'Budget', exact: true });
  await sort.click();
  await sort.click();
  await expect(draft).toHaveValue('19');
  await draft.press('Enter');
  await expect(report.locator('tfoot')).toContainText('69');
  await details.getByRole('button', { name: 'Details' }).first().click();
  await expect(details.getByRole('table', { name: 'Nested record' })).toBeVisible();
  const remote = enterprise.getByRole('table', { name: 'Remote records' });
  const remotePager = enterprise
    .locator('rv-table')
    .filter({ has: page.getByRole('table', { name: 'Remote records', exact: true }) })
    .getByRole('navigation', { name: /pagination$/ });
  await remote.getByRole('checkbox').check();
  await remotePager.getByRole('button', { name: 'Next' }).click();
  await expect(remote.getByRole('rowheader', { name: 'Logistics' })).toBeVisible();
  await expect(enterprise.getByLabel('Remote selected rows')).toHaveText('1');
  await remotePager.getByRole('button', { name: 'Previous' }).click();
  await expect(remote.getByRole('checkbox')).toBeChecked();
  expect(errors).toEqual([]);
});

test('cancels stale cell and row drafts when the same identity receives a new record', async ({
  page,
}) => {
  await page.goto('/');
  const report = page.getByRole('table', { name: 'Enterprise report', exact: true });
  const details = page.getByRole('table', { name: 'Contract details', exact: true });
  const row = report.getByRole('row', { name: /Shared services/ });
  const replace = page.getByRole('button', { name: 'Replace shared services' });
  const editableCell = row.locator('[data-rv-editable]');
  const editor = row.getByRole('textbox', { name: 'Edit Budget' });

  await editableCell.dblclick();
  await editor.fill('99');
  await replace.click();
  await expect(editor).toHaveCount(0);
  await expect(row).toContainText('110');
  await editableCell.dblclick();
  await expect(editor).toHaveValue('110');
  await editor.fill('112');
  await editor.press('Enter');
  await expect(row).toContainText('112');

  await details
    .getByRole('row', { name: /Shared services/ })
    .getByRole('button', {
      name: 'Edit row',
      exact: true,
    })
    .click();
  const rowEditor = details.getByRole('group', { name: 'Edit row', exact: true });
  await rowEditor.getByRole('textbox', { name: 'Budget' }).fill('999');
  await replace.click();
  await expect(rowEditor).toHaveCount(0);
  await expect(row).toContainText('212');
});

test('renders a consumer-owned multi-row toolbar without coupling it to Table search', async ({
  page,
}) => {
  await page.goto('/');
  const enterprise = page.locator('table-enterprise');
  const table = enterprise.getByRole('table', { name: 'Custom toolbar records', exact: true });
  const owner = table.locator('xpath=ancestor::rv-table[1]');
  const filters = owner.getByRole('group', { name: 'Custom toolbar filters' });

  await expect(filters).toBeVisible();
  await expect(owner.locator('.rv-table-toolbar')).toHaveCount(1);
  await expect(filters.locator('.enterprise-filter-row, .enterprise-filter-actions')).toHaveCount(
    3,
  );
  await expect(owner.locator('.rv-table-search')).toHaveCount(0);
  await expect(owner.locator('table .rv-table-toolbar')).toHaveCount(0);
  await expect(filters.getByRole('textbox', { name: 'Search records' })).toBeVisible();
  await expect(filters.getByRole('combobox', { name: 'Record state' })).toBeVisible();
  await expect(filters.getByLabel('From date')).toBeVisible();
  await expect(filters.getByLabel('Mobile number')).toBeVisible();
  await expect(filters.getByLabel('Custom toolbar result count')).toHaveText('3');
  await expect(enterprise.getByLabel('Custom toolbar table query')).toHaveText('');
  await expect(table.getByRole('rowheader')).toHaveText([
    'Shared services',
    'Logistics',
    'Compliance',
  ]);

  await filters.getByRole('textbox', { name: 'Search records' }).fill('compliance');
  await expect(table.getByRole('rowheader')).toHaveText(['Compliance']);
  await expect(filters.getByLabel('Custom toolbar result count')).toHaveText('1');
  await expect(enterprise.getByLabel('Custom toolbar table query')).toHaveText('');

  await filters.getByRole('combobox', { name: 'Record state' }).selectOption('Active');
  await expect(table.getByRole('rowheader')).toHaveCount(0);
  await filters.getByRole('button', { name: 'Reset filters' }).click();
  await expect(table.getByRole('rowheader')).toHaveText([
    'Shared services',
    'Logistics',
    'Compliance',
  ]);

  const defaultSearchTable = enterprise.getByRole('table', {
    name: 'Enterprise report',
    exact: true,
  });
  const defaultSearchOwner = defaultSearchTable.locator('xpath=ancestor::rv-table[1]');
  await expect(defaultSearchOwner.locator('.rv-table-search')).toHaveCount(1);
});

test('does not resurrect a cell draft after pagination or optimistic hiding', async ({ page }) => {
  await page.goto('/');
  const report = page.getByRole('table', { name: 'Enterprise report', exact: true });
  const pager = page.getByRole('navigation', { name: 'Enterprise report pagination' });
  const editor = report.getByRole('textbox', { name: 'Edit Budget' });
  const shared = report.getByRole('row', { name: /Shared services/ });
  await shared.locator('[data-rv-editable]').dblclick();
  await editor.fill('999');
  await pager.getByRole('button', { name: 'Next' }).click();
  await expect(editor).toHaveCount(0);
  await pager.getByRole('button', { name: 'Previous' }).click();
  await expect(editor).toHaveCount(0);
  await expect(shared).toContainText('10');

  await pager.getByRole('button', { name: 'Next' }).click();
  const compliance = report.getByRole('row', { name: /Compliance/ });
  await compliance.locator('[data-rv-editable]').dblclick();
  await editor.fill('888');
  await page.getByRole('button', { name: 'Hide compliance' }).click();
  await expect(editor).toHaveCount(0);
  await page.getByRole('button', { name: 'Reject deletion' }).click();
  await expect(compliance).toBeVisible();
  await expect(editor).toHaveCount(0);
  await expect(compliance).toContainText('30');
});

test('keeps query coordinates stable when optimistic hiding changes visual positions', async ({
  page,
}) => {
  await page.goto('/');
  const report = page.getByRole('table', { name: 'Enterprise report', exact: true });
  const row = report.getByRole('row', { name: /Logistics/ });
  const coordinates = row.locator('[data-absolute-index]');
  await expect(coordinates).toHaveAttribute('data-row-index', '1');
  await expect(coordinates).toHaveAttribute('data-absolute-index', '1');
  await page.getByRole('button', { name: 'Hide shared services' }).click();
  await expect(coordinates).toHaveAttribute('data-row-index', '0');
  await expect(coordinates).toHaveAttribute('data-absolute-index', '1');
  await expect(page.getByText('Invalid table span', { exact: false })).toHaveCount(0);
  await row.locator('[data-rv-editable]').dblclick();
  const editor = row.getByRole('textbox', { name: 'Edit Budget' });
  await editor.fill('25');
  await editor.press('Enter');
  await expect(page.getByLabel('Last edit coordinates')).toHaveText('0:1');

  await page.getByRole('button', { name: 'Replace shared services' }).click();
  const details = page.getByRole('table', { name: 'Contract details', exact: true });
  await details.getByRole('button', { name: 'Budget', exact: true }).click();
  const grouped = details
    .getByRole('row', { name: /Shared services/ })
    .locator('[data-absolute-index]');
  await expect(grouped).toHaveAttribute('data-row-index', '1');
  await expect(grouped).toHaveAttribute('data-absolute-index', '2');
});

test('associates complex row headers and restores focus when a row draft is retired', async ({
  page,
}) => {
  await page.goto('/');
  const details = page.getByRole('table', { name: 'Contract details', exact: true });
  const row = details.getByRole('row', { name: /Shared services/ });
  const header = row.getByRole('rowheader', { name: 'Shared services' });
  expect(
    await header.evaluate((cell) => {
      const refs = (cell.getAttribute('headers') ?? '').split(' ').filter(Boolean);
      const headers = refs.map((id) => cell.ownerDocument.getElementById(id));
      return (
        !refs.includes(cell.id) &&
        headers.every((node) => node?.closest('table') === cell.closest('table')) &&
        headers.some((node) => node?.getAttribute('scope') === 'col') &&
        headers.some((node) => node?.getAttribute('scope') === 'rowgroup')
      );
    }),
  ).toBe(true);
  await row.getByRole('button', { name: 'Edit row', exact: true }).click();
  const editor = details.getByRole('group', { name: 'Edit row', exact: true });
  await expect(editor.getByRole('textbox', { name: 'Budget' })).toBeFocused();
  await page.getByRole('button', { name: 'Replace shared services' }).evaluate((button) => {
    if (button instanceof HTMLButtonElement) button.click();
  });
  await expect(editor).toHaveCount(0);
  await expect(row.getByRole('button', { name: 'Details', exact: true })).toBeFocused();
});

test('isolates selection, expanded details and drafts across dataset identities', async ({
  page,
}) => {
  await page.goto('/');
  const report = page.getByRole('table', { name: 'Enterprise report', exact: true });
  const details = page.getByRole('table', { name: 'Contract details', exact: true });
  const remote = page.getByRole('table', { name: 'Remote records', exact: true });
  const shared = report.getByRole('row', { name: /Shared services/ });
  const detailRow = details.getByRole('row', { name: /Shared services/ }).first();
  const selection = report.getByRole('checkbox', { name: 'Select row 1' });

  await selection.check();
  await remote.getByRole('checkbox').check();
  await expect(page.getByLabel('Selected rows', { exact: true })).toHaveText('1');
  await expect(page.getByLabel('Remote selected rows')).toHaveText('1');
  await detailRow.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(details.getByRole('table', { name: 'Nested record' })).toBeVisible();
  await detailRow.getByRole('button', { name: 'Edit row', exact: true }).click();
  const rowEditor = details.getByRole('group', { name: 'Edit row', exact: true });
  await rowEditor.getByRole('textbox', { name: 'Budget' }).fill('999');
  await shared.locator('[data-rv-editable]').dblclick();
  const editor = report.getByRole('textbox', { name: 'Edit Budget' });
  await editor.fill('888');

  // Keep the same row objects and IDs; only change dataset ownership.
  await page.getByRole('button', { name: 'Change dataset', exact: true }).click();
  await expect(selection).not.toBeChecked();
  await expect(page.getByLabel('Selected rows', { exact: true })).toHaveText('0');
  await expect(page.getByLabel('Remote selected rows')).toHaveText('0');
  await expect(rowEditor).toHaveCount(0);
  await expect(editor).toHaveCount(0);
  await expect(details.getByRole('table', { name: 'Nested record' })).toHaveCount(0);
  await expect(shared).toContainText('10');
  await page.getByRole('button', { name: 'Refresh remote dataset' }).click();
  await expect(remote.getByRole('rowheader', { name: 'Shared services' })).toBeVisible();
  await expect(remote.getByRole('checkbox')).not.toBeChecked();
});

test('edits the cell directly on double click or keyboard without an edit button', async ({
  page,
}) => {
  await page.goto('/');
  const report = page.getByRole('table', { name: 'Enterprise report', exact: true });
  const cell = report.getByRole('row', { name: /Shared services/ }).locator('[data-rv-editable]');
  const editor = cell.getByRole('textbox', { name: 'Edit Budget' });
  await expect(report.getByRole('button', { name: 'Edit Budget' })).toHaveCount(0);
  await cell.click();
  await expect(editor).toHaveCount(0);
  await cell.dblclick();
  await expect(editor).toBeFocused();
  await editor.fill('999');
  await editor.press('Escape');
  await expect(cell).toHaveText('10');
  await expect(cell).toBeFocused();
  await cell.press('F2');
  await expect(editor).toBeFocused();
  await editor.fill('15');
  await editor.press('Enter');
  await expect(cell).toHaveText('15');
  await expect(cell).toBeFocused();
  await cell.press('Enter');
  await expect(editor).toHaveValue('15');
  await editor.press('Escape');
  const readOnly = report.getByRole('rowheader', { name: 'Shared services' });
  await readOnly.dblclick();
  await expect(report.getByRole('textbox', { name: 'Edit Budget' })).toHaveCount(0);
});
