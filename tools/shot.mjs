// Dev helper: node tools/shot.mjs <outdir> <json [[name, x,gz,dy, tx,tgz,tdy, hour],...]> [query]
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const [out, js, query = ''] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('console', m => { const t = m.text(); if (!/GPU stall|\[vite\]/.test(t)) console.log(t.slice(0, 1500)); }); p.on('pageerror', e => console.log('ERR', e.message, (e.stack ?? '').slice(0, 600)));
await p.goto('http://localhost:5173/' + query); await p.waitForFunction(() => window.ready, null, { timeout: 50000 });
for (const [n, ...a] of JSON.parse(js)) { const tr = await p.evaluate(a => window.shot(...a), a); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 }); console.log(n, 'tris', tr); }
console.log('ms/frame', await p.evaluate(() => window.bench())); await b.close();
