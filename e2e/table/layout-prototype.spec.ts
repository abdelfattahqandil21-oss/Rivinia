import { expect, test } from '@playwright/test';

test('probes native spacer geometry, variable heights, span associations and focus', async ({
  page,
}) => {
  await page.setContent(`
    <style>
      .outer, .scroller { overflow: auto; block-size: 90px; inline-size: 180px; }
      table { border-collapse: collapse; table-layout: fixed; inline-size: 320px; }
      td, th { padding: 0; block-size: 20px; }
      .pinned { position: sticky; inset-inline-start: 0; }
      .spacer { block-size: 150px; }
      .tall { block-size: 65px; }
    </style>
    <div class="outer">
      <div class="scroller">
        <table>
          <tbody>
            <tr><td class="spacer" colspan="2"></td></tr>
            <tr id="anchor"><th id="group" class="pinned" rowspan="2" scope="row">A</th><td><button>Focus</button></td></tr>
            <tr class="tall"><td headers="group">Long row</td></tr>
            <tr><td class="spacer" colspan="2"></td></tr>
          </tbody>
        </table>
      </div>
      <div style="height:200px"></div>
    </div>
  `);
  await page.getByRole('button', { name: 'Focus' }).focus();
  const result = await page.evaluate(() => {
    const scroller = document.querySelector<HTMLElement>('.scroller');
    const outer = document.querySelector<HTMLElement>('.outer');
    const anchor = document.getElementById('anchor');
    const tall = document.querySelector<HTMLElement>('.tall');
    const header = document.getElementById('group');
    const spacer = document.querySelector<HTMLElement>('.spacer');
    if (!scroller || !outer || !anchor || !tall || !header || !spacer)
      throw new Error('Missing probe nodes');
    scroller.scrollTop = 130;
    scroller.scrollLeft = 80;
    const geometry = {
      spacer: spacer.getBoundingClientRect().height,
      row: anchor.getBoundingClientRect().height,
      tall: tall.getBoundingClientRect().height,
      innerScroll: scroller.scrollTop,
      outerScroll: outer.scrollTop,
      pinOffset: Math.abs(
        header.getBoundingClientRect().left - scroller.getBoundingClientRect().left,
      ),
    };
    anchor.remove();
    return {
      ...geometry,
      missingHeader: document.getElementById('group') === null,
      droppedFocus: document.activeElement === document.body,
    };
  });
  expect(result.spacer).toBe(150);
  expect(result.tall).toBeGreaterThan(result.row);
  expect(result.innerScroll).toBeGreaterThan(0);
  expect(result.outerScroll).toBe(0);
  expect(result.pinOffset).toBeLessThanOrEqual(1);
  expect(result.missingHeader).toBe(true);
  expect(result.droppedFocus).toBe(true);
});

test('virtualizes a fixed-height native table without moving keyboard focus', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const region = page.getByRole('region', { name: 'Virtual records scroll area' });
  const table = region.getByRole('table', { name: 'Virtual records' });
  await expect(table).toHaveAttribute('aria-rowcount', '10001');
  await expect(table.getByRole('rowheader', { name: 'Virtual 0', exact: true })).toBeVisible();
  await expect(table.locator('tbody tr[aria-rowindex]')).toHaveCount(10);
  const row = table.locator('tbody tr[aria-rowindex]').first();
  expect(await row.evaluate((node) => node.getBoundingClientRect().height)).toBe(32);
  await region.focus();
  await region.press('End');
  await expect(
    table.getByRole('rowheader', { name: 'Virtual 9999', exact: true }),
  ).toBeInViewport();
  await expect(region).toBeFocused();
  expect(await table.locator('tbody tr[aria-rowindex]').count()).toBeLessThan(20);
  await region.press('Home');
  await expect(table.getByRole('rowheader', { name: 'Virtual 0', exact: true })).toBeInViewport();
  await region.press('End');
  await expect(
    table.getByRole('rowheader', { name: 'Virtual 9999', exact: true }),
  ).toBeInViewport();
  await page.getByRole('button', { name: 'Replace virtual rows' }).click();
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(table).toHaveAttribute('aria-rowcount', '101');
  await region.focus();
  await region.press('End');
  await expect(table.getByRole('rowheader', { name: 'Virtual 99', exact: true })).toBeInViewport();
  expect(await table.locator('tbody tr[aria-rowindex]').count()).toBeLessThan(20);
  expect(errors).toEqual([]);
});
