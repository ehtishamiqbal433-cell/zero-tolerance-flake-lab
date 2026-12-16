import { test, expect } from '@playwright/test';

function getExpectedTodoCount(retry: number): { count: number; timeout: number } {
  if (process.env.SIMULATE_FLAKE === 'true' && retry === 0) {
    return { count: 99, timeout: 1500 };
  }
  return { count: 1, timeout: 5000 };
}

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

    const { count, timeout } = getExpectedTodoCount(testInfo.retry);
    await expect(page.getByTestId('todo-item')).toHaveCount(count, { timeout });

    await page.reload();
    await expect(page.getByTestId('todo-item')).toHaveCount(1);
  });
});
