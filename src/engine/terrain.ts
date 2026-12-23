import * as THREE from 'three';
import { terrainMaterial, patch, G, NOISE_GLSL } from './materials';
import { SKY_GLSL, SKY_U } from './sky';
import { clamp } from './util';
export const NX = 641, NZ = 769;
/** World space: x east, y up, z south (three.js right handed). Height row j <-> z = 384 - j. */
export class Terrain {
  H!: Float32Array; M!: Uint8Array; tex!: THREE.DataTexture; mA!: THREE.DataTexture; mB!: THREE.DataTexture; group = new THREE.Group(); private chunks: { x: number; z: number; lod: THREE.Mesh[] }[] = []; water!: THREE.Mesh;
  async load() {
    const [h, m, o] = await Promise.all(['height', 'masks', 'outer'].map(async n => (await fetch(`./world/${n}.bin`)).arrayBuffer()));
    const u = new Uint16Array(h); this.H = Float32Array.from(u, v => v / 65535 * 220 - 20); this.M = new Uint8Array(m);
    this.tex = new THREE.DataTexture(this.H, NX, NZ, THREE.RedFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const a = new Uint8Array(NX * NZ * 4), b = new Uint8Array(NX * NZ * 4);
    for (let i = 0; i < NX * NZ; i++) { a.set(this.M.subarray(i * 8, i * 8 + 4), i * 4); b[i * 4] = this.M[i * 8 + 4]; b[i * 4 + 1] = this.M[i * 8 + 5]; b[i * 4 + 2] = this.M[i * 8 + 6]; b[i * 4 + 3] = this.M[i * 8 + 7]; }
    const mk = (d: Uint8Array<ArrayBuffer>) => { const t = new THREE.DataTexture(d, NX, NZ); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; this.mA = mk(a); this.mB = mk(b);
    const mat = terrainMaterial(this.mA, this.mB);
    for (let cj = 0; cj < 12; cj++) for (let ci = 0; ci < 10; ci++) {
      const lod = [1, 2, 4, 8].map(s => { const ms = new THREE.Mesh(this.chunkGeo(ci * 64, cj * 64, s), mat); ms.receiveShadow = true; ms.castShadow = s < 4; ms.visible = false; ms.matrixAutoUpdate = false; this.group.add(ms); return ms; });
      this.chunks.push({ x: -320 + ci * 64 + 32, z: 384 - cj * 64 - 32, lod });
    }
    this.group.add(this.outer(new Uint16Array(o))); this.water = this.makeWater(); this.group.add(this.water);
  }
  private nrm(i: number, j: number, s: number, out: number[]) { const f = (a: number, b: number) => this.H[clamp(b, 0, NZ - 1) * NX + clamp(a, 0, NX - 1)]; const dx = (f(i - s, j) - f(i + s, j)) / (2 * s), dn = (f(i, j - s) - f(i, j + s)) / (2 * s); const l = 1 / Math.hypot(dx, 1, dn); out.push(dx * l, l, -dn * l); }
  private chunkGeo(i0: number, j0: number, s: number) {
    const n = 64 / s, p: number[] = [], nn: number[] = [], ix: number[] = [], w = n + 3;
    for (let b = -1; b <= n + 1; b++) for (let a = -1; a <= n + 1; a++) { const i = i0 + clamp(a, 0, n) * s, j = j0 + clamp(b, 0, n) * s, sk = a < 0 || b < 0 || a > n || b > n; p.push(-320 + i, this.H[j * NX + i] - (sk ? s * 1.5 : 0), 384 - j); this.nrm(i, j, Math.min(s, 2), nn); }
    for (let b = 0; b < n + 2; b++) for (let a = 0; a < n + 2; a++) { const k = b * w + a; ix.push(k, k + 1, k + w + 1, k, k + w + 1, k + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); g.computeBoundingSphere(); return g;
  }
  private outer(o: Uint16Array) {
    const n = 181, p: number[] = [], ix: number[] = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push((i - 90) * 20, o[j * n + i] / 65535 * 220 - 20, -(j - 90) * 20);
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const k = j * n + i; ix.push(k, k + 1, k + n + 1, k, k + n + 1, k + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return new THREE.Mesh(g, terrainMaterial(this.mA, this.mB, true));
  }
  height(x: number, z: number) {
    const fx = clamp(x + 320, 0, NX - 1.001), fz = clamp(384 - z, 0, NZ - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i, H = this.H;
    return u >= v ? H[k] + u * (H[k + 1] - H[k]) + v * (H[k + NX + 1] - H[k + 1]) : H[k] + v * (H[k + NX] - H[k]) + u * (H[k + NX + 1] - H[k + NX]);
  }
  normal(x: number, z: number, out = new THREE.Vector3()) { const e = .8; return out.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize(); }
  /** 0 road 1 river 2 scorch 3 rock 4 island 5 beach 6 ao 7 flow */
  mask(c: number, x: number, z: number) { const i = clamp(Math.round(x + 320), 0, NX - 1), j = clamp(Math.round(384 - z), 0, NZ - 1); return this.M[(j * NX + i) * 8 + c] / 255; }
  update(cam: THREE.Vector3) { for (const c of this.chunks) { const d = Math.max(0, Math.hypot(cam.x - c.x, cam.z - c.z) - 40), l = d < 60 ? 0 : d < 150 ? 1 : d < 320 ? 2 : 3; c.lod.forEach((m, i) => m.visible = i === l); } }
  private makeWater() {
    const g = new THREE.PlaneGeometry(2600, 2600, 1, 1).rotateX(-Math.PI / 2); g.translate(1100, 0, 0);
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    patch(m, (s) => {
      Object.assign(s.uniforms, SKY_U, { tH: { value: this.tex } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime; uniform vec3 uSunCol; uniform highp sampler2D tH; ${NOISE_GLSL}`)
        .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${SKY_GLSL}
          float hAt(vec2 p){ vec2 q = vec2(p.x + 320., 384. - p.y); if (q.x > 639. || q.y < 1. || q.y > 767. || q.x < 0.) return -12.; ivec2 i = ivec2(q); vec2 f = fract(q); return mix(mix(texelFetch(tH, i, 0).r, texelFetch(tH, i + ivec2(1,0), 0).r, f.x), mix(texelFetch(tH, i + ivec2(0,1), 0).r, texelFetch(tH, i + ivec2(1,1), 0).r, f.x), f.y); }
          float wv(vec2 p){ float t = uTime; return vnoise(p * .22 + vec2(t * .28, t * .1)) * 1.5 + vnoise(p * .55 - vec2(t * .3, -t * .35)) * .7 + vnoise(p * 1.5 + vec2(-t * .7, t * .6)) * .26 + vnoise(p * 3.9 + vec2(t * 1.1, t * .9)) * .1; }`)
        .replace('#include <map_fragment>', `
          vec2 P = vW.xz; vec3 V = normalize(cameraPosition - vW); float ds = length(cameraPosition - vW); float e = .08 + ds * .004; float w0 = wv(P); vec3 N = normalize(vec3((w0 - wv(P + vec2(e, 0.))) / e, 2.6 + ds * .012, (w0 - wv(P + vec2(0., e))) / e));
          float dep = -hAt(P + N.xz * .8); float shore = clamp(dep, 0., 14.);
          float fr = .025 + .975 * pow(1. - max(dot(N, V), 0.), 5.); vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 rc = skyBase(R);
          vec3 deep = mix(vec3(.004, .055, .085), vec3(.0, .008, .02), uNight), shal = mix(vec3(.04, .30, .30), vec3(.01, .04, .07), uNight); vec3 body = mix(shal, deep, 1. - exp(-shore * .42)) * (.35 + .65 * clamp(uSunCol.r * max(uSunDir.y, .1) * 1.6, 0., 1.2));
          vec3 col = mix(body, rc, fr); vec3 Hh = normalize(uSunDir + V); float sp = pow(max(dot(N, Hh), 0.), 420.) * 9. + pow(max(dot(N, Hh), 0.), 60.) * .25; col += uSunCol * sp * mix(1., .25, uNight);
          float sw = sin(dep * 2.6 + uTime * 1.1 + vnoise(P * .1) * 5.) * .5 + .5; float foamN = fbm2(P * 1.7 + vec2(uTime * .2, -uTime * .12)); float foam = smoothstep(.85, .0, dep) * .75 + smoothstep(2.1, .3, dep) * smoothstep(.62, 1., sw) * .9; foam *= smoothstep(.28, .62, foamN + foam * .25);
          col = mix(col, vec3(.95, .93, .9) * (.15 + .85 * clamp(uSunCol.g * (1. - uNight * .8), 0., 1.)), clamp(foam, 0., 1.));
          diffuseColor = vec4(col, clamp(smoothstep(-.02, .12, dep) * (.42 + .56 * (1. - exp(-shore * .75))) + fr * .5 + foam, 0., 1.));`);
    }, 'water');
    const w = new THREE.Mesh(g, m); w.renderOrder = 1; return w;
  }
}
/** GPU-placed grass tufts that wrap around the player. */
export function makeGrass(t: Terrain, count: number, radius: number, clear: number[][]) {
  const blades = 9, seg = 3, P: number[] = [], U: number[] = [], I: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = b / blades * 6.283 + b, r = .05 + .13 * ((b * 7) % 5) / 5, h = .55 + .45 * ((b * 13) % 7) / 7, lean = .22 + .3 * ((b * 5) % 4) / 4, w = .02, cx = Math.cos(a), cz = Math.sin(a), k0 = P.length / 3;
    for (let s = 0; s <= seg; s++) { const f = s / seg, x = r + lean * f * f * h, ww = w * (1 - f * .92); for (const sd of s === seg ? [0] : [-1, 1]) { P.push(cx * x - cz * sd * ww, f * h * (1 - f * .12), cz * x + cx * sd * ww); U.push(sd * .5 + .5, f); } }
    for (let s = 0; s < seg - 1; s++) { const k = k0 + s * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } const k = k0 + (seg - 1) * 2; I.push(k, k + 1, k + 2);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
  const off = new Float32Array(count * 4); for (let i = 0; i < count; i++) { off[i * 4] = Math.random() * radius * 2; off[i * 4 + 1] = Math.random() * radius * 2; off[i * 4 + 2] = Math.random() * 6.283; off[i * 4 + 3] = Math.random(); }
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = count;
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85 }); const cl = clear.slice(0, 12).map(c => new THREE.Vector3(...c)); while (cl.length < 12) cl.push(new THREE.Vector3(9999, 9999, 1));
  patch(m, (s) => {
    Object.assign(s.uniforms, { tH: { value: t.tex }, mA: { value: t.mA }, mB: { value: t.mB }, uR: { value: radius }, uClear: { value: cl } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aOff; uniform highp sampler2D tH; uniform sampler2D mA, mB; uniform float uR, uTime; uniform vec2 uWind; uniform vec3 uPlayer; uniform vec3 uClear[12]; varying vec2 vG; varying float vDry; ${NOISE_GLSL}
      float hAt(vec2 p){ vec2 q = clamp(vec2(p.x + 320., 384. - p.y), vec2(1.), vec2(638., 766.)); ivec2 i = ivec2(q); vec2 f = fract(q); return mix(mix(texelFetch(tH, i, 0).r, texelFetch(tH, i + ivec2(1,0), 0).r, f.x), mix(texelFetch(tH, i + ivec2(0,1), 0).r, texelFetch(tH, i + ivec2(1,1), 0).r, f.x), f.y); }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <begin_vertex>', `vec2 c = cameraPosition.xz + (cameraPosition.xz - uPlayer.xz) * -.6; vec2 wp = aOff.xy + floor((c - aOff.xy + uR) / (2. * uR)) * 2. * uR; float d = distance(wp, c); float h = hAt(wp);
        vec2 muv = vec2((wp.x + 320.5) / 641., (384.5 - wp.y) / 769.); vec4 A = texture2D(mA, muv), B = texture2D(mB, muv); float sl = abs(hAt(wp + vec2(.7, 0.)) - h) + abs(hAt(wp + vec2(0., .7)) - h);
        float pn = vnoise(wp * .055 + 3.) * .65 + vnoise(wp * .21) * .35; float den = smoothstep(.43, .68, pn + B.r * .16 + A.g * .05); den *= (1. - smoothstep(.1, .4, A.r)) * (1. - A.b * .8) * (1. - smoothstep(.5, .9, sl)) * step(.7, h) * (1. - B.g * .55 * (1. - B.r)) * (1. - A.g * .5);
        for (int i = 0; i < 12; i++) den *= smoothstep(uClear[i].z * .75, uClear[i].z * 1.12, distance(wp, uClear[i].xy));
        float on = step(aOff.w, den); float sz = on * (.32 + .55 * fract(aOff.w * 57.) + .25 * den) * (1. - smoothstep(uR * .7, uR * .98, d)); float cs = cos(aOff.z), sn = sin(aOff.z); vec3 tp = position * vec3(1., 1., 1.) * sz * 1.05; tp.xz = mat2(cs, sn, -sn, cs) * tp.xz;
        float gust = vnoise(wp * .09 - uWind * uTime * .55); float bend = uv.y * uv.y * sz; tp.xz += uWind * bend * (.12 + gust * .5 + .07 * sin(uTime * 5. + aOff.z * 9.)); vec2 pd = wp - uPlayer.xz; float pl = length(pd); tp.xz += pd / max(pl, .1) * smoothstep(1.1, .2, pl) * uv.y * .5 * step(abs(h - uPlayer.y), 1.5);
        vec3 transformed = vec3(wp.x, h - .03, wp.y) + tp; vG = uv; vDry = fract(aOff.w * 31.) * .5 + pn * .5 - B.r * .5;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; varying float vDry;')
      .replace('#include <map_fragment>', `vec3 gc = mix(vec3(.24, .27, .08), vec3(.62, .43, .17), smoothstep(-.1, .6, vDry)); diffuseColor.rgb = gc * mix(.32, 1.15, vG.y);`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * .5 * vG.y * pow(max(dot(normalize(vViewPosition), -normalize((viewMatrix * vec4(uSunDir, 0.)).xyz)), 0.), 3.);');
    s.fragmentShader = 'uniform vec3 uSunCol;\n' + s.fragmentShader;
  }, 'grass');
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
}
