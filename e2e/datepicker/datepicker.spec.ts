import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const datePanel = '#date-panel';

test('prerenders and hydrates Datepicker without replacing consumer DOM', async ({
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
    await expect(server.locator('rv-datepicker').first().getByRole('textbox')).toHaveValue(
      '03/12/2026',
    );
    await expect(server.getByRole('button', { name: 'Open picker' }).first()).toBeVisible();
  } finally {
    await noScript.close();
  }

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.route('**/main-*.js', async (route) => {
    const host = page.locator('rv-datepicker').first();
    await host.waitFor();
    await host.evaluate((node) => {
      Reflect.set(
        window,
        '__datepickerServerNodes',
        new WeakSet([node, ...node.querySelectorAll('*')]),
      );
    });
    await route.continue();
  });
  await page.goto('/');
  const host = page.locator('rv-datepicker').first();
  await host.getByRole('button', { name: 'Open picker' }).click();
  await expect(page.locator(datePanel)).toBeVisible();
  const reused = await host.evaluate((node) => {
    const serverNodes: unknown = Reflect.get(window, '__datepickerServerNodes');
    return serverNodes instanceof WeakSet && serverNodes.has(node);
  });
  expect(reused).toBe(true);
  expect(errors).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(page.locator(datePanel)).not.toBeVisible();
});

test('releases popup sizing listeners and observers across repeated sessions', async ({ page }) => {
  await page.addInitScript(`(() => {
    const active = new Map();
    const originalAdd = EventTarget.prototype.addEventListener;
    const originalRemove = EventTarget.prototype.removeEventListener;
    const captureOf = (options) => typeof options === 'boolean' ? options : Boolean(options?.capture);
    EventTarget.prototype.addEventListener = function(type, callback, options) {
      if (callback && (type === 'scroll' || type === 'resize')) {
        let byType = active.get(this);
        if (!byType) active.set(this, byType = new Map());
        const key = type + ':' + captureOf(options);
        let callbacks = byType.get(key);
        if (!callbacks) byType.set(key, callbacks = new Set());
        callbacks.add(callback);
      }
      return originalAdd.call(this, type, callback, options);
    };
    EventTarget.prototype.removeEventListener = function(type, callback, options) {
      if (callback && (type === 'scroll' || type === 'resize')) {
        const byType = active.get(this);
        const callbacks = byType?.get(type + ':' + captureOf(options));
        callbacks?.delete(callback);
        if (callbacks?.size === 0) byType.delete(type + ':' + captureOf(options));
        if (byType?.size === 0) active.delete(this);
      }
      return originalRemove.call(this, type, callback, options);
    };
    const NativeResizeObserver = window.ResizeObserver;
    const observers = new Set();
    window.ResizeObserver = class extends NativeResizeObserver {
      constructor(callback) {
        super(callback);
        observers.add(this);
      }
      disconnect() {
        observers.delete(this);
        super.disconnect();
      }
    };
    Reflect.set(window, '__pickerResourceSnapshot', () => ({
      scrollResizeListeners: [...active.values()].reduce((total, byType) =>
        total + [...byType.values()].reduce((count, callbacks) => count + callbacks.size, 0), 0),
      resizeObservers: observers.size,
    }));
  })();`);
  await page.goto('/');
  const trigger = page
    .locator('rv-datepicker')
    .first()
    .getByRole('button', { name: 'Open picker' });
  const baseline = await page.evaluate(() => {
    const snapshot: unknown = Reflect.get(window, '__pickerResourceSnapshot');
    if (typeof snapshot !== 'function') throw new Error('Missing popup resource probe');
    return (snapshot as () => { scrollResizeListeners: number; resizeObservers: number })();
  });
  for (let cycle = 0; cycle < 10; cycle++) {
    await trigger.click();
    await expect(page.locator(datePanel)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator(datePanel)).not.toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const snapshot: unknown = Reflect.get(window, '__pickerResourceSnapshot');
          if (typeof snapshot !== 'function') throw new Error('Missing popup resource probe');
          return (snapshot as () => { scrollResizeListeners: number; resizeObservers: number })();
        }),
      )
      .toEqual(baseline);
  }
});

test('manual input, invalid draft, digit independence and clear emit once', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#date');
  await expect(input).toHaveValue('03/12/2026');
  await input.fill('31/02/2026');
  await input.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('2026-12-03');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await input.fill('٠٤/١٢/٢٠٢٦');
  await input.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('2026-12-04');
  await page.getByRole('button', { name: 'Toggle RTL' }).click();
  await expect(input).toHaveValue('04/12/2026');
  await page.getByRole('button', { name: 'Toggle digits' }).click();
  await expect(input).toHaveValue('٠٤/١٢/٢٠٢٦');
  await page
    .locator('rv-datepicker')
    .first()
    .getByRole('button', { name: 'مسح', exact: true })
    .click();
  await expect(page.getByTestId('date')).toBeEmpty();
  await expect(page.getByTestId('cleared')).toHaveText('1');
});
test('date panel, disabled day, month and year selection', async ({ page }) => {
  await page.goto('/');
  await page.locator('rv-datepicker').first().getByRole('button', { name: 'Open picker' }).click();
  await expect(page.locator(datePanel)).toBeVisible();
  await expect(page.locator(`${datePanel} [data-date="2026-12-13"]`)).toBeDisabled();
  await page.locator(`${datePanel} [data-date="2026-12-04"]`).click();
  await expect(page.getByTestId('date')).toHaveText('2026-12-04');
  await expect(page.locator(datePanel)).not.toBeVisible();
  await page
    .locator('rv-datepicker')
    .filter({ has: page.locator('#month') })
    .getByRole('button', { name: 'Open picker' })
    .click();
  await page.locator('#month-panel').getByRole('button', { name: 'November', exact: true }).click();
  await expect(page.getByTestId('month')).toHaveText('2026-11');
  await page
    .locator('rv-datepicker')
    .filter({ has: page.locator('#year') })
    .getByRole('button', { name: 'Open picker' })
    .click();
  await page.locator('#year-panel').getByRole('button', { name: '2027', exact: true }).click();
  await expect(page.getByTestId('year')).toHaveText('2027');
});
test('time wheel and numeric, cancel versus apply', async ({ page }) => {
  await page.goto('/');
  await page.locator('rv-timepicker').getByRole('button', { name: 'Open picker' }).click();
  await expect(page.locator('#time-panel [data-unit="minute"]')).toBeVisible();
  await page.locator('#time-panel [data-unit="minute"] button[data-unit-value="20"]').click();
  await page.locator('#time-panel').getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByTestId('time')).toHaveText('10:15:00');
  await page.getByRole('button', { name: 'Numeric', exact: true }).click();
  await page.locator('rv-timepicker').getByRole('button', { name: 'Open picker' }).click();
  await page
    .locator('#time-panel')
    .getByRole('combobox', { name: 'Minute', exact: true })
    .selectOption('30');
  await page.locator('#time-panel').getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByTestId('time')).toHaveText('10:30:00');
});
test('range applies a preset, datetime typing and inline calendar', async ({ page }) => {
  await page.goto('/');
  await page.locator('rv-date-range-picker').getByRole('button', { name: 'Open picker' }).click();
  await page.locator('#range-panel').getByRole('button', { name: 'First week' }).click();
  await page.locator('#range-panel').getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByTestId('range')).toContainText('2026-12-07');
  await page.locator('#datetime').fill('2026-12-04 21:30');
  await page.locator('#datetime').press('Enter');
  await expect(page.getByTestId('datetime')).toHaveText('2026-12-04T21:30:00');
  await page.locator('rv-calendar [data-date="2026-12-04"]').click();
  await expect(page.getByTestId('calendar')).toHaveText('2026-12-04');
});
test('model, Reactive Forms, ngModel and Signal Forms round trip', async ({ page }) => {
  await page.goto('/');
  for (const id of ['reactive', 'template', 'signal']) {
    const input = page.locator(`#${id}`);
    await input.fill('2026-12-05');
    await input.press('Enter');
    await expect(page.getByTestId(id)).toHaveText('2026-12-05');
  }
});
test('native Modal ownership and Escape, mobile RTL panel bounds', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle RTL' }).click();
  await page.getByRole('button', { name: 'Toggle dark' }).click();
  await page.getByRole('button', { name: 'Open modal' }).click();
  const modal = page.getByRole('dialog', { name: 'Booking modal' });
  await modal.getByRole('button', { name: 'Open picker' }).click();
  const panel = page.locator('#modal-date-panel');
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  expect(box?.width ?? Infinity).toBeLessThanOrEqual(390);
  await page.keyboard.press('Escape');
  await expect(panel).not.toBeVisible();
  await expect(modal).toBeVisible();
  await modal.getByRole('button', { name: 'Open picker' }).click();
  await panel.locator('[data-date="2026-12-05"]').click();
  await expect(page.getByTestId('modal-date')).toHaveText('2026-12-05');
  await expect(modal).toBeVisible();
});
test('bare structural CSS remains operable', async ({ page }) => {
  await page.goto('/bare/index.html');
  await page.locator('rv-datepicker').first().getByRole('button', { name: 'Open picker' }).click();
  await expect(page.locator(datePanel)).toBeVisible();
  await page.locator(`${datePanel} [data-date="2026-12-05"]`).click();
  await expect(page.getByTestId('date')).toHaveText('2026-12-05');
});
test('two calendars select ordered endpoints and cancel preserves committed state', async ({
  page,
}) => {
  await page.goto('/');
  const trigger = page.locator('rv-date-range-picker').getByRole('button', { name: 'Open picker' });
  await trigger.click();
  const panel = page.locator('#range-panel');
  await expect(panel.locator('rv-calendar-panel')).toHaveCount(2);
  await panel.locator('[data-date="2026-12-08"]').click();
  await panel.locator('[data-date="2026-12-05"]').click();
  await panel.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByTestId('range')).toContainText('2026-12-05');
  await expect(page.getByTestId('range')).toContainText('2026-12-08');
  await trigger.click();
  await panel.locator('[data-date="2026-12-10"]').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('range')).toContainText('2026-12-05');
});
test('disabled during interaction prevents new commits and removes the popup', async ({ page }) => {
  await page.goto('/');
  const trigger = page
    .locator('rv-datepicker')
    .first()
    .getByRole('button', { name: 'Open picker' });
  await trigger.click();
  await expect(page.locator(datePanel)).toBeVisible();
  await page.getByRole('button', { name: 'Toggle disabled' }).click();
  await expect(page.locator(datePanel)).not.toBeVisible();
  await expect(page.locator('#date')).toBeDisabled();
  await expect(page.getByTestId('date')).toHaveText('2026-12-03');
});
test('custom string output format and explicit Cairo instant adapter', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#custom')).toHaveValue('2026-12-03');
  await page.locator('#custom').fill('04.12.2026');
  await page.locator('#custom').press('Enter');
  await expect(page.getByTestId('custom')).toHaveText('20261204');
  await page.locator('#zoned').fill('2026-12-03 16:30');
  await page.locator('#zoned').press('Enter');
  await expect(page.getByTestId('zoned')).toHaveText(String(Date.UTC(2026, 11, 3, 14, 30)));
});
test('RTL arrows follow visual direction and settled popup is accessible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle RTL' }).click();
  await page.locator('rv-datepicker').first().getByRole('button', { name: 'فتح التقويم' }).click();
  const panel = page.locator(datePanel);
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS('opacity', '1');
  const selected = panel.locator('[data-date="2026-12-03"]');
  await selected.focus();
  await page.keyboard.press('ArrowRight');
  await expect(panel.locator('[data-date="2026-12-02"]')).toBeFocused();
  expect((await new AxeBuilder({ page }).include(datePanel).analyze()).violations).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('2026-12-02');
});
test('native wheel scroll updates the draft and Apply commits it', async ({ page }) => {
  await page.goto('/');
  await page.locator('rv-timepicker').getByRole('button', { name: 'Open picker' }).click();
  const panel = page.locator('#time-panel');
  const wheel = panel.locator('[data-unit="minute"]');
  await expect.poll(() => wheel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await wheel.evaluate((el) => {
    const button = el.querySelector<HTMLElement>('[data-unit-value="35"]');
    if (button) el.scrollTop = button.offsetTop - (el.clientHeight - button.offsetHeight) / 2;
  });
  await expect(wheel.locator('[data-unit-value="35"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('time')).toHaveText('10:15:00');
  await panel.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByTestId('time')).toHaveText('10:35:00');
});

test('segments preserve input identity, arrows, Tab, validation timing and constraints', async ({
  page,
}) => {
  await page.goto('/');
  const field = page.locator('#date');
  await page.getByRole('button', { name: 'Advance booking cutoff', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(field).toBeFocused();
  await expect
    .poll(() => field.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd]))
    .toEqual([0, 2]);
  await field.press('ArrowRight');
  await expect.poll(() => field.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(3);
  await field.press('Tab');
  await expect.poll(() => field.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(6);
  await field.press('Shift+Tab');
  await expect.poll(() => field.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(3);
  await field.press('ArrowLeft');
  await field.press('0');
  await expect(field).toHaveAttribute('aria-invalid', 'false');
  await field.press('5');
  await field.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('2026-12-05');
  await field.fill('22/11/2030');
  await field.press('Enter');
  await expect(page.getByText('Value is outside the allowed constraints')).toBeVisible();
  await expect(page.getByTestId('date')).toHaveText('2026-12-05');
  await field.fill('22/11/2027');
  await field.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('2027-11-22');
});
test('wheel wraps at limits and hides browser scrollbar', async ({ page }) => {
  await page.goto('/');
  await page.locator('rv-timepicker').getByRole('button', { name: 'Open picker' }).click();
  const wheel = page.locator('#time-panel [data-unit="minute"]');
  await expect(wheel).toHaveCSS('scrollbar-width', 'none');
  const last = wheel.locator('[data-unit-value="55"]');
  await last.click();
  await last.press('ArrowDown');
  await expect(wheel.locator('[data-unit-value="0"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#time-panel').getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByTestId('time')).toHaveText('10:00:00');
});

test('business validation reacts to booking constraints and preserves committed value', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle booking rule' }).click();
  await expect(page.getByTestId('booking-error')).toHaveAttribute('data-code', 'past-time');
  await expect(page.getByTestId('time')).toHaveText('10:15:00');
  await page.getByRole('button', { name: 'Numeric', exact: true }).click();
  await page.locator('rv-timepicker').getByRole('button', { name: 'Open picker' }).click();
  const panel = page.locator('#time-panel');
  const apply = panel.getByRole('button', { name: 'Apply', exact: true });
  await expect(apply).toBeDisabled();
  await panel.getByRole('combobox', { name: 'Minute', exact: true }).selectOption('30');
  await expect(apply).toBeEnabled();
  await panel.getByRole('combobox', { name: 'Minute', exact: true }).selectOption('10');
  await expect(apply).toBeDisabled();
  await expect(panel.getByTestId('booking-error')).toHaveText('Choose a later departure');
  await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByTestId('time')).toHaveText('10:15:00');
  await page.getByRole('button', { name: 'Advance booking cutoff' }).click();
  await page.locator('#time').fill('10:30:00');
  await page.locator('#time').press('Enter');
  await expect(page.getByTestId('time')).toHaveText('10:15:00');
  await page.locator('#time').fill('10:45:00');
  await page.locator('#time').press('Enter');
  await expect(page.getByTestId('time')).toHaveText('10:45:00');
  await expect(page.getByTestId('booking-error')).toHaveCount(0);
});

test('fresh segmented inputs preserve full replacement, including empty inputs', async ({
  page,
}) => {
  await page.goto('/');
  const datetime = page.locator('#datetime');
  await datetime.fill('2026-12-04 21:30');
  await expect(datetime).toHaveValue('2026-12-04 21:30');
  await datetime.press('Enter');
  await expect(page.getByTestId('datetime')).toHaveText('2026-12-04T21:30:00');
  const date = page.locator('#date');
  await page
    .locator('rv-datepicker')
    .first()
    .getByRole('button', { name: 'Clear', exact: true })
    .click();
  await expect(date).toHaveValue('');
  await date.fill('05/12/2026');
  await expect(date).toHaveValue('05/12/2026');
  await date.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('2026-12-05');
});

test('reactive minimum date disables past days in popup, inline calendar and typed input', async ({
  page,
}) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Toggle past-date restriction' });
  await toggle.click();
  const trigger = page
    .locator('rv-datepicker')
    .first()
    .getByRole('button', { name: 'Open picker' });
  await trigger.click();
  const panel = page.locator(datePanel);
  await expect(panel.locator('[data-date="2026-12-02"]')).toBeDisabled();
  await expect(panel.locator('[data-date="2026-12-03"]')).toBeEnabled();
  await expect(page.locator('rv-calendar [data-date="2026-12-02"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  const date = page.locator('#date');
  await date.fill('02/12/2026');
  await date.press('Enter');
  await expect(date).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('date')).toHaveText('2026-12-03');
  await toggle.click();
  await date.fill('02/12/2026');
  await date.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('2026-12-02');
});

test('keyboard entry selects the last segment on reverse Tab and preserves full replacement', async ({
  page,
}) => {
  await page.goto('/');
  const field = page.locator('#date');
  const clear = page
    .locator('rv-datepicker')
    .first()
    .getByRole('button', { name: 'Clear', exact: true });
  const selection = () =>
    field.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd]);
  await clear.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(field).toBeFocused();
  await expect.poll(selection).toEqual([6, 10]);
  await page.keyboard.press('Shift+Tab');
  await expect.poll(selection).toEqual([3, 5]);
  await page.keyboard.press('Shift+Tab');
  await expect.poll(selection).toEqual([0, 2]);
  await page.keyboard.press('Shift+Tab');
  await expect(
    page.getByRole('button', { name: 'Advance booking cutoff', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect.poll(selection).toEqual([0, 2]);
  await field.press('ControlOrMeta+A');
  await expect.poll(selection).toEqual([0, 10]);
  await field.fill('06/12/2026');
  await field.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('2026-12-06');
});
