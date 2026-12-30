import { expect, test } from '@playwright/test';

test('searches words and radicals together in the Dictionary', async ({ page }) => {
  await page.goto('/zh/dictionary');
  const search = page.getByRole('searchbox', { name: 'Search words and radicals' });
  await search.fill('cây');
  const words = page.getByRole('region', { name: 'Words' });
  await expect(page.getByRole('region', { name: 'Radicals' }).getByRole('button', { name: /Bộ mù/ })).toBeVisible();
  await expect(words.getByText('树', { exact: true })).toBeVisible();
  // A word opens the lesson that teaches writing it, at that word.
  await words.getByRole('link', { name: 'Learn to write 树', exact: true }).click();
  await expect(page).toHaveURL(/\/zh\/dictionary\/hsk\d-\d+\?word=/);
  await expect(page.locator('.prompt-card__pinyin')).toHaveText('shù');
  await page.goBack();
  await expect(search).toHaveValue('cây');
  await search.fill('zzzz');
  await expect(page.getByText(/Nothing matches/)).toBeVisible();
});

test('teaches radicals with the pictures from Lessons', async ({ page }) => {
  // Old links still work.
  await page.goto('/zh/radicals');
  await expect(page).toHaveURL(/\/zh\/dictionary\?hsk=radicals$/);
  await expect(page.locator('.radical-card')).toHaveCount(214);
  await expect(page.getByText(/stroke count|\d strokes?\b/i)).toHaveCount(0);

  await page.getByRole('button', { name: /Bộ rén/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Bộ rén' });
  await expect(dialog.locator('.pic').first()).toBeVisible();
  await expect(dialog.getByText('Words with this radical')).toBeVisible();
  // The back button closes it.
  await page.goBack();
  await expect(dialog).toHaveCount(0);

  // One explained by its parts: each part beside its own picture.
  await page.getByRole('button', { name: /Bộ zǒu/ }).click();
  const built = page.getByRole('dialog', { name: 'Bộ zǒu' });
  await built.getByRole('button', { name: 'Next scene' }).click();
  await expect(built.getByRole('img', { name: 'người vung hai tay' })).toBeVisible();
  await expect(built.getByText(/^Phần trên:/)).toBeVisible();
  await page.keyboard.press('Escape');

  // One without a picture is written.
  await page.getByRole('button', { name: /Bộ mǎ/ }).click();
  await expect(page.getByRole('dialog', { name: 'Bộ mǎ' }).getByRole('img', { name: '马' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});
