import { test, expect } from '../fixtures/isolated-tenant.fixture.js';

test.describe('Worker & Retry Tenant Isolation Suite', () => {
  test('provisions unique worker-scoped tenant and cleans up automatically', async ({
    page,
    tenantSlug,
    adminEmail,
  }) => {
    expect(tenantSlug).toMatch(/^e2e-w\d+-r\d+-[a-f0-9]{8}$/);
    expect(adminEmail).toBe(`admin@${tenantSlug}.estoniacloudx.test`);

    await page.goto('./');
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill(`Provision tenant: ${tenantSlug}`);
    await input.press('Enter');

    await expect(page.getByTestId('todo-item')).toContainText(tenantSlug);
  });
});
