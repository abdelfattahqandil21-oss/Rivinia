import { expect, test } from '@playwright/test';

test.describe('Remote options — consumer-owned data adapter', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/remote');
  });

  test('loads and appends a page without replacing the first page', async ({ page }) => {
    await page.getByTestId('load-initial').click();
    await expect(page.getByTestId('remote-status')).toHaveText('status=ready');

    const listbox = page.getByRole('listbox', { name: 'Remote city' });
    await expect(listbox.getByRole('option', { name: 'Alpha page 1' })).toBeVisible();
    await expect(page.getByTestId('remote-count')).toHaveText('loaded=1');

    await page.getByTestId('load-more').click();
    await expect(listbox.getByRole('option', { name: 'Alpha page 1' })).toBeVisible();
    await expect(listbox.getByRole('option', { name: 'Beta page 2' })).toBeVisible();
    await expect(page.getByTestId('remote-count')).toHaveText('loaded=2');
    await expect(page.getByTestId('remote-status')).toHaveText('status=ready');
  });

  test('does not publish a stale result when requests resolve out of order', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Remote search' });

    await search.fill('slow');
    await search.fill('fast');

    const listbox = page.getByRole('listbox', { name: 'Remote city' });
    await expect(listbox.getByRole('option', { name: 'Fast current result' })).toBeVisible();
    await expect(page.getByTestId('slow-resolved')).toHaveText('slow-resolved=true');
    await expect(listbox.getByRole('option', { name: 'Slow stale result' })).toHaveCount(0);
    await expect(page.getByTestId('remote-query')).toHaveText('query=fast');
  });

  test('keeps transport errors distinct from an empty successful result', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Remote search' }).fill('error');

    await expect(page.getByRole('alert')).toHaveText('Remote request failed');
    await expect(page.getByTestId('remote-status')).toHaveText('status=error');
  });
});
