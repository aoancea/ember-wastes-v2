// Sculpts every character/creature: SDF volumes -> surface nets -> simplify -> auto skin weights -> public/models/chars.bin
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os'; import fs from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer'; import { mesh, grad, type Rig, type V } from './sdf.ts'; import { RACES, humanoid } from './humanoid.ts'; import { CREATURES } from './creatures.ts';
const rigs: Rig[] = [...RACES.map(humanoid), ...CREATURES.map(f => f())], all = rigs.flatMap((r, ri) => r.pieces.map(p => ({ ri, p })));
if (isMainThread) {
  const t0 = Date.now(), only = process.argv[2], idx = all.map((_, i) => i).filter(i => !only || (all[i].p.rig + '/' + all[i].p.name).includes(only)); const out: any[] = []; let n = 0; const order = idx.sort((a, b) => all[b].p.tris - all[a].p.tris);
  await Promise.all(Array.from({ length: Math.min(8, Math.max(1, os.cpus().length - 4)) }, () => new Promise<void>((ok, no) => { const w = new Worker(new URL(import.meta.url)); const nx = () => n < order.length ? w.postMessage(order[n++]) : (w.terminate(), ok()); w.on('message', m => { out[m.i] = m; nx(); }); w.on('error', no); nx(); })));
  const bufs: Buffer[] = []; let off = 0; const put = (a: ArrayBufferView) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc((4 - b.length % 4) % 4), o = off; bufs.push(b, pad); off += b.length + pad.length; return o; };
  const head = { rigs: rigs.map((r, ri) => ({ id: r.id, bones: r.bones, pieces: all.map((a, i) => ({ a, m: out[i] })).filter(x => x.a.ri === ri && x.m).map(({ a, m }) => ({ name: a.p.name, kind: a.p.kind, nv: m.pos.length / 3, ni: m.idx.length, lo: m.lo, sc: m.sc, pos: put(m.pos), nrm: put(m.nrm), col: put(m.col), si: put(m.si), sw: put(m.sw), idx: put(m.idx) })) })) };
  const js = Buffer.from(JSON.stringify(head)); const pj = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]), L = Buffer.alloc(4); L.writeUInt32LE(pj.length); if (!only) fs.writeFileSync('public/models/chars.bin', Buffer.concat([L, pj, ...bufs]));
  for (const i of idx) if (only || out[i].idx.length < 60) console.log(all[i].p.rig, all[i].p.name, out[i].pos.length / 3, 'v', out[i].idx.length / 3, 't', out[i].ms, 'ms'); console.log(idx.length, 'pieces', (off / 1e6).toFixed(1) + 'MB', Date.now() - t0, 'ms');
} else {
  await MeshoptSimplifier.ready;
  parentPort!.on('message', (i: number) => {
    const t0 = Date.now(), { ri, p } = all[i], m = mesh(p); let idx = new Uint32Array(m.I); const P = new Float32Array(m.P); if (idx.length / 3 > p.tris) idx = MeshoptSimplifier.simplify(idx, P, 3, p.tris * 3, .02)[0] as any;
    const re = new Int32Array(P.length / 3).fill(-1); let n = 0; for (const v of idx) if (re[v] < 0) re[v] = n++; const pos = new Uint16Array(n * 3), nrm = new Int8Array(n * 4), col = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), bm = new Map(rigs[ri].bones.map((b, k) => [b.n, k] as const)); const lo = p.bounds[0], sc = Math.max(...[0, 1, 2].map(k => p.bounds[1][k] - lo[k])) + p.res * 4;
    for (let v = 0; v < re.length; v++) { const k = re[v]; if (k < 0) continue; const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], g = grad(p.field, x, y, z, p.res * .7); for (let c = 0; c < 3; c++) { pos[k * 3 + c] = Math.max(0, (P[v * 3 + c] - lo[c]) / sc * 65535); nrm[k * 4 + c] = g[c] * 127; }
      const oc = p.occ ?? p.field; let ao = 0; for (const [s, w] of [[.012, .3], [.035, .35], [.09, .35]]) ao += w * Math.min(1, Math.max(0, oc(x + g[0] * s, y + g[1] * s, z + g[2] * s) / s)); ao = .35 + .65 * ao; const c = p.color ? p.color(x, y, z, g) : [1, 1, 1, 1]; for (let q = 0; q < 3; q++) col[k * 4 + q] = Math.min(255, Math.max(0, c[q]) * ao * 127); col[k * 4 + 3] = c[3] * 255;
      const cw = p.weight?.(x, y, z); let w: [number, number][] = cw ? cw.filter(e => e[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => [bm.get(e[0])!, e[1]]) : p.skin.weights(x, y, z, p.soft ?? .03, bm); const t = w.reduce((s, e) => s + e[1], 0); let r = 255; w.forEach((e, q) => { const b = q === w.length - 1 ? r : Math.min(r, Math.round(e[1] / t * 255)); si[k * 4 + q] = e[0]; sw[k * 4 + q] = b; r -= b; }); }
    parentPort!.postMessage({ i, pos, nrm, col, si, sw, idx: Uint16Array.from(idx, v => re[v]), lo, sc, ms: Date.now() - t0 });
  });
}
