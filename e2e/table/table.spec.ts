import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('prerenders and hydrates native table semantics and typed cell content', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const response = await request.get('/');
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain('ngh=');

  const noScript = await browser.newContext({ javaScriptEnabled: false });
  try {
    const server = await noScript.newPage();
    await server.goto(baseURL ?? '/');
    const table = server.getByRole('table', { name: 'Records', exact: true });
    await expect(table.locator(':scope > caption')).toHaveText('Records');
    await expect(table.locator(':scope > thead > tr > th[scope="col"]')).toHaveText([
      '#',
      'Name',
      'Detail',
      'Active',
      'Count',
      'ID',
    ]);
    await expect(table.locator(':scope > tbody > tr > th[scope="row"]')).toHaveText([
      'ALPHA (0)',
      'BETA (1)',
    ]);
    await expect(table.locator(':scope > tbody > tr').first().locator(':scope > td')).toHaveText([
      '1',
      '2',
      'Yes',
      '2.0 / 3',
      '0',
    ]);
    const empty = server.getByRole('table', { name: 'Empty' });
    await expect(empty.getByRole('columnheader')).toHaveCount(5);
    await expect(empty.getByRole('cell', { name: 'No rows' })).toHaveAttribute('colspan', '5');
  } finally {
    await noScript.close();
  }

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.route('**/main-*.js', async (route) => {
    await page.locator('table tbody td').first().waitFor();
    await page.locator('table tr, table th, table td').evaluateAll((nodes) => {
      Reflect.set(window, 'prerenderedTableNodes', new WeakSet(nodes));
    });
    await route.continue();
  });
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Records', exact: true });
  await page.getByRole('button', { name: 'Replace', exact: true }).click();
  await expect(table.getByRole('rowheader')).toHaveText(['BETA! (1)', 'ALPHA! (0)']);
  const nodesWereReused = await table.locator('tr, th, td').evaluateAll((nodes) => {
    const serverNodes: unknown = Reflect.get(window, 'prerenderedTableNodes');
    return serverNodes instanceof WeakSet && nodes.every((node) => serverNodes.has(node));
  });
  expect(nodesWereReused).toBe(true);
  await expect(table.getByRole('rowheader').first().locator('span')).toHaveAttribute(
    'data-position',
    '1:name:0',
  );
  await expect(table.getByRole('cell', { name: '3.0 / 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Replace descriptor' }).click();
  await expect(table.getByRole('columnheader', { name: 'Replacement' })).toBeVisible();
  await expect(table.getByRole('rowheader')).toHaveText(['false', 'true']);
  expect(errors).toEqual([]);
});

test('preserves valid DOM on rejection, isolates instances and supports teardown', async ({
  page,
}) => {
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Records', exact: true });
  const empty = page.getByRole('table', { name: 'Empty' });
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(page.locator('table-consumer > rv-table').getByRole('status')).toHaveText(
    'Duplicate table row ID 0 at index 2.',
  );
  await expect(table.getByRole('rowheader')).toHaveText(['ALPHA (0)', 'BETA (1)']);
  await expect(empty.getByRole('cell', { name: 'No rows', exact: true })).toBeVisible();

  for (let cycle = 0; cycle < 3; cycle++) {
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(table.getByRole('cell', { name: 'No rows', exact: true })).toBeVisible();
    await expect(page.locator('table-consumer > rv-table').getByRole('status')).toHaveCount(0);
    await page.getByRole('button', { name: 'Toggle', exact: true }).click();
    await expect(table).toHaveCount(0);
    await expect(empty).toHaveCount(1);
    await page.getByRole('button', { name: 'Toggle', exact: true }).click();
    await expect(table.getByRole('cell', { name: 'No rows', exact: true })).toBeVisible();
  }
});

test('reports no automated accessibility violations on the native fixture', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page }).include('rv-table').analyze();
  const violations = results.violations.map(({ id, nodes }) => ({
    id,
    nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }));
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
});

test('explicit TS and projected column definitions support translation and conditional columns', async ({
  page,
}) => {
  await page.goto('/');
  const config = page.getByRole('table', { name: 'Configuration columns' });
  const projected = page.getByRole('table', { name: 'Projected columns' });
  await expect(config.getByRole('columnheader', { name: 'Name!' })).toBeVisible();
  await expect(config.getByRole('cell', { name: '2000 EGP', exact: true })).toBeVisible();
  await expect(projected.getByRole('cell', { name: '2000 EGP', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Change column language' }).click();
  await expect(config.getByRole('columnheader', { name: 'المرتب' })).toBeVisible();
  await expect(projected.getByRole('columnheader', { name: 'الاسم' })).toBeVisible();
  await page.getByRole('button', { name: 'Toggle salary permission' }).click();
  await expect(projected.getByRole('columnheader', { name: 'المرتب' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle salary permission' }).click();
  await expect(projected.getByRole('columnheader', { name: 'المرتب' })).toBeVisible();
});

test('keeps rows during external refresh and isolates row and cell pending indicators', async ({
  page,
}) => {
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Configuration columns' });
  await page.getByRole('button', { name: 'Toggle table loading' }).click();
  await expect(table).toHaveAttribute('aria-busy', 'true');
  await expect(table.getByRole('cell', { name: '2000 EGP', exact: true })).toBeVisible();
  await expect(page.getByLabel('Table status')).toHaveText('refreshing');
  await page.getByRole('button', { name: 'Toggle table loading' }).click();
  await page.getByRole('button', { name: 'Toggle cell pending' }).click();
  await expect(table.getByRole('cell', { name: '2000 EGP', exact: true })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  await expect(table.getByRole('cell', { name: '100 EGP', exact: true })).not.toHaveAttribute(
    'aria-busy',
    'true',
  );
  await page.getByRole('button', { name: 'Toggle row deleting' }).click();
  await expect(table.getByRole('row', { name: /Giza/ })).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByLabel('Table visible count')).toHaveText('2');
});

test('removing an editable projected column retires its active editor', async ({ page }) => {
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Projected columns' });
  await table.getByRole('cell', { name: '2000 EGP', exact: true }).dblclick();
  await expect(table.getByRole('textbox', { name: 'Edit Salary' })).toBeVisible();
  await page.getByRole('button', { name: 'Toggle salary permission' }).click();
  await expect(table.getByRole('textbox', { name: 'Edit Salary' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle salary permission' }).click();
  await expect(table.getByRole('cell', { name: '2000 EGP', exact: true })).toBeVisible();
  await expect(table.getByRole('textbox', { name: 'Edit Salary' })).toHaveCount(0);
});
