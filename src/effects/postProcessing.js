import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import distortionFrag from '../../shaders/distortion.glsl?raw';
import gradeFrag from '../../shaders/grade.glsl?raw';

export const QUALITY = {
  low: { label: 'LOW', pixelRatio: 0.72, shadow: 768, bloom: false, bloomStrength: 0.25, particles: 0.45, view: 115, aa: false, msaa: 0, sharpen: 0.14, contrast: 0.16 },
  medium: { label: 'MEDIUM', pixelRatio: 1.0, shadow: 1024, bloom: true, bloomStrength: 0.32, particles: 0.7, view: 145, aa: true, msaa: 0, sharpen: 0.24, contrast: 0.22 },
  high: { label: 'HIGH', pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5), shadow: 2048, bloom: true, bloomStrength: 0.38, particles: 1.0, view: 190, aa: true, msaa: 4, sharpen: 0.34, contrast: 0.28 },
  ultra: { label: 'ULTRA', pixelRatio: Math.min(window.devicePixelRatio || 1, 2.0), shadow: 4096, bloom: true, bloomStrength: 0.44, particles: 1.35, view: 240, aa: true, msaa: 4, sharpen: 0.42, contrast: 0.32 },
};

const fullscreenVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    // Multisampled half-float target: crisp edges without the softness of FXAA, and HDR kept for bloom.
    const size = renderer.getSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, samples: 4 });
    target.texture.name = 'EffectComposer.rt1';
    this._samples = 4;
    this.composer = new EffectComposer(renderer, target);
    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.36, 0.5, 0.82);
    // Lens pass (linear, before tone mapping): underwater refraction, time-ability chroma, tint and exposure.
    this.distortionPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null }, uTime: { value: 0 }, uUnderwater: { value: 0 }, uChrono: { value: 0 },
        uTint: { value: new THREE.Color(1, 1, 1) }, uExposure: { value: 1.0 }, uDamage: { value: 0 },
      },
      vertexShader: fullscreenVert, fragmentShader: distortionFrag,
    });
    this.outputPass = new OutputPass();
    // Display pass (after tone mapping and sRGB): sharpening, filmic contrast and colour, vignette, grain.
    this.gradePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null }, uResolution: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
        uSharpen: { value: 0.34 }, uContrast: { value: 0.28 }, uSaturation: { value: 1.12 },
        uVignette: { value: 0.26 }, uGrain: { value: 0.022 }, uChrono: { value: 0 }, uUnderwater: { value: 0 }, uDamage: { value: 0 },
      },
      vertexShader: fullscreenVert, fragmentShader: gradeFrag,
    });
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.distortionPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.gradePass);
    this.quality = 'high';
    this.enabledBloom = true;
  }

  setQuality(name) {
    const q = QUALITY[name] || QUALITY.high;
    this.quality = name;
    this.bloomPass.enabled = q.bloom;
    this.bloomPass.strength = q.bloomStrength;
    const g = this.gradePass.uniforms;
    g.uSharpen.value = q.sharpen; g.uContrast.value = q.contrast;
    if (this._samples !== q.msaa) {
      this._samples = q.msaa;
      for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) { rt.samples = q.msaa; rt.dispose(); }
    }
    this.resize();
  }

  resize() {
    const q = QUALITY[this.quality] || QUALITY.high;
    const w = window.innerWidth, h = window.innerHeight;
    this.composer.setPixelRatio(q.pixelRatio);
    this.composer.setSize(w, h);
    const res = this.gradePass.uniforms.uResolution.value;
    res.set(Math.max(1, Math.round(w * q.pixelRatio)), Math.max(1, Math.round(h * q.pixelRatio)));
  }

  update(dt, { underwater = 0, chrono = 0, damage = 0, tint = null } = {}) {
    const d = this.distortionPass.uniforms, g = this.gradePass.uniforms;
    d.uTime.value += dt; g.uTime.value = d.uTime.value;
    d.uUnderwater.value += (underwater - d.uUnderwater.value) * Math.min(1, dt * 3.2);
    d.uChrono.value += (chrono - d.uChrono.value) * Math.min(1, dt * 8);
    d.uDamage.value += (damage - d.uDamage.value) * Math.min(1, dt * 6);
    if (tint) d.uTint.value.lerp(tint, Math.min(1, dt * 1.8));
    g.uUnderwater.value = d.uUnderwater.value; g.uChrono.value = d.uChrono.value; g.uDamage.value = d.uDamage.value;
    g.uVignette.value = 0.26 + d.uUnderwater.value * 0.08;
    g.uSaturation.value = 1.12 + d.uChrono.value * 0.14;
  }

  render() { this.composer.render(); }
}
