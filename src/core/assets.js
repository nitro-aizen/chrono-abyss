import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';

const TEX = [
  'forest_ground_04', 'mossy_rock', 'sandstone_blocks_05', 'snow_02', 'rock_face_03',
  'coral_ground_02', 'rusty_metal_02', 'rock_ground_02', 'concrete_floor_worn_001', 'tree_bark_03', 'sand_01',
];
const MODELS = ['fern_02', 'calathea_orbifolia_01', 'rock_moss_set_01', 'boulder_01', 'dead_tree_trunk_02', 'grass_medium_01'];

export class AssetManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.tex = {};
    this.models = {};
    this.hdri = {};
    this.character = null;
    this.characters = {};
    this.errors = [];
    this.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    this.total = TEX.length * 3 + MODELS.length + 2 + 2;
    this.loaded = 0;
  }

  tick(label, progressCb) {
    this.loaded++;
    progressCb?.(this.loaded / this.total, label);
  }

  async loadAll(progressCb) {
    // Explorer — Quaternius Universal Base Characters + Universal Animation Library 1 & 2 (CC0, see ASSET-CREDITS.md)
    const gltfLoader = new GLTFLoader();
    const loadChar = (gender, url, label) => gltfLoader.loadAsync(url).then((g) => {
      this.characters[gender] = g; if (gender === 'male') this.character = g;
      this.tick(label, progressCb);
    }).catch((e) => { this.errors.push('character ' + gender + ': ' + e.message); return null; });
    const charPromise = Promise.all([
      loadChar('male', '/assets/characters/Explorer.glb', 'Expedition rig'),
      loadChar('female', '/assets/characters/ExplorerFemale.glb', 'Expedition rig (female)'),
    ]).then(() => { if (!this.character) throw new Error('Male explorer rig failed to load'); });

    const textureJobs = [];
    for (const name of TEX) {
      for (const kind of ['diff', 'nor', 'rough']) {
        textureJobs.push(this.loadTexture(name, kind).then((t) => {
          this.tick('Surface: ' + name, progressCb);
          return t;
        }).catch(() => { this.tick('Surface missing: ' + name, progressCb); }));
      }
    }

    const modelJobs = MODELS.map((name) => gltfLoader.loadAsync(`/assets/models/${name}/${name}_1k.gltf`).then((g) => {
      this.prepareStatic(g.scene);
      this.models[name] = g.scene;
      this.tick('Flora: ' + name, progressCb);
    }).catch((e) => {
      this.errors.push(`model ${name}: ${e.message}`);
      this.tick('Flora missing: ' + name, progressCb);
    }));

    const hdriJobs = [
      ['day', 'kloofendal_48d_partly_cloudy_puresky_1k.hdr'],
      ['sunset', 'sunset_in_the_chalk_quarry_1k.hdr'],
    ].map(([key, file]) => new RGBELoader().loadAsync('/assets/hdri/' + file).then((t) => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      this.hdri[key] = t;
      this.tick('Sky ' + key, progressCb);
    }).catch((e) => { this.errors.push('hdri ' + key); this.tick('Sky missing', progressCb); }));

    await Promise.all([charPromise, ...textureJobs, ...modelJobs, ...hdriJobs]);
    return this;
  }

  async loadTexture(name, kind) {
    const file = kind === 'diff' ? 'diff' : kind === 'nor' ? 'nor' : 'rough';
    const url = `/assets/textures/polyhaven/${name}_${file}.jpg`;
    const loader = new THREE.TextureLoader();
    const t = await loader.loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = this.anisotropy;
    if (kind === 'diff') t.colorSpace = THREE.SRGBColorSpace;
    if (kind === 'nor') { t.colorSpace = THREE.NoColorSpace; }
    this.tex[`${name}_${kind}`] = t;
    return t;
  }

  prepareStatic(scene) {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.map) m.map.anisotropy = this.anisotropy;
        m.envMapIntensity = 0.75;
        if (m.transparent && m.alphaTest < 0.2) m.alphaTest = 0.35;
      }
    });
    return scene;
  }

  cloneModel(name) {
    const src = this.models[name];
    if (!src) return null;
    return src.clone(true);
  }

  cloneCharacter(gender = 'male') {
    const src = this.characters[gender] || this.characters.male || this.character;
    if (!src) return null;
    return skeletonClone(src.scene);
  }

  animationsFor(gender = 'male') {
    const src = this.characters[gender] || this.characters.male || this.character;
    return src?.animations || [];
  }

  getEnv(key) {
    return this.hdri[key] || this.hdri.day || null;
  }

  // Normalize a static model so its base rests at y=0 and its height matches targetHeight.
  fitModel(name, targetHeight, opts = {}) {
    const obj = this.cloneModel(name);
    if (!obj) return new THREE.Group();
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const h = Math.max(0.001, size.y);
    const s = targetHeight / h;
    obj.scale.multiplyScalar(s);
    obj.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(obj);
    obj.position.y -= b2.min.y;
    obj.position.x -= (b2.min.x + b2.max.x) * 0.5;
    obj.position.z -= (b2.min.z + b2.max.z) * 0.5;
    obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = opts.castShadow ?? true;
        o.receiveShadow = true;
        o.frustumCulled = true;
      }
    });
    return obj;
  }
}
