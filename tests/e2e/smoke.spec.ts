import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const SCREEN_DIR = path.resolve('qa-screens');
fs.mkdirSync(SCREEN_DIR, { recursive: true });

async function waitForCanvas(page: Page): Promise<void> {
  await page.waitForSelector('canvas', { state: 'visible', timeout: 15_000 });
  await page.waitForTimeout(600);
}

async function runFlowAtViewport(page: Page, width: number, height: number): Promise<string[]> {
  const tag = `${width}x${height}`;
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`[console.error] ${msg.text()}`); });
  page.on('pageerror', (err) => { errors.push(`[pageerror] ${err.message}`); });

  await page.route('**/api/judge', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ error: true, source: 'error' }) });
  });
  await page.setViewportSize({ width, height });
  await page.goto('/?debug=1');
  await waitForCanvas(page);

  // Title screenshot
  await page.screenshot({ path: path.join(SCREEN_DIR, `title-${tag}.png`) });

  // Title -> Name
  await page.keyboard.press('Space');
  await page.waitForTimeout(450);
  await page.waitForSelector('input', { timeout: 10_000 });
  await page.fill('input', 'QATESTER');
  await page.getByRole('button', { name: /TO LOBBY/i }).click();
  await page.waitForTimeout(550);

  // Lobby screenshot
  await page.getByRole('button', { name: /START BRIEFING/i }).waitFor({ timeout: 10_000 });
  await page.screenshot({ path: path.join(SCREEN_DIR, `lobby-${tag}.png`) });

  // Lobby -> Briefing -> Hall
  await page.getByRole('button', { name: /START BRIEFING/i }).click();
  await page.waitForTimeout(550);
  await page.getByRole('button', { name: /ENTER THE HALL/i }).waitFor({ timeout: 10_000 });
  await page.getByRole('button', { name: /ENTER THE HALL/i }).click();
  await page.waitForTimeout(800);

  // Dismiss tutorial tip if visible
  const skipTut = page.getByRole('button', { name: /^SKIP$/i });
  if (await skipTut.isVisible().catch(() => false)) {
    await skipTut.click();
    await page.waitForTimeout(200);
  }

  // Hall screenshot
  await page.screenshot({ path: path.join(SCREEN_DIR, `hall-${tag}.png`) });

  // Open a real Debug Desk minigame via F10 QA panel and screenshot it
  await page.keyboard.press('F10');
  await page.waitForTimeout(300);
  const qaTitle = page.getByText(/QA PANEL/i);
  await expect(qaTitle).toBeVisible({ timeout: 5_000 });
  await page.getByRole('button', { name: /OPEN DEBUG TASK/i }).click();
  await page.waitForTimeout(450);
  await expect(page.getByText(/BUG HUNT/i)).toBeVisible({ timeout: 5_000 });
  await page.screenshot({ path: path.join(SCREEN_DIR, `minigame-${tag}.png`) });

  // Skip the minigame cleanly
  const skipBtn = page.getByRole('button', { name: /^SKIP$/i });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
    await page.waitForTimeout(350);
  }

  // Trigger Judge Visit via F10
  await page.keyboard.press('F10');
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: /FORCE JUDGE VISIT/i }).click();
  await page.waitForTimeout(800);
  await expect(page.getByRole('button', { name: /BE HONEST/i })).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: path.join(SCREEN_DIR, `interview-${tag}.png`) });

  // Answer both judge questions using BE HONEST to return to Hall
  for (let i = 0; i < 4; i++) {
    const honest = page.getByRole('button', { name: /BE HONEST/i });
    if (await honest.isEnabled({ timeout: 2500 }).catch(() => false)) {
      await honest.click();
    }
    const nextQ = page.getByRole('button', { name: /NEXT QUESTION|BACK TO HALL/i });
    if (await nextQ.isVisible({ timeout: 5000 }).catch(() => false)) {
      await nextQ.click();
      await page.waitForTimeout(550);
    }
    const qaReady = await page.locator('canvas').isVisible().catch(() => false);
    if (qaReady && !(await page.getByText(/TECH JUDGE/i).isVisible().catch(() => false))) break;
  }

  // Trigger Emergency Standup via F10
  await page.keyboard.press('F10');
  await page.waitForTimeout(250);
  const standupBtn = page.getByRole('button', { name: /FORCE STANDUP/i });
  if (await standupBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await standupBtn.click();
    await page.waitForTimeout(800);
    const skipVote = page.getByRole('button', { name: /SKIP VOTE/i });
    if (await skipVote.isVisible({ timeout: 3000 }).catch(() => false)) {
      await skipVote.click();
      await page.waitForTimeout(300);
    }
    const backHall = page.getByRole('button', { name: /RETURN TO HALL/i });
    if (await backHall.isVisible({ timeout: 3000 }).catch(() => false)) {
      await backHall.click();
      await page.waitForTimeout(700);
    }
  }

  // Go to Demo Day via F10
  await page.keyboard.press('F10');
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: /GO DEMO DAY/i }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(SCREEN_DIR, `demoday-${tag}.png`) });

  // Demo Day -> Recap
  await page.getByRole('button', { name: /VIEW RECAP/i }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(SCREEN_DIR, `recap-${tag}.png`) });

  // PLAY AGAIN 3 times
  for (let rep = 1; rep <= 3; rep++) {
    await page.getByRole('button', { name: /PLAY AGAIN/i }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /ENTER THE HALL/i }).click();
    await page.waitForTimeout(700);
    await page.keyboard.press('F10');
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /GO RECAP/i }).click();
    await page.waitForTimeout(700);
  }

  return errors;
}

test('smoke test at 1280x720', async ({ page }) => {
  const errors = await runFlowAtViewport(page, 1280, 720);
  expect(errors, `Errors at 1280x720:\n${errors.join('\n')}`).toEqual([]);
});

test('smoke test at 1920x1080', async ({ page }) => {
  const errors = await runFlowAtViewport(page, 1920, 1080);
  expect(errors, `Errors at 1920x1080:\n${errors.join('\n')}`).toEqual([]);
});
