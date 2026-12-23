import { POLAROID_SLOTS } from '@/state/cabinState';
import { fromLegacy, shareCodec } from '@/state/shareCodec';
import type { ChristmasShareState } from '@/state/shareContract';
import { encodeSnow } from './snowVideo';

// A template opens as an editable tree with fresh identifiers and stock prints.
export function treeTemplate(source: ChristmasShareState) {
  const { design, scene, treeTheme, lightingIntensity, snowIntensity, style } = source;
  const template = fromLegacy({
    design, scene, treeTheme, hostName: '北境星光', greeting: '把你的第一份回忆挂上树吧',
    secretLetter: '', secretFrom: '', frostStrokes: [], gifts: [], photoLayout: 'gallery',
    polaroids: POLAROID_SLOTS.map(({slot, x, y, tilt, defaultTitle, defaultNote, defaultDate}) =>
      ({slot, x, y, tilt, title: defaultTitle, note: defaultNote, date: defaultDate})),
    ornaments: source.legacy.ornaments.map(({id, kind, at, size, hidden}) => ({id, kind, at, size, hidden}))
  });
  return shareCodec.exportStandalone({ ...template, lightingIntensity, snowIntensity, style },
    { includeMedia: false, template: true, title: '北境星光-同款装饰模板.html' });
}

export function snowFormat() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return '';
  return ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type)) ?? '';
}

// Keep the full framing of the saved tree. Recording the composited still also
// avoids recording private controls or forcing another WebGL render per frame.
export async function snowClip(snapshot: string, signal: AbortSignal) {
  const image = new Image();
  image.src = snapshot;
  await image.decode();
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  const ratio = Math.min(1, 1920 / Math.max(image.width, image.height));
  canvas.width = Math.max(2, Math.round(image.width * ratio / 2) * 2);
  canvas.height = Math.max(2, Math.round(image.height * ratio / 2) * 2);
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
  const { width, height } = canvas;
  const flakes = Array.from({ length: 148 }, () => ({
    x: Math.random() * width, y: Math.random() * height, depth: Math.random()
  }));
  function draw(seconds: number) {
    ctx.drawImage(image, 0, 0, width, height);
    ctx.fillStyle = '#fffaf1';
    for (const flake of flakes) {
      const { depth } = flake;
      const x = flake.x + width * .014 * Math.sin(flake.y + seconds * (.5 + depth));
      const y = (flake.y + seconds * height * (.035 + depth * .09)) % (height + 12) - 6;
      ctx.globalAlpha = .24 + .54 * depth;
      ctx.beginPath();
      ctx.arc(x, y, (.65 + 2.2 * depth ** 3) * height / 1000, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  try {
    const file = await encodeSnow(canvas, draw, signal);
    if (file) return file;
  } catch {
    // A browser can expose WebCodecs but reject a specific resolution at runtime.
    signal.throwIfAborted();
  }
  signal.throwIfAborted();
  draw(0);
  const stream = canvas.captureStream(24);
  let interval = 0;
  let timer = 0;
  let stop: (() => void) | undefined;
  try {
    const recorder = new MediaRecorder(stream, { mimeType: snowFormat(), videoBitsPerSecond: 6000000 });
    return await new Promise<File>((resolve, reject) => {
      const parts: Blob[] = [];
      const stopRecorder = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };
      stop = stopRecorder;
      signal.addEventListener('abort', stop, { once: true });
      recorder.onstart = () => {
        if (signal.aborted || recorder.state !== 'recording') return;
        clearInterval(interval);
        clearTimeout(timer);
        const start = performance.now();
        interval = window.setInterval(() => draw((performance.now() - start) / 1000), 1000 / 24);
        timer = window.setTimeout(stopRecorder, 6000);
      };
      recorder.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
      recorder.onerror = () => reject(new Error('录制失败，请保存壁纸'));
      recorder.onstop = () => {
        if (signal.aborted || !parts.length) return reject(new Error('录制已结束'));
        const ext = recorder.mimeType.includes('mp4') ? 'mp4' : 'webm';
        resolve(new File(parts, '北境星光-落雪.' + ext, {type: 'video/' + ext}));
      };
      recorder.start();
      interval = window.setInterval(() => draw(0), 1000 / 24);
      timer = window.setTimeout(() => {
        stopRecorder();
        reject(new Error('录制启动超时'));
      }, 10000);
    });
  } finally {
    clearTimeout(timer);
    clearInterval(interval);
    if (stop) signal.removeEventListener('abort', stop);
    stream.getTracks().forEach(track => track.stop());
  }
}
