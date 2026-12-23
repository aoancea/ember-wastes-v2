// Simplifies photoscanned models into game LODs. Usage: node tools/pack-models.mjs [shard] [shards]
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, textureCompress, flatten, join, quantize, unpartition } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp'; import fs from 'node:fs';
import { MODELS } from './asset-list.mjs';
const [shard = 0, shards = 1] = process.argv.slice(2).map(Number);
await MeshoptSimplifier.ready;
fs.mkdirSync('public/models', { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const tris = d => d.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((s, p) => s + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0);
for (const [i, [id, lods]] of Object.entries(MODELS).entries()) {
  if (i % shards !== shard) continue;
  for (const [l, budget] of lods.entries()) {
    const out = `public/models/${id}${l ? '_lod' + l : ''}.glb`;
    if (fs.existsSync(out)) continue;
    const doc = await io.read(`assets-src/models/${id}/${id}.gltf`);
    const n0 = tris(doc);
    await doc.transform(dedup({ propertyTypes: [PropertyType.MATERIAL, PropertyType.TEXTURE] }), flatten(), weld());
    if (n0 > budget) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: budget / n0, error: l ? 0.2 : 0.05, lockBorder: false }));
    const s = l ? 512 : 1024;
    await doc.transform(prune({ keepAttributes: false }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [s, s], quality: 84 }), quantize({ quantizePosition: 14 }), unpartition());
    await io.write(out, doc);
    console.log(id, 'lod' + l, Math.round(n0), '->', Math.round(tris(doc)), (fs.statSync(out).size / 1024 | 0) + 'KB', 'meshes', doc.getRoot().listMeshes().length);
  }
}
