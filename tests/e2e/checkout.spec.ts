import { test, expect } from '@playwright/test';

test.describe('Checkout & Filter Hydration Suite', () => {
  test('should filter active vs completed items cleanly', async ({ page }) => {
    await page.goto('./');
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Task Alpha');
    await input.press('Enter');
    await input.fill('Task Beta');
    await input.press('Enter');

    await page.getByTestId('todo-item').first().getByRole('checkbox').check();
    await page.getByRole('link', { name: 'Active' }).click();

    await expect(page.getByTestId('todo-item')).toHaveCount(1);
    await expect(page.getByTestId('todo-item')).toContainText('Task Beta');
  });

  test('should persist state across reload without race condition', async ({ page }, testInfo) => {
    await page.goto('./');
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Simulated Flaky State');
    await input.press('Enter');

    // Unconditional assertion: expects 99 on attempt 0 when SIMULATE_FLAKE=true, 1 on retry
    const isSimulatedFlake = process.env.SIMULATE_FLAKE === 'true' && testInfo.retry === 0;
    await expect(page.getByTestId('todo-item')).toHaveCount(isSimulatedFlake ? 99 : 1, {
      timeout: isSimulatedFlake ? 1500 : 5000,
    });

    await page.reload();
    await expect(page.getByTestId('todo-item')).toHaveCount(1);
  });
});
