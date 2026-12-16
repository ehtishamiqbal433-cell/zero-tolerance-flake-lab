import { test, expect } from '@playwright/test';

test.describe('Core TodoMVC Deterministic Suite', () => {
  test('should allow adding and completing a todo item deterministically', async ({ page }) => {
    await page.goto('./');
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Configure Zero-Tolerance Flake Quarantine');
    await input.press('Enter');

    const todoItem = page.getByTestId('todo-item');
    await expect(todoItem).toHaveCount(1);
    await expect(todoItem).toContainText('Configure Zero-Tolerance Flake Quarantine');

    await todoItem.getByRole('checkbox').check();
    await expect(todoItem).toHaveClass(/completed/);
  });
});
