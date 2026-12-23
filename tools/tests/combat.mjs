// Every class uses every ability on real enemies.
export default async ({ p, shot, E }) => {
  const only = process.argv[3]; await E(() => { window.hold = true; });
  for (const [race, cls] of [['orc', 'warrior'], ['troll', 'hunter'], ['troll', 'shaman']]) { if (only && cls !== only) continue;
    const r = await E(async ([race, cls]) => {
      G.newGame(race, cls, 'T' + cls, {}); const P = G.p; for (let i = 0; i < 9; i++) P.gainXp(P.xpNeed); for (const a of P.c.abilities) P.known[a] = 2; const gear = { warrior: ['tunnelmaw_crusher', 'warlords_hauberk', 'ember_crested_helm'], hunter: ['ridgestalker_bow', 'scaled_lizardhide_vest', 'hawkeye_bandana'], shaman: ['spiritbound_mace', 'spiritweave_robe', 'seers_circlet'] }[cls]; for (const i of gear) { P.inv.add(i, 1, true); P.equip(i, P.inv.slots.findIndex(s => s?.id === i)); } G.ui.refresh(); G.ui.enter();
      const e = G.enemies.filter(e => e.type.includes('boar') && !e.dead && !e.mine)[0], out = { lvl: P.level, hp: P.maxHp, enemy: e.type, used: {} }; e.maxHp = e.hp = 1500; const [x, z] = [e.x, e.z]; P.m.teleport(x + (cls === 'warrior' ? 16 : 11), z + 6); P.face(e); P.vyaw = P.yaw; G.cam.yaw = P.yaw + .5; G.cam.pitch = .22; G.cam.want = 7; run(.6); G.setTarget(e); window.e0 = e; return out; }, [race, cls]);
    const order = cls === 'warrior' ? [1, 0, 2, 3, 4] : [0, 1, 2, 3, 4]; const T = { warrior: [.32, .3, .38, .3, .5], hunter: [.45, .45, .95, .9, .8], shaman: [1.9, .3, 2.3, 2.6, 1.72] }[cls];
    for (const [k, i] of order.entries()) { const u = await E(([i, t]) => { const P = G.p; P.res = P.maxRes; P.hp = Math.max(P.hp, P.maxHp * .6); P.gcd = 0; const id = P.c.abilities[i], h = e0.hp, w = P.why(id); P.slot(i); run(t); return [id, w, h, e0.hp, P.cast?.id, Object.keys(P.cds), e0.auras.map(a => a.id)]; }, [i, T[cls === 'warrior' ? k : i]]); console.log(cls, JSON.stringify(u)); await shot(`c_${cls}_${i}`); await E(() => run(2.6)); }
    console.log(cls, JSON.stringify(r), JSON.stringify(await E(() => { const P = G.p; run(6); const hp = e0.hp; e0.hp = 5; run(5); const l = e0.loot; if (e0.dead) { P.m.teleport(e0.x + 1, e0.z); G.use(); G.ui.takeAll(); } run(.2); return { hp, dead: e0.dead, state: e0.state, loot: l, bag: P.inv.slots.filter(Boolean).length, comp: G.comp.units.length, php: P.hp, d: P.dist(e0), auto: P.auto, tgt: G.target?.name }; })));
  }
};
