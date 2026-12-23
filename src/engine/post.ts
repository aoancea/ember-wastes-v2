import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, GodRaysEffect, HueSaturationEffect, BrightnessContrastEffect, NoiseEffect, BlendFunction, KernelSize } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
export interface Quality { ao: boolean; rays: boolean; shadow: number; grass: number; scale: number; lights: number }
export const QUALITY: Record<string, Quality> = {
  low: { ao: false, rays: false, shadow: 1024, grass: 14000, scale: .8, lights: 4 }, medium: { ao: true, rays: false, shadow: 2048, grass: 34000, scale: 1, lights: 6 },
  high: { ao: true, rays: true, shadow: 4096, grass: 70000, scale: 1, lights: 8 }, ultra: { ao: true, rays: true, shadow: 4096, grass: 120000, scale: 1.25, lights: 10 },
};
export class Post {
  c: EffectComposer; ao: any; tone: ToneMappingEffect; vig: VignetteEffect; rays?: GodRaysEffect; hs: HueSaturationEffect;
  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, q: Quality, sun: THREE.Mesh) {
    this.c = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 0 }); this.c.addPass(new RenderPass(scene, cam));
    if (q.ao) { this.ao = new N8AOPostPass(scene, cam, innerWidth, innerHeight); Object.assign(this.ao.configuration, { aoRadius: 1.6, distanceFalloff: .8, intensity: 2.6, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false }); this.ao.configuration.color.set(0x140806); this.ao.setQualityMode('Medium'); this.c.addPass(this.ao); }
    const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: .35, intensity: .75, radius: .72 });
    if (q.rays) { this.rays = new GodRaysEffect(cam, sun, { density: .92, decay: .94, weight: .22, exposure: .32, samples: 50, clampMax: .7, kernelSize: KernelSize.SMALL, blur: true, blendFunction: BlendFunction.ADD, resolutionScale: .5 }); this.c.addPass(new EffectPass(cam, this.rays)); }
    this.tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }); this.vig = new VignetteEffect({ darkness: .46, offset: .28 }); this.hs = new HueSaturationEffect({ saturation: .06 }); const n = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false }); n.blendMode.opacity.value = .035;
    this.c.addPass(new EffectPass(cam, bloom, this.tone, this.hs, new BrightnessContrastEffect({ contrast: .05, brightness: .0 }), this.vig, n)); this.c.addPass(new EffectPass(cam, new SMAAEffect()));
  }
  size(w: number, h: number) { this.c.setSize(w, h); }
  render(dt: number) { this.c.render(dt); }
}
