import { expect, test } from '@playwright/test';

test('hydrates the prerendered review controls without replacing their DOM', async ({
  page,
  request,
}) => {
  const prerender = await request.get('/select-review/');
  expect(prerender.ok()).toBe(true);
  const markup = await prerender.text();
  expect(markup).toContain('ngh=');
  expect(markup).toContain('id="review-tree"');
  expect(markup).toContain('id="review-cities');

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const field = document.getElementById('review-tree');
      if (!field) return;
      Object.defineProperty(field, 'prerenderedReviewTree', { value: true });
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.goto('/select-review/');
  const field = page.getByRole('combobox', { name: 'Location' });
  await field.click();
  await field.fill('Helio');
  await expect(page.getByRole('treeitem', { name: 'Heliopolis' })).toBeVisible();
  expect(await field.evaluate((node) => Reflect.get(node, 'prerenderedReviewTree') === true)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
