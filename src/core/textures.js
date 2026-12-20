import * as THREE from 'three';
import { mulberry32 } from './rng.js';

export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Dense canopy leaf cluster, used as alpha-tested cards in instanced foliage.
export function makeLeafTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rnd = mulberry32(7123);
    const palette = ['#1f4423', '#2c5c2a', '#3e7334', '#4d853c', '#2a4f27', '#608f42', '#193b21'];
    for (let i = 0; i < 150; i++) {
      const x = w / 2 + (rnd() - 0.5) * w * 0.78;
      const y = h / 2 + (rnd() - 0.5) * h * 0.78;
      const a = rnd() * Math.PI * 2;
      const len = 30 + rnd() * 62;
      const wid = len * (0.24 + rnd() * 0.14);
      const col = palette[Math.floor(rnd() * palette.length)];
      ctx.save();
      ctx.translate(x, y); ctx.rotate(a);
      const grd = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
      grd.addColorStop(0, '#142a18'); grd.addColorStop(0.5, col); grd.addColorStop(1, '#7ba052');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.quadraticCurveTo(0, -wid, len / 2, 0);
      ctx.quadraticCurveTo(0, wid, -len / 2, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(11, 28, 14, 0.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(len / 2, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(170, 200, 120, 0.18)'; ctx.lineWidth = 0.8;
      for (let j = -2; j <= 2; j++) {
        ctx.beginPath(); ctx.moveTo(j * len * 0.12, 0); ctx.lineTo(j * len * 0.12 + len * 0.12, -wid * 0.6); ctx.stroke();
      }
      ctx.restore();
    }
  });
}

export function makeGlowTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

export function makeSmokeTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const rnd = mulberry32(23);
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(0.5, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      const x = w / 2 + (rnd() - 0.5) * w * 0.7, y = h / 2 + (rnd() - 0.5) * h * 0.7, r = 10 + rnd() * 24;
      const gg = ctx.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, 'rgba(255,255,255,0.1)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}

// Vertical god-ray streak for underwater light shafts.
export function makeShaftTexture() {
  return canvasTexture(256, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(210,255,250,0.95)'); g.addColorStop(0.35, 'rgba(140,230,230,0.42)'); g.addColorStop(1, 'rgba(100,200,220,0)');
    ctx.fillStyle = g;
    const hg = ctx.createLinearGradient(0, 0, w, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.32, 'rgba(0,0,0,0.6)'); hg.addColorStop(0.5, 'rgba(0,0,0,1)'); hg.addColorStop(0.68, 'rgba(0,0,0,0.6)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.beginPath(); ctx.moveTo(w * 0.44, 0); ctx.lineTo(w * 0.56, 0); ctx.lineTo(w * 0.95, h); ctx.lineTo(w * 0.05, h); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = hg; ctx.fillRect(0, 0, w, h);
  });
}

// Horizontal dark strata and cracks overlay for stone surfaces and terrain.
export function makeStrataTexture(seed = 5, color = '#1a1510', light = 'rgba(235,215,180,0.2)') {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rnd = mulberry32(seed);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const y0 = rnd() * h; let y = y0;
      ctx.strokeStyle = i % 3 === 0 ? light : color; ctx.lineWidth = 0.5 + rnd() * 2; ctx.globalAlpha = 0.12 + rnd() * 0.25;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 22) { y += (rnd() - 0.5) * 7; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 22; i++) {
      let x = rnd() * w, y = rnd() * h; ctx.strokeStyle = color; ctx.lineWidth = 0.6 + rnd(); ctx.globalAlpha = 0.25 + rnd() * 0.3;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 40; y += rnd() * 28; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  });
}

// Carved Aetherian inscription band. Transparent canvas; used as emissive-ish overlay planes.
export function makeInscriptionTexture(seed = 1, color = '#e2c281') {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    const rnd = mulberry32(seed);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.globalAlpha = 0.88; ctx.lineWidth = 4;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.lineWidth = 1.5; ctx.globalAlpha = 0.55; ctx.strokeRect(34, 34, w - 68, h - 68);
    ctx.globalAlpha = 0.92;
    const count = 15;
    for (let i = 0; i < count; i++) {
      const cx = 56 + i * ((w - 112) / (count - 1)); const cy = h / 2; const r = 27 + rnd() * 9;
      ctx.lineWidth = 3.2; ctx.beginPath();
      const type = Math.floor(rnd() * 5);
      if (type === 0) { ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); }
      else if (type === 1) { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.86, cy + r * 0.5); ctx.lineTo(cx - r * 0.86, cy + r * 0.5); ctx.closePath(); ctx.moveTo(cx, cy - r * 0.35); ctx.lineTo(cx, cy + r); }
      else if (type === 2) { ctx.arc(cx, cy, r, 0, Math.PI * 1.45); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.7, cy - r * 0.7); ctx.moveTo(cx - r, cy + r * 0.6); ctx.lineTo(cx + r, cy + r * 0.6); }
      else if (type === 3) { ctx.moveTo(cx - r, cy - r); ctx.quadraticCurveTo(cx + r, cy - r, cx - r * 0.2, cy + r); ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx + r * 0.2, cy + r); }
      else { ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.moveTo(cx - r, cy - r * 0.3); ctx.lineTo(cx - r, cy + r * 0.3); ctx.moveTo(cx + r, cy - r * 0.3); ctx.lineTo(cx + r, cy + r * 0.3); }
      ctx.stroke();
    }
  });
}

// Aetherian wall relief: composition of rings, rays and figures.
export function makeReliefTexture(seed = 4, accent = '#e6c583', base = 'rgba(20,16,10,0.0)') {
  return canvasTexture(512, 768, (ctx, w, h) => {
    const rnd = mulberry32(seed);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.lineCap = 'round';
    const cx = w / 2, cy = h * 0.42;
    ctx.globalAlpha = 0.82;
    for (let k = 0; k < 3; k++) { ctx.lineWidth = 5 - k; ctx.beginPath(); ctx.arc(cx, cy, 88 + k * 24, 0.3 + k * 0.4, Math.PI * 2 - 0.8 - k * 0.3); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2; const r1 = 44 + (i % 2) * 10, r2 = 70 + (i % 3) * 10;
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
    }
    // stylised guardian figure at bottom
    ctx.lineWidth = 4;
    const fy = h * 0.69;
    ctx.beginPath(); ctx.arc(cx, fy, 28, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 46, fy + 58); ctx.quadraticCurveTo(cx, fy + 28, cx + 46, fy + 58); ctx.lineTo(cx + 64, h - 44); ctx.lineTo(cx - 64, h - 44); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 30, fy + 70); ctx.lineTo(cx, fy + 104); ctx.lineTo(cx + 30, fy + 70); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      ctx.globalAlpha = 0.55 + rnd() * 0.3; ctx.lineWidth = 2.4;
      const sx = 46 + i * 36; ctx.beginPath(); ctx.moveTo(sx, h - 24); ctx.lineTo(sx + 12, h - 44); ctx.lineTo(sx + 22, h - 24); ctx.stroke();
    }
    for (let i = 0; i < 22; i++) { ctx.globalAlpha = 0.2 + rnd() * 0.4; ctx.beginPath(); const x = rnd() * w; ctx.moveTo(x, h - 34); ctx.lineTo(x + (rnd() - 0.5) * 10, h - 34 - rnd() * 26); ctx.stroke(); }
  });
}

export function makeHazardTexture() {
  return canvasTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#e4b447'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#141310';
    for (let x = -h; x < w + h; x += 46) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 23, h); ctx.lineTo(x + 23 + h, 0); ctx.lineTo(x + h, 0); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = 'rgba(30,20,10,0.25)'; ctx.fillRect(0, 0, w, h);
  });
}

// Dynamic terminal screen. Returns {texture, setLines}.
export function makeScreenTexture(title = 'AETHERIAN OS', accent = '#6ee7d6') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  function draw(lines, state = '') {
    ctx.fillStyle = '#041311'; ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = 'rgba(110,231,214,0.06)';
    for (let y = 0; y < 320; y += 4) ctx.fillRect(0, y, 512, 1);
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.strokeRect(12, 12, 488, 296);
    ctx.fillStyle = accent; ctx.font = '700 22px Rajdhani, sans-serif'; ctx.fillText(title, 30, 46);
    ctx.fillStyle = 'rgba(110,231,214,0.45)'; ctx.fillRect(30, 58, 452, 1);
    ctx.font = '500 17px Rajdhani, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillStyle = line.startsWith('>') ? '#f0d49b' : line.startsWith('!') ? '#ff987d' : '#b5e8df';
      ctx.fillText(line, 30, 92 + i * 28);
    });
    if (state) { ctx.fillStyle = '#f0d49b'; ctx.font = '700 18px Rajdhani, sans-serif'; ctx.fillText(state, 30, 292); }
    tex.needsUpdate = true;
  }
  draw(['> AWAITING INPUT']);
  return { texture: tex, draw };
}

export function makeMapNoiseTexture(seed = 9) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rnd = mulberry32(seed); ctx.fillStyle = '#071513'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 34;
      ctx.fillStyle = `rgba(${40 + rnd() * 40}, ${90 + rnd() * 50}, ${80 + rnd() * 40}, ${0.025 + rnd() * 0.04})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  });
}
