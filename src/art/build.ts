import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { L } from '../engine/materials';
import { TAU, noise2, rng, Rng } from '../engine/util';
export type V3 = [number, number, number];
export type Col = V3;
export interface Fire { p: THREE.Vector3; s: number; light: number; smoke?: boolean; color?: number }
export interface Collider { k: 'c' | 'b'; x: number; z: number; r?: number; hx?: number; hz?: number; yaw?: number; top: number }
export interface Platform { x: number; z: number; hx: number; hz: number; yaw: number; y: number }
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();
const boxCache = new Map<string, THREE.BufferGeometry>();
/** Accumulates textured primitives (uv in texture repeats, layer index, tint) into one mesh. */
export class Build {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; l: number[] = []; ix: number[] = [];
  M = new THREE.Matrix4(); private st: THREE.Matrix4[] = []; r: Rng;
  fires: Fire[] = []; cols: Collider[] = []; plats: Platform[] = []; models: { id: string; m: THREE.Matrix4 }[] = []; glow: { p: number[]; c: number[]; ix: number[] } = { p: [], c: [], ix: [] };
  constructor(seed = 1) { this.r = rng(seed); }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { this.st.push(this.M.clone()); this.M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.M = this.st.pop()!; return this; }
  at(x: number, y: number, z: number, ry: number, f: () => void) { this.push(x, y, z, ry); f(); this.pop(); }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, lay: number, t: Col) {
    _v.set(x, y, z).applyMatrix4(this.M); _n.set(nx, ny, nz).applyMatrix3(_m3.setFromMatrix4(this.M)).normalize();
    this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); this.u.push(u, v); this.c.push(t[0], t[1], t[2]); this.l.push(lay); return this.p.length / 3 - 1;
  }
  private tint(t: Col, j: number): Col { const k = 1 + (this.r() - .5) * j; return [t[0] * k, t[1] * k, t[2] * k]; }
  /** log / pole / spike with slight bends and irregular radius */
  log(a: V3, b: V3, r0: number, r1 = r0, lay = L.wood, t: Col = [1, 1, 1], o: { seg?: number; bend?: number; rough?: number; rings?: number; uv?: number; cap?: boolean } = {}) {
    const seg = o.seg ?? 10, len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), rings = o.rings ?? Math.max(1, Math.min(8, Math.ceil(len / 1.1))), tt = this.tint(t, .25), sd = this.r(0, 99), uvs = o.uv ?? .55, uo = this.r(0, 3);
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new THREE.Vector3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), q = d.clone().cross(s), bend = (o.bend ?? .02) * len, ba = this.r(0, TAU), rough = o.rough ?? .08;
    const sl = (r1 - r0) / Math.max(len, .01), base = this.p.length / 3; const rep = Math.max(1, Math.round(TAU * Math.max(r0, r1) * uvs * 2)) / 2;
    for (let i = 0; i <= rings; i++) { const f = i / rings, off = Math.sin(f * Math.PI) * bend, cx = a[0] + (b[0] - a[0]) * f, cy = a[1] + (b[1] - a[1]) * f, cz = a[2] + (b[2] - a[2]) * f, ox = Math.cos(ba) * off, oy = Math.sin(ba) * off;
      for (let j = 0; j <= seg; j++) { const an = j / seg * TAU, ca = Math.cos(an), sa = Math.sin(an), jj = j % seg, r = (r0 + (r1 - r0) * f) * (1 + (noise2(jj * 1.7 + sd, f * len * 1.3 + sd) - .5) * 2 * rough); const X = s.x * (ca * r + ox) + q.x * (sa * r + oy), Y = s.y * (ca * r + ox) + q.y * (sa * r + oy), Z = s.z * (ca * r + ox) + q.z * (sa * r + oy);
        this.v(cx + X, cy + Y, cz + Z, s.x * ca + q.x * sa - d.x * sl, s.y * ca + q.y * sa - d.y * sl, s.z * ca + q.z * sa - d.z * sl, j / seg * rep + uo, f * len * uvs * .5 + uo, lay, tt); } }
    const w = seg + 1; for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const k = base + i * w + j; this.ix.push(k, k + 1, k + w + 1, k, k + w + 1, k + w); }
    if (o.cap !== false) for (const e of [0, 1]) { const R = e ? r1 : r0; if (R < .02) continue; const P = e ? b : a, sg = e ? 1 : -1, c0 = this.v(P[0], P[1], P[2], d.x * sg, d.y * sg, d.z * sg, uo, uo, lay, [tt[0] * 1.35, tt[1] * 1.3, tt[2] * 1.2]); const rb = base + (e ? rings * w : 0), st = this.p.length / 3;
      for (let j = 0; j <= seg; j++) { const k = (rb + j) * 3; this.p.push(this.p[k], this.p[k + 1], this.p[k + 2]); this.n.push(this.n[c0 * 3], this.n[c0 * 3 + 1], this.n[c0 * 3 + 2]); const an = j / seg * TAU; this.u.push(uo + Math.cos(an) * R * .6, uo + Math.sin(an) * R * .6); this.c.push(tt[0] * 1.2, tt[1] * 1.15, tt[2] * 1.05); this.l.push(lay); }
      for (let j = 0; j < seg; j++) e ? this.ix.push(c0, st + j, st + j + 1) : this.ix.push(c0, st + j + 1, st + j); }
    return this;
  }
  /** bevelled box, uv grain along its longest axis */
  box(x: number, y: number, z: number, w: number, h: number, d: number, lay = L.planks, t: Col = [1, 1, 1], o: { ry?: number; rx?: number; rz?: number; bev?: number; uv?: number; j?: number; taper?: number } = {}) {
    const bev = Math.min(o.bev ?? .025, w * .3, h * .3, d * .3), key = [w, h, d, bev].map(v => v.toFixed(3)).join(); let g = boxCache.get(key); if (!g) { g = new RoundedBoxGeometry(w, h, d, 1, bev); if (g.index) g = g.toNonIndexed(); boxCache.set(key, g); }
    const P = g.attributes.position.array, N = g.attributes.normal.array, tt = this.tint(t, o.j ?? .25), uvs = o.uv ?? .5, uo = this.r(0, 5), ax = w >= h && w >= d ? 0 : h >= d ? 1 : 2; this.push(x, y, z, o.ry ?? 0, o.rx ?? 0, o.rz ?? 0); const tp = o.taper ?? 1;
    for (let i = 0; i < P.length; i += 3) { let px = P[i], py = P[i + 1], pz = P[i + 2]; const nx = N[i], ny = N[i + 1], nz = N[i + 2], A = Math.abs(nx), B = Math.abs(ny), C = Math.abs(nz); let a: number, b: number;
      if (A > B && A > C) { a = pz; b = py; if (ax === 2) [a, b] = [py, pz]; } else if (B > C) { a = px; b = pz; if (ax === 0) [a, b] = [pz, px]; } else { a = px; b = py; if (ax === 0) [a, b] = [py, px]; }
      if (tp !== 1) { const f = 1 + (tp - 1) * (py / h + .5); px *= f; pz *= f; }
      this.ix.push(this.v(px, py, pz, nx, ny, nz, a * uvs + uo, b * uvs + uo, lay, tt)); }
    this.pop(); return this;
  }
  /** parametric sheet; f(u,v) in 0..1, wind(u,v) in 0..1 */
  sheet(nu: number, nv: number, f: (u: number, v: number) => V3, lay: number, t: Col | ((u: number, v: number) => Col), uw: number, vh: number, wind?: (u: number, v: number) => number, flip = false) {
    const b = this.p.length / 3, e = 1e-3, uo = this.r(0, 4); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), a0 = f(Math.max(u - e, 0), v), a1 = f(Math.min(u + e, 1), v), b0 = f(u, Math.max(v - e, 0)), b1 = f(u, Math.min(v + e, 1));
      const n = new THREE.Vector3(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]).cross(new THREE.Vector3(b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2])); if (n.lengthSq() < 1e-16) n.set(0, 1, 0); n.normalize(); if (flip) n.negate();
      this.v(p[0], p[1], p[2], n.x, n.y, n.z, u * uw + uo, v * vh, lay + (wind ? Math.min(.49, wind(u, v) * .49) : 0), typeof t === 'function' ? t(u, v) : t); }
    const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * w + i; flip ? this.ix.push(k, k + w + 1, k + 1, k, k + w, k + w + 1) : this.ix.push(k, k + 1, k + w + 1, k, k + w + 1, k + w); }
    return this;
  }
  /** lumpy ellipsoid (rocks, sacks, domes) */
  blob(x: number, y: number, z: number, rx: number, ry: number, rz: number, lay = L.rock, t: Col = [1, 1, 1], o: { n?: number; seg?: number; uv?: number; ang?: number } = {}) {
    const s = o.seg ?? 12, h = Math.max(4, s >> 1), sd = this.r(0, 99), am = o.n ?? .25, uv = o.uv ?? .6, tt = this.tint(t, .2), yw = this.r(0, 6), cy = Math.cos(yw), sy = Math.sin(yw);
    const f = (u: number, v: number): V3 => { const a = (u % 1) * TAU, p = v * Math.PI, dx = Math.cos(a) * Math.sin(p), dy = Math.cos(p), dz = Math.sin(a) * Math.sin(p); let k = 1 + (noise2(dx * 1.9 + sd + dy, dz * 1.9 + sd - dy) - .5) * 2 * am + (noise2(dx * 4.3 + sd + dy * 2, dz * 4.3 - dy * 3) - .5) * am * .7; if (o.ang) k = Math.round(k / o.ang) * o.ang * .6 + k * .4; const X = dx * rx * k, Z = dz * rz * k; return [x + X * cy - Z * sy, y - dy * ry * k * -1, z + X * sy + Z * cy]; };
    return this.sheet(s, h, f, lay, tt, Math.max(1, Math.round((rx + rz) * 3 * uv)), Math.max(1, ry * 3 * uv));
  }
  /** surface of revolution; profile [radius, y] */
  lathe(x: number, y: number, z: number, prof: [number, number][], lay: number, t: Col = [1, 1, 1], seg = 16, uv = .5, wob = 0) {
    const n = prof.length - 1, sd = this.r(0, 9); return this.sheet(seg, n, (u, v) => { const k = Math.min(n - 1, Math.floor(v * n)), f = v * n - k, r = prof[k][0] + (prof[k + 1][0] - prof[k][0]) * f, yy = prof[k][1] + (prof[k + 1][1] - prof[k][1]) * f, a = (u % 1) * TAU, w = 1 + (noise2(Math.cos(a) * 2 + sd, Math.sin(a) * 2 + yy) - .5) * wob; return [x + Math.cos(a) * r * w, y + yy, z + Math.sin(a) * r * w]; }, lay, this.tint(t, .15), Math.max(1, Math.round(prof[0][0] * TAU * uv)), prof.reduce((s, p, i) => i ? s + Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0, 0) * uv);
  }
  rope(x: number, y: number, z: number, R: number, r = .04, n = 3, axis: 'x' | 'y' | 'z' = 'y') { for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * r * 1.8; this.sheet(12, 6, (u, v) => { const a = (u % 1) * TAU, b = (v % 1) * TAU, q = R + Math.cos(b) * r, c = Math.cos(a) * q, s = Math.sin(a) * q, h = Math.sin(b) * r + o; return axis === 'y' ? [x + c, y - h, z + s] : axis === 'z' ? [x + c, y + s, z + h] : [x + h, y + c, z + s]; }, L.thatch, [1.7, 1.35, .95], R * 14, .3); } return this; }
  skull(x: number, y: number, z: number, s: number, ry = 0) { const B: Col = [2.6, 2.4, 2.0]; this.push(x, y, z, ry, 0, 0, s); this.blob(0, .18, 0, .2, .19, .24, L.beach, B, { n: .08, seg: 12 }); this.blob(0, .06, .2, .11, .1, .2, L.beach, B, { n: .1, seg: 10 }); for (const k of [-1, 1]) { this.blob(k * .085, .17, .2, .05, .05, .05, L.scorch, [.05, .04, .04], { n: 0, seg: 8 }); this.horn([k * .17, .26, 0], [k * .42, .34, .06], [k * .52, .6, .2], .055, B); } return this.pop(); }
  horn(a: V3, b: V3, c: V3, r: number, t: Col = [2.5, 2.2, 1.8]) { const q = (f: number, i: number) => (1 - f) * (1 - f) * a[i] + 2 * f * (1 - f) * b[i] + f * f * c[i]; const n = 7; for (let k = 0; k < n; k++) { const f = k / n, g = (k + 1) / n; this.log([q(f, 0), q(f, 1), q(f, 2)], [q(g, 0), q(g, 1), q(g, 2)], r * (1 - f * .93), r * (1 - g * .93), L.beach, t, { seg: 7, bend: 0, rough: .03, rings: 1, cap: false }); } return this; }
  spikes(pts: V3[], dir: V3, len: number, r: number, lay = L.wood, t: Col = [.9, .75, .6]) { for (const p of pts) this.log(p, [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len], r, .005, lay, t, { seg: 7, bend: 0 }); return this; }
  /** hanging cloth with emblem-dark lower border */
  cloth(x: number, y: number, z: number, w: number, h: number, t: Col, ry = 0, tatter = .3) { this.push(x, y, z, ry); const sd = this.r(0, 50); this.sheet(8, 12, (u, v) => { const e = v > .8 ? (noise2(u * 7 + sd, 3) - .3) * tatter * h * (v - .8) * 5 : 0; return [(u - .5) * w * (1 - v * .08), -v * h + e, Math.sin(u * 9 + v * 2 + sd) * .05 * w * v + Math.sin(v * 5 + sd) * .04]; }, L.cloth, (u, v) => { const em = Math.hypot((u - .5) * w, (v - .42) * h) / (w * .3), fang = Math.abs(em - 1) < .22 || (em < .8 && Math.abs(Math.abs(u - .5) * w - (v - .3) * h * .35) < w * .06); const k = v > .92 || u < .06 || u > .94 ? .45 : 1; return fang ? [1.6, 1.35, 1] : [t[0] * k, t[1] * k, t[2] * k]; }, w * .8, h * .8, (u, v) => v * v * .9); return this.pop(); }
  ember(x: number, y: number, z: number, s: number, c: Col) { _v.set(x, y, z).applyMatrix4(this.M); const g = this.glow, b = g.p.length / 3; const o = new THREE.IcosahedronGeometry(s, 0).attributes.position.array; for (let i = 0; i < o.length; i++) g.p.push(o[i] * (.8 + this.r() * .4) + [_v.x, _v.y, _v.z][i % 3]); for (let i = 0; i < o.length / 3; i++) { g.c.push(...c); g.ix.push(b + i); } return this; }
  crystal(a: V3, b: V3, r: number, c: Col) { const g = this.glow, d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), s = new THREE.Vector3(1, 0, .3).cross(d).normalize(), q = d.clone().normalize().cross(s), base = g.p.length / 3; const ring = (f: number, R: number, k: number) => { for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; _v.set(a[0] + d.x * f, a[1] + d.y * f, a[2] + d.z * f).addScaledVector(s, Math.cos(an) * R).addScaledVector(q, Math.sin(an) * R).applyMatrix4(this.M); g.p.push(_v.x, _v.y, _v.z); const kk = k * (i % 2 ? .6 : 1.15); g.c.push(c[0] * kk, c[1] * kk, c[2] * kk); } }; ring(0, r * .8, .25); ring(.72, r, .8); ring(1, .004, 1.7); for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const k = base + j * 6 + i, n = base + j * 6 + (i + 1) % 6; g.ix.push(k, n, n + 6, k, n + 6, k + 6); } return this; }
  fire(x: number, y: number, z: number, s = 1, light = 1, smoke = false) { this.fires.push({ p: new THREE.Vector3(x, y, z).applyMatrix4(this.M), s, light, smoke }); return this; }
  model(id: string, x: number, y: number, z: number, s = 1, ry = this.r(0, TAU), rx = 0) { this.models.push({ id, m: this.M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(s, s, s))) }); return this; }
  circle(x: number, z: number, r: number, top = 5) { this.cols.push({ k: 'c', x, z, r, top }); return this; }
  rect(x: number, z: number, hx: number, hz: number, top = 5, yaw = 0) { this.cols.push({ k: 'b', x, z, hx, hz, yaw, top }); return this; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aLayer', new THREE.Float32BufferAttribute(this.l, 1)); g.setIndex(this.ix); g.computeBoundingSphere(); return g; }
  glowGeometry() { if (!this.glow.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.glow.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.glow.c, 3)); g.setIndex(this.glow.ix); return g; }
}
