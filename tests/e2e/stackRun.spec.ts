import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREEN_DIR = path.resolve('qa-screens');
fs.mkdirSync(SCREEN_DIR, { recursive: true });

test('Stack Run mode: launch, open gate, hint, vault, win & unlock stage 2', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => { errors.push(e.message); });

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?debug=1');
  await page.waitForSelector('canvas', { state: 'visible', timeout: 30_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SCREEN_DIR, 'stackrun-title-1280x720.png') });

  // Open Stack Run via hotkey [B]
  await page.keyboard.press('b');
  await page.waitForTimeout(600);
  await expect(page.getByText(/STACK RUN — CODE PLATFORMER/i)).toBeVisible({ timeout: 8_000 });
  await page.screenshot({ path: path.join(SCREEN_DIR, 'stackrun-select-1280x720.png') });

  // Start Stage 1
  await page.getByRole('button', { name: /PLAY STAGE/i }).first().click();
  await page.waitForTimeout(600);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(450);
  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');
  await page.screenshot({ path: path.join(SCREEN_DIR, 'stackrun-play-1280x720.png') });

  // Open a real Firewall Code Gate via F10 QA panel, spend a hint, and screenshot!
  await page.keyboard.press('F10');
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /OPEN GATE/i }).click();
  await page.waitForTimeout(350);
  await expect(page.getByText(/TEST SUITE/i)).toBeVisible({ timeout: 6_000 });
  await page.getByRole('button', { name: /USE HINT/i }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SCREEN_DIR, 'stackrun-gate-1280x720.png') });

  // Step back & inspect the Secret Coin Vault via F10
  await page.getByRole('button', { name: /STEP BACK/i }).click();
  await page.waitForTimeout(250);
  await page.keyboard.press('F10');
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /^VAULT$/i }).click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SCREEN_DIR, 'stackrun-vault-1280x720.png') });

  // Win Stage 1 & verify Stage 2 unlocks!
  await page.keyboard.press('F10');
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /WIN NOW/i }).click();
  await page.waitForTimeout(450);
  await expect(page.getByText(/UNLOCKED NEXT STAGE: CLOUD PIPELINE/i)).toBeVisible({ timeout: 6_000 });
  await page.screenshot({ path: path.join(SCREEN_DIR, 'stackrun-win-1280x720.png') });

  // Also verify crisp rendering at 1920x1080
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.getByRole('button', { name: /NEXT: CLOUD PIPELINE/i }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SCREEN_DIR, 'stackrun-play-1920x1080.png') });

  expect(errors, `Stack Run E2E errors:\n${errors.join('\n')}`).toEqual([]);
});
