import { test, expect, _electron } from '@playwright/test';

test('app launches and shows the TerminX shell', async () => {
  const app = await _electron.launch({ args: ['.'] });
  const win = await app.firstWindow();
  await expect(win.locator('text=TerminX').first()).toBeVisible({ timeout: 15_000 });
  await app.close();
});
