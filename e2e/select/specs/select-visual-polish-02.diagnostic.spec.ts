import { expect, test } from '@playwright/test';

test('VIS-P02-01: floating appearance and inherited brand tokens style the native panel', async ({
  page,
}) => {
  await page.goto('/floating-diagnostic');
  const field = page.getByRole('combobox', { name: 'City', exact: true });
  const host = page.locator('rv-select').filter({ has: field });
  await host.evaluate((element) => {
    element.style.setProperty('--rv-select-panel-radius', '12px');
    element.style.setProperty('--rv-select-underline-panel-radius', '3px');
    element.style.setProperty('--rv-select-plain-panel-radius', '6px');
    element.style.setProperty('--rv-select-single-selected-bg', 'rgb(6, 71, 124)');
    element.style.setProperty('--rv-select-single-selected-fg', 'white');
    element.style.setProperty('--rv-select-scrollbar-thumb', 'rgb(6, 71, 124)');
  });
  await field.click();
  const surface = host.locator('.rv-select-field');
  const panel = host.locator('.rv-select-panel');
  const list = host.getByRole('listbox');
  for (const item of [
    { appearance: 'outline', radius: '12px' },
    { appearance: 'underline', radius: '3px' },
    { appearance: 'plain', radius: '6px' },
  ]) {
    await surface.evaluate((element, appearance) => {
      element.setAttribute('data-appearance', appearance);
    }, item.appearance);
    await expect(panel).toHaveCSS('border-top-left-radius', item.radius);
    await expect(field).toBeFocused();
  }
  await surface.evaluate((element) => {
    element.setAttribute('data-appearance', 'outline');
  });
  await expect(host.getByRole('option', { name: 'Giza', selected: true })).toHaveCSS(
    'background-color',
    'rgb(6, 71, 124)',
  );
  const scrollbar = await list.evaluate((element) => ({
    standard: CSS.supports('scrollbar-color', 'auto'),
    color: getComputedStyle(element).getPropertyValue('scrollbar-color'),
    thumb: getComputedStyle(element).getPropertyValue('--rv-select-scrollbar-thumb'),
  }));
  expect(scrollbar.standard ? scrollbar.color : scrollbar.thumb).toContain('rgb(6, 71, 124)');
  await field.press('Escape');
  await expect(field).toHaveAttribute('aria-expanded', 'false');
});

test('VIS-P02-02: remote footer uses a real action outside the listbox and retains paging behavior', async ({
  page,
}) => {
  await page.goto('/select-review');
  const section = page.getByTestId('loading-review');
  const field = section.getByRole('combobox');
  await field.click();
  const skeleton = section.locator('.rv-select-skeleton[data-phase="initial"]');
  await expect(skeleton).toBeVisible();
  await expect(skeleton).toHaveAttribute('aria-hidden', 'true');
  await expect(skeleton.getByRole('option')).toHaveCount(0);
  await expect(section.getByRole('option')).toHaveCount(3);
  const more = section.getByRole('button', { name: 'Load more' });
  await expect(more).toHaveAttribute('data-variant', 'more');
  await expect(section.getByRole('listbox').getByRole('button', { name: 'Load more' })).toHaveCount(
    0,
  );
  await more.click();
  await expect(section.getByText('Loading more…')).toBeVisible();
  await expect(section.getByRole('option')).toHaveCount(3);
  await expect(section.getByRole('option')).toHaveCount(6);
  await field.fill('fail');
  await expect(section.getByText('Unable to load options')).toBeVisible();
  await section.getByRole('button', { name: 'Retry' }).click();
  await expect(section.getByRole('option')).toHaveCount(3);
});
