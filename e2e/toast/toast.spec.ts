import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('hydrates, queues, dismisses and updates with stable identity', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  const response = await page.goto('/');
  expect(await response?.text()).toContain('ngh=');
  await page.getByRole('button', { name: 'Loading', exact: true }).click();
  const item = page.locator('[data-kind="loading"]');
  await expect(item).toBeVisible();
  const id = await item.getAttribute('data-toast-id');
  await page.getByRole('button', { name: 'Finish loading' }).click();
  await expect(page.locator('[data-kind="success"]')).toHaveAttribute(
    'data-toast-id',
    id ?? 'missing',
  );
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Info', exact: true }).click();
  await expect(page.getByTestId('visible')).toHaveText('4');
  await expect(page.getByTestId('queued')).toHaveText('2');
  await page.getByRole('button', { name: 'Dismiss notification' }).first().click();
  await expect(page.getByTestId('queued')).toHaveText('1');
  await page.getByRole('button', { name: 'Dismiss all' }).click();
  await expect(page.getByTestId('visible')).toHaveText('0');
  await expect(page.getByTestId('queued')).toHaveText('0');
  expect(errors).toEqual([]);
});

test('invokes action once and keeps keyboard focus outside new notifications', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Error with retry' });
  await trigger.focus();
  await trigger.press('Enter');
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('alert')).toContainText('Unable to save');
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByTestId('retries')).toHaveText('1');
  await expect(page.locator('[data-kind="error"]')).toHaveCount(0);
  await expect(page.getByRole('alert')).toBeEmpty();
});

test('keeps timer paused while hovered and focused', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Short timer' }).click();
  const item = page.locator('[data-toast-id]');
  await item.hover();
  await item.getByRole('button').focus();
  await page.mouse.move(1, 1);
  // Deliberate wall-clock interval: longer than the configured 1500 ms duration.
  await page.waitForTimeout(1700);
  await expect(item).toBeVisible();
  await page.getByRole('button', { name: 'Short timer' }).focus();
  await expect(item).toHaveCount(0, { timeout: 5000 });
});

test('native modal retains keyboard and Escape ownership', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open dialog' }).click();
  const dialog = page.getByRole('dialog');
  const notify = dialog.getByRole('button', { name: 'Notify from dialog' });
  await notify.focus();
  await notify.press('Enter');
  await expect(notify).toBeFocused();
  await expect(page.locator('.rv-toast-viewport')).toHaveJSProperty('popover', 'manual');
  await expect(page.locator('.rv-toast-viewport:popover-open')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('native-dialog.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText('Update available', { exact: true })).toBeVisible();
});

test('renders RTL, dark theme, mobile and accessible controls', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Success', exact: true }).click();
  await page.getByRole('button', { name: 'Error with retry' }).click();
  await page.getByRole('button', { name: 'Warning', exact: true }).click();
  await page.getByRole('button', { name: 'Info', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('light.png') });
  await page.getByRole('button', { name: 'Toggle direction' }).dispatchEvent('click');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  const panel = page.locator('.rv-toast-viewport');
  await expect(panel).toBeVisible();
  const rect = await panel.boundingBox();
  expect(rect?.x).toBeGreaterThanOrEqual(0);
  expect((rect?.x ?? 0) + (rect?.width ?? 0)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath('dark-rtl-mobile.png') });
  const result = await new AxeBuilder({ page }).include('.rv-toast-viewport').analyze();
  expect(result.violations).toEqual([]);
});

test('repeats identical announcements by replacing the live-region child, not timer changes', async ({
  page,
}) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Repeat notification' });
  await button.click();
  const region = page.getByRole('status');
  await expect(region).toHaveText('Repeated message');
  const first = await region.locator('span').elementHandle();
  await page.locator('.rv-toast').hover();
  expect(await first.evaluate((node) => node.isConnected)).toBe(true);
  await button.click();
  await expect(region).toHaveText('Repeated message');
  await expect.poll(() => first.evaluate((node) => node.isConnected)).toBe(false);
  await first.dispose();
  await expect(page.locator('.rv-toast')).toHaveCount(1);
});

test('stack expansion is keyboard accessible and appearance is consumer overridable', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle stack' }).click();
  await page.getByRole('button', { name: 'Success', exact: true }).click();
  await page.getByRole('button', { name: 'Info', exact: true }).click();
  await expect(page.locator('.toast-slot:not([inert]) .rv-toast:visible')).toHaveCount(1);
  const expand = page.getByRole('button', { name: 'Show all notifications' });
  await expand.focus();
  await expand.press('Enter');
  await expect(page.locator('.rv-toast:visible')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Collapse notifications' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await page.getByRole('button', { name: 'solid', exact: true }).click();
  await expect(page.locator('.rv-toast[data-appearance="solid"]')).toHaveCount(2);
  await page.addStyleTag({ content: 'rv-toast-viewport .rv-toast { background: rgb(1, 2, 3); }' });
  await expect(page.locator('.rv-toast').first()).toHaveCSS('background-color', 'rgb(1, 2, 3)');
});

test('promise completes, dismiss restores prior focus and final popover closes', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Promise notification' }).click();
  await expect(page.getByText('Promise completed', { exact: true }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss all' }).click();
  await expect(page.locator('.rv-toast')).toHaveCount(0);
  const trigger = page.getByRole('button', { name: 'Success', exact: true });
  await trigger.focus();
  await trigger.press('Enter');
  const close = page.getByRole('button', { name: 'Dismiss notification' });
  await close.focus();
  await close.press('Enter');
  await expect(trigger).toBeFocused();
  await expect(page.locator('.rv-toast-viewport:popover-open')).toHaveCount(0);
});

test('without default theme the viewport still displays and dismisses notifications', async ({
  page,
}) => {
  await page.goto('/bare/index.html');
  await page.getByRole('button', { name: 'Success', exact: true }).click();
  await expect(page.locator('.rv-toast')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(page.locator('.rv-toast')).toHaveCount(0);
});

test('reduced motion removes presentation animation without retaining dismissed cards', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Success', exact: true }).click();
  const card = page.locator('.rv-toast');
  await expect(card).toHaveCSS('animation-name', 'none');
  await card.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('.rv-toast-viewport:popover-open')).toHaveCount(0);
});

test('real deck preserves identities, direction, focus and expansion', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle stack' }).click();
  for (const name of ['Success', 'Info', 'Error with retry']) {
    await page.getByRole('button', { name, exact: true }).click();
  }
  const panel = page.locator('.rv-toast-viewport');
  const deck = panel.locator('.toast-deck');
  const front = deck.locator('.toast-slot:not([inert]) .rv-toast');
  const backs = deck.locator('.back-card .rv-toast');
  await expect(backs).toHaveCount(2);
  await expect(backs.first()).toBeVisible();
  await expect(deck.locator('.back-card[inert][aria-hidden="true"]')).toHaveCount(2);
  await expect(front).toHaveAttribute('data-kind', 'error');
  const ids = await deck
    .locator('[data-toast-id]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-toast-id')).sort());
  for (const position of ['bottom-end', 'top-end'] as const) {
    await page.getByRole('button', { name: position, exact: true }).dispatchEvent('click');
    await expect(panel).toHaveAttribute('data-position', position);
    await expect
      .poll(async () => {
        const back = await backs.first().boundingBox();
        const card = await front.boundingBox();
        if (!back || !card) return false;
        return position === 'top-end' ? back.y > card.y + 2 : back.y < card.y - 2;
      })
      .toBe(true);
  }
  const toggle = panel.getByRole('button', { name: 'Show all notifications' });
  await expect(toggle.locator('.stack-count')).toHaveText('3');
  await toggle.focus();
  await toggle.press('Enter');
  await expect(deck.locator('.toast-slot[inert]')).toHaveCount(0);
  await expect(deck.locator('.rv-toast:visible')).toHaveCount(3);
  expect(
    await deck
      .locator('[data-toast-id]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-toast-id')).sort()),
  ).toEqual(ids);
  await panel.getByRole('button', { name: 'Collapse notifications' }).press('Enter');
  await expect(deck.locator('.back-card')).toHaveCount(2);
  await front.hover();
  await expect(deck.locator('.back-card')).toHaveCount(0);
  await page.mouse.move(1, 1);
  await expect(deck.locator('.back-card')).toHaveCount(2);
  await page.getByRole('button', { name: 'Dismiss all' }).click();
  await expect(panel.locator('.rv-toast')).toHaveCount(0);
});

test('entry vector follows all logical positions and the viewport fits mobile', async ({
  page,
}) => {
  await page.goto('/');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Success', exact: true }).click();
  const panel = page.locator('.rv-toast-viewport');
  const vector = () =>
    panel.evaluate((node) => {
      const style = getComputedStyle(node);
      return [
        style.getPropertyValue('--motion-x').trim(),
        style.getPropertyValue('--motion-y').trim(),
      ];
    });
  for (const position of [
    'top-start',
    'top-center',
    'top-end',
    'bottom-start',
    'bottom-center',
    'bottom-end',
  ] as const) {
    await page.getByRole('button', { name: position, exact: true }).dispatchEvent('click');
    await expect(panel).toHaveAttribute('data-position', position);
    const ltr = await vector();
    await page.getByRole('button', { name: 'Toggle direction' }).dispatchEvent('click');
    const rtl = await vector();
    if (position.endsWith('center')) expect(rtl).toEqual(ltr);
    else expect(rtl[0]).not.toBe(ltr[0]);
    await page.getByRole('button', { name: 'Toggle direction' }).dispatchEvent('click');
    const rect = await panel.boundingBox();
    expect(rect?.x).toBeGreaterThanOrEqual(0);
    expect((rect?.x ?? 0) + (rect?.width ?? 0)).toBeLessThanOrEqual(390);
  }
});

test('touch swipe dismisses toward the logical edge without changing the manager contract', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Success', exact: true }).click();
  const card = page.locator('.rv-toast');
  await card.dispatchEvent('pointerdown', {
    pointerType: 'touch',
    isPrimary: true,
    pointerId: 1,
    clientX: 100,
    clientY: 100,
  });
  await card.dispatchEvent('pointerup', {
    pointerType: 'touch',
    isPrimary: true,
    pointerId: 1,
    clientX: 185,
    clientY: 102,
  });
  await expect(card).toHaveCount(0);
});

test('per-notification content preserves library close and progress controls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Custom body notification' }).click();
  const card = page.locator('.rv-toast');
  await expect(card.getByText('Custom body')).toBeVisible();
  await expect(card.locator('.icon')).toBeVisible();
  await expect(card.locator('.track')).toBeVisible();
  await card.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(card).toHaveCount(0);
});

test('releases retired notification cards across 100 create and dismiss cycles', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Detached-node collection uses Chromium CDP.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => Reflect.set(window, '__rvToastRetired', [] as WeakRef<Element>[]));
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  };
  const before = await heap();
  const notify = page.getByRole('button', { name: 'Info', exact: true });
  for (let cycle = 0; cycle < 100; cycle++) {
    await notify.click();
    const card = page.locator('[data-toast-id]').first();
    await expect(card).toBeVisible();
    await card.evaluate((node) => {
      const refs: unknown = Reflect.get(window, '__rvToastRetired');
      if (!Array.isArray(refs)) throw new Error('Missing Toast retention probe');
      refs.push(new WeakRef(node));
    });
    await card.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(card).toHaveCount(0);
  }
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            resolve();
          }),
        ),
      ),
  );
  const after = await heap();
  const retained = await page.evaluate(() => {
    const refs: unknown = Reflect.get(window, '__rvToastRetired');
    if (!Array.isArray(refs)) throw new Error('Missing Toast retention probe');
    return refs
      .filter((item): item is WeakRef<Element> => item instanceof WeakRef)
      .map((item) => item.deref())
      .filter((item) => item !== undefined).length;
  });
  process.stdout.write(
    JSON.stringify({
      kind: 'toast-retained-dom',
      cycles: 100,
      retained,
      heapDeltaBytes: after - before,
    }) + '\n',
  );
  expect(retained).toBe(0);
  await cdp.detach();
});
