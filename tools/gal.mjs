// Dev helper: renders model line-ups. node tools/gal.mjs <json [[name, ...args], ...]>
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('console', m => { const t = m.text(); if (!/GPU stall|\[vite\]|X3595/.test(t)) console.log(t.slice(0, 1200)); }); p.on('pageerror', e => console.log('ERR', e.message, (e.stack ?? '').slice(0, 700)));
await p.goto('http://localhost:5173/?dev'); await p.waitForFunction(() => window.ready, null, { timeout: 50000 });
for (const [n, ...a] of JSON.parse(process.argv[2])) { await p.evaluate(a => window.gallery(...a), a); await p.screenshot({ path: `shots/${n}.jpg`, type: 'jpeg', quality: 88 }); } await b.close();
