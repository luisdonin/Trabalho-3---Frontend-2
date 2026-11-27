import * as THREE from 'three';

export interface ProceduralTextureSet {
  floorColor: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  boxColor: THREE.CanvasTexture;
  boxBump: THREE.CanvasTexture;
  paperStackColor: THREE.CanvasTexture;
  facadeColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Architectural Travertine / Module Grid Floor (6m structural module vibe)
  const [fCanvas, fCtx] = makeCanvas(512, 512);
  fCtx.fillStyle = '#c8c1b4';
  fCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 1 + Math.random() * 2.5;
    fCtx.fillStyle = Math.random() > 0.5 ? 'rgba(155,148,136,0.22)' : 'rgba(242,238,230,0.2)';
    fCtx.fillRect(x, y, s, s);
  }
  // Module joints (2x2 stone slabs per tile)
  fCtx.strokeStyle = 'rgba(105, 99, 89, 0.42)';
  fCtx.lineWidth = 3;
  fCtx.strokeRect(1.5, 1.5, 509, 509);
  fCtx.lineWidth = 1.5;
  fCtx.beginPath();
  fCtx.moveTo(256, 0);
  fCtx.lineTo(256, 512);
  fCtx.moveTo(0, 256);
  fCtx.lineTo(512, 256);
  fCtx.stroke();

  const floorColor = new THREE.CanvasTexture(fCanvas);
  floorColor.colorSpace = THREE.SRGBColorSpace;
  floorColor.wrapS = THREE.RepeatWrapping;
  floorColor.wrapT = THREE.RepeatWrapping;
  floorColor.repeat.set(8, 8);
  floorColor.anisotropy = maxAnisotropy;

  // Floor Bump Map (linear)
  const [fbCanvas, fbCtx] = makeCanvas(256, 256);
  fbCtx.fillStyle = '#909090';
  fbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = 128 + Math.floor((Math.random() - 0.5) * 40);
    fbCtx.fillStyle = `rgb(${v},${v},${v})`;
    fbCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  fbCtx.strokeStyle = '#404040';
  fbCtx.lineWidth = 2;
  fbCtx.strokeRect(1, 1, 254, 254);
  const floorBump = new THREE.CanvasTexture(fbCanvas);
  floorBump.wrapS = THREE.RepeatWrapping;
  floorBump.wrapT = THREE.RepeatWrapping;
  floorBump.repeat.set(8, 8);

  // 2. Architectural Board-Formed Concrete Wall with Horizontal Datum Line
  const [wCanvas, wCtx] = makeCanvas(512, 512);
  wCtx.fillStyle = '#e8e4da';
  wCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    wCtx.fillStyle = y % 128 === 0 ? 'rgba(210,205,196,0.22)' : 'rgba(255,255,255,0.12)';
    wCtx.fillRect(0, y, 512, 64);
    wCtx.strokeStyle = 'rgba(155,149,138,0.28)';
    wCtx.lineWidth = 2;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.lineTo(512, y);
    wCtx.stroke();
  }
  // Datum stripe near lower third (101 Things: Datum unifies composition)
  wCtx.fillStyle = '#3a3f47';
  wCtx.fillRect(0, 355, 512, 14);
  const wallColor = new THREE.CanvasTexture(wCanvas);
  wallColor.colorSpace = THREE.SRGBColorSpace;
  wallColor.wrapS = THREE.RepeatWrapping;
  wallColor.wrapT = THREE.ClampToEdgeWrapping;
  wallColor.repeat.set(3, 1);
  wallColor.anisotropy = maxAnisotropy;

  const [wbCanvas, wbCtx] = makeCanvas(256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const g = 112 + Math.floor(Math.random() * 34);
    wbCtx.fillStyle = `rgb(${g},${g},${g})`;
    wbCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const wallBump = new THREE.CanvasTexture(wbCanvas);
  wallBump.wrapS = THREE.RepeatWrapping;
  wallBump.wrapT = THREE.RepeatWrapping;

  // 3. Green Archival Paper Box Texture
  const [bCanvas, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#15803d';
  bCtx.fillRect(0, 0, 256, 256);
  // Subtle corrugated vertical ribs
  for (let x = 0; x < 256; x += 8) {
    bCtx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    bCtx.fillRect(x, 0, 4, 256);
  }
  // Label badge outline on box face
  bCtx.fillStyle = '#f5f2ea';
  bCtx.fillRect(68, 92, 120, 56);
  bCtx.strokeStyle = '#14532d';
  bCtx.lineWidth = 4;
  bCtx.strokeRect(68, 92, 120, 56);
  bCtx.fillStyle = '#14532d';
  bCtx.fillRect(84, 108, 88, 6);
  bCtx.fillRect(84, 122, 62, 6);
  const boxColor = new THREE.CanvasTexture(bCanvas);
  boxColor.colorSpace = THREE.SRGBColorSpace;
  boxColor.anisotropy = maxAnisotropy;

  const [bbCanvas, bbCtx] = makeCanvas(128, 128);
  bbCtx.fillStyle = '#808080';
  bbCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 4) {
    bbCtx.fillStyle = x % 8 === 0 ? '#a8a8a8' : '#646464';
    bbCtx.fillRect(x, 0, 2, 128);
  }
  const boxBump = new THREE.CanvasTexture(bbCanvas);
  boxBump.wrapS = THREE.RepeatWrapping;
  boxBump.wrapT = THREE.RepeatWrapping;

  // 4. Stacked Paper Ream Edges
  const [pCanvas, pCtx] = makeCanvas(128, 128);
  pCtx.fillStyle = '#f8f6f0';
  pCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    pCtx.fillStyle = y % 8 === 0 ? '#e7e2d5' : '#ffffff';
    pCtx.fillRect(0, y, 128, 2);
  }
  const paperStackColor = new THREE.CanvasTexture(pCanvas);
  paperStackColor.colorSpace = THREE.SRGBColorSpace;

  // 5. Curtain-Wall Office Tower Facade (Title Screen Building matching Screenshot 1)
  const [tCanvas, tCtx] = makeCanvas(512, 512);
  tCtx.fillStyle = '#2d3b4a';
  tCtx.fillRect(0, 0, 512, 512);
  const cols = 6;
  const rows = 8;
  const cw = 512 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = (r * 7 + c * 13) % 5 === 0;
      tCtx.fillStyle = lit ? '#f6d38b' : '#587894';
      tCtx.fillRect(c * cw + 6, r * rh + 6, cw - 12, rh - 14);
    }
  }
  // Crisp architectural mullions
  tCtx.strokeStyle = '#d4d0c5';
  tCtx.lineWidth = 6;
  for (let c = 0; c <= cols; c++) {
    tCtx.beginPath();
    tCtx.moveTo(c * cw, 0);
    tCtx.lineTo(c * cw, 512);
    tCtx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    tCtx.beginPath();
    tCtx.moveTo(0, r * rh);
    tCtx.lineTo(512, r * rh);
    tCtx.stroke();
  }
  const facadeColor = new THREE.CanvasTexture(tCanvas);
  facadeColor.colorSpace = THREE.SRGBColorSpace;
  facadeColor.anisotropy = maxAnisotropy;

  // 6. Soft Radial Contact Shadow Disc
  const [sCanvas, sCtx] = makeCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(18, 20, 24, 0.58)');
  grad.addColorStop(0.55, 'rgba(18, 20, 24, 0.24)');
  grad.addColorStop(1, 'rgba(18, 20, 24, 0.0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sCanvas);

  return {
    floorColor,
    floorBump,
    wallColor,
    wallBump,
    boxColor,
    boxBump,
    paperStackColor,
    facadeColor,
    contactShadow,
    dispose: () => {
      floorColor.dispose();
      floorBump.dispose();
      wallColor.dispose();
      wallBump.dispose();
      boxColor.dispose();
      boxBump.dispose();
      paperStackColor.dispose();
      facadeColor.dispose();
      contactShadow.dispose();
    },
  };
}
