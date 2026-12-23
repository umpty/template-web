import { expect, expectAccessible, expectFits, test } from './site.ts';

test('greets by name and remembers it, with the keyboard alone', async ({ page }) => {
  await page.goto('');
  const field = page.getByLabel('Name');
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(field).toBeFocused({ timeout: 100 });
  }).toPass();
  await page.keyboard.type('Ada');
  await expect(page.getByRole('heading')).toHaveText('hello, Ada');
  await page.reload();
  await expect(field).toHaveValue('Ada');
  await expect(page.getByRole('heading')).toHaveText('hello, Ada');
});

test('the longest name fits and is accessible', async ({ page }) => {
  await page.goto('');
  await page.getByLabel('Name').fill('W'.repeat(40));
  await expectFits(page);
  await expectAccessible(page);
});

test('says so when nothing can be stored', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.goto('');
  await page.getByLabel('Name').fill('Ada');
  await expect(page.getByRole('heading')).toHaveText('hello, Ada');
  await expect(page.getByRole('status').last()).toHaveText('Not saved');
  await expectAccessible(page);
});
