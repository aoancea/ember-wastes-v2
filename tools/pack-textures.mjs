// Packs each PBR set into two webp images: <i>_d (albedo * soft AO) and <i>_n (normal.xy, roughness).
import sharp from 'sharp'; import fs from 'node:fs';
import { LAYERS } from './asset-list.mjs';
fs.mkdirSync('public/tex', { recursive: true });
const raw = async (f, ch) => fs.existsSync(f) ? (await sharp(f).resize(1024, 1024).toColourspace(ch === 1 ? 'b-w' : 'srgb').removeAlpha().raw().toBuffer()) : null;
await Promise.all(LAYERS.map(async (id, i) => {
  const d = `assets-src/tex/${id}/`;
  const [diff, nor, rough, ao] = await Promise.all([raw(d + 'diff.jpg', 3), raw(d + 'nor.jpg', 3), raw(d + 'rough.jpg', 1), raw(d + 'ao.jpg', 1)]);
  const N = 1024 * 1024, a = Buffer.alloc(N * 3), b = Buffer.alloc(N * 3);
  let sr = 0, sg = 0, sb = 0;
  for (let p = 0; p < N; p++) {
    const k = ao ? 0.35 + 0.65 * ao[p] / 255 : 1;
    a[p * 3] = diff[p * 3] * k; a[p * 3 + 1] = diff[p * 3 + 1] * k; a[p * 3 + 2] = diff[p * 3 + 2] * k;
    sr += a[p * 3]; sg += a[p * 3 + 1]; sb += a[p * 3 + 2];
    b[p * 3] = nor[p * 3]; b[p * 3 + 1] = nor[p * 3 + 1]; b[p * 3 + 2] = rough ? rough[p] : 200;
  }
  const o = { raw: { width: 1024, height: 1024, channels: 3 } }, n = String(i).padStart(2, '0');
  await sharp(a, o).webp({ quality: 86 }).toFile(`public/tex/${n}_d.webp`);
  await sharp(b, o).webp({ quality: 90, smartSubsample: true }).toFile(`public/tex/${n}_n.webp`);
  console.log(n, id, 'avg', [sr, sg, sb].map(v => Math.round(v / N)).join(','));
}));
