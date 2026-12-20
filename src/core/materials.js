import * as THREE from 'three';

// Builds physically based materials from the downloaded Poly Haven texture sets.
export class MaterialLibrary {
  constructor(assets) {
    this.assets = assets;
    this.cache = new Map();
  }

  pbr(asset, { repeat = [1, 1], color = 0xffffff, roughness = 1, metalness = 0, normalScale = 1, envMapIntensity = 0.8, side = THREE.FrontSide } = {}) {
    const a = this.assets;
    const map = a.tex[`${asset}_diff`]?.clone();
    const normalMap = a.tex[`${asset}_nor`]?.clone();
    const roughnessMap = a.tex[`${asset}_rough`]?.clone();
    for (const t of [map, normalMap, roughnessMap]) {
      if (!t) continue;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
      t.needsUpdate = true;
      if (t === map) t.colorSpace = THREE.SRGBColorSpace; else t.colorSpace = THREE.NoColorSpace;
    }
    const mat = new THREE.MeshStandardMaterial({
      map: map || null, normalMap: normalMap || null, roughnessMap: roughnessMap || null,
      color, roughness, metalness, envMapIntensity, side,
    });
    if (normalMap) mat.normalScale.set(normalScale, normalScale);
    return mat;
  }

  get(key) {
    if (this.cache.has(key)) return this.cache.get(key);
    let mat;
    switch (key) {
      case 'jungleGround': mat = this.pbr('forest_ground_04', { repeat: [26, 26], color: 0xb7c49a, roughness: 1, normalScale: 1.25 }); break;
      case 'jungleGroundNear': mat = this.pbr('forest_ground_04', { repeat: [14, 14], color: 0x9fae82, roughness: 1, normalScale: 1.1 }); break;
      case 'mossStone': mat = this.pbr('mossy_rock', { repeat: [2, 2], color: 0xb9b29c, roughness: 0.95, normalScale: 1.35 }); break;
      case 'mossStoneLarge': mat = this.pbr('mossy_rock', { repeat: [5, 4], color: 0xa9a590, roughness: 0.95, normalScale: 1.3 }); break;
      case 'sandstone': mat = this.pbr('sandstone_blocks_05', { repeat: [2.2, 2.2], color: 0xf4d3a0, roughness: 0.95, normalScale: 1.3 }); break;
      case 'sandstoneLarge': mat = this.pbr('sandstone_blocks_05', { repeat: [4, 3], color: 0xeac58e, roughness: 0.95, normalScale: 1.3 }); break;
      case 'desertSand': mat = this.pbr('sand_01', { repeat: [22, 22], color: 0xe6bd86, roughness: 0.96, normalScale: 1.2 }); break;
      case 'wetSand': mat = this.pbr('sand_01', { repeat: [16, 16], color: 0xbaa176, roughness: 0.62, normalScale: 1.1 }); break;
      case 'snow': mat = this.pbr('snow_02', { repeat: [24, 24], color: 0xe9f3ff, roughness: 0.8, normalScale: 1.2 }); break;
      case 'ice': mat = new THREE.MeshPhysicalMaterial({ color: 0x9bcfe8, roughness: 0.09, metalness: 0.0, transmission: 0.0, transparent: true, opacity: 0.72, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.5 }); break;
      case 'iceRock': mat = this.pbr('rock_face_03', { repeat: [4, 4], color: 0x9eb8cc, roughness: 0.55, normalScale: 1.2 }); break;
      case 'caveRock': mat = this.pbr('rock_face_03', { repeat: [4, 4], color: 0x77756f, roughness: 0.92, normalScale: 1.5 }); break;
      case 'caveRockLarge': mat = this.pbr('rock_face_03', { repeat: [8, 6], color: 0x6c6962, roughness: 0.92, normalScale: 1.5 }); break;
      case 'rock': mat = this.pbr('rock_ground_02', { repeat: [10, 10], color: 0xbbb3a0, roughness: 0.94, normalScale: 1.25 }); break;
      case 'rockDark': mat = this.pbr('rock_ground_02', { repeat: [3, 3], color: 0x7f7c72, roughness: 0.94, normalScale: 1.3 }); break;
      case 'coralGround': mat = this.pbr('coral_ground_02', { repeat: [22, 22], color: 0xd7c8b0, roughness: 0.88, normalScale: 1.25 }); break;
      case 'coralStone': mat = this.pbr('coral_ground_02', { repeat: [3, 3], color: 0xb7c6b7, roughness: 0.86, normalScale: 1.2 }); break;
      case 'metal': mat = new THREE.MeshStandardMaterial({ color: 0x7c8c90, roughness: 0.42, metalness: 0.82, envMapIntensity: 1.15 }); break;
      case 'darkMetal': mat = new THREE.MeshStandardMaterial({ color: 0x1c2629, roughness: 0.5, metalness: 0.78, envMapIntensity: 0.9 }); break;
      case 'goldMetal': mat = new THREE.MeshStandardMaterial({ color: 0xb88e47, roughness: 0.33, metalness: 0.92, envMapIntensity: 1.3 }); break;
      case 'rustMetal': mat = this.pbr('rusty_metal_02', { repeat: [2, 2], color: 0xa6a8a0, roughness: 0.72, metalness: 0.55, normalScale: 1.3 }); break;
      case 'labFloor': mat = this.pbr('concrete_floor_worn_001', { repeat: [10, 10], color: 0x899997, roughness: 0.7, metalness: 0.05 }); break;
      case 'labPanel': mat = new THREE.MeshStandardMaterial({ color: 0x8b9999, roughness: 0.48, metalness: 0.55 }); break;
      case 'glass': mat = new THREE.MeshPhysicalMaterial({ color: 0x8fd6d2, roughness: 0.07, metalness: 0.0, transparent: true, opacity: 0.24, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false }); break;
      case 'bark': mat = this.pbr('tree_bark_03', { repeat: [1, 3], color: 0x978b74, roughness: 1, normalScale: 1.4 }); break;
      case 'templeStone': mat = this.pbr('sandstone_blocks_05', { repeat: [2.5, 2.5], color: 0x9e998a, roughness: 0.88, normalScale: 1.3 }); break;
      case 'templeDark': mat = this.pbr('rock_face_03', { repeat: [3, 3], color: 0x585a5f, roughness: 0.82, normalScale: 1.4, metalness: 0.05 }); break;
      case 'drownedStone': mat = this.pbr('sandstone_blocks_05', { repeat: [2.5, 2.5], color: 0x7ca5a0, roughness: 0.72, normalScale: 1.3 }); break;
      case 'wood': mat = new THREE.MeshStandardMaterial({ color: 0x6c4b2e, roughness: 0.86, metalness: 0.02 }); break;
      case 'cloth': mat = new THREE.MeshStandardMaterial({ color: 0x9a7e55, roughness: 0.98, metalness: 0.0 }); break;
      default: mat = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.8 });
    }
    this.cache.set(key, mat);
    return mat;
  }
}

// Soft gradient sky dome for worlds without an HDRI.
export function makeSkyDome(top = 0x16354f, horizon = 0x9bb6c2, bottom = 0x1b2524) {
  const geo = new THREE.SphereGeometry(420, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(top) }, uHorizon: { value: new THREE.Color(horizon) }, uBottom: { value: new THREE.Color(bottom) } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; varying vec3 vDir;
      void main(){ float h = normalize(vDir).y; vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(clamp(h,0.0,1.0),0.48)) : mix(uHorizon, uBottom, pow(clamp(-h,0.0,1.0),0.35)); gl_FragColor = vec4(c,1.0); }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}
