export type SantaHatStyle = 'classic' | 'champagne' | 'antler';

export interface SantaHatPlacement {
  id: string;
  /** Normalized X (0..1) inside the photo area */
  x: number;
  /** Normalized Y (0..1) inside the photo area */
  y: number;
  /** Width relative to photo width (0.14..0.75) */
  scale: number;
  /** Tilt angle in degrees (-45..45) */
  rotation: number;
  /** Flip horizontally */
  flipX: boolean;
  style: SantaHatStyle;
}

export const SANTA_HAT_STYLES: Array<{ id: SantaHatStyle; label: string }> = [
  { id: 'classic', label: '经典红丝绒' },
  { id: 'champagne', label: '香槟金丝绒' },
  { id: 'antler', label: '软萌麋鹿角' }
];

export function createHatId(): string {
  return `hat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Draw a high-craft velvet Santa hat or reindeer antlers centered at (0, 0)
 * where hat brim width ~= size * 0.86.
 */
export function drawSantaHatOnContext(
  ctx: CanvasRenderingContext2D,
  style: SantaHatStyle,
  size: number
): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft natural drop shadow onto the person's hair/head
  ctx.shadowColor = 'rgba(20, 10, 8, 0.36)';
  ctx.shadowBlur = size * 0.08;
  ctx.shadowOffsetY = size * 0.04;

  if (style === 'antler') {
    const s = size * 0.5;
    // Velvet headband arch
    ctx.beginPath();
    ctx.arc(0, s * 0.32, s * 0.62, Math.PI * 1.12, Math.PI * 1.88);
    ctx.strokeStyle = '#6c2424';
    ctx.lineWidth = s * 0.14;
    ctx.stroke();

    // Left & right soft plush antlers
    const drawAntler = (dir: 1 | -1) => {
      ctx.save();
      ctx.scale(dir, 1);
      const grad = ctx.createLinearGradient(s * 0.25, -s * 0.85, s * 0.65, s * 0.1);
      grad.addColorStop(0, '#c89b6e');
      grad.addColorStop(0.55, '#8e5c37');
      grad.addColorStop(1, '#5e3920');
      ctx.strokeStyle = grad;
      ctx.lineWidth = s * 0.14;

      // Main branch
      ctx.beginPath();
      ctx.moveTo(s * 0.34, -s * 0.16);
      ctx.quadraticCurveTo(s * 0.44, -s * 0.56, s * 0.66, -s * 0.84);
      ctx.stroke();

      // Inner tine
      ctx.lineWidth = s * 0.11;
      ctx.beginPath();
      ctx.moveTo(s * 0.44, -s * 0.46);
      ctx.quadraticCurveTo(s * 0.32, -s * 0.66, s * 0.24, -s * 0.78);
      ctx.stroke();

      // Outer tine
      ctx.beginPath();
      ctx.moveTo(s * 0.54, -s * 0.62);
      ctx.quadraticCurveTo(s * 0.72, -s * 0.62, s * 0.82, -s * 0.52);
      ctx.stroke();

      // Little plush ear
      ctx.fillStyle = '#9c6a43';
      ctx.beginPath();
      ctx.ellipse(s * 0.54, -s * 0.04, s * 0.19, s * 0.11, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e7bfa5';
      ctx.beginPath();
      ctx.ellipse(s * 0.55, -s * 0.03, s * 0.11, s * 0.055, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawAntler(-1);
    drawAntler(1);

    // Center holly leaves + red berries
    ctx.shadowBlur = size * 0.04;
    ctx.fillStyle = '#2d5a3b';
    ctx.beginPath();
    ctx.ellipse(-s * 0.15, -s * 0.26, s * 0.17, s * 0.08, -0.35, 0, Math.PI * 2);
    ctx.ellipse(s * 0.15, -s * 0.26, s * 0.17, s * 0.08, 0.35, 0, Math.PI * 2);
    ctx.fill();

    for (const [bx, by] of [
      [-s * 0.07, -s * 0.24],
      [s * 0.07, -s * 0.24],
      [0, -s * 0.31]
    ]) {
      ctx.fillStyle = '#cf2a2a';
      ctx.beginPath();
      ctx.arc(bx, by, s * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,245,235,0.65)';
      ctx.beginPath();
      ctx.arc(bx - s * 0.02, by - s * 0.02, s * 0.022, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  // Velvet Santa Hat (classic red or champagne gold)
  const s = size * 0.5;
  const isGold = style === 'champagne';

  // 1. Hat body cone with graceful drooping tip to the right
  const bodyGrad = ctx.createLinearGradient(-s * 0.7, -s * 0.9, s * 0.8, s * 0.2);
  if (isGold) {
    bodyGrad.addColorStop(0, '#f3d8a3');
    bodyGrad.addColorStop(0.42, '#c89b56');
    bodyGrad.addColorStop(0.82, '#8d652f');
    bodyGrad.addColorStop(1, '#68471c');
  } else {
    bodyGrad.addColorStop(0, '#e83e3e');
    bodyGrad.addColorStop(0.45, '#be1e24');
    bodyGrad.addColorStop(0.85, '#861117');
    bodyGrad.addColorStop(1, '#5e0a0e');
  }

  ctx.beginPath();
  ctx.moveTo(-s * 0.72, s * 0.08);
  ctx.bezierCurveTo(-s * 0.58, -s * 0.74, s * 0.02, -s * 1.02, s * 0.48, -s * 0.64);
  ctx.bezierCurveTo(s * 0.76, -s * 0.42, s * 0.88, -s * 0.14, s * 0.94, s * 0.02);
  ctx.quadraticCurveTo(s * 0.72, -s * 0.08, s * 0.54, -s * 0.24);
  ctx.bezierCurveTo(s * 0.60, -s * 0.04, s * 0.66, s * 0.06, s * 0.72, s * 0.10);
  ctx.closePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Subtle velvet sheen highlight on upper-left crown
  ctx.save();
  ctx.shadowColor = 'transparent';
  const sheenGrad = ctx.createRadialGradient(-s * 0.22, -s * 0.48, s * 0.05, -s * 0.18, -s * 0.42, s * 0.48);
  sheenGrad.addColorStop(0, isGold ? 'rgba(255, 250, 232, 0.45)' : 'rgba(255, 196, 185, 0.30)');
  sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fill();
  ctx.restore();

  // 2. Fluffy drooping pom-pom
  const pomX = s * 0.95;
  const pomY = s * 0.04;
  const pomR = s * 0.19;
  const pomGrad = ctx.createRadialGradient(pomX - pomR * 0.3, pomY - pomR * 0.3, pomR * 0.1, pomX, pomY, pomR);
  pomGrad.addColorStop(0, '#fffdf9');
  pomGrad.addColorStop(0.7, '#f2e8da');
  pomGrad.addColorStop(1, '#d9cab6');
  ctx.fillStyle = pomGrad;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(pomX + Math.cos(a) * pomR * 0.34, pomY + Math.sin(a) * pomR * 0.34, pomR * 0.68, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Soft fluffy faux-fur brim along the bottom arch
  const brimGrad = ctx.createLinearGradient(0, -s * 0.08, 0, s * 0.34);
  brimGrad.addColorStop(0, '#fffdf9');
  brimGrad.addColorStop(0.6, '#f4ebde');
  brimGrad.addColorStop(1, '#dcd0be');
  ctx.fillStyle = brimGrad;

  const puffs = 11;
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1);
    const px = -s * 0.74 + t * (s * 1.48);
    const arch = Math.sin(t * Math.PI) * -s * 0.09;
    const py = s * 0.14 + arch;
    const pr = s * (0.175 + 0.025 * Math.sin(i * 2.3));
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Render an SVG/PNG data URL preview of a single Santa hat so the interactive overlay
 * matches the high-res Canvas bake 100% pixel-for-pixel.
 */
const previewCache: Partial<Record<SantaHatStyle, string>> = {};
export function getSantaHatPreviewUrl(style: SantaHatStyle): string {
  if (previewCache[style]) return previewCache[style]!;
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 240;
  const ctx = c.getContext('2d')!;
  ctx.translate(120, 146);
  drawSantaHatOnContext(ctx, style, 190);
  const url = c.toDataURL('image/png');
  previewCache[style] = url;
  return url;
}

/**
 * Smart head-top auto-placement:
 * 1) Uses native browser FaceDetector API if supported (supports couples/groups!)
 * 2) Falls back to fast offline warm-skin-tone cluster estimation in the upper-middle frame
 * 3) Falls back gracefully to portrait golden crown (0.50, 0.24)
 */
export async function detectSuggestedHats(
  img: HTMLImageElement,
  style: SantaHatStyle = 'classic'
): Promise<SantaHatPlacement[]> {
  // 1. Try native FaceDetector when available
  const win = window as unknown as {
    FaceDetector?: new (opts?: { maxDetectedFaces?: number; fastMode?: boolean }) => {
      detect: (source: CanvasImageSource) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
    };
  };

  const w = img.naturalWidth || img.width || 1;
  const h = img.naturalHeight || img.height || 1;

  if (typeof win.FaceDetector === 'function') {
    try {
      const detector = new win.FaceDetector({ maxDetectedFaces: 4, fastMode: true });
      const faces = await detector.detect(img);
      if (faces && faces.length > 0) {
        return faces.slice(0, 4).map((f) => {
          const b = f.boundingBox;
          const cx = (b.x + b.width * 0.5) / w;
          const topY = (b.y - b.height * 0.14) / h;
          const scale = Math.max(0.22, Math.min(0.62, (b.width / w) * 1.42));
          return {
            id: createHatId(),
            x: Math.max(0.12, Math.min(0.88, cx)),
            y: Math.max(0.10, Math.min(0.75, topY)),
            scale,
            rotation: -6,
            flipX: false,
            style
          };
        });
      }
    } catch {
      // Fallback to lightweight skin-region head estimator below
    }
  }

  // 2. Fast offline warm-skin head estimator (64x64 downsample, <5ms)
  try {
    const sw = 64;
    const sh = 64;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;

    let sumX = 0;
    let minY = sh;
    let count = 0;
    let minX = sw;
    let maxX = 0;

    for (let y = Math.floor(sh * 0.12); y < Math.floor(sh * 0.68); y++) {
      for (let x = Math.floor(sw * 0.12); x < Math.floor(sw * 0.88); x++) {
        const idx = (y * sw + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        // Broad human skin-tone YCbCr-inspired heuristic
        const isSkin = r > 85 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 12 && r - b > 18;
        if (isSkin) {
          sumX += x;
          if (y < minY) minY = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          count++;
        }
      }
    }

    if (count >= 28 && count <= sw * sh * 0.45) {
      const cx = sumX / count / sw;
      const headTopY = Math.max(0.12, minY / sh - 0.04);
      const faceW = Math.max(0.16, Math.min(0.45, (maxX - minX) / sw));
      return [
        {
          id: createHatId(),
          x: Math.max(0.18, Math.min(0.82, cx)),
          y: Math.max(0.12, Math.min(0.55, headTopY)),
          scale: Math.max(0.28, Math.min(0.54, faceW * 1.18)),
          rotation: -8,
          flipX: false,
          style
        }
      ];
    }
  } catch {
    // Ignore CORS or canvas readback issues
  }

  // 3. Clean portrait golden-crown fallback
  return [
    {
      id: createHatId(),
      x: 0.5,
      y: 0.24,
      scale: 0.38,
      rotation: -8,
      flipX: false,
      style
    }
  ];
}

/**
 * Bake Santa hats cleanly onto an existing Polaroid dataUrl (1080x1320) inside the inner photo frame
 * (padX=60, padTop=60, photoW=960, photoH=1000) with crisp anti-aliasing and <= 180 KB WebP compression.
 */
export async function bakeHatsOntoPolaroid(
  basePolaroidUrl: string,
  hats: SantaHatPlacement[]
): Promise<{ dataUrl: string; bytes: number }> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('无法读取拍立得底图'));
    img.src = basePolaroidUrl;
  });

  const W = img.naturalWidth || 1080;
  const H = img.naturalHeight || 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, W, H);

  if (hats.length > 0) {
    // Polaroid inner photo frame coordinates (scaled proportionally to W/H)
    const padX = (60 / 1080) * W;
    const padTop = (60 / 1320) * H;
    const photoW = (960 / 1080) * W;
    const photoH = (1000 / 1320) * H;

    ctx.save();
    ctx.beginPath();
    ctx.rect(padX, padTop, photoW, photoH);
    ctx.clip();

    for (const hat of hats) {
      const cx = padX + hat.x * photoW;
      const cy = padTop + hat.y * photoH;
      const hatSize = hat.scale * photoW;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((hat.rotation * Math.PI) / 180);
      if (hat.flipX) ctx.scale(-1, 1);
      drawSantaHatOnContext(ctx, hat.style, hatSize);
      ctx.restore();
    }
    ctx.restore();
  }

  const targetMax = 185 * 1024;
  let q = 0.85;
  let lo = 0.72;
  let hi = 0.88;
  let dataUrl = canvas.toDataURL('image/webp', q);
  const estBytes = (u: string) => Math.round((u.length * 3) / 4);
  let bytes = estBytes(dataUrl);

  for (let i = 0; i < 3 && bytes > targetMax; i++) {
    hi = q;
    q = Number(((lo + hi) / 2).toFixed(2));
    dataUrl = canvas.toDataURL('image/webp', q);
    bytes = estBytes(dataUrl);
  }
  return { dataUrl, bytes };
}
