import * as THREE from 'three';

export interface OakTextureSet {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

export function createProceduralOakTextures(maxAnisotropy: number, isMobile: boolean): OakTextureSet {
  const size = isMobile ? 512 : 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  ctx.fillStyle = '#c4a178';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#b8b8b8';
  rctx.fillRect(0, 0, size, size);

  const rows = 8;
  const plankH = size / rows;

  for (let row = 0; row < rows; row++) {
    const y = row * plankH;
    const toneShift = ((row * 29 + 7) % 18) - 9;
    const r = 196 + toneShift;
    const g = 161 + Math.round(toneShift * 0.85);
    const b = 119 + Math.round(toneShift * 0.7);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, y + 1.5, size, plankH - 3);

    // Subtle per-plank roughness variation (160..205 out of 255)
    const roughVal = 172 + ((row * 23) % 34);
    rctx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
    rctx.fillRect(0, y + 1.5, size, plankH - 3);

    // Organic wood grain waves & subtle cathedral streaks
    const grainLines = isMobile ? 12 : 20;
    for (let gIdx = 0; gIdx < grainLines; gIdx++) {
      const gy = y + 4 + ((gIdx * (plankH - 8)) / grainLines);
      const wave = ((row * 17 + gIdx * 13) % 9) - 4;
      ctx.strokeStyle = gIdx % 3 === 0 ? 'rgba(98, 68, 38, 0.16)' : 'rgba(138, 102, 64, 0.12)';
      ctx.lineWidth = (gIdx % 4 === 0 ? 1.8 : 1.0) * (size / 512);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        size * 0.33,
        gy + wave * (size / 512),
        size * 0.66,
        gy - wave * (size / 512),
        size,
        gy
      );
      ctx.stroke();

      rctx.strokeStyle = 'rgba(220, 220, 220, 0.14)';
      rctx.lineWidth = 1.1 * (size / 512);
      rctx.beginPath();
      rctx.moveTo(0, gy);
      rctx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
      rctx.stroke();
    }

    // Occasional subtle timber knot
    if (row % 3 === 1) {
      const kx = ((row * 211 + 120) % (size - 120)) + 60;
      const ky = y + plankH * 0.55;
      const grad = ctx.createRadialGradient(kx, ky, 1, kx, ky, 12 * (size / 512));
      grad.addColorStop(0, 'rgba(84, 54, 28, 0.36)');
      grad.addColorStop(0.5, 'rgba(115, 78, 44, 0.18)');
      grad.addColorStop(1, 'rgba(115, 78, 44, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 14 * (size / 512), 6 * (size / 512), 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bevelled V-groove seams
    ctx.fillStyle = 'rgba(72, 50, 30, 0.42)';
    ctx.fillRect(0, y, size, 1.8 * (size / 512));
    rctx.fillStyle = 'rgb(245, 245, 245)';
    rctx.fillRect(0, y, size, 2.0 * (size / 512));

    const jointX = ((row * 337 + 140) % (size - 90)) + 45;
    ctx.fillRect(jointX, y, 2.0 * (size / 512), plankH);
    rctx.fillRect(jointX, y, 2.2 * (size / 512), plankH);
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = isMobile ? 1 : Math.min(8, maxAnisotropy);
  albedo.repeat.set(4.5, 4.5);

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = isMobile ? 1 : Math.min(8, maxAnisotropy);
  roughness.repeat.set(4.5, 4.5);

  return { albedo, roughness };
}

export function createProceduralTileTextures(maxAnisotropy: number, isMobile: boolean): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#d8d4cc';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#7c7c7c';
  rctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;

  // Subtle limestone speckle per tile
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = ((tx * 13 + ty * 29) % 10) - 5;
      ctx.fillStyle = `rgb(${216 + shade}, ${212 + shade}, ${204 + shade})`;
      ctx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);
    }
  }
  for (let i = 0; i < 1800; i++) {
    const x = (i * 97) % size;
    const y = (i * 151) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(130,124,116,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Grout lines (matte roughness in grout)
  ctx.strokeStyle = 'rgba(110, 106, 98, 0.55)';
  ctx.lineWidth = 3;
  rctx.strokeStyle = '#efefef';
  rctx.lineWidth = 4;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();

    rctx.beginPath();
    rctx.moveTo(i, 0);
    rctx.lineTo(i, size);
    rctx.stroke();
    rctx.beginPath();
    rctx.moveTo(0, i);
    rctx.lineTo(size, i);
    rctx.stroke();
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = isMobile ? 1 : Math.min(8, maxAnisotropy);
  albedo.repeat.set(2.5, 2.5);

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = isMobile ? 1 : Math.min(8, maxAnisotropy);
  roughness.repeat.set(2.5, 2.5);

  return { albedo, roughness };
}

export function createProceduralPlasterTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#edeae2';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dedede';
  rctx.fillRect(0, 0, size, size);

  // Subtle limewash cloud mottling
  for (let i = 0; i < 90; i++) {
    const cx = (i * 173) % size;
    const cy = (i * 251) % size;
    const rad = 26 + ((i * 19) % 44);
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    const light = i % 2 === 0;
    g.addColorStop(0, light ? 'rgba(255,253,249,0.09)' : 'rgba(182,175,163,0.06)');
    g.addColorStop(1, 'rgba(237,234,226,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    const rg = rctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    rg.addColorStop(0, light ? 'rgba(240,240,240,0.16)' : 'rgba(195,195,195,0.16)');
    rg.addColorStop(1, 'rgba(222,222,222,0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(cx, cy, rad, 0, Math.PI * 2);
    rctx.fill();
  }

  for (let i = 0; i < 2200; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(160,152,140,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2.5, 2.5);

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2.5, 2.5);

  return { albedo, roughness };
}

export function createProceduralQuartzTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 0, size, size);

  // Delicate Carrara quartz veins
  for (let v = 0; v < 9; v++) {
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(165, 158, 148, 0.28)' : 'rgba(192, 186, 176, 0.22)';
    ctx.lineWidth = v % 3 === 0 ? 2.2 : 1.1;
    ctx.beginPath();
    let x = ((v * 67) % size) - 40;
    let y = 0;
    ctx.moveTo(x, y);
    for (let s = 1; s <= 6; s++) {
      x += (((v * 31 + s * 47) % 90) - 35);
      y = (s / 6) * size;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  return tex;
}

export function createInductionHobTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e131a';
  ctx.fillRect(0, 0, 256, 256);

  const zones = [
    [76, 76, 36],
    [180, 76, 30],
    [76, 180, 30],
    [180, 180, 38],
  ];
  for (const [cx, cy, rad] of zones) {
    ctx.strokeStyle = 'rgba(205, 215, 228, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(205, 215, 228, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy);
    ctx.lineTo(cx + 8, cy);
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx, cy + 8);
    ctx.stroke();
  }

  // Subtle touch-control dots
  ctx.fillStyle = 'rgba(235, 110, 70, 0.7)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(104 + i * 16, 240, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTvAmbientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 288);
  grad.addColorStop(0, '#101824');
  grad.addColorStop(0.55, '#1b2636');
  grad.addColorStop(1, '#261e1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 288);

  const glow = ctx.createRadialGradient(256, 136, 10, 256, 136, 210);
  glow.addColorStop(0, 'rgba(232, 184, 126, 0.24)');
  glow.addColorStop(0.6, 'rgba(98, 136, 182, 0.10)');
  glow.addColorStop(1, 'rgba(16, 24, 36, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 288);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArtCanvasTexture(variant: 0 | 1 | 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3eee4';
  ctx.fillRect(0, 0, 256, 320);

  if (variant === 0) {
    // Terracotta & charcoal architectural arch print
    ctx.fillStyle = '#c98863';
    ctx.beginPath();
    ctx.arc(128, 140, 62, Math.PI, 0);
    ctx.lineTo(190, 252);
    ctx.lineTo(66, 252);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2c3138';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(112, 165, 48, 0, Math.PI * 2);
    ctx.stroke();
  } else if (variant === 1) {
    // Deep Prussian blue geometric horizon
    ctx.fillStyle = '#23395b';
    ctx.fillRect(36, 48, 184, 130);
    ctx.fillStyle = '#d9b589';
    ctx.beginPath();
    ctx.arc(154, 102, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9ea99e';
    ctx.fillRect(36, 192, 184, 72);
  } else {
    // Warm ochre & sage minimal abstract
    ctx.fillStyle = '#536c5b';
    ctx.beginPath();
    ctx.ellipse(106, 148, 56, 86, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d6a468';
    ctx.beginPath();
    ctx.arc(166, 198, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(12, 10, 8, 0.58)');
  grad.addColorStop(0.55, 'rgba(12, 10, 8, 0.24)');
  grad.addColorStop(1, 'rgba(12, 10, 8, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCanalNormalTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 4 + v * 2) * 0.35 +
        Math.cos(u * 9 - v * 5) * 0.18 +
        Math.sin(u * 13 + v * 7) * 0.08;
      const dy =
        Math.sin(v * 6 + u * 3) * 0.32 +
        Math.cos(v * 11 - u * 4) * 0.16;
      const nx = Math.max(-1, Math.min(1, dx * 0.4));
      const ny = Math.max(-1, Math.min(1, dy * 0.4));
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  tex.needsUpdate = true;
  return tex;
}

export function createPlasterNormalTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = Math.sin(x * 0.37 + y * 0.23) * Math.cos(x * 0.19 - y * 0.41);
      const n2 = Math.sin(x * 0.83 - y * 0.67) * 0.45;
      const dx = (n1 + n2) * 0.12;
      const dy = (Math.cos(x * 0.29 + y * 0.53) * 0.6 + n2) * 0.12;
      const nz = Math.sqrt(Math.max(0.1, 1 - dx * dx - dy * dy));
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((dx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralRugTexture(maxAnisotropy: number, isMobile: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d4cab8';
  ctx.fillRect(0, 0, size, size);

  // Fast woven bouclé tile pattern (avoids >10k fillRect calls per mount)
  const patCanvas = document.createElement('canvas');
  patCanvas.width = 24;
  patCanvas.height = 16;
  const pctx = patCanvas.getContext('2d')!;
  for (let py = 0; py < 16; py += 4) {
    for (let px = 0; px < 24; px += 6) {
      const j = ((px * 13 + py * 29) % 18) - 9;
      pctx.fillStyle = `rgb(${210 + j}, ${199 + j}, ${181 + j})`;
      pctx.fillRect(px, py, 5, 3);
    }
  }
  const pat = ctx.createPattern(patCanvas, 'repeat');
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, size, size);
  }

  // Subtle architectural geometric Berber border lines
  ctx.strokeStyle = 'rgba(104, 92, 76, 0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, size - 48, size - 48);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(104, 92, 76, 0.18)';
  for (let i = 1; i <= 3; i++) {
    const y = (size / 4) * i;
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(size - 24, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = isMobile ? 1 : Math.min(8, maxAnisotropy);
  return tex;
}

export function createProceduralCurtainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7e0d3';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const alpha = 0.05 + ((x * 19) % 7) * 0.015;
    ctx.fillStyle = `rgba(145, 134, 118, ${alpha})`;
    ctx.fillRect(x, 0, 1, size);
  }
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = 'rgba(255, 252, 245, 0.14)';
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  return tex;
}

export function createProceduralBrickCobbleTexture(
  maxAnisotropy: number,
  isMobile: boolean
): { brick: THREE.CanvasTexture; cobble: THREE.CanvasTexture } {
  const bSize = 512;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = bSize;
  bCanvas.height = bSize;
  const bctx = bCanvas.getContext('2d')!;

  // Warm Manchester Victorian red/brown brick with mortar lines
  bctx.fillStyle = '#5a4e46';
  bctx.fillRect(0, 0, bSize, bSize);
  const rows = 16;
  const cols = 8;
  const rh = bSize / rows;
  const cw = bSize / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const tone = ((r * 31 + (c + 2) * 47) % 28) - 14;
      const cr = 114 + tone;
      const cg = 66 + Math.round(tone * 0.6);
      const cb = 54 + Math.round(tone * 0.5);
      bctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
      bctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  const brick = new THREE.CanvasTexture(bCanvas);
  brick.colorSpace = THREE.SRGBColorSpace;
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  brick.anisotropy = isMobile ? 1 : Math.min(8, maxAnisotropy);
  brick.repeat.set(3.5, 1.8);

  // Dark Yorkstone / granite cobble towpath texture
  const cCanvas = document.createElement('canvas');
  cCanvas.width = bSize;
  cCanvas.height = bSize;
  const cctx = cCanvas.getContext('2d')!;
  cctx.fillStyle = '#2c2f34';
  cctx.fillRect(0, 0, bSize, bSize);
  const cRows = 12;
  const cCols = 10;
  const crh = bSize / cRows;
  const ccw = bSize / cCols;
  for (let r = 0; r < cRows; r++) {
    const off = r % 2 === 1 ? ccw * 0.5 : 0;
    for (let c = -1; c <= cCols; c++) {
      const shade = ((r * 19 + (c + 3) * 37) % 18) - 9;
      cctx.fillStyle = `rgb(${68 + shade}, ${71 + shade}, ${76 + shade})`;
      cctx.fillRect(c * ccw + off + 2.5, r * crh + 2.5, ccw - 5, crh - 5);
    }
  }
  const cobble = new THREE.CanvasTexture(cCanvas);
  cobble.colorSpace = THREE.SRGBColorSpace;
  cobble.wrapS = cobble.wrapT = THREE.RepeatWrapping;
  cobble.anisotropy = isMobile ? 1 : Math.min(8, maxAnisotropy);
  cobble.repeat.set(6, 2);

  return { brick, cobble };
}
