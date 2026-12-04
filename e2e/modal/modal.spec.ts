import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('hydrates, confirms typed results and restores focus and scroll', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  const response = await page.goto('/');
  expect(await response?.text()).toContain('ngh=');
  const trigger = page.getByRole('button', { name: 'Open editor', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Edit project' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('overflow-x', 'hidden');
  await dialog.getByRole('textbox', { name: 'Project name' }).fill('New project');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('result')).toHaveText('New project');
  await expect(trigger).toBeFocused();
  expect(await page.locator('body').evaluate((element) => element.style.overflowX)).toBe('');
  expect(errors).toEqual([]);
});

test('nested confirmation denies and later permits parent dismissal', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open guarded editor' });
  await trigger.click();
  const parent = page.locator('dialog[data-modal-id]').filter({ hasText: 'Edit project' });
  await expect(parent).toBeVisible();
  await page.keyboard.press('Escape');
  const child = page.getByRole('dialog', { name: 'Confirm discard' });
  await expect(child).toBeVisible();
  await child.getByRole('button', { name: 'Keep editing' }).click();
  await expect(child).toHaveCount(0);
  await expect(parent).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(child).toBeVisible();
  await child.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.locator('dialog[data-modal-id]')).toHaveCount(0);
  await expect(page.getByTestId('result')).toHaveText('dismissed');
  await expect(trigger).toBeFocused();
});

test('native focus and Escape remain modal-owned with Toast visible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open editor', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit project' });
  await dialog.getByRole('button', { name: 'Notify', exact: true }).click();
  await expect(page.locator('[data-kind="info"]')).toBeVisible();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(
        () =>
          Boolean(document.activeElement?.closest('dialog')) ||
          document.activeElement === document.body,
      ),
    ).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-kind="info"]')).toBeVisible();
});

test('static dismissal and consumer-owned disclosure actions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open static dialog' }).click();
  const staticDialog = page.getByRole('dialog', { name: 'Static dialog' });
  await page.keyboard.press('Escape');
  await expect(staticDialog).toBeVisible();
  await staticDialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(staticDialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Open actions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Report actions' });
  await dialog.getByText('More actions', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Export report' }).click();
  await expect(page.getByTestId('actions')).toHaveText('1');
  await dialog.getByText('More actions', { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('details')).toHaveJSProperty('open', false);
});

test('mobile RTL dark and automated accessibility', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle direction' }).click();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('button', { name: 'Open editor', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit project' });
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box?.width ?? Infinity).toBeLessThan(390);
  // Visibility does not imply opacity: 1 during the native dialog entrance fade.
  // Audit the settled interactive surface, keeping the actual motion enabled.
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect
    .poll(() =>
      dialog.evaluate((element) =>
        element
          .getAnimations()
          .every(
            (animation) => animation.playState === 'finished' || animation.playState === 'idle',
          ),
      ),
    )
    .toBe(true);
  expect((await new AxeBuilder({ page }).include('dialog').analyze()).violations).toEqual([]);
  await page.screenshot({ path: test.info().outputPath('modal-mobile-rtl-dark.png') });
});

test('declarative composition uses arbitrary templates without service calls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open declarative' }).click();
  const dialog = page.getByRole('dialog', { name: 'Declarative dialog' });
  await expect(dialog.getByRole('heading', { name: 'Custom header' })).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Draft' })).toHaveValue('original');
  await dialog.getByRole('button', { name: 'Custom cancel' }).click();
  await expect(dialog).toHaveCount(0);
});

test('lazy enterprise body, native select ownership, scoped interactive toast and fixed footer', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open enterprise' }).click();
  const dialog = page.getByRole('dialog', { name: 'Enterprise registration' });
  await expect(dialog.getByRole('status').filter({ hasText: 'Loading' })).toBeVisible();
  const company = dialog.getByRole('textbox', { name: 'Company name' });
  await expect(company).toBeVisible();
  await company.fill('Edited transport');
  const select = dialog.locator('rv-select button[aria-haspopup="listbox"]');
  await select.click();
  await expect(dialog.locator('[popover]:popover-open')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog.locator('[popover]:popover-open')).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Maximize dialog' }).click();
  await expect(dialog).toHaveAttribute('data-maximized', '');
  await expect(company).toHaveValue('Edited transport');
  await dialog.getByRole('button', { name: 'Restore dialog' }).click();
  const body = dialog.locator('.rv-modal-body');
  await expect.poll(() => body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await body.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(dialog.getByRole('button', { name: 'Send registration' })).toBeInViewport();
  await expect(dialog.getByRole('heading', { name: 'Enterprise registration' })).toBeInViewport();
  await dialog.getByRole('button', { name: 'Interactive notification' }).click();
  await dialog.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(dialog.getByTestId('retry-count')).toHaveText('1');
  await dialog.getByRole('button', { name: 'Send registration' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('result')).toHaveText('enterprise-saved');
});

test('late import after closing does not reopen and failed imports are dismissible', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open enterprise' }).click();
  const dialog = page.getByRole('dialog', { name: 'Enterprise registration' });
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(dialog).toHaveCount(0);
  await page.waitForTimeout(1500);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open failed import' }).click();
  await expect(
    page
      .getByRole('dialog', { name: 'Failed import' })
      .getByRole('alert')
      .filter({ hasText: 'Unable to load content.' }),
  ).toContainText('Unable to load content');
  await page
    .getByRole('dialog', { name: 'Failed import' })
    .getByRole('button', { name: 'Close dialog' })
    .click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('bare native layout remains operable without appearance CSS', async ({ page }) => {
  await page.goto('/bare/index.html');
  await page.getByRole('button', { name: 'Open editor', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Edit project' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('repeated reduced-motion lifecycle leaves no connected dialogs or scroll lock', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const samples: number[] = [];
  const start = page.getByRole('button', { name: 'Open editor', exact: true });
  for (let i = 0; i < 30; i++) {
    const t = performance.now();
    await start.click();
    await expect(page.getByRole('dialog', { name: 'Edit project' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog')).toHaveCount(0);
    samples.push(performance.now() - t);
  }
  expect(await page.locator('body').evaluate((el) => el.style.overflowX)).toBe('');
  samples.sort((a, b) => a - b);
  process.stdout.write(
    JSON.stringify({
      kind: 'modal-playwright-roundtrip-ms',
      samples: samples.length,
      median: samples[Math.floor(samples.length / 2)],
      p95: samples[Math.ceil(samples.length * 0.95) - 1],
    }) + '\n',
  );
});

test('releases retired dialog DOM across 100 open and close cycles', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Detached-node collection uses Chromium CDP.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => Reflect.set(window, '__rvModalRetired', [] as WeakRef<Element>[]));
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  };
  const before = await heap();
  const trigger = page.getByRole('button', { name: 'Open editor', exact: true });
  for (let cycle = 0; cycle < 100; cycle++) {
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Edit project' });
    await expect(dialog).toBeVisible();
    await dialog.evaluate((node) => {
      const refs: unknown = Reflect.get(window, '__rvModalRetired');
      if (!Array.isArray(refs)) throw new Error('Missing Modal retention probe');
      refs.push(new WeakRef(node));
    });
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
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
    const refs: unknown = Reflect.get(window, '__rvModalRetired');
    if (!Array.isArray(refs)) throw new Error('Missing Modal retention probe');
    return refs
      .filter((item): item is WeakRef<Element> => item instanceof WeakRef)
      .map((item) => item.deref())
      .filter((item) => item !== undefined).length;
  });
  process.stdout.write(
    JSON.stringify({
      kind: 'modal-retained-dom',
      cycles: 100,
      retained,
      heapDeltaBytes: after - before,
    }) + '\n',
  );
  expect(retained).toBe(0);
  await cdp.detach();
});

test('short dialogs fit content instead of stretching to viewport', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/', '/bare/index.html']) {
    await page.goto(path);
    for (const viewport of [
      { width: 1280, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      for (const example of [
        { trigger: 'Open actions', title: 'Report actions' },
        { trigger: 'Open static dialog', title: 'Static dialog' },
      ]) {
        await page.getByRole('button', { name: example.trigger, exact: true }).click();
        const dialog = page.getByRole('dialog', { name: example.title });
        await expect(dialog).toBeVisible();
        const box = await dialog.boundingBox();
        expect(box?.height ?? Infinity).toBeLessThan(viewport.height * 0.65);
        expect(Math.abs((box?.y ?? 0) + (box?.height ?? 0) / 2 - viewport.height / 2)).toBeLessThan(
          3,
        );
        await dialog.getByRole('button', { name: 'Close dialog' }).click();
        await expect(dialog).toHaveCount(0);
      }
    }
  }
});

test('global Toast routes through native modal scopes with identity and actions intact', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Notify outside' }).click();
  const card = page.locator('.rv-toast').filter({ hasText: 'The editor stays open.' });
  await expect(card).toHaveCount(1);
  await card.evaluate((element) => {
    element.setAttribute('data-routing-probe', 'same-node');
  });
  const identity = await card.getAttribute('data-toast-id');
  await page.getByRole('button', { name: 'Open guarded editor' }).click();
  const parent = page.getByRole('dialog', { name: 'Edit project' });
  await expect(parent.locator('.rv-toast')).toHaveCount(1);
  await card.getByRole('button', { name: 'Retry global' }).click();
  await expect(page.getByTestId('actions')).toHaveText('1');
  await page.keyboard.press('Escape');
  const child = page.getByRole('dialog', { name: 'Confirm discard' });
  await expect(child.locator('.rv-toast')).toHaveCount(1);
  await card.getByRole('button', { name: 'Retry global' }).click();
  await expect(page.getByTestId('actions')).toHaveText('2');
  await child.getByRole('button', { name: 'Keep editing' }).click();
  await expect(parent.locator('.rv-toast')).toHaveCount(1);
  await expect(card).toHaveAttribute('data-routing-probe', 'same-node');
  expect(await card.getAttribute('data-toast-id')).toBe(identity);
  await card.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(card).toHaveCount(0);
  await expect(parent).toBeVisible();
  await parent.getByRole('button', { name: 'Notify', exact: true }).click();
  await expect(card).toHaveCount(1);
  await page.keyboard.press('Escape');
  await child.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.locator('dialog[data-modal-id]')).toHaveCount(0);
  await expect(card).toHaveCount(1);
  expect(await card.evaluate((element) => element.closest('dialog'))).toBeNull();
  await card.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(card).toHaveCount(0);
});

test('consumer loading flags retain the same mounted content and modal identity', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open loading lab' }).click();
  const dialog = page.getByRole('dialog', { name: 'Loading lab' });
  const shell = dialog.locator('.rv-modal-shell');
  const draft = shell.locator('input');
  await expect(dialog).toHaveAttribute('data-loading', 'backdrop');
  await expect(shell).toBeHidden();
  await expect(dialog.locator('.rv-modal-preloading')).toBeVisible();
  await expect(dialog).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await dialog.getByRole('button', { name: 'Finish loading' }).click();
  await expect(shell).toBeVisible();
  await draft.fill('Keep this draft');
  await draft.evaluate((el) => {
    el.setAttribute('data-preserved', 'yes');
  });
  for (const [button, mode] of [
    ['Cover body', 'overlay'],
    ['Show skeleton', 'skeleton'],
    ['Show spinner', 'spinner'],
    ['Show backdrop', 'backdrop'],
    ['Show custom loader', 'custom'],
  ] as const) {
    await dialog.getByRole('button', { name: button }).click();
    await expect(dialog).toHaveAttribute('data-loading', mode);
    if (mode === 'overlay') {
      await expect(draft).toBeVisible();
      await expect(dialog.locator('.rv-modal-content')).toHaveAttribute('inert', '');
    } else await expect(draft).toBeHidden();
    await dialog.getByRole('button', { name: 'Finish loading' }).click();
    await expect(draft).toHaveValue('Keep this draft');
    await expect(draft).toHaveAttribute('data-preserved', 'yes');
    await expect(dialog.locator('.rv-modal-content')).not.toHaveAttribute('inert', '');
  }
  await dialog.getByRole('button', { name: 'Maximize dialog' }).click();
  await expect(dialog).toHaveAttribute('data-maximized', '');
  await dialog.getByRole('button', { name: 'Restore dialog' }).click();
  await expect(dialog).not.toHaveAttribute('data-maximized', '');
  await expect(draft).toHaveValue('Keep this draft');
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Open default backdrop loader' }).click();
  const preload = page.getByRole('dialog', { name: 'Default preload' });
  await expect(preload.locator('.rv-modal-spinner')).toBeVisible();
  await expect(preload.locator('.rv-modal-shell')).toBeHidden();
  await preload.getByRole('button', { name: 'Close dialog' }).click();
  await expect(preload).toHaveCount(0);
});

test('keep hide and dim preserve parent form state and native child focus', async ({ page }) => {
  await page.goto('/');
  for (const [trigger, policy, opacity] of [
    ['Open guarded editor', 'keep', '1'],
    ['Open hidden parent', 'hide', '0'],
    ['Open dimmed parent', 'dim', '0.45'],
  ] as const) {
    await page.getByRole('button', { name: trigger }).click();
    const parent = page.locator('dialog[data-modal-id]').filter({ hasText: 'Edit project' });
    const draft = parent.locator('input');
    await draft.fill('Preserved');
    await draft.evaluate((node) => {
      node.setAttribute('data-probe', 'same');
    });
    await page.keyboard.press('Escape');
    const child = page.getByRole('dialog', { name: 'Confirm discard' });
    await expect(child).toBeVisible();
    await expect(parent).toHaveAttribute('data-inactive', policy);
    await expect(parent).toHaveCSS('opacity', opacity);
    await child.getByRole('button', { name: 'Keep editing' }).click();
    await expect(child).toHaveCount(0);
    await expect(parent).not.toHaveAttribute('data-inactive', policy);
    await expect(parent).toHaveCSS('opacity', '1');
    await expect(draft).toHaveValue('Preserved');
    await expect(draft).toHaveAttribute('data-probe', 'same');
    await page.keyboard.press('Escape');
    await child.getByRole('button', { name: 'Discard changes' }).click();
    await expect(parent).toHaveCount(0);
  }
});

test('consumer keyframes govern bounded retirement and scoped transition falls back safely', async ({
  page,
}) => {
  await page.goto('/');
  await page.addStyleTag({
    content: `
    @keyframes custom-modal-in { from { opacity: .9; } to { opacity: 1; } }
    @keyframes custom-modal-out { from { opacity: 1; } to { opacity: .1; } }
    .motion-lab { --rv-modal-enter-name: custom-modal-in; --rv-modal-enter-duration: 450ms;
      --rv-modal-exit-name: custom-modal-out; --rv-modal-exit-duration: 600ms; }
  `,
  });
  await page.getByRole('button', { name: 'Open loading lab' }).click();
  const dialog = page.getByRole('dialog', { name: 'Loading lab' });
  await expect(dialog).toHaveClass(/motion-lab/);
  await expect(dialog).toHaveCSS('animation-name', 'custom-modal-in');
  await dialog.getByRole('button', { name: 'Finish loading' }).click();
  await dialog.getByRole('button', { name: 'Maximize dialog' }).click();
  await expect(dialog).toHaveAttribute('data-maximized', '');
  await dialog.getByRole('button', { name: 'Restore dialog' }).click();
  await expect(dialog).not.toHaveAttribute('data-maximized', '');
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(dialog).toHaveAttribute('data-closing', '');
  await expect(dialog).toHaveCSS('animation-name', 'custom-modal-out');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveCSS('overflow-x', 'hidden');
});
