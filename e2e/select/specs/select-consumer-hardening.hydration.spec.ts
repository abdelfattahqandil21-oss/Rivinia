import { expect, test } from '@playwright/test';

for (const scenario of [
  {
    route: '/floating-diagnostic/',
    selector: 'rv-select',
    name: 'City',
    kind: 'floating',
    output: 'floating-value',
  },
  {
    route: '/combobox-diagnostic/',
    selector: 'rv-combobox',
    name: 'Editable city',
    kind: 'floating',
    output: 'combobox-value',
  },
  {
    route: '/listbox/',
    selector: 'rv-listbox',
    name: 'Single city',
    kind: 'inline',
    output: 'single-value',
  },
  {
    route: '/forms/',
    selector: 'rv-listbox',
    name: 'Reactive city',
    kind: 'forms',
    output: 'reactive-value',
  },
] as const) {
  test(`HYD-H01: prerender identity and interaction ${scenario.route}`, async ({
    page,
    request,
  }) => {
    const response = await request.get(scenario.route);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    expect(html).toContain('ngh=');
    expect(html).toContain(`<${scenario.selector}`);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    // Mark the first server-rendered host before application bootstrap, as in the existing fixture.
    await page.addInitScript((selector) => {
      const observer = new MutationObserver(() => {
        const host = document.querySelector(selector);
        if (!host) return;
        Object.defineProperty(host, 'riviniaPrerenderedHost', { value: true });
        observer.disconnect();
      });
      observer.observe(document, { childList: true, subtree: true });
    }, scenario.selector);
    await page.goto(scenario.route);
    const host = page.locator(scenario.selector).first();
    if (scenario.kind === 'floating') {
      const field = page.getByRole('combobox', { name: scenario.name, exact: true });
      await field.click();
      await field.fill('Cairo');
      await page
        .getByRole('listbox', { name: scenario.name, exact: true })
        .getByRole('option', { name: 'Cairo' })
        .click();
      await expect(page.getByTestId(scenario.output)).toHaveText('cairo');
    } else {
      const list = page.getByRole('listbox', { name: scenario.name });
      await list
        .getByRole('option', { name: scenario.kind === 'forms' ? 'Beta' : 'Cairo' })
        .click();
      await expect(page.getByTestId(scenario.output)).toHaveText(
        scenario.kind === 'forms' ? 'beta' : 'value=cairo',
      );
    }
    expect(
      await host.evaluate((node) => Reflect.get(node, 'riviniaPrerenderedHost') === true),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
}
