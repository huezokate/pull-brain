// Dev-only smoke driver: screenshot both views + a theme command.
// Usage: npx vite preview --port 4180 & node scripts/screenshot.mjs
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';

const OUT = process.env.SHOT_DIR ?? '/tmp';
const exe = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1280, height: 1200 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto('http://localhost:4180/', { waitUntil: 'networkidle' });
await page.waitForSelector('text=live capture feed');
await page.screenshot({ path: `${OUT}/pull-brain-facility.png`, fullPage: true });

await page.click('text=Impact');
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/pull-brain-impact.png`, fullPage: true });

await page.setViewportSize({ width: 400, height: 860 });
await page.goto('http://localhost:4180/?view=pager', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/pull-brain-pager.png`, fullPage: true });
await page.setViewportSize({ width: 1280, height: 1200 });
await page.goto('http://localhost:4180/', { waitUntil: 'networkidle' });

await page.click('text=Facility');
await page.fill('input[placeholder*="theme signal"]', 'night shift');
await page.press('input[placeholder*="theme signal"]', 'Enter');
await page.waitForTimeout(700);
await page.screenshot({ path: `${OUT}/pull-brain-nightshift.png`, fullPage: true });

console.log(errors.length ? `CONSOLE ERRORS:\n${errors.join('\n')}` : 'no console errors');
await browser.close();
