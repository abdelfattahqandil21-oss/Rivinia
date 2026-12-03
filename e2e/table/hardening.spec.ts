import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('matrix captures five appearances across three viewports and themes', async ({
  page,
}, info) => {
  await page.goto('/');
  const report = page.getByRole('table', { name: 'Enterprise report', exact: true });
  const host = report.locator('xpath=ancestor::rv-table[1]');
  const variant = page.getByLabel('Report appearance');
  const scenarios = [
    { name: 'narrow-rtl-dark', width: 390, dir: 'rtl', colorScheme: 'dark' },
    { name: 'medium-ltr-light', width: 768, dir: 'ltr', colorScheme: 'light' },
    { name: 'wide-rtl-forced', width: 1280, dir: 'rtl', colorScheme: 'light' },
  ] as const;
  for (const { name, width, dir, colorScheme } of scenarios) {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({
      colorScheme,
      forcedColors: name.endsWith('forced') ? 'active' : 'none',
      reducedMotion: 'reduce',
    });
    await page.evaluate(
      ({ dir, colorScheme }) => {
        document.documentElement.dir = dir;
        document.documentElement.style.colorScheme = colorScheme;
        document.body.style.background = 'Canvas';
        document.body.style.color = 'CanvasText';
      },
      { dir, colorScheme },
    );
    for (const appearance of ['outline', 'filled', 'underline', 'plain', 'grid']) {
      await variant.selectOption(appearance);
      await expect(host).toHaveAttribute('data-rv-appearance', appearance);
      await expect(report).toHaveCSS('direction', dir);
      await expect(report.locator('tbody tr').first()).toHaveCSS('transition-duration', '0s');
      await expect(report.getByRole('cell', { name: 'Operations', exact: true })).toHaveAttribute(
        'rowspan',
        '2',
      );
      await host.screenshot({
        path: info.outputPath(`${name}-${appearance}.png`),
        animations: 'disabled',
      });
    }
    const accessibility = await new AxeBuilder({ page }).include('table-enterprise').analyze();
    const violations = accessibility.violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    }));
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 850 });
  const geometry = await host.evaluate((node) => {
    const table = node.querySelector('table');
    const head = table?.tHead;
    if (!table || !head) throw new Error('Missing sticky header');
    table.style.minInlineSize = '900px';
    node.style.maxBlockSize = '160px';
    const bottom = node.scrollHeight - node.clientHeight;
    node.scrollTop = Math.min(50, bottom);
    const viewportTop = node.getBoundingClientRect().top;
    const headerTop = head.getBoundingClientRect().top;
    return {
      overflow: node.scrollWidth > node.clientWidth,
      scrollTop: node.scrollTop,
      viewportTop,
      headerTop,
    };
  });
  expect(geometry.overflow).toBe(true);
  expect(geometry.scrollTop).toBeGreaterThan(0);
  expect(geometry.headerTop).toBeGreaterThanOrEqual(geometry.viewportTop - 1);
});

test('repeats nested cell and row editing with validation, cancel and teardown', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const parent = page.getByRole('table', { name: 'Contract details', exact: true });
  const nested = parent.getByRole('table', { name: 'Nested record', exact: true });
  const owner = parent.getByRole('row', { name: /Shared services/ }).first();
  for (let index = 0; index < 25; index++) {
    await owner.getByRole('button', { name: 'Details', exact: true }).click();
    await nested.locator('[data-rv-editable]').dblclick();
    const editor = nested.getByRole('textbox', { name: 'Edit Budget' });
    await expect(editor).toBeFocused();
    await editor.fill('invalid');
    await editor.press('Enter');
    await expect(editor).toHaveAttribute('aria-invalid', 'true');
    await editor.press('Escape');
    await expect(editor).toHaveCount(0);
    await owner.getByRole('button', { name: 'Details', exact: true }).click();
    await expect(nested).toHaveCount(0);

    await owner.getByRole('button', { name: 'Edit row', exact: true }).click();
    const rowEditor = parent.getByRole('group', { name: 'Edit row', exact: true });
    await expect(rowEditor.getByRole('textbox', { name: 'Budget' })).toBeFocused();
    if (index % 2 === 0) {
      await rowEditor.getByRole('textbox', { name: 'Budget' }).fill(String(10 + index));
      await rowEditor.getByRole('button', { name: 'Save row', exact: true }).click();
    } else {
      await rowEditor.getByRole('button', { name: 'Cancel row edit', exact: true }).click();
    }
    await expect(rowEditor).toHaveCount(0);
  }
  await expect(parent.getByRole('row', { name: /Shared services/ }).first()).toContainText('34');
});
