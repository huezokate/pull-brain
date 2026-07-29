import { chromium } from 'playwright-core';
import { homedir } from 'node:os';

const OUT = '/private/tmp/claude-502/-Users-KaterinaHuezo/aef3a029-49e4-472f-97f7-931efb8d2f1e/scratchpad';
const exe = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto('http://localhost:4180/', { waitUntil: 'networkidle' });
// Alert fires ~13 s in; pressure needs ~10 s to peak. Screenshot at 26 s.
await page.waitForTimeout(26000);
await page.screenshot({ path: `${OUT}/pull-brain-hot.png` });
// Clear the alert, then catch the exhale mid-decay (~1.5 s after ack).
await page.click('text=Removed — clear alert');
await page.waitForTimeout(1500);
await page.screenshot({ path: `${OUT}/pull-brain-cooling.png` });
await browser.close();
console.log('done');
