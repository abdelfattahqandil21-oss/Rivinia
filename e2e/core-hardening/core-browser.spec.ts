import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

type Core = typeof import('../../projects/core/src/public-api');

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;font:16px system-ui,sans-serif;background:#f4f6f8;color:#13283b}
#shell{position:relative;width:100%;height:420px;padding:20px}#origin{position:absolute;left:80px;top:110px;width:150px;height:36px}
#panel{position:fixed;inset:auto;margin:0;width:110px;height:80px;border:1px solid #147c80;background:white;padding:10px}
#outside{position:absolute;left:20px;top:20px}dialog{width:290px;padding:24px}#nested{position:fixed;inset:20px 20px auto auto;margin:0;background:white;padding:10px}
#status{position:fixed;bottom:10px;left:10px;font-size:12px}button{font:inherit}#scroll{width:220px;height:140px;overflow:auto;border:3px solid #789}
</style></head><body><div id="shell"><button id="outside">Outside</button><button id="origin">Origin</button></div><div id="panel">Panel<br>Content</div><output id="status"></output></body></html>`;

async function prepare(page: Page): Promise<void> {
  const modulePath = process.env['RIVINIA_CORE_MODULE'];
  if (!modulePath) throw new Error('Run with RIVINIA_CORE_MODULE pointing to built Core.');
  await page.route('http://rivinia.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/core.mjs') {
      await route.fulfill({ path: modulePath, contentType: 'text/javascript' });
    } else if (path === '/') {
      await route.fulfill({ body: html, contentType: 'text/html' });
    } else {
      await route.fulfill({ status: 404, body: 'Not found' });
    }
  });
  await page.goto('http://rivinia.test/');
}

test.beforeEach(async ({ page }) => {
  await prepare(page);
});

for (const width of [320, 800]) {
  test(`BR-GEO-01: real viewport positioning and direction at width ${String(width)}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 600 });
    const result = await page.evaluate(async () => {
      const url = '/core.mjs';
      const core = (await import(url)) as Core;
      const origin = document.querySelector<HTMLElement>('#origin');
      const panel = document.querySelector<HTMLElement>('#panel');
      if (!origin || !panel) throw new Error('Missing fixture');
      const errors: string[] = [];
      const handle = core.connectFixedPosition({
        origin,
        panel,
        placement: 'bottom-start',
        gap: 4,
        onError: (error) => {
          errors.push(String(error));
        },
      });
      const first = panel.getBoundingClientRect();
      const anchor = origin.getBoundingClientRect();
      document.documentElement.dir = 'rtl';
      // Wait for native mutation and frame scheduling, not an explicit update.
      for (
        let i = 0;
        i < 30 && Math.abs(panel.getBoundingClientRect().right - anchor.right) > 0.6;
        i++
      ) {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      }
      const last = panel.getBoundingClientRect();
      const desired = handle.position;
      return {
        ltrError: Math.abs(first.left - anchor.left),
        rtlError: Math.abs(last.right - anchor.right),
        gapError: Math.abs(last.top - anchor.bottom - 4),
        fit: desired.fits,
        errors,
      };
    });
    expect(result.errors).toEqual([]);
    expect(result.ltrError).toBeLessThan(0.75);
    expect(result.rtlError).toBeLessThan(0.75);
    expect(result.gapError).toBeLessThan(0.75);
    expect(result.fit).toBe(true);
    await info.attach('rtl-viewport', { body: await page.screenshot(), contentType: 'image/png' });
  });
}

test('BR-GEO-02: calibrated fixed panel matches physical viewport rect and restores styles', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const url = '/core.mjs';
    const core = (await import(url)) as Core;
    const origin = document.querySelector<HTMLElement>('#origin');
    const panel = document.querySelector<HTMLElement>('#panel');
    if (!origin || !panel) throw new Error('Missing fixture');
    const wrapper = document.createElement('div');
    wrapper.style.cssText =
      'position:absolute;left:30px;top:20px;width:300px;height:250px;transform-origin:0 0;transform:translate(12px, 16px) scale(1.25, .8)';
    document.body.append(wrapper);
    wrapper.append(panel);
    panel.style.setProperty('left', '7px', 'important');
    const errors: string[] = [];
    const handle = core.connectFixedPosition({
      origin,
      panel,
      placement: 'bottom-start',
      coordinateMode: 'calibrated',
      gap: 5,
      onError: (error) => {
        errors.push(String(error));
      },
    });
    const actual = panel.getBoundingClientRect();
    const desired = handle.position;
    const anchor = origin.getBoundingClientRect();
    handle.dispose();
    return {
      xError: Math.abs(actual.x - desired.x),
      yError: Math.abs(actual.y - desired.y),
      gapError: Math.abs(actual.y - anchor.bottom - 5),
      left: panel.style.left,
      priority: panel.style.getPropertyPriority('left'),
      disposed: handle.disposed,
      errors,
    };
  });
  expect(result.errors).toEqual([]);
  expect(result.xError).toBeLessThan(0.6);
  expect(result.yError).toBeLessThan(0.6);
  expect(result.gapError).toBeLessThan(0.6);
  expect(result.left).toBe('7px');
  expect(result.priority).toBe('important');
  expect(result.disposed).toBe(true);
});

test('BR-GEO-03: explicit invalidation repairs a position-only layout shift', async ({
  page,
}, info) => {
  const result = await page.evaluate(async () => {
    const url = '/core.mjs';
    const core = (await import(url)) as Core;
    const origin = document.querySelector<HTMLElement>('#origin');
    const panel = document.querySelector<HTMLElement>('#panel');
    if (!origin || !panel) throw new Error('Missing fixture');
    const errors: string[] = [];
    const handle = core.connectFixedPosition({
      origin,
      panel,
      placement: 'bottom-start',
      gap: 4,
      onError: (error) => {
        errors.push(String(error));
      },
    });
    // Allow the initial ResizeObserver deliveries to settle before moving the anchor.
    for (let i = 0; i < 6; i++)
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
    origin.style.top = '210px';
    for (let i = 0; i < 6; i++)
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
    const before = Math.abs(
      panel.getBoundingClientRect().top - origin.getBoundingClientRect().bottom - 4,
    );
    handle.requestUpdate();
    for (
      let i = 0;
      i < 10 &&
      Math.abs(panel.getBoundingClientRect().top - origin.getBoundingClientRect().bottom - 4) > 0.6;
      i++
    )
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
    const after = Math.abs(
      panel.getBoundingClientRect().top - origin.getBoundingClientRect().bottom - 4,
    );
    handle.dispose();
    return { before, after, errors, disposed: handle.disposed, top: panel.style.top };
  });
  // Automatic movement tracking is a diagnostic observation, not a promised contract.
  await info.attach('layout-shift-probe', {
    body: JSON.stringify(result, null, 2),
    contentType: 'application/json',
  });
  expect(result.errors).toEqual([]);
  expect(result.after).toBeLessThan(0.75);
  expect(result.disposed).toBe(true);
  expect(result.top).toBe('');
});

test('BR-VIS-01: actual visibility transitions and terminal detach', async ({ page }) => {
  await page.evaluate(async () => {
    const url = '/core.mjs';
    const core = (await import(url)) as Core;
    const origin = document.querySelector<HTMLElement>('#origin');
    const status = document.querySelector<HTMLElement>('#status');
    if (!origin || !status) throw new Error('Missing fixture');
    core.observeElementVisibility({
      element: origin,
      onChange: (state) => {
        status.textContent = state;
      },
      onError: (error) => {
        status.textContent = `error: ${String(error)}`;
      },
    });
  });
  const status = page.locator('#status');
  await expect(status).toHaveText('visible');
  await page.locator('#origin').evaluate((element) => {
    element.style.visibility = 'hidden';
  });
  await expect(status).toHaveText('not-visible');
  await page.locator('#origin').evaluate((element) => {
    element.style.visibility = 'visible';
  });
  await expect(status).toHaveText('visible');
  await page.locator('#origin').evaluate((element) => {
    element.remove();
  });
  await expect(status).toHaveText('detached');
});

test('BR-OVL-01: native nested popover closes before modal, then restores focus', async ({
  page,
}, info) => {
  await page.evaluate(async () => {
    const url = '/core.mjs';
    const core = (await import(url)) as Core;
    const opener = document.querySelector<HTMLElement>('#outside');
    if (!opener) throw new Error('Missing opener');
    const dialog = document.createElement('dialog');
    dialog.id = 'dialog';
    const trigger = document.createElement('button');
    trigger.id = 'trigger';
    trigger.textContent = 'Open nested';
    const pop = document.createElement('div');
    pop.id = 'nested';
    pop.setAttribute('popover', 'manual');
    const action = document.createElement('button');
    action.textContent = 'Nested action';
    pop.append(action);
    dialog.append(trigger, pop);
    document.body.append(dialog);
    opener.addEventListener(
      'click',
      () => {
        dialog.showModal();
        const modal = core.registerDocumentOverlay({
          panel: dialog,
          kind: 'modal',
          parentId: null,
          nativeDialog: true,
          dismissOnEscape: true,
          dismissOnOutside: false,
          onDismiss: () => {
            dialog.close();
            modal.dispose();
            core.focusFirstEligible([opener]);
          },
        });
        trigger.addEventListener(
          'click',
          () => {
            core.raiseManualPopover(pop);
            const nested = core.registerDocumentOverlay({
              panel: pop,
              origin: trigger,
              parentId: modal.id,
              kind: 'interactive',
              dismissOnEscape: true,
              dismissOnOutside: true,
              onDismiss: () => {
                pop.hidePopover();
                nested.dispose();
                core.focusFirstEligible([trigger]);
              },
            });
            core.focusFirstEligible([action]);
          },
          { once: true },
        );
      },
      { once: true },
    );
  });
  await page.locator('#outside').click();
  await page.locator('#trigger').click();
  await expect(page.locator('#nested')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nested action' })).toBeFocused();
  await info.attach('nested-native-overlay', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  await page.keyboard.press('Escape');
  await expect(page.locator('#nested')).toBeHidden();
  await expect(page.locator('#dialog')).toBeVisible();
  await expect(page.locator('#trigger')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#dialog')).toBeHidden();
  await expect(page.locator('#outside')).toBeFocused();
});

test('BR-INT-01: actual scroll reveal, clipping and focus skip without outer scrolling', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const url = '/core.mjs';
    const core = (await import(url)) as Core;
    const box = document.createElement('div');
    box.id = 'scroll';
    box.style.cssText = 'position:absolute;left:40px;top:30px';
    const filler = document.createElement('div');
    filler.style.height = '300px';
    const target = document.createElement('button');
    target.textContent = 'Target';
    const disabled = document.createElement('button');
    disabled.disabled = true;
    const hidden = document.createElement('button');
    hidden.hidden = true;
    box.append(disabled, hidden, filler, target);
    document.body.append(box);
    const bounds = core.resolveClippingBounds(target, { x: 0, y: 0, width: 800, height: 600 });
    const outer = window.scrollY;
    core.revealInScrollContainer(box, target);
    const rect = target.getBoundingClientRect();
    const selected = core.focusFirstEligible([disabled, hidden, target], box);
    return {
      scroll: box.scrollTop,
      outerDelta: window.scrollY - outer,
      inside: rect.bottom <= bounds.y + bounds.height + 0.75 && rect.top >= bounds.y - 0.75,
      focus: selected === target && document.activeElement === target,
    };
  });
  expect(result.scroll).toBeGreaterThan(0);
  expect(result.outerDelta).toBe(0);
  expect(result.inside).toBe(true);
  expect(result.focus).toBe(true);
});

test('BR-OVL-02: outside drag preserves an overlay and a real click dismisses it', async ({
  page,
}) => {
  await page.evaluate(async () => {
    const url = '/core.mjs';
    const core = (await import(url)) as Core;
    const panel = document.querySelector<HTMLElement>('#panel');
    const origin = document.querySelector<HTMLElement>('#origin');
    const status = document.querySelector<HTMLElement>('#status');
    if (!panel || !origin || !status) throw new Error('Missing fixture');
    panel.setAttribute('popover', 'manual');
    panel.style.cssText = 'position:fixed;inset:180px auto auto 80px;margin:0';
    core.raiseManualPopover(panel);
    const handle = core.registerDocumentOverlay({
      panel,
      origin,
      parentId: null,
      kind: 'interactive',
      dismissOnEscape: true,
      dismissOnOutside: true,
      onDismiss: (request) => {
        status.textContent = request.reason;
        panel.hidePopover();
        handle.dispose();
      },
    });
  });
  const panel = page.locator('#panel');
  await expect(panel).toBeVisible();
  await page.mouse.move(270, 300);
  await page.mouse.down();
  await page.mouse.move(310, 300);
  await page.mouse.up();
  await expect(panel).toBeVisible();
  await expect(page.locator('#status')).toHaveText('');
  await page.mouse.click(270, 300);
  await expect(panel).toBeHidden();
  await expect(page.locator('#status')).toHaveText('outside');
});

test('BR-GEO-04: tracks an anchor through real nested scroll and resize', async ({
  page,
}, info) => {
  const result = await page.evaluate(async () => {
    const url = '/core.mjs';
    const core = (await import(url)) as Core;
    const origin = document.querySelector<HTMLElement>('#origin');
    const panel = document.querySelector<HTMLElement>('#panel');
    if (!origin || !panel) throw new Error('Missing fixture');
    const scroll = document.createElement('div');
    scroll.style.cssText =
      'position:absolute;left:30px;top:30px;width:300px;height:350px;overflow:auto';
    const content = document.createElement('div');
    content.style.cssText = 'position:relative;width:400px;height:900px';
    origin.style.cssText = 'position:absolute;left:100px;top:200px;width:150px;height:36px';
    content.append(origin);
    scroll.append(content);
    document.body.append(scroll);
    const errors: string[] = [];
    const handle = core.connectFixedPosition({
      origin,
      panel,
      placement: 'bottom-start',
      gap: 4,
      onError: (error) => {
        errors.push(String(error));
      },
    });
    function delta(anchor: HTMLElement, floating: HTMLElement): number {
      const a = anchor.getBoundingClientRect();
      const p = floating.getBoundingClientRect();
      return Math.max(Math.abs(a.left - p.left), Math.abs(a.bottom + 4 - p.top));
    }
    scroll.scrollTop = 80;
    scroll.scrollLeft = 25;
    origin.style.height = '54px';
    for (let i = 0; i < 30 && delta(origin, panel) > 0.6; i++)
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
    return {
      delta: delta(origin, panel),
      scrollTop: scroll.scrollTop,
      scrollLeft: scroll.scrollLeft,
      errors,
      disposed: handle.disposed,
    };
  });
  expect(result.errors).toEqual([]);
  expect(result.scrollTop).toBe(80);
  expect(result.scrollLeft).toBe(25);
  expect(result.delta).toBeLessThan(0.75);
  expect(result.disposed).toBe(false);
  await info.attach('nested-scroll-position', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
});
