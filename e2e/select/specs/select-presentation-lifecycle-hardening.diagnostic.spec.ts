import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('VIS-H01: floating presentation across viewport and direction changes', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('/floating-diagnostic');
  await page.addStyleTag({ path: 'projects/theme/theme.css' });
  await page.addStyleTag({ content: 'rv-select { --rv-select-selected-bg: initial; }' });
  const field = page.getByRole('combobox', { name: 'City', exact: true });
  const host = page.locator('rv-select').filter({ has: field });
  const panel = page.getByRole('listbox', { name: 'City', exact: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await field.click();
  const colors = new Map<string, string>();
  for (const [width, height] of [
    [320, 640],
    [768, 820],
    [1440, 960],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const direction of ['ltr', 'rtl']) {
      await page.locator('html').evaluate((root, value) => {
        root.setAttribute('dir', value);
      }, direction);
      for (const theme of ['light', 'dark']) {
        await host.evaluate((node, value) => {
          node.setAttribute('data-rv-theme', value);
        }, theme);
        await expect(field).toHaveAttribute('aria-expanded', 'true');
        await expect(panel).toBeInViewport({ ratio: 0.99 });
        await expect(field).toBeInViewport();
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
          )
          .toBeLessThanOrEqual(1);
        const row = panel.getByRole('option', { name: 'Giza' });
        colors.set(theme, await row.evaluate((node) => getComputedStyle(node).backgroundColor));
        const name = `floating-${String(width)}-${direction}-${theme}`;
        const path = testInfo.outputPath(`${name}.png`);
        await page.screenshot({ path, animations: 'disabled' });
        await testInfo.attach(name, { path, contentType: 'image/png' });
      }
    }
  }
  expect(colors.get('light')).not.toBe(colors.get('dark'));
  await field.press('Escape');
  await expect(field).toBeFocused();
});

test('VIS-H02: editable combobox keyboard and scoped accessibility in narrow RTL', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 740 });
  if (process.env['RIVINIA_CONTRAST_REDUCED'] === '1') {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
  await page.goto('/combobox-diagnostic');
  await page.locator('html').evaluate((root) => {
    root.setAttribute('dir', 'rtl');
  });
  const field = page.getByRole('combobox', { name: 'Editable city' });
  await field.click();
  await field.fill('Cairo');
  const option = page.getByRole('option', { name: 'Cairo' });
  await expect(option).toBeVisible();
  await expect(field).toHaveAttribute(
    'aria-activedescendant',
    (await option.getAttribute('id')) ?? '',
  );
  // VIS-H02 contrast: record the transition and audit the settled panel.
  const popup = page.locator('rv-combobox .rv-select-panel:popover-open');
  const readColors = () =>
    option.evaluate((node) => {
      const chain = [];
      let current: Element | null = node.querySelector('span') ?? node;
      while (current) {
        const style = getComputedStyle(current);
        chain.push({
          tag: current.tagName,
          className: current.getAttribute('class'),
          color: style.color,
          background: style.backgroundColor,
          opacity: style.opacity,
          animationName: style.animationName,
          animationDuration: style.animationDuration,
          colorScheme: style.colorScheme,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
        });
        current = current.parentElement;
      }
      return chain;
    });
  const before = await readColors();
  await expect(popup).toHaveCount(1);
  await expect(popup).toHaveCSS('opacity', '1');
  await expect
    .poll(() =>
      popup.evaluate(
        (node) =>
          node
            .getAnimations()
            .filter((animation) => animation.playState === 'running' || animation.pending).length,
      ),
    )
    .toBe(0);
  const settled = await readColors();
  await testInfo.attach('contrast-computed-styles.json', {
    body: JSON.stringify({ before, settled }, null, 2),
    contentType: 'application/json',
  });
  await testInfo.attach('contrast-settled.png', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  const results = await new AxeBuilder({ page })
    .include('[data-testid="combobox-fixture"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  await testInfo.attach('axe-combobox.json', {
    body: JSON.stringify(results.violations, null, 2),
    contentType: 'application/json',
  });
  expect(
    results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
  ).toEqual([]);
  await field.press('Enter');
  await expect(page.getByTestId('combobox-value')).toHaveText('cairo');
  await expect(field).toHaveValue('Cairo');
});

test('PERF-H01: virtual navigation remains bounded with a mounted active option', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/select-review');
  const section = page.getByTestId('virtual-review');
  const field = section.getByRole('combobox');
  await field.click();
  const panel = section.getByRole('listbox');
  for (let index = 0; index < 60; index++) await field.press('ArrowDown');
  const active = section.getByRole('option', { name: 'Option 61', exact: true });
  await expect(active).toBeInViewport();
  await expect(active).toHaveAttribute('aria-setsize', '1000');
  await expect(active).toHaveAttribute('aria-posinset', '61');
  await expect(field).toHaveAttribute(
    'aria-activedescendant',
    (await active.getAttribute('id')) ?? '',
  );
  expect(await panel.getByRole('option').count()).toBeLessThan(24);
  await field.press('Enter');
  await expect(field).toHaveValue('Option 61');
});

test('LIFE-H02: active floating controls retire during same-document route destruction', async ({
  page,
  browserName,
}, testInfo) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/listbox');
  const initialTimeOrigin = await page.evaluate(() => performance.timeOrigin);
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : undefined;
  const samples: {
    label: string;
    usedBytes: number;
    nodes: number;
    documents: number;
    listeners: number;
  }[] = [];
  const sample = async (label: string): Promise<void> => {
    if (!cdp) return;
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    const dom = await cdp.send('Memory.getDOMCounters');
    samples.push({
      label,
      usedBytes: heap.usedSize,
      nodes: dom.nodes,
      documents: dom.documents,
      listeners: dom.jsEventListeners,
    });
  };
  const cycle = async (index: number): Promise<void> => {
    const isSelect = index % 2 === 0;
    const path = isSelect ? '/floating-diagnostic' : '/combobox-diagnostic';
    const name = isSelect ? 'City' : 'Editable city';
    await page.locator(`nav a[href="${path}"]`).evaluate((node) => {
      (node as HTMLElement).click();
    });
    const field = page.getByRole('combobox', { name, exact: true });
    await field.click();
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('listbox', { name, exact: true })).toBeVisible();
    // Programmatic RouterLink activation avoids an outside pointer dismissal before destruction.
    await page.locator('nav a[href="/listbox"]').evaluate((node) => {
      (node as HTMLElement).click();
    });
    await expect(page.getByRole('listbox', { name: 'Single city' })).toBeVisible();
    await expect(page.locator('rv-select, rv-combobox')).toHaveCount(0);
    await expect(page.locator(':popover-open')).toHaveCount(0);
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(initialTimeOrigin);
  };
  try {
    for (let index = 0; index < 6; index++) await cycle(index);
    await sample('warm-baseline');
    for (let index = 0; index < 30; index++) {
      await cycle(index);
      if ((index + 1) % 10 === 0) await sample(`cycle-${String(index + 1)}`);
    }
    expect(errors).toEqual([]);
    const first = samples[0];
    const last = samples.at(-1);
    // Screening thresholds, not a proof of leak freedom. Angular/router caches can contribute.
    const review =
      first !== undefined &&
      last !== undefined &&
      (last.nodes - first.nodes > 100 ||
        last.listeners - first.listeners > 20 ||
        last.documents > first.documents ||
        last.usedBytes - first.usedBytes > Math.max(1_048_576, first.usedBytes * 0.25));
    const result = { browserName, measuredCycles: 30, warmupCycles: 6, samples, review, errors };
    await testInfo.attach('route-lifecycle.json', {
      body: JSON.stringify(result, null, 2),
      contentType: 'application/json',
    });
    process.stdout.write(`SELECT_LIFECYCLE ${JSON.stringify(result)}\n`);
    expect(review, 'Chromium post-GC screening requires review if thresholds are exceeded').toBe(
      false,
    );
  } finally {
    await cdp?.detach();
  }
});
