import ITEMS from '../../data/items.json'; import AB from '../../data/abilities.json'; import CL from '../../data/classes.json'; import LV from '../../data/levels.json'; import EN from '../../data/enemies.json'; import NP from '../../data/npcs.json'; import QU from '../../data/quests.json';
export const items: Record<string, any> = (ITEMS as any).items, abilities: Record<string, any> = AB as any, classes: Record<string, any> = CL as any, levels: any = LV, enemies: any = EN, npcs: Record<string, any> = NP as any, quests: Record<string, any> = (QU as any).quests, objects: Record<string, any> = (QU as any).objects;
export type Ev = Record<string, any>;
class Bus { private m = new Map<string, ((e: any) => void)[]>(); on(n: string, f: (e: any) => void) { (this.m.get(n) ?? this.m.set(n, []).get(n)!).push(f); } emit(n: string, e: Ev = {}) { this.m.get(n)?.forEach(f => f(e)); } }
export const ev = new Bus();
export const msg = (text: string, color = '#ff6a55') => ev.emit('message', { text, color }), chat = (text: string, color = '#e8d9b8') => ev.emit('chat', { text, color }), snd = (name: string, at?: { x: number; z: number }, v = 1) => ev.emit('sound', { name, at, v });
export const GOLD = '#ffd45a', RED = '#ff6a55', EQUIP = ['weapon', 'head', 'chest', 'legs', 'boots'], SLOT: Record<string, string> = { weapon: 'Weapon', head: 'Head', chest: 'Chest', legs: 'Legs', boots: 'Feet' }, STAT: Record<string, string> = { armor: 'Armor', strength: 'Strength', agility: 'Agility', intellect: 'Intellect', stamina: 'Stamina', spell_power: 'Spell Power', attack_power: 'Attack Power' };
export const RARITY: Record<string, string> = { poor: '#9d9d9d', common: '#f3ead8', uncommon: '#4be04b', rare: '#4a9dff' };
export const sellPrice = (id: string) => { const i = items[id], p = i.price ?? 0; return p <= 0 ? 0 : i.slot === 'junk' ? p : Math.max(1, Math.floor(p / 4)); }, dps = (i: any) => i.damage ? (i.damage[0] + i.damage[1]) / 2 / (i.speed ?? 2) : 0;
// ---- formulas
export const mitigation = (armor: number, lvl: number) => armor <= 0 ? 0 : Math.min(.75, armor / (armor + 400 + 85 * lvl));
export function rollAttack(a: number, d: number, crit: number, dodge = true) { let r = Math.random(); const df = d - a, m = Math.max(0, .05 + .02 * df), dg = dodge ? Math.max(0, .04 + .01 * df) : 0; if (r < m) return 'miss'; r -= m; if (r < dg) return 'dodge'; r -= dg; return r < Math.max(0, crit - .01 * Math.max(df, 0)) ? 'crit' : 'hit'; }
export function difficulty(p: number, m: number) { const d = m - p; return d >= 5 ? 'red' : d >= 3 ? 'orange' : d >= -2 ? 'yellow' : d >= -4 ? 'green' : 'grey'; }
export const DIFF: Record<string, string> = { grey: '#9d9d9d', green: '#4fd44f', yellow: '#ffe14a', orange: '#ff9438', red: '#ff4a3a' };
export function killXp(p: number, m: number, elite: boolean) { const c = levels.kill_xp; if (difficulty(p, m) === 'grey') return 0; const d = m - p; return Math.round((c.base + c.per_level * m) * (d > 0 ? 1 + .08 * Math.min(d, 4) : Math.max(.2, 1 + d * .16)) * (elite ? 2 : 1)); }
export const aggroRadius = (b: number, p: number, m: number) => b <= 0 ? 0 : Math.max(3.5, Math.min(b + (m - p) * 1.2, b * 1.9));
