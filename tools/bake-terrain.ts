// Bakes the zone heightmap + masks at 1 m resolution from data/zones.json (game coords: +z = north).
import fs from 'node:fs';
const cfg = JSON.parse(fs.readFileSync('data/zones.json', 'utf8')).terrain;
const X0 = -320, Z0 = -384, NX = 641, NZ = 769;
type F = Float32Array;
const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function hash(ix: number, iz: number, s: number) {
  let n = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(s, 144269504)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0; n = (n ^ (n >>> 16)) >>> 0;
  return (n & 0xffffff) / 0xffffff;
}
function vn(x: number, z: number, s: number) {
  const x0 = Math.floor(x), z0 = Math.floor(z); let fx = x - x0, fz = z - z0;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = hash(x0, z0, s), b = hash(x0 + 1, z0, s), c = hash(x0, z0 + 1, s), d = hash(x0 + 1, z0 + 1, s);
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}
function fbm(x: number, z: number, sc: number, o: number, seed: number) {
  let t = 0, a = 1, n = 0, f = 1 / sc; for (let i = 0; i < o; i++) { t += vn(x * f, z * f, seed + i * 101) * a; n += a; a *= .5; f *= 2; } return t / n;
}
function ridged(x: number, z: number, sc: number, o: number, seed: number) {
  let t = 0, a = 1, n = 0, f = 1 / sc; for (let i = 0; i < o; i++) { let v = vn(x * f, z * f, seed + i * 57); v = 1 - Math.abs(v * 2 - 1); t += v * v * a; n += a; a *= .5; f *= 2; } return t / n;
}
function poly(px: number, pz: number, pts: number[][]): [number, number] {
  let best = 1e9, bh = NaN;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
    if (d < best) { best = d; bh = a.length > 2 && b.length > 2 ? a[2] + (b[2] - a[2]) * t : NaN; }
  }
  return [best, bh];
}
const S = cfg.seed, BASE = cfg.plains_height;
interface M { h: number; road: number; river: number; scorch: number; rock: number; island: number; beach: number; keep: number }
function sample(X: number, Z: number, outer = false): M {
  let h = BASE + (fbm(X, Z, 70, 4, S) - .5) * 6.5 + Math.max(ridged(X, Z, 85, 3, S + 5) - .52, 0) * 18;
  h += (fbm(X, Z, 13, 3, S + 9) - .5) * 1.3;
  const st = fbm(X, Z, 120, 3, S + 7); h += ss(.55, .6, st) * 3.5 + ss(.66, .7, st) * 3;
  let rock = 0;
  const e = cfg.edges, mn = ridged(X, Z, 55, 5, S + 21), wob = (fbm(X, Z, 70, 3, S + 22) - .5) * 170;
  let mh = BASE + e.height * (.65 + .7 * mn);
  const west = ss(e.west, e.west - 30, X + wob), south = ss(e.south, e.south - 30, Z + wob), north = ss(e.north, e.north + 26, Z + wob * .5);
  const g = cfg.gate_notch, notch = ss(g.half_width, g.half_width - 10, Math.abs(X - g.x)) * ss(370, 360, Z);
  const edge = Math.max(west, south, north * (1 - notch));
  if (outer) {
    const far = Math.max(0, Math.hypot(Math.max(0, Math.abs(X) - 320), Math.max(0, Math.abs(Z) - 384)));
    const mesa = ss(.5, .56, fbm(X, Z, 420, 3, S + 301)), mesa2 = ss(.52, .57, fbm(X, Z, 260, 3, S + 302));
    mh = lerp(mh, BASE + 18 + mesa * 95 + mesa2 * 55 + mn * 26, ss(60, 420, far));
  }
  h = lerp(h, Math.max(h, mh), edge); rock = Math.max(rock, edge);
  let mass = 0; const mr = ridged(X, Z, 48, 5, S + 33), mw = (fbm(X, Z, 30, 3, S + 31) - .5) * 40;
  for (const m of cfg.massifs) {
    const r = Math.hypot(X - m.center[0], Z - m.center[1]) + mw, mm = ss(m.radius, m.radius * .62, r);
    if (mm <= 0) continue;
    h = lerp(h, Math.max(h, BASE + m.height * (.6 + .75 * mr) * (.55 + .45 * ss(m.radius, m.radius * .3, r))), mm); mass = Math.max(mass, mm);
  }
  rock = Math.max(rock, mass); const scorch = mass * ss(60, 110, Z) * ss(-40, -90, X);
  // layered strata on rocky masses
  if (rock > .02) { const sH = 5.2, q = (h + (fbm(X, Z, 40, 2, S + 77) - .5) * 5) / sH, f = q - Math.floor(q); h = lerp(h, h + (ss(.45, .95, f) - f) * sH, .75 * rock); }
  let keep = 0;
  for (const b of cfg.basins) {
    const r = Math.hypot(X - b.center[0], Z - b.center[1]) + (fbm(X, Z, 22, 3, S + 44) - .5) * 16;
    const ring = ss(b.inner, b.inner + 7, r) * ss(b.outer + 26, b.outer, r);
    let wall = b.floor + b.wall * ring * (.8 + .35 * ridged(X, Z, 20, 3, S + 45));
    const q = wall / 4.4, f = q - Math.floor(q); wall = lerp(wall, wall + (ss(.4, .95, f) - f) * 4.4, .7 * ring);
    h = Math.max(h, wall); rock = Math.max(rock, ring);
    const inside = ss(b.inner + 1, b.inner - 6, r); h = lerp(h, b.floor + (fbm(X, Z, 18, 3, S + 46) - .5) * 1.6, inside); keep = Math.max(keep, inside); rock *= 1 - inside;
  }
  for (const m of cfg.mesas) {
    const r = Math.hypot(X - m.center[0], Z - m.center[1]) + (fbm(X, Z, 11, 3, S + 51) - .5) * 9;
    const cl = ss(m.radius + 3, m.radius - 3, r), ta = ss(m.radius + 18, m.radius, r);
    if (ta <= 0) continue;
    let k = cl * .86 + ta * .14; const q = k * 3.2, f = q - Math.floor(q); k = lerp(k, (Math.floor(q) + ss(.25, .8, f)) / 3.2, .5 * (1 - cl * .5)); k = Math.min(k, 1);
    h = Math.max(h, lerp(h, BASE + m.height + (fbm(X, Z, 9, 3, S + 52) - .5) * 1.5, k)); rock = Math.max(rock, cl * (cl < .97 ? 1 : .3));
  }
  let river = 0;
  for (const rb of cfg.riverbeds) {
    const d = poly(X, Z, rb.points)[0] + (fbm(X, Z, 9, 3, S + 61) - .5) * 3, hf = rb.width / 2;
    h -= rb.depth * ss(hf + 4, hf - 2, d); river = Math.max(river, ss(hf + 1, hf - 2.5, d));
  }
  let cx = cfg.coast.base; for (const [a, f, p] of cfg.coast.waves) cx += a * Math.sin(Z * f + p);
  cx += (fbm(0, Z, 30, 2, S + 71) - .5) * 10;
  const d = X - cx; const bch = Math.max(d < 0 ? -d * .085 : -d * .085 - ss(6, 60, d) * 8, -13) + .05, sb = ss(-50, -12, d);
  h = lerp(h, bch, sb); rock *= 1 - sb; let beach = ss(-46, -22, d), island = 0;
  for (const i of cfg.islands) {
    const r = Math.hypot(X - i.center[0], Z - i.center[1]) + (fbm(X, Z, 10, 3, S + 81) - .5) * 7, R = i.radius;
    if (r < R * 1.35) h = Math.max(h, (i.height + 3.5) * ss(R * 1.35, R * .35, r) - 3.5 + (fbm(X, Z, 7, 3, S + 82) - .5) * .8 * ss(R, R * .5, r));
    island = Math.max(island, ss(R * 1.1, R * .6, r));
  }
  let road = 0;
  for (const p of cfg.paths) {
    const [dd, ph] = poly(X, Z, p.points); if (dd > 40) continue;
    if (p.carve_width > 0 && !Number.isNaN(ph)) {
      const hf = p.carve_width / 2, m = ss(hf, hf - 6, dd + (fbm(X, Z, 8, 2, S + 91) - .5) * 4);
      h = lerp(h, ph + (fbm(X, Z, 6, 2, S + 92) - .5) * .6, m); rock *= 1 - m; keep = Math.max(keep, m);
    }
    if (p.road_width > 0) { const hf = p.road_width / 2; road = Math.max(road, ss(hf + 1.5, hf - 1, dd + (fbm(X, Z, 5, 3, S + 93) - .5) * 1.6)); keep = Math.max(keep, ss(hf + 4, hf, dd)); }
  }
  for (const p of cfg.pads) {
    const m = ss(p.radius + p.edge, p.radius, Math.hypot(X - p.center[0], Z - p.center[1])); if (m <= 0) continue;
    const t = p.height ?? (p._h ??= sample0(p.center[0], p.center[1], p)); h = lerp(h, t + (fbm(X, Z, 12, 3, S + 95) - .5) * .5, m); keep = Math.max(keep, m); rock *= 1 - m;
  }
  return { h: clamp(h, -14, 190), road, river, scorch, rock, island, beach, keep };
}
function sample0(x: number, z: number, pad: any) { const pads = cfg.pads; cfg.pads = pads.filter((p: any) => p !== pad); const h = sample(x, z).h; cfg.pads = pads; return h; }

// give height-less points of carved roads the natural ground height so ramps are continuous
{ const all = cfg.paths; for (const p of all) if (p.carve_width > 0) { cfg.paths = []; for (const q of p.points) if (q.length < 3) q.push(sample(q[0], q[1]).h); cfg.paths = all; } }
let t0 = Date.now(); const lap = (s: string) => { console.log(s, Date.now() - t0, 'ms'); t0 = Date.now(); };
const N = NX * NZ, H: F = new Float32Array(N), masks = new Uint8Array(N * 8), keep: F = new Float32Array(N), rockM: F = new Float32Array(N), roadM: F = new Float32Array(N);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const k = j * NX + i, m = sample(X0 + i, Z0 + j); H[k] = m.h; keep[k] = Math.max(m.keep, m.beach, m.island); rockM[k] = m.rock; roadM[k] = m.road;
  masks.set([m.road * 255, m.river * 255, m.scorch * 255, m.rock * 255, m.island * 255, m.beach * 255], k * 8);
}
lap('heights');
// hydraulic erosion (droplets), protecting roads, towns and beaches
let seed = 12345; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const H0 = H.slice(), flow: F = new Float32Array(N);
for (let n = 0; n < 420000; n++) {
  let x = 2 + rnd() * (NX - 5), z = 2 + rnd() * (NZ - 5), dx = 0, dz = 0, sp = 1, w = 1, sed = 0;
  for (let l = 0; l < 48; l++) {
    const i = x | 0, j = z | 0, u = x - i, v = z - j, k = j * NX + i, a = H[k], b = H[k + 1], c = H[k + NX], d = H[k + NX + 1];
    const gx = (b - a) * (1 - v) + (d - c) * v, gz = (c - a) * (1 - u) + (d - b) * u, h = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
    dx = dx * .12 - gx * .88; dz = dz * .12 - gz * .88; const L = Math.hypot(dx, dz); if (L < 1e-5) break; dx /= L; dz /= L;
    const nx = x + dx, nz = z + dz; if (nx < 2 || nz < 2 || nx > NX - 3 || nz > NZ - 3) break;
    const i2 = nx | 0, j2 = nz | 0, u2 = nx - i2, v2 = nz - j2, k2 = j2 * NX + i2;
    const h2 = H[k2] * (1 - u2) * (1 - v2) + H[k2 + 1] * u2 * (1 - v2) + H[k2 + NX] * (1 - u2) * v2 + H[k2 + NX + 1] * u2 * v2, dh = h2 - h;
    if (h < .3) break;
    const cap = Math.max(-dh, .012) * sp * w * 3.2; let amt: number;
    if (sed > cap || dh > 0) { amt = dh > 0 ? Math.min(dh, sed) : (sed - cap) * .25; sed -= amt; } else { amt = -Math.min((cap - sed) * .28, -dh); amt *= .15 + .85 * (1 - keep[k]); sed -= amt; }
    H[k] += amt * (1 - u) * (1 - v); H[k + 1] += amt * u * (1 - v); H[k + NX] += amt * (1 - u) * v; H[k + NX + 1] += amt * u * v;
    flow[k] += w; sp = Math.sqrt(Math.max(0, sp * sp - dh * 4)); sp = Math.min(sp, 5); w *= .965; x = nx; z = nz;
  }
}
lap('erosion');
for (let k = 0; k < N; k++) { H[k] = lerp(H[k], H0[k], Math.min(1, keep[k] * .92)); H[k] = clamp(H[k], H0[k] - 5, H0[k] + 4); }
const blur = (src: F, r: number) => { const o = src.slice(), t = src.slice(); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let s = 0, c = 0; for (let d = -r; d <= r; d++) { const q = i + d; if (q >= 0 && q < NX) { s += src[j * NX + q]; c++; } } t[j * NX + i] = s / c; } for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let s = 0, c = 0; for (let d = -r; d <= r; d++) { const q = j + d; if (q >= 0 && q < NZ) { s += t[q * NX + i]; c++; } } o[j * NX + i] = s / c; } return o; };
const b1 = blur(H, 1), b4 = blur(H, 3);
for (let k = 0; k < N; k++) { H[k] = lerp(H[k], b1[k], .45 * (1 - rockM[k] * .7)); H[k] = lerp(H[k], b4[k], roadM[k] * .8); }
for (let it = 0; it < 6; it++) for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i, a = (H[k - 1] + H[k + 1] + H[k - NX] + H[k + NX] + H[k - NX - 1] + H[k + NX + 1] + H[k - NX + 1] + H[k + NX - 1]) / 8, d = H[k] - a; if (d > .7) H[k] = a + .7; else if (d < -.9) H[k] = a - .9; }
lap('smooth');
// sky visibility (horizon scan, 12 directions)
const dirs = Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * 6.2832), Math.sin(i / 12 * 6.2832)]), steps = [1, 2, 3.5, 6, 10, 16, 26, 42];
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const k = j * NX + i, h = H[k]; let occ = 0;
  for (const [dx, dz] of dirs) { let mx = 0; for (const s of steps) { const x = Math.round(i + dx * s), z = Math.round(j + dz * s); if (x < 0 || z < 0 || x >= NX || z >= NZ) break; const t = (H[z * NX + x] - h) / s; if (t > mx) mx = t; } occ += 1 / (1 + mx * mx); }
  masks[k * 8 + 6] = clamp(occ / 12) * 255; masks[k * 8 + 7] = clamp(Math.log1p(flow[k]) / 5) * 255;
}
lap('ao');
const u16 = new Uint16Array(N); for (let k = 0; k < N; k++) u16[k] = Math.round((H[k] + 20) / 220 * 65535);
// coarse surroundings
const OS = 20, ON = 181, o16 = new Uint16Array(ON * ON);
for (let j = 0; j < ON; j++) for (let i = 0; i < ON; i++) { const X = (i - 90) * OS, Z = (j - 90) * OS; let h = sample(X, Z, true).h; if (Math.abs(X) < 312 && Math.abs(Z) < 376) h = -19; o16[j * ON + i] = Math.round((h + 20) / 220 * 65535); }
lap('outer');
fs.mkdirSync('public/world', { recursive: true });
fs.writeFileSync('public/world/height.bin', u16); fs.writeFileSync('public/world/masks.bin', masks); fs.writeFileSync('public/world/outer.bin', o16);
// preview
const { default: sharp } = await import('sharp'); const px = Buffer.alloc(N * 3);
for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = (NZ - 1 - j) * NX + i, nx = H[k - 1] - H[k + 1], nz = H[k - NX] - H[k + NX], l = clamp((nx * -.5 + nz * .5 + 1.2) / Math.hypot(nx, 2, nz)) * masks[k * 8 + 6] / 255, w = H[k] < 0; const o = (j * NX + i) * 3; px[o] = (w ? 40 : 235) * l; px[o + 1] = (w ? 110 : 150 + H[k]) * l; px[o + 2] = (w ? 150 : 100 + H[k]) * l; if (masks[k * 8] > 128) px[o + 2] = 0; }
fs.mkdirSync('shots', { recursive: true }); await sharp(px, { raw: { width: NX, height: NZ, channels: 3 } }).png().toFile('shots/terrain.png');
