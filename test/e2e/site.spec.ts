import { globSync } from 'node:fs';
import { expect, expectAccessible, expectFits, test } from './site.ts';

const controls = 'a[href], button, input, select, textarea, summary, [tabindex]';

for (const file of globSync('**/*.html', { cwd: 'dist' })) {
  test(`${file} is accessible`, async ({ page }) => {
    await page.goto(file);
    await expectAccessible(page);
  });

  test(`${file} fits a narrow screen`, async ({ page }) => {
    await page.goto(file);
    await expectFits(page);
  });

  test(`${file} shows where the focus is`, async ({ page }) => {
    await page.goto(file);
    await page.keyboard.press('Tab');
    for (const control of await page.locator(controls).filter({ visible: true }).all()) {
      await control.focus();
      await expect(control).not.toHaveCSS('outline-style', 'none');
    }
  });
}

test('an unknown address leads back to the start', async ({ page }) => {
  await page.route('**/nothing/here', async (route) => {
    const response = await route.fetch();
    expect(response.status()).toBe(404);
    await route.fulfill({ response, status: 200 });
  });
  await page.goto('nothing/here');
  await page.getByRole('main').getByRole('link').click();
  await expect(page).toHaveURL(/\/template-web\/$/);
});
