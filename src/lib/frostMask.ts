import type { FrostStroke } from '@/state/cabinState';

export interface FrostRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const MAX_SENDER_STROKES = 16;
export const MAX_REPLY_STROKES = 6;
export const MAX_TOTAL_STROKES = MAX_SENDER_STROKES + MAX_REPLY_STROKES;

const FALLOFF = [0.06, 0.18, 0.38, 0.62, 0.8, 1];

// Preserve the shared card's original 16:9 coordinate space across resizes.
export function cover(w: number, h: number): FrostRect {
  const unit = Math.max(w / 16, h / 9);
  const width = 16 * unit;
  const height = 9 * unit;
  return { left: (w - width) / 2, top: (h - height) / 2, width, height };
}

// A wide greeting must still fit onto a portrait receiver's pane without being
// cropped or pushed under top/bottom bars. When reserveForReply is true on a
// narrow viewport, mirror horizontal span around center (0.5) so a single-side
// half-heart leaves balanced room on the opposite side to complete it.
export function fitGreeting(
  saved: FrostStroke[],
  w: number,
  h: number,
  reserveForReply = false
): FrostRect {
  const rect = cover(w, h);
  if (!saved.length) return rect;

  let l = 1;
  let r = 0;
  let t = 1;
  let b = 0;
  for (const s of saved) {
    for (const [x, y] of s) {
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
  }
  if (l > r || t > b) return rect;

  const padTop = Math.min(h * 0.14, 96);
  const padBottom = Math.min(h * 0.14, 96);
  const safeH = Math.max(120, h - padTop - padBottom);
  const narrow = w / Math.max(1, h) < 1.1;

  const fitL = reserveForReply && narrow ? Math.min(l, 1 - r) : l;
  const fitR = reserveForReply && narrow ? Math.max(r, 1 - l) : r;

  if (
    rect.left + fitL * rect.width >= w * 0.04 &&
    rect.left + fitR * rect.width <= w * 0.96 &&
    rect.top + t * rect.height >= padTop * 0.65 &&
    rect.top + b * rect.height <= h - padBottom * 0.65
  ) {
    return rect;
  }

  const spanW = Math.max(1, (fitR - fitL) * rect.width);
  const spanH = Math.max(1, (b - t) * rect.height);
  const scale = Math.min(1, (w * 0.88) / spanW, (safeH * 0.86) / spanH);
  rect.width *= scale;
  rect.height *= scale;
  rect.left = (w - (fitL + fitR) * rect.width) / 2;
  rect.top = padTop + (safeH - (t + b) * rect.height) / 2;
  return rect;
}

export function rebaseStrokesToCover(
  strokes: FrostStroke[],
  from: FrostRect,
  to: FrostRect
): FrostStroke[] {
  if (
    Math.abs(from.left - to.left) < 0.01 &&
    Math.abs(from.top - to.top) < 0.01 &&
    Math.abs(from.width - to.width) < 0.01 &&
    Math.abs(from.height - to.height) < 0.01
  ) {
    return strokes;
  }
  return strokes.map((s) =>
    s.map(
      ([x, y]) =>
        [
          Math.max(0, Math.min(1, (from.left + x * from.width - to.left) / to.width)),
          Math.max(0, Math.min(1, (from.top + y * from.height - to.top) / to.height))
        ] as [number, number]
    )
  );
}

export function freeze(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const short = Math.min(w, h);
  // Alpha is frost density. Leave more condensate near the cold window seal.
  const veil = ctx.createRadialGradient(w / 2, h / 2, short * 0.08, w / 2, h / 2, Math.hypot(w, h) * 0.55);
  veil.addColorStop(0, '#ffffff90');
  veil.addColorStop(0.65, '#ffffffaf');
  veil.addColorStop(1, '#ffffffdb');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, w, h);
  for (const [x, y] of [
    [w, 0],
    [0, h]
  ]) {
    const rim = ctx.createLinearGradient(0, 0, x, y);
    rim.addColorStop(0, '#ffffffbb');
    rim.addColorStop(0.14, '#ffffff00');
    rim.addColorStop(0.86, '#ffffff00');
    rim.addColorStop(1, '#ffffffbb');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, w, h);
  }
  // Grow the same fern-like crystals on each replay. Bake once per viewport.
  let seed = 1585;
  const random = () => (((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296);
  function frond(x: number, y: number, angle: number, length: number, depth: number) {
    const steps = depth ? 9 : 1;
    ctx.moveTo(x, y);
    for (let i = 1; i <= steps; i++) {
      angle += (random() - 0.5) * 0.13;
      x += (Math.cos(angle) * length) / steps;
      y += (Math.sin(angle) * length) / steps;
      ctx.lineTo(x, y);
      if (depth && i < steps) {
        for (const side of [-1, 1]) {
          frond(
            x,
            y,
            angle + side * (0.6 + random() * 0.3),
            length * (1 - i / steps) * (0.22 + random() * 0.26),
            depth - 1
          );
        }
        ctx.moveTo(x, y);
      }
    }
  }
  ctx.lineWidth = Math.max(0.65, short / 1024);
  for (let i = 0; i < 96; i++) {
    const edge = i % 4;
    const at = random() ** 1.6;
    const along = i % 8 < 4 ? at : 1 - at;
    const x = edge === 0 ? 0 : edge === 2 ? w : w * along;
    const y = edge === 1 ? 0 : edge === 3 ? h : h * along;
    ctx.strokeStyle = `rgba(255,255,255,${0.25 + random() * 0.65})`;
    ctx.beginPath();
    frond(x, y, (edge * Math.PI) / 2 + random() * 1.4 - 0.7, short * (0.024 + random() * 0.185) * (1 - 0.5 * at), 2);
    ctx.stroke();
  }
}

// Keep tight turns when fitting a long gesture into the shared card's 80 points.
export function compact(stroke: FrostStroke): FrostStroke {
  if (stroke.length <= 80) return stroke;
  const keep = [0, stroke.length - 1];
  while (keep.length < 80) {
    let best = 0;
    let at = 0;
    let slot = 0;
    for (let k = 1; k < keep.length; k++) {
      const a = stroke[keep[k - 1]];
      const b = stroke[keep[k]];
      const dx = (b[0] - a[0]) * 16;
      const dy = (b[1] - a[1]) * 9;
      const len = dx * dx + dy * dy;
      for (let j = keep[k - 1] + 1; j < keep[k]; j++) {
        const x = (stroke[j][0] - a[0]) * 16;
        const y = (stroke[j][1] - a[1]) * 9;
        const t = len ? Math.min(1, Math.max(0, (x * dx + y * dy) / len)) : 0;
        const d = (x - t * dx) ** 2 + (y - t * dy) ** 2;
        if (d > best) {
          best = d;
          at = j;
          slot = k;
        }
      }
    }
    if (!at) break;
    keep.splice(slot, 0, at);
  }
  return keep.map((i) => stroke[i]);
}

export function traceStroke(
  ctx: CanvasRenderingContext2D,
  stroke: FrostStroke,
  rect: FrostRect,
  pointBudget: number
): number {
  const end = Math.min(stroke.length, pointBudget);
  if (end < 2) return pointBudget - end;
  let x = rect.left + stroke[0][0] * rect.width;
  let y = rect.top + stroke[0][1] * rect.height;
  ctx.moveTo(x, y);
  for (let i = 1; i < end; i++) {
    const nx = rect.left + stroke[i][0] * rect.width;
    const ny = rect.top + stroke[i][1] * rect.height;
    if (i > 1) ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    else ctx.lineTo((x + nx) / 2, (y + ny) / 2);
    x = nx;
    y = ny;
  }
  ctx.lineTo(x, y);
  return pointBudget - end;
}

export function strokeUnionFalloff(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clientWidth: number
): void {
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = '#fff';
  const width = Math.max((w / Math.max(1, clientWidth)) * 9, Math.min(w, h) * 0.018);
  for (let i = 0; i < FALLOFF.length; i++) {
    ctx.lineWidth = width * (1.68 - i * 0.21);
    ctx.globalAlpha = FALLOFF[i];
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/**
 * Synchronously render a 100%-complete frost density mask offscreen so
 * exported images/posters always capture every stroke cleanly without
 * mid-replay gaps, premature re-freezing, or missing dismissed frost.
 */
export function renderCompletedFrostMask(
  strokes: FrostStroke[],
  cssWidth: number,
  cssHeight: number,
  reserveForReply = false
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(cssWidth));
  const h = Math.max(1, Math.round(cssHeight));
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const ratio = Math.min(dpr, 1.5, Math.sqrt(2073600 / (w * h)));
  const cw = Math.max(1, Math.round(w * ratio));
  const ch = Math.max(1, Math.round(h * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  freeze(ctx, cw, ch);

  if (strokes.length > 0) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    const fitted = fitGreeting(strokes, cw, ch, reserveForReply);
    for (const s of strokes) {
      traceStroke(ctx, s, fitted, Infinity);
    }
    strokeUnionFalloff(ctx, cw, ch, w);
    ctx.globalCompositeOperation = 'source-over';
  }
  return canvas;
}
