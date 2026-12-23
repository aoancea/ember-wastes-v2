import * as THREE from 'three';
import { G, NOISE_GLSL } from './materials';
import { lerp, clamp, ss } from './util';
const C = (h: string) => new THREE.Color(h);
// hour, zenith, horizon, fog toward sun, light colour, light intensity, ambient
const KEYS: [number, THREE.Color, THREE.Color, THREE.Color, THREE.Color, number, number][] = [
  [0, C('#060c22'), C('#16224a'), C('#22345e'), C('#9ab8ff'), 2.0, 1.5], [4.8, C('#0c1638'), C('#2c2c50'), C('#54405c'), C('#9ab8ff'), 1.5, 1.3],
  [5.7, C('#26396e'), C('#a86a5c'), C('#e88050'), C('#ff8a4a'), .7, 1.0], [6.8, C('#3a62a4'), C('#dc9a6c'), C('#ffa860'), C('#ffa565'), 2.4, .85],
  [9, C('#2f6cb4'), C('#d4b090'), C('#ffd8a0'), C('#ffdcb0'), 4.0, 1], [12.5, C('#2768b4'), C('#c8b498'), C('#f8e0b8'), C('#ffefd8'), 4.6, 1.05],
  [16, C('#2f66ac'), C('#d8ac84'), C('#ffcc88'), C('#ffd6a0'), 4.2, 1], [18, C('#40609c'), C('#e0a070'), C('#ffa858'), C('#ffb070'), 3.2, 1.2],
  [19, C('#2c3a6c'), C('#b87058'), C('#f08048'), C('#ff8a50'), 1.1, 1.15], [19.8, C('#101a40'), C('#4a3a58'), C('#704450'), C('#9ab8ff'), .9, 1.2], [21, C('#070e28'), C('#182448'), C('#243660'), C('#9ab8ff'), 1.9, 1.5], [24, C('#060c22'), C('#16224a'), C('#22345e'), C('#9ab8ff'), 2.0, 1.5],
];
export const SKY_U = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uNight: { value: 0 }, uTrueSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() }, uCloudT: { value: 0 }, uDisc: { value: 1 } };
export const SKY_GLSL = /* glsl */`
uniform vec3 uZen, uHor, uTrueSun, uMoon; uniform float uNight, uCloudT, uDisc;
vec3 skyBase(vec3 d){ float y = max(d.y, 0.); vec3 c = mix(uHor, uZen, pow(smoothstep(0., .62, y), .62)); float s = max(dot(d, uTrueSun), 0.);
  float low = 1. - smoothstep(0., .35, uTrueSun.y); c += uFogSun * (pow(s, 5.) * .28 * (1. - y) + pow(s, 32.) * .5 + pow(s, 350.) * 1.6) * (1. - uNight) * mix(.7, 1., low); return c; }`;
export class Sky {
  dome: THREE.Mesh; sun = new THREE.DirectionalLight(0xffffff, 4); hemi = new THREE.HemisphereLight(0xffffff, 0xaa6644, .35);
  hour = 9; envRT?: THREE.WebGLRenderTarget; private pm: THREE.PMREMGenerator; private envScene = new THREE.Scene(); private envHour = -99; godray: THREE.Mesh; night = 0; underground = false; private ext = 78;
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, shadowSize: number) {
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...SKY_U, uTime: G.uTime, uFogSun: G.uFogSun, uSunCol: G.uSunCol },
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`,
      fragmentShader: `varying vec3 vD; uniform float uTime; uniform vec3 uFogSun, uSunCol; ${NOISE_GLSL} ${SKY_GLSL}
        float cl(vec2 p){ float a = 0., w = .5; vec2 q = p; q += vec2(vnoise(p * .7 + 9.), vnoise(p * .7 + 31.)) * .9; for (int i = 0; i < 6; i++) { a += w * vnoise(q); q = mat2(1.6, 1.2, -1.2, 1.6) * q + 3.1; w *= .5; } return a; }
        void main(){ vec3 d = normalize(vD); vec3 c = skyBase(d); vec3 L = uNight > .5 ? uMoon : uTrueSun;
          if (d.y > 0.) {
            float tw = uNight; if (tw > .05) { vec3 sd = d * 190.; vec3 id = floor(sd); vec3 f = fract(sd) - .5; float h = h21(id.xy + id.z * 7.13); float st = step(.985, h) * smoothstep(.32, .0, length(f)) * (.6 + .4 * sin(uTime * 3. + h * 900.)); 
              vec3 mw = normalize(vec3(.5, .35, .8)); float band = exp(-pow(dot(d, mw) * 3.2, 2.)); float neb = fbm2(d.xz * 5. + d.y * 3.); c += (vec3(st) * (1.2 + h * 1.5) + band * neb * neb * vec3(.10, .10, .17)) * tw * smoothstep(0., .2, d.y);
              float m = dot(d, uMoon); c += vec3(.95, .97, 1.) * smoothstep(.99955, .9997, m) * (.7 + .3 * vnoise(d.xy * 260.)) * tw * 1.6 + vec3(.25, .32, .5) * pow(max(m, 0.), 180.) * tw * .7; }
            c += uSunCol * smoothstep(.99965, .99985, dot(d, uTrueSun)) * 14. * (1. - uNight) * uDisc;
            vec2 p = d.xz / (d.y + .12); vec2 wind = vec2(uCloudT * .010, uCloudT * .004);
            float cov = .50; float n = cl(p * .62 + wind); float a = smoothstep(cov, cov + .26, n); 
            float n2 = cl(p * .62 + wind + L.xz * .16); float lit = clamp((n - n2) * 3.2 + .55, 0., 1.);
            float s = max(dot(d, L), 0.); vec3 sunC = mix(uSunCol, uFogSun, .4) * mix(.95, .16, uNight); vec3 dark = mix(uHor, uZen, .45) * .85; vec3 cc = mix(dark, sunC, lit * .8) + sunC * pow(s, 12.) * (1. - a) * .8;
            float hi = cl(p * vec2(.28, 1.1) + wind * 2.5 + 40.); float cir = smoothstep(.52, .85, hi) * .38; float fade = smoothstep(.02, .22, d.y);
            c = mix(c, sunC * .85 + c * .3, cir * fade); c = mix(c, cc, a * fade * .92); }
          c = mix(c, mix(uHor, uFogSun, pow(max(dot(d, uTrueSun), 0.), 6.) * .7 * (1. - uNight)), smoothstep(.07, -.02, d.y)); gl_FragColor = vec4(c, 1.); }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    const d2 = this.dome.clone(); d2.material = mat; this.envScene.add(d2); this.pm = new THREE.PMREMGenerator(r);
    // warm ground bounce for the environment
    const gm = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); gm.position.y = -1.5; gm.name = 'g'; this.envScene.add(gm);
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(shadowSize, shadowSize); const c = s.shadow.camera; c.left = c.bottom = -this.ext; c.right = c.top = this.ext; c.near = 1; c.far = 420; c.updateProjectionMatrix(); s.shadow.bias = -.0007; s.shadow.normalBias = .09; s.shadow.radius = 2.2;
    scene.add(s, s.target, this.hemi);
    this.godray = new THREE.Mesh(new THREE.SphereGeometry(16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, depthWrite: false })); this.godray.frustumCulled = false; this.godray.matrixAutoUpdate = true;
  }
  /** intensity of the daylight 0..1 */
  get day() { return 1 - this.night; }
  update(dt: number, focus: THREE.Vector3, cam: THREE.Camera) {
    const h = ((this.hour % 24) + 24) % 24; let i = 0; while (KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]);
    SKY_U.uZen.value.lerpColors(a[1], b[1], t); SKY_U.uHor.value.lerpColors(a[2], b[2], t); G.uFogSun.value.lerpColors(a[3], b[3], t); const col = G.uSunCol.value.lerpColors(a[4], b[4], t) as THREE.Color;
    let int = lerp(a[5], b[5], t); const amb = lerp(a[6], b[6], t);
    const ang = (h - 6) / 12 * Math.PI, sd = SKY_U.uTrueSun.value.set(Math.cos(ang) * .95, Math.sin(ang) * .92, .42).normalize();
    const mang = ang + Math.PI; const md = SKY_U.uMoon.value.set(Math.cos(mang) * .8, Math.max(.25, Math.sin(mang)) * .85, .5).normalize();
    this.night = SKY_U.uNight.value = clamp(ss(18.9, 20.2, h) + (1 - ss(4.6, 5.8, h)));
    const useMoon = h > 19.45 || h < 5.35, dir = useMoon ? md : sd; G.uSunDir.value.copy(dir); if (dir.y < .06) dir.y = .06;
    G.uFogCol.value.copy(SKY_U.uHor.value).multiplyScalar(.92); G.uFogDen.value = lerp(.0019, .0024, this.night); SKY_U.uCloudT.value += dt;
    this.scene.environmentIntensity = amb * .8; G.uAmb.value.copy(SKY_U.uHor.value).multiplyScalar(.8).addScalar(.02);
    this.hemi.color.copy(SKY_U.uZen.value).lerp(SKY_U.uHor.value, .4); this.hemi.groundColor.set('#8a4a2c').multiplyScalar(lerp(.8, .25, this.night)); this.hemi.intensity = .4 + this.night * .7;
    if (this.underground) { int = 0; this.scene.environmentIntensity = .16; this.hemi.color.set('#7f90bd'); this.hemi.groundColor.set('#a8602f'); this.hemi.intensity = 2.3; G.uFogCol.value.set('#1a1214'); G.uFogSun.value.set('#1a1214'); G.uFogDen.value = .011; }
    this.sun.color.copy(col); this.sun.intensity = int; this.sun.visible = int > .01; this.dome.visible = !this.underground;
    // texel snapped shadow frustum
    const tx = this.ext * 2 / this.sun.shadow.mapSize.x, R = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), p = focus.clone().applyMatrix4(R.clone().invert());
    p.x = Math.round(p.x / tx) * tx; p.y = Math.round(p.y / tx) * tx; p.applyMatrix4(R); this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(dir, 200);
    this.godray.position.copy(cam.position).addScaledVector(sd, 900); (this.godray.material as THREE.MeshBasicMaterial).color.copy(col).multiplyScalar(this.underground || useMoon ? 0 : ss(-.02, .1, sd.y)); this.godray.updateMatrixWorld();
    const de = Math.abs(h - this.envHour); if (!this.underground && (de > .18)) { this.envHour = h; ((this.envScene.getObjectByName('g') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set('#a8623c').multiplyScalar(int * .16 + .02); SKY_U.uDisc.value = 0; const old = this.envRT; this.envRT = this.pm.fromScene(this.envScene, 0, .1, 100); SKY_U.uDisc.value = 1; this.scene.environment = this.envRT.texture; old?.dispose(); }
  }
}
