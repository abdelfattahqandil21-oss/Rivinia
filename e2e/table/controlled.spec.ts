import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test('controlled pagination emits once and animates only accepted rows', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Controlled records' });
  const host = table.locator('xpath=ancestor::rv-table[1]');
  const pager = page.getByRole('navigation', { name: 'Controlled records pagination' });
  await expect(table.getByRole('rowheader')).toHaveText(['Record 1', 'Record 2']);
  await expect(host).not.toHaveAttribute('data-rv-page-motion', /.+/);
  await pager.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByLabel('Controlled requests')).toHaveText('1');
  await expect(page.getByLabel('Controlled requested page')).toHaveText('1');
  await expect(table.getByRole('rowheader')).toHaveText(['Record 1', 'Record 2']);
  await expect(table).toHaveAttribute('aria-busy', 'true');
  await expect(host).not.toHaveAttribute('data-rv-page-motion', /.+/);
  await page.getByRole('button', { name: 'Accept controlled page' }).click();
  await expect(table.getByRole('rowheader')).toHaveText(['Record 3', 'Record 4']);
  await expect(host).toHaveAttribute('data-rv-page-motion', /^next-/);
  await expect(table.locator('tbody')).toHaveCSS('animation-name', /rv-table-page-enter-/);
  await expect(pager.getByRole('button', { name: 'Page 2' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });
  await pager.getByRole('button', { name: 'Previous page' }).click();
  await page.getByRole('button', { name: 'Accept controlled page' }).click();
  await expect(host).toHaveAttribute('data-rv-page-motion', /^previous-/);
  await expect(table.locator('tbody')).toHaveCSS('--_rv-table-page-offset', '6px');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(table.locator('tbody')).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: 'Toggle page motion' }).click();
  await expect(host).not.toHaveAttribute('data-rv-page-motion', /.+/);
  await table.getByRole('button', { name: 'Name' }).click();
  await expect(page.getByLabel('Controlled requests')).toHaveText('3');
  await page.getByRole('button', { name: 'Accept controlled page' }).click();
  await expect(table.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await table.getByRole('button', { name: 'Name' }).click();
  await page.getByRole('button', { name: 'Accept controlled page' }).click();
  await expect(table.getByRole('rowheader')).toHaveText(['Record 6', 'Record 5']);
});

test('placeholder refresh is optional and theme cascade is consumer-owned', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Controlled records' });
  const host = table.locator('xpath=ancestor::rv-table[1]');
  await page.getByRole('button', { name: 'Toggle initial loading' }).click();
  const initial = page.getByRole('table', { name: 'Initial placeholders' });
  await expect(initial.locator('tbody tr')).toHaveCount(20);
  await expect(initial.locator('tbody .rv-table-loading-skeleton')).toHaveCount(40);
  await page.getByRole('button', { name: 'Toggle initial loading' }).click();
  await page.getByRole('button', { name: 'Toggle refresh placeholders' }).click();
  await page.getByRole('button', { name: 'Start controlled loading' }).click();
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await expect(table.locator('tbody .rv-table-loading-skeleton')).toHaveCount(6);
  await expect(table).toHaveAttribute('aria-busy', 'true');
  await page.getByRole('button', { name: 'Accept controlled page' }).click();
  await expect(table.locator('.rv-table-loading-skeleton')).toHaveCount(0);
  await expect(table.getByRole('rowheader')).toHaveCount(2);
  // Real Rivinia theme plus the generated Bootstrap adapter, with representative framework tokens.
  await page.addStyleTag({ content: readFileSync('projects/theme/theme.css', 'utf8') });
  await page.addStyleTag({ content: readFileSync('projects/theme/bootstrap-mapping.css', 'utf8') });
  await host.evaluate((node) => {
    node.setAttribute('data-rv-adapter', 'bootstrap');
    node.setAttribute('data-bs-theme', 'light');
    if (!(node instanceof HTMLElement)) throw new Error('Missing table host');
    node.style.setProperty('--bs-body-bg', '#e0e7ff');
  });
  await expect(table).toHaveCSS('background-color', 'rgb(224, 231, 255)');
  await page.addStyleTag({
    content: `@layer app { table[data-rv-table-part] { background: rgb(12, 34, 56); } }`,
  });
  await expect(table).toHaveCSS('background-color', 'rgb(12, 34, 56)');
  await page.addStyleTag({
    content: `table-controlled rv-table { --rv-table-control-bg: rgb(1, 2, 3); } table-controlled .rv-table-page-button { background: rgb(10, 20, 30); }`,
  });
  await expect(host.locator('.rv-table-page-button').last()).toHaveCSS(
    'background-color',
    'rgb(10, 20, 30)',
  );
  await expect(host.locator('.consumer-owned')).not.toHaveCSS('background-color', 'rgb(1, 2, 3)');
});

test('without theme import the native table and controlled paging still work', async ({ page }) => {
  await page.goto('/bare/index.html?client=1');
  const table = page.getByRole('table', { name: 'Controlled records' });
  await expect(table).toHaveCSS('border-collapse', 'separate');
  await page
    .getByRole('navigation', { name: 'Controlled records pagination' })
    .getByRole('button', { name: 'Next page' })
    .click();
  await page.getByRole('button', { name: 'Accept controlled page' }).click();
  await expect(table.getByRole('rowheader')).toHaveText(['Record 3', 'Record 4']);
  await expect(table.locator('tbody')).toHaveCSS('animation-name', 'none');
});

test('local pagination animates without creating loading placeholders', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Enterprise report', exact: true });
  const host = table.locator('xpath=ancestor::rv-table[1]');
  const pager = page.getByRole('navigation', { name: 'Enterprise report pagination' });
  await pager.getByRole('button', { name: 'Next page' }).click();
  await expect(host).toHaveAttribute('data-rv-page-motion', /^next-/);
  await expect(table.locator('tbody .rv-table-loading-skeleton')).toHaveCount(0);
  await expect(table).not.toHaveAttribute('aria-busy', 'true');
  await pager.getByRole('button', { name: 'Previous page' }).click();
  await expect(host).toHaveAttribute('data-rv-page-motion', /^previous-/);
});

test('search icon lane and page reveal preserve scroll geometry in both directions', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const report = page.getByRole('table', { name: 'Enterprise report', exact: true });
  const searchHost = report.locator('xpath=ancestor::rv-table[1]');
  const search = searchHost.locator('.rv-table-search input');
  const table = page.getByRole('table', { name: 'Controlled records' });
  const host = table.locator('xpath=ancestor::rv-table[1]');
  const pager = page.getByRole('navigation', { name: 'Controlled records pagination' });
  await host.evaluate((node) => {
    if (!(node instanceof HTMLElement)) throw new Error('Missing table host');
    node.style.setProperty('--rv-table-page-motion-duration', '3s');
  });
  for (const direction of ['ltr', 'rtl']) {
    await searchHost.evaluate((node, dir) => {
      node.setAttribute('dir', dir);
    }, direction);
    await host.evaluate((node, dir) => {
      node.setAttribute('dir', dir);
    }, direction);
    const reserved = await search.evaluate((node) => {
      const icon = node.parentElement?.querySelector('svg');
      if (!icon) throw new Error('Missing search icon');
      const style = getComputedStyle(icon);
      return (
        Number.parseFloat(getComputedStyle(node).paddingInlineStart) -
        Number.parseFloat(style.insetInlineStart) -
        icon.getBoundingClientRect().width
      );
    });
    expect(reserved).toBeGreaterThanOrEqual(7);
    const before = await host.evaluate((node) => node.scrollWidth - node.clientWidth);
    await pager
      .getByRole('button', { name: direction === 'ltr' ? 'Next page' : 'Previous page' })
      .click();
    await page.getByRole('button', { name: 'Accept controlled page' }).click();
    await expect(host).toHaveAttribute(
      'data-rv-page-motion',
      direction === 'ltr' ? /^next-/ : /^previous-/,
    );
    await expect(table.locator('tbody')).toHaveCSS('translate', 'none');
    await expect(table.locator('tbody')).toHaveCSS('clip-path', /^inset/);
    expect(await host.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(
      before + 1,
    );
  }
  // Genuine wide content remains scrollable; we did not hide the scrollbar globally.
  await table.evaluate((node) => {
    if (!(node instanceof HTMLElement)) throw new Error('Missing native table');
    node.style.minWidth = '3000px';
  });
  expect(await host.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeGreaterThan(0);
});

test('refresh placeholders reuse flat-row geometry and separate stripe from hover', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Controlled records' });
  const host = table.locator('xpath=ancestor::rv-table[1]');
  await expect(table.getByRole('rowheader')).toHaveCount(2);
  const real = table.locator('tbody tr[data-rv-row]').first();
  const height = await real.evaluate((node) => node.getBoundingClientRect().height);
  await host.evaluate((node) => {
    if (!(node instanceof HTMLElement)) throw new Error('Missing table host');
    node.style.setProperty('--rv-table-row-stripe-bg', 'rgb(220, 230, 240)');
    node.style.setProperty('--rv-table-row-hover-bg', 'rgb(190, 200, 210)');
  });
  const second = table.locator('tbody tr[data-rv-row]').nth(1);
  await page.getByRole('button', { name: 'Toggle refresh placeholders' }).hover();
  await expect(second).toHaveCSS('background-color', 'rgb(220, 230, 240)');
  await second.hover();
  await expect(second).toHaveCSS('background-color', 'rgb(190, 200, 210)');
  await page.getByRole('button', { name: 'Toggle refresh placeholders' }).click();
  await page.getByRole('button', { name: 'Start controlled loading' }).click();
  const skeleton = table.locator('tbody tr[data-rv-skeleton-row]');
  await expect(skeleton).toHaveCount(3);
  const measured = await skeleton.first().evaluate((node) => ({
    height: Number.parseFloat(node.style.getPropertyValue('--_rv-table-skeleton-measured-height')),
    widths: Array.from(node.querySelectorAll('td'), (cell) =>
      Number.parseFloat(cell.style.getPropertyValue('--_rv-table-skeleton-measured-width')),
    ),
  }));
  expect(Math.abs(measured.height - height)).toBeLessThan(1);
  expect(measured.widths.reduce((sum, width) => sum + width, 0)).toBeCloseTo(100, 4);
  await skeleton.nth(1).hover();
  await expect(skeleton.nth(1)).toHaveCSS('background-color', 'rgb(220, 230, 240)');
});
