import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
const OUT = '/private/tmp/claude-502/-Users-KaterinaHuezo/aef3a029-49e4-472f-97f7-931efb8d2f1e/scratchpad';
const exe = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 400, height: 900 } });
await page.goto('http://localhost:4180/?view=pager', { waitUntil: 'networkidle' });
// wait for the demo spawn (~10s) + a tick for the snapshot push
await page.waitForTimeout(13000);
await page.screenshot({ path: `${OUT}/pager-red.png` });
await page.click('text=ON MY WAY');
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/pager-amber.png` });
await page.click('text=FIXED. CLEAR');
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/pager-green.png` });
await browser.close();
console.log('done');
