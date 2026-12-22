import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREEN_DIR = path.resolve('qa-screens');
fs.mkdirSync(SCREEN_DIR, { recursive: true });

test('campaign flow: 1-1 -> perk draft -> hall -> recap -> unlocks 1-2', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => { errors.push(e.message); });
  await page.route('**/api/judge', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ error: true, source: 'error' }) });
  });

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?debug=1');
  await page.waitForSelector('canvas', { state: 'visible', timeout: 30_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SCREEN_DIR, 'campaign-title-1280x720.png') });

  // Open Campaign World Map via canvas click on CAMPAIGN button (x=38,y=140 on 320x180 design grid)
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + (38 / 320) * box.width, box.y + (140 / 180) * box.height);
  await page.waitForTimeout(550);
  await expect(page.getByText(/CAMPAIGN WORLD MAP/i)).toBeVisible({ timeout: 8_000 });
  await page.screenshot({ path: path.join(SCREEN_DIR, 'campaign-map-1280x720.png') });

  // Select level 1-1 -> Perk Draft
  await page.getByText(/Orientation Night/i).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /PERK DRAFT/i }).click();
  await page.waitForTimeout(550);
  await expect(page.getByText(/PICK 1 OF 3/i)).toBeVisible({ timeout: 8_000 });
  await page.screenshot({ path: path.join(SCREEN_DIR, 'campaign-perk-1280x720.png') });

  // Pick first perk -> Briefing -> Hall
  await page.getByRole('button', { name: /PICK PERK/i }).first().click();
  await page.waitForTimeout(550);
  await page.getByRole('button', { name: /ENTER THE HALL/i }).click();
  await page.waitForTimeout(700);

  // Fill points & go Recap via F10 to earn stars and unlock 1-2!
  await page.keyboard.press('F10');
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: /FILL POINTS/i }).click();
  await page.waitForTimeout(250);
  await page.keyboard.press('F10');
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: /GO RECAP/i }).click();
  await page.waitForTimeout(700);
  await expect(page.getByText(/UNLOCKED 1-2|NEXT: 1-2/i).first()).toBeVisible({ timeout: 8_000 });
  await page.screenshot({ path: path.join(SCREEN_DIR, 'campaign-recap-1280x720.png') });

  // Launch 1-2 straight from Recap!
  await page.getByRole('button', { name: /NEXT: 1-2/i }).click();
  await page.waitForTimeout(550);
  await expect(page.getByText(/PICK 1 OF 3/i)).toBeVisible({ timeout: 8_000 });

  expect(errors, `Campaign E2E errors:\n${errors.join('\n')}`).toEqual([]);
});
