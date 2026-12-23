import { clamp } from './util';
interface Ob { k: 'c' | 'b'; x: number; z: number; r: number; hx: number; hz: number; c: number; s: number; top: number }
interface Pl { x: number; z: number; hx: number; hz: number; c: number; s: number; y: number }
/** 2.5D collision: circles, oriented boxes and walkable platforms in a spatial hash. */
export class Collision {
  private cells = new Map<number, Ob[]>(); private pl: Pl[] = [];
  private key(i: number, j: number) { return (i + 4096) * 8192 + j + 4096; }
  private add(o: Ob) { const R = o.k === 'c' ? o.r : Math.hypot(o.hx, o.hz); for (let i = Math.floor((o.x - R) / 8); i <= Math.floor((o.x + R) / 8); i++) for (let j = Math.floor((o.z - R) / 8); j <= Math.floor((o.z + R) / 8); j++) { const k = this.key(i, j); (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(o); } return o; }
  circle(x: number, z: number, r: number, top: number) { return this.add({ k: 'c', x, z, r, hx: 0, hz: 0, c: 1, s: 0, top }); }
  /** yaw = rotation.y */
  box(x: number, z: number, hx: number, hz: number, yaw: number, top: number) { return this.add({ k: 'b', x, z, r: 0, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), top }); }
  remove(o: Ob) { for (const l of this.cells.values()) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } }
  platform(x: number, z: number, hx: number, hz: number, yaw: number, y: number) { this.pl.push({ x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), y }); }
  private near(x: number, z: number, r: number) { const out = new Set<Ob>(); for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) this.cells.get(this.key(i, j))?.forEach(o => out.add(o)); return out; }
  ground(x: number, z: number, h: number, feet = 1e9) { for (const p of this.pl) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx * p.c - dz * p.s) <= p.hx && Math.abs(dx * p.s + dz * p.c) <= p.hz && p.y > h && p.y <= feet + .9) h = p.y; } return h; }
  resolve(x: number, z: number, r: number, feet = -1e9): [number, number, boolean] {
    let hit = false; for (let it = 0; it < 2; it++) { let mv = false; for (const o of this.near(x, z, r + 1)) { if (feet >= o.top - .35) continue; const dx = x - o.x, dz = z - o.z;
      if (o.k === 'c') { const d2 = dx * dx + dz * dz, R = o.r + r; if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-4; x += dx / d * (R - d); z += dz / d * (R - d); mv = hit = true; } }
      else { let lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; const ex = lx - clamp(lx, -o.hx, o.hx), ez = lz - clamp(lz, -o.hz, o.hz), d2 = ex * ex + ez * ez; if (d2 < r * r) { if (d2 > 1e-8) { const d = Math.sqrt(d2); lx += ex / d * (r - d); lz += ez / d * (r - d); } else if (o.hx - Math.abs(lx) < o.hz - Math.abs(lz)) lx = Math.sign(lx || 1) * (o.hx + r); else lz = Math.sign(lz || 1) * (o.hz + r); x = o.x + lx * o.c + lz * o.s; z = o.z - lx * o.s + lz * o.c; mv = hit = true; } } }
      if (!mv) break; } return [x, z, hit]; }
  inside(x: number, z: number, y: number, pad = .3) { for (const o of this.near(x, z, pad + .5)) { if (y > o.top + .2) continue; const dx = x - o.x, dz = z - o.z; if (o.k === 'c' ? dx * dx + dz * dz < (o.r + pad) ** 2 : Math.abs(dx * o.c - dz * o.s) < o.hx + pad && Math.abs(dx * o.s + dz * o.c) < o.hz + pad) return true; } return false; }
}
