import { test as base, expect } from '@playwright/test';
import crypto from 'node:crypto';

export type IsolatedFixtures = {
  tenantSlug: string;
  adminEmail: string;
  cleanupTenant: void;
};

export const test = base.extend<IsolatedFixtures>({
  tenantSlug: async ({}, use, testInfo) => {
    const shortUuid = crypto.randomUUID().slice(0, 8);
    // Scoped by workerIndex + retry count + UUID so even retries never collide
    const slug = `e2e-w${testInfo.workerIndex}-r${testInfo.retry}-${shortUuid}`;
    await use(slug);
  },

  adminEmail: async ({ tenantSlug }, use) => {
    await use(`admin@${tenantSlug}.estoniacloudx.test`);
  },

  cleanupTenant: [async ({ request, tenantSlug }, use) => {
    const baseUrl = process.env.BOOTSTRAP_API_URL || 'http://127.0.0.1:3000';
    const secret = process.env.E2E_BOOTSTRAP_SECRET || 'local-dev-secret';

    // Provision fresh isolated tenant before test starts
    const createRes = await request.post(`${baseUrl}/api/internal/e2e/bootstrap-tenant`, {
      headers: { 'x-e2e-secret': secret },
      data: { slug: tenantSlug },
    });
    expect(createRes.ok()).toBeTruthy();

    await use();

    // Guaranteed teardown after test completes (pass or fail)
    await request.delete(`${baseUrl}/api/internal/e2e/bootstrap-tenant/${tenantSlug}`, {
      headers: { 'x-e2e-secret': secret },
    });
  }, { auto: true }],
});

export { expect };
