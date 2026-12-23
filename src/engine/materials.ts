import * as THREE from 'three';
/** Uniforms shared by every material (atmosphere, time, wind). */
export const G: Record<string, THREE.IUniform> = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3) }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) },
  uFogCol: { value: new THREE.Color(0.7, 0.55, 0.45) }, uFogSun: { value: new THREE.Color(1, 0.7, 0.4) },
  uFogDen: { value: 0.0022 }, uFogH: { value: 0.022 }, uWind: { value: new THREE.Vector2(1, 0.35) },
  uAmb: { value: new THREE.Color(.5, .45, .4) }, tD: { value: null }, tN: { value: null }, uPlayer: { value: new THREE.Vector3() },
};
export const L = { sand: 0, gravel: 1, crack: 2, redstone: 3, cliff: 4, scorch: 5, dirt: 6, beach: 7, wood: 8, planks: 9, thatch: 10, leather: 11, cloth: 12, metal: 13, bricks: 14, palm: 15, rust: 16, rock: 17, ripple: 18, gate: 19 };
const NL = 20;

THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying vec3 vFogView;
#endif`;
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogView = mvPosition.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  varying vec3 vFogView;
  uniform vec3 fogColor;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #endif
  #ifdef ATMOS
    uniform vec3 uSunDir, uFogCol, uFogSun; uniform float uFogDen, uFogH;
    vec4 atmosFog(vec3 vp) {
      vec3 d = (vec4(vp, 0.) * viewMatrix).xyz; float dist = length(d); vec3 dir = d / max(dist, 1e-3);
      float k = uFogH * d.y; float hf = exp(-max(cameraPosition.y, -5.) * uFogH) * (abs(k) > 1e-3 ? (1. - exp(-k)) / k : 1.);
      float od = dist * uFogDen * clamp(hf, 0., 4.); float f = 1. - exp(-od);
      float s = max(dot(dir, uSunDir), 0.);
      return vec4(mix(uFogCol, uFogSun, pow(s, 6.) * .75 + pow(s, 48.) * .25), clamp(f, 0., 1.));
    }
  #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  #ifdef ATMOS
    vec4 af = atmosFog(vFogView); gl_FragColor.rgb = mix(gl_FragColor.rgb, af.rgb * FOG_MUL, af.a);
  #endif
#endif`;

export type Hook = (s: THREE.WebGLProgramParametersWithUniforms) => void;
/** Adds atmosphere and shared uniforms to a material, plus optional shader edits. */
export function patch<T extends THREE.Material>(m: T, hook?: Hook, key = '', additive = false): T {
  m.defines = { ...(m.defines ?? {}), ATMOS: '', FOG_MUL: additive ? '0.' : '1.' };
  m.onBeforeCompile = (s) => { for (const k in G) s.uniforms[k] = G[k]; hook?.(s); };
  m.customProgramCacheKey = () => key + (additive ? 'a' : '');
  (m as any).fog = true;
  return m;
}

export async function loadTextureArrays(renderer: THREE.WebGLRenderer, onProgress: (f: number) => void) {
  const S = 1024; let done = 0;
  const one = async (suffix: string, srgb: boolean) => {
    const data = new Uint8Array(S * S * 4 * NL);
    await Promise.all(Array.from({ length: NL }, async (_, i) => {
      const blob = await (await fetch(`./tex/${String(i).padStart(2, '0')}_${suffix}.webp`)).blob();
      const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const cv = new OffscreenCanvas(S, S), cx = cv.getContext('2d', { willReadFrequently: true })!;
      cx.drawImage(bmp, 0, 0); data.set(cx.getImageData(0, 0, S, S).data, i * S * S * 4); bmp.close(); onProgress(++done / (NL * 2));
    }));
    const t = new THREE.DataArrayTexture(data, S, S, NL);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
  };
  [G.tD.value, G.tN.value] = await Promise.all([one('d', true), one('n', false)]);
}

export const NOISE_GLSL = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a * vnoise(p); p = p * 2.03 + 17.; a *= .5; } return s; }`;
const ARR = /* glsl */`uniform mediump sampler2DArray tD; uniform mediump sampler2DArray tN;`;

/** Static props/buildings: uv in metres, aLayer picks the PBR set, vertex colour tints it. */
export function layeredMaterial(opts: THREE.MeshStandardMaterialParameters = {}, wind = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...opts });
  return patch(m, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aLayer; varying float vLayer; varying vec2 vUvM; uniform float uTime; uniform vec2 uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLayer = aLayer; vUvM = uv;
      ${wind ? `{ float w = fract(aLayer) * 2.; vec4 wp = modelMatrix * vec4(position, 1.); float ph = uTime * 2.6 + wp.x * .9 + wp.z * .7 + position.y * 1.3;
        transformed.xz += uWind * (sin(ph) * .16 + sin(ph * 2.3 + 1.) * .06 + .12) * w; vLayer = floor(aLayer); }` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vLayer; varying vec2 vUvM; ${ARR} ${NOISE_GLSL} vec3 gN; `)
      .replace('#include <map_fragment>', `float lay = floor(vLayer + .5); vec4 aD = texture(tD, vec3(vUvM, lay)); gN = texture(tN, vec3(vUvM, lay)).xyz;
        float mac = vnoise(vUvM * .37 + 3.); diffuseColor.rgb *= aD.rgb * (.82 + .36 * mac);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(gN.z * roughness, .05, 1.);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = (lay == 13. || lay == 16.) ? .85 * (1. - .6 * gN.z * gN.z) : metalness;`)
      .replace('#include <normal_fragment_maps>', `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vUvM), s1 = dFdy(vUvM);
        vec3 q1p = cross(q1, normal), q0p = cross(normal, q0); vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float det = max(dot(T,T), dot(B,B)); float sc = det == 0. ? 0. : inversesqrt(det);
        vec2 nn = gN.xy * 2. - 1.; normal = normalize(T * sc * nn.x * faceDirection + B * sc * nn.y * faceDirection + normal); }`);
  }, 'layered' + (wind ? 'w' : ''));
}

/** Terrain: mask driven splatting with triplanar cliffs. */
export function terrainMaterial(mA: THREE.Texture, mB: THREE.Texture, outer = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  return patch(m, (s) => {
    s.uniforms.mA = { value: mA }; s.uniforms.mB = { value: mB };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position,1.)).xyz; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; uniform sampler2D mA, mB; ${ARR} ${NOISE_GLSL}
      vec3 sC; vec3 sN; float sR; float sW;
      // detiled planar sample: two rotated scales mixed by noise
      void lay(float l, vec2 p, float sc, float w, vec3 tint, float ns){ if (w < .01) return; vec2 a = p / sc; vec2 dx = dFdx(a), dy = dFdy(a);
        vec2 b = vec2(a.y, -a.x) * .61 + 7.3; vec2 bx = vec2(dx.y, -dx.x) * .61, by = vec2(dy.y, -dy.x) * .61; float k = smoothstep(.35, .65, vnoise(p * .23 + l * 9.));
        vec3 c = mix(textureGrad(tD, vec3(a, l), dx, dy).rgb, textureGrad(tD, vec3(b, l), bx, by).rgb, k) * tint;
        vec3 n1 = textureGrad(tN, vec3(a, l), dx, dy).xyz, n2 = textureGrad(tN, vec3(b, l), bx, by).xyz; vec2 na = n1.xy * 2. - 1., nb = n2.xy * 2. - 1.; nb = vec2(-nb.y, nb.x);
        vec2 n = mix(na, nb, k) * ns; float lum = dot(c, vec3(.4)); float ww = w * (.25 + lum * 2.); 
        sC += c * ww; sN += vec3(n.x, 0., -n.y) * ww; sR += mix(n1.z, n2.z, k) * ww; sW += ww; }
      void cliff(float l, vec3 p, vec3 wn, float sc, float w, vec3 tint){ if (w < .01) return; vec3 bw = pow(abs(wn), vec3(5.)); bw /= bw.x + bw.y + bw.z; vec3 q = p / sc;
        vec3 c = vec3(0.), n = vec3(0.); float r = 0.;
        vec2 ux = vec2(-q.z * sign(wn.x) * -1., q.y), uz = vec2(q.x * sign(wn.z), q.y);
        if (bw.x > .02) { c += texture(tD, vec3(ux, l)).rgb * bw.x; vec3 t = texture(tN, vec3(ux, l)).xyz; vec2 h = t.xy * 2. - 1.; n += vec3(0., h.y, h.x * sign(wn.x)) * bw.x; r += t.z * bw.x; }
        if (bw.z > .02) { c += texture(tD, vec3(uz, l)).rgb * bw.z; vec3 t = texture(tN, vec3(uz, l)).xyz; vec2 h = t.xy * 2. - 1.; n += vec3(h.x * sign(wn.z), h.y, 0.) * bw.z; r += t.z * bw.z; }
        if (bw.y > .02) { c += texture(tD, vec3(q.xz, l)).rgb * bw.y; vec3 t = texture(tN, vec3(q.xz, l)).xyz; vec2 h = t.xy * 2. - 1.; n += vec3(h.x, 0., -h.y) * bw.y; r += t.z * bw.y; }
        float ww = w * (.35 + dot(c, vec3(.5))); sC += c * tint * ww; sN += n * 1.25 * ww; sR += r * ww; sW += ww; }`)
      .replace('#include <map_fragment>', `
        vec2 wuv = vec2((vWP.x + 320.5) / 641., (384.5 - vWP.z) / 769.); vec4 A = ${outer ? 'vec4(0.,0.,0.,1.)' : 'texture2D(mA, wuv)'}, B = ${outer ? 'vec4(0.,0.,1.,0.)' : 'texture2D(mB, wuv)'};
        vec3 wn = normalize(vWN); vec2 P = vWP.xz; float big = fbm2(P * .013 + 5.), med = fbm2(P * .06); sC = vec3(0.); sN = vec3(0.); sR = 0.; sW = 0.;
        float dist = length(vViewPosition); float slope = 1. - wn.y; float edgeN = (med - .47) * .22;
        float cl = smoothstep(.13, .3, slope + edgeN * (.4 + A.a)); float under = smoothstep(1.2, .1, vWP.y); float bch = clamp(max(B.g, under) + (med - .5) * .6 * step(.05, B.g), 0., 1.) * (1. - cl);
        float fl = (1. - cl); float road = A.r * fl, riv = A.g * fl; float grav = smoothstep(.44, .58, med + slope * 1.1 + B.a * .15) * (1. - road) * fl; float rs = smoothstep(.5, .62, big + slope * .6) * fl * (1. - grav * .7);
        float rest = fl * (1. - bch) * (1. - riv) * (1. - road); float sco = A.b;
        vec3 sandT = mix(vec3(1.7, 1.36, 1.1), vec3(2.05, 1.78, 1.42), smoothstep(.3, .65, big)); 
        lay(0., P, 3.4, rest * (1. - grav * .85) * (1. - rs * .8) * (1. - sco), sandT, 1.);
        lay(18., P, 5.5, rest * smoothstep(.55, .36, big) * .8 * (1. - grav) * (1. - sco), vec3(2.5, 1.75, 1.35), 1.2);
        lay(1., P, 2.6, rest * grav * (1. - sco), vec3(1.5, 1.08, .85), 1.1);
        lay(3., P, 3., rest * rs * (1. - grav) * (1. - sco * .5) + sco * fl * (1. - road) * .8, mix(vec3(2.1, 1.65, 1.4), vec3(1.05, .95, .95), sco), 1.2);
        lay(2., P, 4.2, riv, vec3(.95, .74, .6), 1.2); lay(6., P, 3.2, road, vec3(1.42, 1.18, 1.02), .9);
        lay(7., P, 3.6, bch * (1. - road), vec3(1.55, 1.36, 1.2), .8);
        float clS = dist > 90. ? 1. : 0.; vec3 cT = mix(vec3(1.5, 1.12, .96), vec3(1.2, .82, .7), smoothstep(.35, .65, big)); cT *= .86 + .28 * vnoise(vec2(vWP.y * .55 + big * 6., 3.));
        cliff(4., vWP, wn, 7.5, cl * (1. - sco), cT); cliff(5., vWP, wn, 5.5, cl * sco, vec3(.95, .82, .8)); 
        if (dist > 60.) { float o = sW; cliff(4., vWP.zyx * vec3(1., 1., 1.) + 13., wn.zyx, 26., cl * smoothstep(60., 160., dist) * (1. - sco), cT); }
        sC /= max(sW, 1e-4); sN /= max(sW, 1e-4); sR /= max(sW, 1e-4);
        float wet = smoothstep(.55, .02, vWP.y) * (1. - cl * .5); sC *= mix(1., .48, wet); sR = mix(sR, .3, wet * .8); sC *= .88 + .24 * vnoise(P * .031 + 50.);
        diffuseColor.rgb = sC; float aoT = mix(.32, 1., pow(B.b, 1.3));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sR, .2, 1.);')
      .replace('#include <normal_fragment_maps>', 'vec3 wN2 = normalize(wn + sN * mix(1., .55, smoothstep(40., 220., dist))); normal = normalize((viewMatrix * vec4(wN2, 0.)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= aoT; reflectedLight.indirectSpecular *= aoT; reflectedLight.directDiffuse *= mix(.75, 1., aoT);');
  }, 'terrain' + outer);
}

/** Photoscanned glTF materials: atmosphere, tint, optional leaf wind. */
export function scanMaterial(src: THREE.MeshStandardMaterial, o: { tint?: THREE.ColorRepresentation; wind?: number; sand?: boolean; sat?: number; gain?: number } = {}) {
  const m = src.clone(); m.metalness = 0; m.vertexColors = false; if (o.tint) m.color = new THREE.Color(o.tint);
  const wood = /trunk|branch/i.test(src.name), cut = !wood && (src.alphaTest > 0 || src.transparent || o.wind); if (o.gain && !wood) m.color.multiplyScalar(o.gain); else if (wood) m.color.set('#ffffff').multiplyScalar(1.6);
  if (cut) { m.transparent = false; m.alphaTest = .4; m.side = THREE.DoubleSide; m.depthWrite = true; }
  if (m.map) m.map.anisotropy = 4;
  return patch(m, (s) => {
    s.uniforms.uW = { value: o.wind ?? 0 }; s.uniforms.uSat = { value: o.sat ?? 1 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uW; uniform vec2 uWind; varying float vUp; varying vec3 vIP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 ip = vec4(position, 1.); vec3 io = vec3(0.);
        #ifdef USE_INSTANCING
          ip = instanceMatrix * ip; io = instanceMatrix[3].xyz; vUp = normalize(mat3(instanceMatrix) * normal).y;
        #else
          vUp = normal.y;
        #endif
        vIP = io; if (uW > 0.) { float ph = uTime * 1.7 + io.x * .4 + io.z * .3; float hh = max(ip.y - io.y, 0.); vec2 w = uWind * (sin(ph) * .5 + sin(ph * 2.7 + position.x * 3.) * .25 + .3) * uW * hh * hh * .02; w += sin(uTime * 5. + position.yz * 9.) * .006 * uW * min(hh, 2.);
          transformed.xz += w; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vUp; varying vec3 vIP; uniform float uSat; ${NOISE_GLSL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.33))), diffuseColor.rgb, uSat) * (.8 + .4 * h21(vIP.xz * .1));
        ${''}${o.sand ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .23, .13), smoothstep(.55, .95, vUp) * .55);' : ''}`);
    if (cut) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 up = normalize((viewMatrix * vec4(uSunDir * .5 + vec3(0., 1., 0.), 0.)).xyz); normal = normalize(mix(normal, up, .62)); }`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * .5 * pow(max(dot(normalize(vViewPosition), -normalize((viewMatrix * vec4(uSunDir, 0.)).xyz)), 0.), 3.);`).replace('#include <common>', '#include <common>\nuniform vec3 uSunCol;');
  }, 'scan' + (o.sand ? 's' : '') + !!cut);
}
