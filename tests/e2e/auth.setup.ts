import { test as setup, expect } from '@playwright/test';
import fs from 'node:fs';

const authFile = 'playwright/.auth/user.json';

setup('seed reusable browser storageState', async ({ page }) => {
  fs.mkdirSync('playwright/.auth', { recursive: true });
  await page.goto('./');
  await expect(page.getByPlaceholder('What needs to be done?')).toBeVisible();
  await page.context().storageState({ path: authFile });
});
