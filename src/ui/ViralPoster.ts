import QRCode from 'qrcode';
import type { CabinState } from '../state/cabinState';

export interface FrostCardExportResult {
  url: string;
  blob: Blob | null;
  width: number;
  height: number;
  fileName: string;
}

interface CardOptions {
  dedication?: { to: string; from: string };
  joined?: boolean;
  signal?: AbortSignal;
}

type Ink = CanvasRenderingContext2D;
const WIDTH = 1200;
const CRANBERRY = '#811e2c';
const GOLD = '#ae792e';
const SERIF = '"Songti SC", "Noto Serif CJK SC", "Noto Serif SC", STSong, SimSun, "Microsoft YaHei", serif';
const SANS = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

// Use ink bounds so CJK glyphs, Latin descenders and punctuation share a visual centre.
function print(ctx: Ink, text: string, x: number, y: number, width: number) {
  const metrics = ctx.measureText(text);
  const baseline = y + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
  ctx.fillText(text, x, baseline, width);
}

function linesFor(ctx: Ink, text: string, width: number) {
  const lines: string[] = [];
  const chars = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text), part => part.segment)
    : Array.from(text);
  let line = '';
  for (const char of chars) {
    if (line && ctx.measureText(line + char).width > width && !'！。，、？：」”'.includes(char)) {
      lines.push(line.trim());
      line = '';
    }
    line += char;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function star(ctx: Ink, x: number, y: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    const size = radius * (i % 2 ? .25 : i % 4 ? .58 : 1);
    ctx.lineTo(x + size * Math.sin(angle), y + size * Math.cos(angle));
  }
  ctx.closePath();
  ctx.fill();
}

function paper(ctx: Ink, height: number) {
  const wash = ctx.createLinearGradient(0, 0, WIDTH, height);
  wash.addColorStop(0, '#f2dcae');
  wash.addColorStop(.22, '#fff5dc');
  wash.addColorStop(.72, '#f9eacb');
  wash.addColorStop(1, '#eaca97');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, WIDTH, height);

  // A small fixed grain tile keeps the paper still between successive edits.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const texture = tile.getContext('2d')!;
  const pixels = texture.createImageData(192, 192);
  let seed = 1225;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const tone = seed >>> 31 ? 255 : 64;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = tone;
    pixels.data[i + 3] = (seed >>> 24) & 15;
  }
  texture.putImageData(pixels, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')!;
  ctx.fillRect(0, 0, WIDTH, height);

  const foil = ctx.createLinearGradient(0, 0, WIDTH, 0);
  foil.addColorStop(0, '#93521c');
  foil.addColorStop(.32, '#e2ba66');
  foil.addColorStop(.54, '#a77125');
  foil.addColorStop(.85, '#e1b557');
  foil.addColorStop(1, '#8e481c');
  ctx.strokeStyle = CRANBERRY;
  ctx.lineWidth = 8;
  ctx.strokeRect(23, 23, WIDTH - 46, height - 46);
  ctx.strokeStyle = foil;
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, WIDTH - 72, height - 72);
  for (const x of [0, WIDTH]) {
    for (const y of [0, height]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(x ? -1 : 1, y ? -1 : 1);
      ctx.beginPath();
      ctx.moveTo(46, 144);
      ctx.lineTo(46, 82);
      ctx.arc(46, 46, 36, Math.PI / 2, 0, true);
      ctx.lineTo(144, 46);
      ctx.stroke();
      ctx.fillStyle = CRANBERRY;
      star(ctx, 54, 54, 16);
      ctx.restore();
    }
  }
  ctx.fillStyle = foil;
  star(ctx, 600, 83, 35);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(600, 83);
    ctx.scale(side, 1);
    ctx.fillRect(46, -1, 316, 3);
    star(ctx, 381, 0, 12);
    ctx.restore();
  }
}

// An engraved pine spray and three winter berries on either side of the title.
function pine(ctx: Ink, side: number) {
  ctx.save();
  ctx.translate(600 - side * 362, 203);
  ctx.scale(side, 1);
  ctx.rotate(.28);
  ctx.strokeStyle = '#98702f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-52, 7, -128, -14);
  for (let i = 1; i <= 10; i++) {
    const x = -i * 10;
    const y = -i * i * .13 + 3;
    for (const sign of [-1, 1]) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 19, y + sign * 19, x - 36, y + sign * 28 - i);
    }
  }
  ctx.stroke();
  ctx.fillStyle = CRANBERRY;
  for (const [x, y] of [[0, -7], [-13, 12], [11, 14]]) {
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function seal(ctx: Ink, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-.14);
  const wax = ctx.createRadialGradient(-37, -53, 8, 0, 0, 123);
  wax.addColorStop(0, '#c94337');
  wax.addColorStop(.76, '#961e25');
  wax.addColorStop(.87, '#740f1a');
  wax.addColorStop(.95, '#b63127');
  wax.addColorStop(1, '#68111b');
  ctx.fillStyle = wax;
  ctx.shadowColor = '#62271366';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 7;
  ctx.beginPath();
  for (let i = 0; i < 360; i++) {
    const t = i * Math.PI / 180;
    const radius = 116 + 3 * Math.cos(t * 28) + 2 * Math.sin(t * 5);
    ctx.lineTo(radius * Math.cos(t), radius * Math.sin(t));
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = ctx.fillStyle = '#ffe1a0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 95, 0, Math.PI * 2);
  ctx.stroke();
  star(ctx, 0, -62, 17);
  star(ctx, 55, -32, 8);
  star(ctx, -54, -27, 9);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.stroke(new Path2D('M-48 3 L0 -39 L48 3 M23 -20 V-35 H34 V-10 M-36 -5 V42 H36 V-5 M-66 51 Q-30 35 0 44 T66 44 M-20 63 Q0 69 20 62'));
  ctx.fillRect(-23, 12, 16, 30);
  for (const dx of [5, 17]) {
    for (const dy of [6, 18]) ctx.fillRect(dx, dy, 9, 9);
  }
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    ctx.fill(new Path2D('M60 -8 L46 15 H52 L41 33 H57 V46 H63 V33 H79 L68 15 H74 Z'));
    ctx.restore();
  }
  ctx.restore();
}

function assertNotBlank(source: CanvasImageSource): void {
  const probe = document.createElement('canvas');
  probe.width = 16;
  probe.height = 16;
  const pctx = probe.getContext('2d');
  if (!pctx) return;
  pctx.drawImage(source, 0, 0, 16, 16);
  let data: Uint8ClampedArray;
  try {
    data = pctx.getImageData(0, 0, 16, 16).data;
  } catch {
    return;
  }
  let peak = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a > 0) {
      peak = Math.max(peak, data[i], data[i + 1], data[i + 2]);
      if (peak > 8) return;
    }
  }
  throw new Error('捕获到空白画面，请稍后重试');
}

function mountPhoto(ctx: Ink, source: HTMLImageElement, photoWidth: number, photoHeight: number, name: string) {
  const left = (WIDTH - photoWidth) / 2;
  const top = 277;
  const bottom = top + photoHeight;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, left, top, photoWidth, photoHeight);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.strokeRect(left - 7, top - 7, photoWidth + 14, photoHeight + 14);

  // Portrait snapshots keep all of the star, floor and handwriting. Fill the
  // wider paper margins with a pair of fine, symmetrical ornament chains.
  if (left > 135) {
    ctx.fillStyle = GOLD;
    for (const x of [(left + 36) / 2, WIDTH - (left + 36) / 2]) {
      for (const sign of [-1, 1]) {
        const mid = top + photoHeight / 2;
        const span = Math.min(480, photoHeight * .32);
        ctx.fillRect(x - 1, mid + sign * 62, 2, sign * span);
        star(ctx, x, mid + sign * (span + 86), 14);
      }
      star(ctx, x, top + photoHeight / 2, Math.min(46, (left - 64) / 2));
    }
  }

  ctx.fillStyle = CRANBERRY;
  ctx.fillRect(76, bottom + 16, 1048, 104);
  ctx.fillStyle = '#ffe8b0';
  star(ctx, 121, bottom + 68, 19);
  star(ctx, 1079, bottom + 68, 19);
  ctx.textAlign = 'center';
  ctx.font = `600 60px ${SERIF}`;
  print(ctx, name, 600, bottom + 68, 876);
  return bottom + 120;
}

export async function generateFrostCardResult(
  snapshot: string | HTMLImageElement,
  shareUrl: string,
  state: CabinState,
  { dedication, joined, signal }: CardOptions = {}
): Promise<FrostCardExportResult> {
  const photo = typeof snapshot === 'string' ? new Image() : snapshot;
  if (typeof snapshot === 'string') photo.src = snapshot;
  await Promise.all([photo.decode(), document.fonts?.ready]);
  signal?.throwIfAborted();
  assertNotBlank(photo);

  const hasFrost = state.frostStrokes.length > 0;
  const split = state.frostReplySplit ?? 0;
  const duet = split > 0 && split < state.frostStrokes.length;
  const title = dedication ? '圣诞房产证' : joined ? '我们的圣诞' : duet ? '霜窗合画' : hasFrost ? '霜窗来信' : '圣诞快乐';
  const name = state.hostName.trim() || '北境星光';
  const greeting = Array.from(state.greeting.trim()).slice(0, 80).join('').replace(/\s+/gu, ' ') ||
    (dedication ? '这间圣诞小屋，往后就归你啦。' : '愿你今夜有灯，有雪，有人等。');
  const ratio = photo.naturalWidth / photo.naturalHeight;
  const photoHeight = Math.max(1, Math.min(1640, Math.round(1034 / ratio)));
  const photoWidth = Math.min(1034, Math.round(photoHeight * ratio));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const greetingFont = `500 ${dedication ? 50 : 56}px ${SERIF}`;
  ctx.font = greetingFont;
  const lines = linesFor(ctx, greeting, 970);
  const canDrawQr = shareUrl && shareUrl.length <= 1800;
  const textHeight = lines.length * 76;
  const bodyHeight = textHeight + (dedication ? 398 : 314);
  canvas.width = WIDTH;
  canvas.height = 277 + photoHeight + 120 + bodyHeight + (canDrawQr ? 326 : 0) + 58;
  paper(ctx, canvas.height);
  pine(ctx, 1);
  pine(ctx, -1);
  ctx.textAlign = 'center';
  ctx.font = `700 115px ${SERIF}`;
  const pitch = title.length === 5 ? 132 : 150;
  Array.from(title).forEach((glyph, i) => {
    const x = 600 + (i - (title.length - 1) / 2) * pitch;
    ctx.fillStyle = '#fffbe8';
    print(ctx, glyph, x + 2, 190, 122);
    ctx.fillStyle = CRANBERRY;
    print(ctx, glyph, x, 187, 122);
  });

  const body = mountPhoto(ctx, photo, photoWidth, photoHeight, name);
  const messageY = body + (dedication ? 178 : 84);
  if (dedication) {
    ctx.textAlign = 'left';
    ctx.fillStyle = CRANBERRY;
    ctx.font = `600 48px ${SERIF}`;
    print(ctx, '赠予', 104, body + 80, 110);
    ctx.font = `700 72px ${SERIF}`;
    print(ctx, dedication.to.trim() || '亲爱的你', 245, body + 78, 846);
    ctx.fillStyle = GOLD;
    ctx.fillRect(104, body + 133, 990, 2);
  }
  ctx.fillStyle = '#4b2920';
  ctx.font = greetingFont;
  lines.forEach((line, index) => {
    print(ctx, line, dedication ? 104 : 600, messageY + index * 76, 992);
  });

  const end = body + bodyHeight;
  const signY = end - 126;
  ctx.fillStyle = CRANBERRY;
  if (dedication) {
    ctx.font = `600 46px ${SERIF}`;
    print(ctx, '赠予人', 104, signY, 145);
    ctx.font = `600 58px ${SERIF}`;
    print(ctx, dedication.from.trim() || '我', 281, signY, 530);
    ctx.fillStyle = GOLD;
    ctx.fillRect(104, signY + 64, 706, 2);
  } else {
    ctx.textAlign = 'center';
    ctx.font = `italic 62px Georgia, "Times New Roman", serif`;
    print(ctx, 'Merry Christmas', 471, signY, 680);
    ctx.fillStyle = GOLD;
    star(ctx, 111, signY, 17);
    star(ctx, 831, signY, 17);
  }
  seal(ctx, 974, signY);
  if (canDrawQr) {
    const qr = document.createElement('canvas');
    await QRCode.toCanvas(qr, shareUrl, { width: 308, margin: 4, errorCorrectionLevel: 'M' });
    signal?.throwIfAborted();
    ctx.drawImage(qr, 98, end + 9);
    ctx.textAlign = 'left';
    ctx.fillStyle = CRANBERRY;
    ctx.font = `500 47px ${SANS}`;
    const action = dedication ? '扫码，一起装饰圣诞屋' : duet ? '扫码重播合画' : hasFrost ? '扫码回一笔' : '扫码走进圣诞屋';
    print(ctx, action, 464, end + 163, 624);
  }

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .95));
  signal?.throwIfAborted();
  const url = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/jpeg', .95);
  const kind = dedication ? title : duet ? '霜窗合画' : hasFrost ? '霜窗贺卡' : '圣诞屋';
  return { url, blob, width: WIDTH, height: canvas.height, fileName: `北境星光-${kind}-${Date.now()}.jpg` };
}

export async function generateXiaohongshuPoster(
  snapshotDataUrl: string,
  shareUrl: string,
  state: CabinState
): Promise<string> {
  const result = await generateFrostCardResult(snapshotDataUrl, shareUrl, state);
  return result.url;
}
