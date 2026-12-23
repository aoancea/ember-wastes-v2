import type { World } from '../engine/world'; import { ev, mitigation } from './data'; import { clamp } from '../engine/util'; import { resolveMine } from './mine-shape'; import type { Model } from '../art/anim';
export const inMine = (x: number) => x > 1000;
/** Kinematic mover: slopes, jumping, swimming, obstacles, bounds. */
export class Motor {
  y: number; vy = 0; grounded = true; swimming = false; last = 0; blocked = false; fall0: number; landed = 0; sea = false;
  constructor(public w: World, public x: number, public z: number, public r = .5) { this.y = this.fall0 = w.ground(x, z); }
  teleport(x: number, z: number) { this.x = x; this.z = z; this.y = this.w.ground(x, z); this.vy = 0; this.grounded = true; this.swimming = false; }
  private ok(cur: number, x: number, z: number, d: number) { const g = this.w.ground(x, z, this.y); if (!this.grounded || this.swimming) return g <= this.y + .6; const rise = g - cur; return rise <= .25 || rise / Math.max(d, 1e-4) <= 1.35; }
  move(dt: number, wx: number, wz: number, speed: number, jump = false) {
    const w = this.w, ox = this.x, oz = this.z, mine = inMine(ox), cur = w.ground(ox, oz, this.y); this.swimming = !mine && -cur > 1.35 && this.y <= -1; if (this.swimming) speed *= .62; const l = Math.hypot(wx, wz); this.blocked = false;
    if (l > 1e-4) { wx /= l; wz /= l; const st = speed * dt * Math.min(l, 1); if (this.ok(cur, ox + wx * st, oz + wz * st, st)) { this.x += wx * st; this.z += wz * st; } else { this.blocked = true; if (Math.abs(wx) > .1 && this.ok(cur, ox + wx * st, oz, Math.abs(wx * st))) this.x += wx * st; else if (Math.abs(wz) > .1 && this.ok(cur, ox, oz + wz * st, Math.abs(wz * st))) this.z += wz * st; } }
    let hit: boolean; if (mine) { [this.x, this.z, hit] = resolveMine(this.x, this.z, this.r); if (hit) this.blocked = true; } [this.x, this.z, hit] = w.col.resolve(this.x, this.z, this.r, this.y); if (hit) this.blocked = true;
    this.sea = false; if (!mine) { if (this.x > 300) { this.x = 300; this.sea = true; } this.x = Math.max(-308, this.x); this.z = clamp(this.z, -372, 372); }
    const g = w.ground(this.x, this.z, this.y), wy = -1.15; this.landed = 0;
    if (!mine && -g > 1.35 && this.y <= wy + .3 && this.vy <= 0) { this.swimming = true; this.y += (wy - this.y) * Math.min(dt * 6, 1); this.vy = 0; this.grounded = false; this.fall0 = this.y; }
    else if (this.grounded) { if (jump) { this.vy = 9; this.grounded = false; this.fall0 = this.y; this.y += this.vy * dt; } else if (g >= this.y - .8) this.y = g; else { this.grounded = false; this.fall0 = this.y; } }
    else { this.vy -= 26 * dt; this.y += this.vy * dt; if (this.y <= g) { this.landed = this.fall0 - g; this.y = g; this.vy = 0; this.grounded = true; } else if (this.vy > 0) this.fall0 = Math.max(this.fall0, this.y); }
    if (!mine && this.grounded && !this.swimming) { const h = w.terrain.height(this.x, this.z); if (g <= h + .01) { const n = w.terrain.normal(this.x, this.z); if (n.y < .55) { this.x += n.x * 7 * dt; this.z += n.z * 7 * dt; this.y = w.ground(this.x, this.z, this.y); } } }
    return this.last = dt > 0 ? Math.hypot(this.x - ox, this.z - oz) / dt : 0;
  }
}
export interface Aura { id: string; name: string; dur: number; left: number; src?: Unit | null; debuff: boolean; tick: number; tt: number; dmg: number; school: string; mods: Record<string, number>; icon: string }
export const aura = (id: string, name: string, dur: number, src: Unit | null, o: Partial<Aura> = {}): Aura => ({ id, name, dur, left: dur, src, debuff: true, tick: 0, dmg: 0, school: 'physical', mods: {}, icon: id, ...o, tt: o.tick ?? 0 });
export interface Hit { school?: string; crit?: boolean; kind?: string; ability?: string }
export abstract class Unit {
  faction = 'hostile'; isPlayer = false; hp = 1; maxHp = 1; res = 0; maxRes = 0; resType = ''; baseArmor = 0; dead = false; auras: Aura[] = []; target: Unit | null = null; combatT = 0; radius = .6; height = 2; elite = false; boss = false; lastAttacker: Unit | null = null; owner?: Unit; targetable = true; yaw = 0; m!: Motor; model!: Model; title = '';
  constructor(public name: string, public level: number) { }
  get x() { return this.m.x; } get y() { return this.m.y; } get z() { return this.m.z; }
  dist(o: { x: number; z: number }) { return Math.hypot(this.x - o.x, this.z - o.z); }
  get inCombat() { return this.combatT > 0; } enterCombat(s = 6) { this.combatT = Math.max(this.combatT, s); }
  mod(k: string) { let t = 0; for (const a of this.auras) t += a.mods[k] ?? 0; return t; }
  get armor() { let m = 1; for (const a of this.auras) if (a.mods.armor_mult) m *= a.mods.armor_mult; return Math.max(0, (this.baseArmor + this.mod('armor')) * m); }
  get stunned() { return this.auras.some(a => a.mods.stun); } get speedFactor() { let s = 0; for (const a of this.auras) s = Math.max(s, a.mods.slow ?? 0); return Math.max(.2, 1 - s); } get haste() { return 1 + this.mod('haste'); } get taken() { return Math.max(.1, 1 - this.mod('dr')); }
  addAura(a: Aura) { this.auras = this.auras.filter(e => !(e.id === a.id && e.src === a.src)); this.auras.push(a); ev.emit('aura', { unit: this, a }); }
  tickAuras(dt: number) { if (!this.auras.length) return; for (const a of [...this.auras]) { a.left -= dt; if (a.tick) { a.tt -= dt; while (a.tt <= 0 && !this.dead) { a.tt += a.tick; if (a.dmg) this.hurt(a.dmg, a.src ?? null, { school: a.school, kind: 'dot', ability: a.name }); } } if (this.dead) { this.auras = []; return; } } this.auras = this.auras.filter(a => a.left > 0); }
  hurt(amount: number, src: Unit | null, h: Hit = {}): number {
    if (this.dead || amount <= 0) return 0; const school = h.school ?? 'physical', kind = h.kind ?? 'melee'; if (school === 'physical' && kind !== 'dot' && kind !== 'true') amount *= 1 - mitigation(this.armor, src?.level ?? this.level); const d = Math.max(1, Math.round(amount * this.taken));
    this.hp -= d; this.lastAttacker = src; this.enterCombat(); if (src && !src.dead) src.enterCombat(); this.model?.flash(); ev.emit('damage', { target: this, src, amount: d, ...h, school, kind }); if (this.hp <= 0) { this.hp = 0; this.die(src); } return d;
  }
  heal(a: number, crit = false) { if (this.dead) return 0; const b = this.hp; this.hp = Math.min(this.maxHp, this.hp + a); const d = Math.round(this.hp - b); if (d > 0) ev.emit('heal', { target: this, amount: d, crit }); return d; }
  die(killer: Unit | null) { this.dead = true; this.auras = []; this.model?.die(); ev.emit('died', { unit: this, killer }); }
  missed(src: Unit, result: string) { ev.emit('miss', { target: this, src, result }); }
  hostile(o: Unit | null) { return !!o && (this.faction === 'hostile') !== (o.faction === 'hostile'); }
}
