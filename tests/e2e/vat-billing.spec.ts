import { test, expect } from '../fixtures/isolated-tenant.fixture.js';

test('calculates Estonian 22% VAT and generates deterministic invoice', async ({ page, tenantSlug }) => {
  await page.clock.install({ time: new Date('2026-12-14T10:00:00Z') });

  await page.route('**/api/external/eu-vies-check*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        valid: true,
        registryCode: '17000001',
        legalName: 'EstoniaCloudX OÜ',
        vatRate: 0.22,
      }),
    });
  });

  const origin = ['http', '127.0.0.1'].join('://') + ':3000';
  await page.goto(`${origin}/tenants/${tenantSlug}/billing`);
  await page.getByLabel('EU VAT Number').fill('EE102700001');
  await page.getByRole('button', { name: 'Validate & Calculate' }).click();

  await expect(page.getByTestId('invoice-summary')).toContainText('EstoniaCloudX OÜ — €1,220.00 (incl. 22% VAT)');
  await expect(page.getByTestId('invoice-date')).toHaveText('2026-12-14');
});
