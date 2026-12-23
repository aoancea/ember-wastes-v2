// Downloads the CC0 source assets into assets-src/ (skips files that already exist).
import fs from 'node:fs'; import path from 'node:path';
import { LAYERS, MODELS } from './asset-list.mjs';
const UA = { headers: { 'User-Agent': 'game-asset-fetcher' } };
const get = async (u) => { for (let i = 0; ; i++) { try { const r = await fetch(u, UA); if (!r.ok) throw new Error(r.status + ' ' + u); return r; } catch (e) { if (i > 3) throw e; } } };
const save = async (u, f) => { if (fs.existsSync(f)) return; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await (await get(u)).arrayBuffer())); };
const jobs = [];
for (const id of LAYERS) jobs.push(async () => {
  const f = await (await get('https://api.polyhaven.com/files/' + id)).json();
  for (const [k, out] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough'], ['AO', 'ao'], ['Displacement', 'disp']]) {
    if (f[k]) await save(f[k]['1k'].jpg.url, `assets-src/tex/${id}/${out}.jpg`); else console.log('no', k, id);
  }
});
for (const id of Object.keys(MODELS)) jobs.push(async () => {
  const f = (await (await get('https://api.polyhaven.com/files/' + id)).json()).gltf['1k'].gltf;
  await save(f.url, `assets-src/models/${id}/${id}.gltf`);
  for (const [p, v] of Object.entries(f.include)) await save(v.url, `assets-src/models/${id}/${p}`);
  console.log('ok', id);
});
let n = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (n < jobs.length) { const j = jobs[n++]; try { await j(); } catch (e) { console.log('FAIL', e.message); } } }));
