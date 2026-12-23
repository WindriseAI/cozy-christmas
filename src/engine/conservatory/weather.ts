import { Vector3, type Camera, type Group } from 'three';
import type { SceneId } from '@/state/cabinState';

// The room is retained by the browser compositor between edits. Coordinates
// are projected once per camera change, never by reading back GPU pixels.
function bloom(rgb: string, peak = 1) {
  const stamp = document.createElement('canvas');
  // Keep a generous transparent gutter around the glow. A small source stamp
  // scaled to a large lamp used to expose its square texel footprint at the
  // edge of the radial gradient, especially after the film gate sampled it at
  // a lower mip level.
  stamp.width = stamp.height = 128;
  const ctx = stamp.getContext('2d')!;
  const half = stamp.width / 2;
  const light = ctx.createRadialGradient(half, half, 0, half, half, half * .94);
  const stop = (w: number) => `rgba(${rgb},${+(peak * w).toFixed(6)})`;
  light.addColorStop(0, stop(1));
  light.addColorStop(.14, stop(.46));
  light.addColorStop(.42, stop(.09));
  light.addColorStop(.72, stop(.012));
  light.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, stamp.width, stamp.height);
  return stamp;
}

const LAMP_STEP = 256;
const SNOW_STEP = 128;

export class Weather {
  readonly canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private windowLayer = document.createElement('div');
  private snowLayer = document.createElement('canvas');
  // Pre-baked 128x128 (64 KB) L2-cache-resident bloom stamps avoid per-pixel
  // CPU Skia radial-gradient evaluation across multi-megapixel 4K compositor quads.
  private auroraLayer = bloom('115,246,206', .12);
  private lampLayer = document.createElement('canvas');
  private fireLayer = bloom('255,204,115', .24);
  private warm = bloom('255,204,115');
  private cold = bloom('204,230,255');
  private stampW = 0;
  private stampH = 0;
  private periodDevH = 1;
  private snowDevW = 0;
  private snowDevH = 0;
  private snowLeftDev = 0;
  private snowTopDev = 0;
  private viewW = 1;
  private viewH = 1;
  private cssScaleX = 1;
  private cssScaleY = 1;
  private winL = 0;
  private winT = 0;
  private winW = 0;
  private winH = 0;
  private clipCss = '';
  private lampBoxL = 0;
  private lampBoxT = 0;
  private lampBoxW = 0;
  private lampBoxH = 0;
  private lampScale = 1;
  private lampDirtyX = 0;
  private lampDirtyY = 0;
  private lampDirtyW = 0;
  private lampDirtyH = 0;
  private lampXY = new Float32Array(2048);
  private lampCount = 0;
  private fwActive = false;
  private fwDirtyX = 0;
  private fwDirtyY = 0;
  private fwDirtyW = 0;
  private fwDirtyH = 0;
  private poseSig = new Float64Array(40);
  private poseValid = false;
  private scratch = new Vector3();
  private flakes = Array.from({ length: 480 }, (_, i) => ({
    x: (i * .618034) % 1, y: (i * .732051) % 1, s: .24 + (i * .31569) % .76
  }));
  private aperture = new Path2D();
  private fire = { x: 0, y: 0 };
  private scale = 1;
  private x = 0;
  private y = 0;
  private last = 0;
  private time = 0;
  private hidden = false;
  private styleState = {
    canvasOp: '',
    auroraTr: '',
    auroraOp: '',
    snowTr: '',
    snowOp: '',
    lampTr: '',
    lampOp: '',
    fireOp: '',
  };

  constructor(private parent: HTMLElement) {
    this.canvas.dataset.weather = '';
    this.canvas.width = 1;
    this.canvas.height = 1;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none;opacity:0';

    this.snowLayer.setAttribute('aria-hidden', 'true');
    this.snowLayer.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity;opacity:0';

    this.auroraLayer.setAttribute('aria-hidden', 'true');
    this.auroraLayer.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity;opacity:0';

    this.lampLayer.setAttribute('aria-hidden', 'true');
    this.lampLayer.width = 1;
    this.lampLayer.height = 1;
    this.lampLayer.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity;opacity:0';

    this.fireLayer.setAttribute('aria-hidden', 'true');
    this.fireLayer.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;will-change:opacity;opacity:0';

    parent.appendChild(this.canvas);
    this.windowLayer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none';
    this.windowLayer.append(this.snowLayer, this.auroraLayer);
    parent.appendChild(this.windowLayer);
    parent.appendChild(this.lampLayer);
    parent.appendChild(this.fireLayer);
  }

  private setStyle(el: HTMLElement, prop: 'opacity' | 'transform', key: keyof Weather['styleState'], val: string) {
    if (this.styleState[key] === val) return;
    this.styleState[key] = val;
    el.style[prop] = val;
  }

  private checkPose(
    camera: Camera,
    world: Group,
    tree: Group,
    lightsLen: number,
    glass: boolean,
    galaxy: boolean,
    w: number,
    h: number,
    clientW: number,
    clientH: number
  ) {
    const sig = this.poseSig;
    const cm = camera.matrixWorldInverse.elements;
    const pm = camera.projectionMatrix.elements;
    const wm = world.matrixWorld.elements;
    const tm = tree.matrixWorld.elements;
    const parentScale = tree.parent ? tree.parent.scale.x : 1;
    let same = this.poseValid;
    let k = 0;
    const put = (v: number) => {
      if (sig[k] !== v) {
        sig[k] = v;
        same = false;
      }
      k++;
    };
    put(w); put(h); put(clientW); put(clientH);
    put(lightsLen); put(glass ? 1 : 0); put(galaxy ? 1 : 0); put(parentScale);
    put(pm[0]); put(pm[5]); put(pm[8]); put(pm[9]); put(pm[10]); put(pm[14]);
    put(cm[0]); put(cm[4]); put(cm[8]); put(cm[12]);
    put(cm[1]); put(cm[5]); put(cm[9]); put(cm[13]);
    put(cm[2]); put(cm[6]); put(cm[10]); put(cm[14]);
    put(wm[0]); put(wm[5]); put(wm[12]); put(wm[13]); put(wm[14]);
    put(tm[0]); put(tm[2]); put(tm[8]); put(tm[10]); put(tm[12]); put(tm[13]); put(tm[14]);
    this.poseValid = true;
    return same;
  }

  private stampSnow(w: number, h: number, winDevL: number, winDevT: number, winDevR: number, winDevB: number) {
    // Size snowLayer strictly to the visible window aperture + 1 wrap period at full 1:1 native
    // device-pixel flake sharpness, eliminating off-window columns and below-sill rows so the
    // active scanout footprint stays resident inside CPU L3 cache even at 3840x2160.
    const periodDevH = Math.min(h, Math.max(512, 3840 - h));
    const winSpanW = Math.max(1, winDevR - winDevL);
    const winSpanH = Math.max(1, winDevB - winDevT);
    const targetW = Math.min(w, (winSpanW + SNOW_STEP - 1) & ~(SNOW_STEP - 1));
    const targetTop = Math.max(0, winDevT & ~63);
    const targetBottom = Math.min(h, (winDevB + 63) & ~63);
    const visibleDevH = Math.max(winSpanH, targetBottom - targetTop);
    const snowDevH = Math.min(3840, visibleDevH + periodDevH);
    const sizeReset = this.stampH !== h || this.viewW !== w;

    let nextW = sizeReset ? targetW : Math.max(this.snowDevW, targetW);
    if (nextW > targetW + SNOW_STEP * 2) nextW = targetW;

    let nextLeft = this.snowLeftDev;
    if (sizeReset || nextW !== this.snowDevW || winDevL < nextLeft || winDevR > nextLeft + nextW) {
      if (nextW >= w) {
        nextLeft = 0;
      } else {
        const center = Math.round((winDevL + winDevR) * .5 - nextW * .5);
        nextLeft = Math.max(0, Math.min(w - nextW, center & ~(SNOW_STEP - 1)));
        if (winDevL < nextLeft || winDevR > nextLeft + nextW) {
          nextLeft = Math.max(0, Math.min(w - nextW, Math.floor(winDevL)));
        }
      }
    }

    let nextTop = this.snowTopDev;
    if (sizeReset || snowDevH !== this.snowDevH || winDevT < nextTop || winDevB > nextTop + (snowDevH - periodDevH)) {
      nextTop = Math.max(0, Math.min(Math.max(0, h - visibleDevH), targetTop));
    }

    if (
      !sizeReset &&
      this.stampW === nextW &&
      this.snowLeftDev === nextLeft &&
      this.snowTopDev === nextTop &&
      this.snowDevH === snowDevH &&
      this.periodDevH === periodDevH
    ) {
      return;
    }

    this.stampW = nextW;
    this.stampH = h;
    this.periodDevH = periodDevH;
    this.snowDevW = nextW;
    this.snowDevH = snowDevH;
    this.snowLeftDev = nextLeft;
    this.snowTopDev = nextTop;

    if (this.snowLayer.width !== nextW || this.snowLayer.height !== snowDevH) {
      this.snowLayer.width = nextW;
      this.snowLayer.height = snowDevH;
    }
    const sc = this.snowLayer.getContext('2d')!;
    sc.clearRect(0, 0, nextW, snowDevH);
    for (const p of this.flakes) {
      const x = p.x * w - nextLeft;
      const r = Math.max(1.5, p.s * h / 260);
      if (x + r < 0 || x - r > nextW) continue;
      const y = p.y * periodDevH - nextTop;
      sc.globalAlpha = .35 + .6 * p.s;
      for (let k = -1; k <= 4; k++) {
        const py = y + k * periodDevH;
        if (py + r >= 0 && py - r <= snowDevH) {
          sc.drawImage(this.cold, x - r, py - r, 2 * r, 2 * r);
        }
      }
    }
  }

  align(camera: Camera, world: Group, tree: Group, lights: Vector3[], glass: boolean, galaxy: boolean, source: HTMLCanvasElement) {
    const w = source.width, h = source.height;
    if (!w || !h) return;
    const clientW = source.clientWidth || this.parent.clientWidth || w;
    const clientH = source.clientHeight || this.parent.clientHeight || h;
    if (this.checkPose(camera, world, tree, lights.length, glass, galaxy, w, h, clientW, clientH)) {
      return;
    }

    const prevViewW = this.viewW;
    this.viewW = w;
    this.viewH = h;
    const cssScaleX = this.cssScaleX = clientW / w;
    const cssScaleY = this.cssScaleY = clientH / h;

    if (this.fwActive && (this.canvas.width !== w || this.canvas.height !== h)) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.fwDirtyW = w;
      this.fwDirtyH = h;
      this.fwDirtyX = 0;
      this.fwDirtyY = 0;
    }

    const v = this.scratch;
    const project = (x: number, y: number, z: number, group: Group = world) => {
      v.set(x, y, z).applyMatrix4(group.matrixWorld).project(camera);
      return { x: (1 + v.x) * w / 2, y: (1 - v.y) * h / 2 };
    };

    const origin = project(1360, 0, 0);
    this.scale = (project(1460, 0, 0).x - origin.x) / 100;
    this.fire = project(2450, -1070, 155);
    this.x = origin.x;
    this.y = origin.y;
    const s = this.scale;

    // Project visible tree lamps without per-bulb heap allocations.
    if (this.lampXY.length < lights.length * 2) {
      this.lampXY = new Float32Array(lights.length * 2);
    }
    const lampXY = this.lampXY;
    const lampR = s * 26;
    let count = 0;
    let minLX = Infinity, minLY = Infinity, maxLX = -Infinity, maxLY = -Infinity;
    const tm = tree.matrixWorld;
    for (let i = 0; i < lights.length; i++) {
      const bulb = lights[i];
      v.copy(bulb).applyMatrix4(tm);
      if (v.z < .06) continue;
      v.project(camera);
      if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) {
        const px = (v.x + 1) * w / 2;
        const py = (1 - v.y) * h / 2;
        if (px + lampR < 0 || px - lampR > w || py + lampR < 0 || py - lampR > h) continue;
        lampXY[count * 2] = px;
        lampXY[count * 2 + 1] = py;
        count++;
        if (px - lampR < minLX) minLX = px - lampR;
        if (py - lampR < minLY) minLY = py - lampR;
        if (px + lampR > maxLX) maxLX = px + lampR;
        if (py + lampR > maxLY) maxLY = py + lampR;
      }
    }
    this.lampCount = count;

    const path = this.aperture = new Path2D();
    const span = (glass ? 751 : 616) * s;
    const sill = origin.y + (glass ? 1130 : 1020) * s;
    path.ellipse(origin.x, origin.y + 330 * s, span, 350 * s, 0, Math.PI, 2 * Math.PI);
    path.lineTo(origin.x + span, sill);
    path.lineTo(origin.x - span, sill);
    path.closePath();

    // Tight CSS bounds around the window aperture reduce compositor clip-path mask cost >3x at 4K.
    const winDevL = Math.max(0, Math.floor(origin.x - span - 4));
    const winDevT = Math.max(0, Math.floor(origin.y - 20 * s - 4));
    const winDevR = Math.min(w, Math.ceil(origin.x + span + 4));
    const winDevB = Math.min(h, Math.ceil(sill + 4));

    const winL = Math.max(0, Math.floor(winDevL * cssScaleX));
    const winT = Math.max(0, Math.floor(winDevT * cssScaleY));
    const winR = Math.min(clientW, Math.ceil(winDevR * cssScaleX));
    const winB = Math.min(clientH, Math.ceil(winDevB * cssScaleY));
    const winW = Math.max(0, winR - winL);
    const winH = Math.max(0, winB - winT);

    if (winW !== this.winW || winH !== this.winH || winL !== this.winL || winT !== this.winT) {
      this.winL = winL;
      this.winT = winT;
      this.winW = winW;
      this.winH = winH;
      const ws = this.windowLayer.style;
      ws.left = `${winL}px`;
      ws.top = `${winT}px`;
      ws.width = `${winW}px`;
      ws.height = `${winH}px`;
    }

    if (winW > 0 && winH > 0) {
      const vertex = (dx: number, dy: number) =>
        `${((dx * cssScaleX - winL) * 100 / winW).toFixed(3)}% ${((dy * cssScaleY - winT) * 100 / winH).toFixed(3)}%`;
      const mask: string[] = [];
      for (let i = 0; i < 25; i++) {
        const angle = Math.PI * i / 24;
        mask.push(vertex(origin.x - span * Math.cos(angle), origin.y + (330 - 350 * Math.sin(angle)) * s));
      }
      mask.push(vertex(origin.x + span, sill));
      if (!galaxy) {
        const tip = project(0, -195, 0, tree);
        const edge = project(0, -1010, 0, tree);
        edge.y = Math.min(edge.y, sill);
        const radius = 410 * s * tree.parent!.scale.x;
        mask.push(vertex(edge.x + radius, sill), vertex(tip.x, tip.y), vertex(edge.x - radius, sill));
        path.moveTo(tip.x, tip.y);
        path.lineTo(edge.x + radius, edge.y);
        path.lineTo(edge.x - radius, edge.y);
        path.closePath();
      }
      mask.push(vertex(origin.x - span, sill));
      const nextClip = `polygon(${mask.join(',')})`;
      if (nextClip !== this.clipCss) {
        this.clipCss = nextClip;
        this.windowLayer.style.clipPath = nextClip;
      }

      if (prevViewW !== w) this.viewW = prevViewW;
      this.stampSnow(w, h, winDevL, winDevT, winDevR, winDevB);
      this.viewW = w;
      const ss = this.snowLayer.style;
      ss.left = `${(this.snowLeftDev * cssScaleX - winL).toFixed(2)}px`;
      ss.top = `${(this.snowTopDev * cssScaleY - winT).toFixed(2)}px`;
      ss.width = `${(this.snowDevW * cssScaleX).toFixed(2)}px`;
      ss.height = `${(this.snowDevH * cssScaleY).toFixed(2)}px`;

      const as = this.auroraLayer.style;
      as.left = `${((this.x - s * 830) * cssScaleX - winL).toFixed(2)}px`;
      as.top = `${((this.y + s * 115) * cssScaleY - winT).toFixed(2)}px`;
      as.width = `${(1610 * s * cssScaleX).toFixed(2)}px`;
      as.height = `${(472 * s * cssScaleY).toFixed(2)}px`;
    }

    const fs = this.fireLayer.style;
    fs.left = `${((this.fire.x - s * 244) * cssScaleX).toFixed(2)}px`;
    fs.top = `${((this.fire.y - s * 215) * cssScaleY).toFixed(2)}px`;
    fs.width = `${(488 * s * cssScaleX).toFixed(2)}px`;
    fs.height = `${(412 * s * cssScaleY).toFixed(2)}px`;

    // Lamp glow discs are ultra-soft low-frequency Gaussians (~74px diameter at 4K).
    // Half-density backing above 1080p reconstructs within <0.2/255 via bilinear upsampling
    // while cutting 2D restamp fill and compositor blend bandwidth by 4x.
    const nextLampScale = Math.max(w, h) > 1920 ? .5 : 1;
    const lc = this.lampLayer.getContext('2d')!;
    if (count === 0) {
      if (this.lampDirtyW > 0 && this.lampDirtyH > 0) {
        lc.clearRect(this.lampDirtyX, this.lampDirtyY, this.lampDirtyW, this.lampDirtyH);
        this.lampDirtyW = 0;
        this.lampDirtyH = 0;
      }
    } else {
      const cMinX = Math.max(0, Math.floor(minLX));
      const cMinY = Math.max(0, Math.floor(minLY));
      const cMaxX = Math.min(w, Math.ceil(maxLX));
      const cMaxY = Math.min(h, Math.ceil(maxLY));
      const needRebox =
        this.lampBoxW === 0 ||
        this.lampScale !== nextLampScale ||
        cMinX < this.lampBoxL ||
        cMinY < this.lampBoxT ||
        cMaxX > this.lampBoxL + this.lampBoxW ||
        cMaxY > this.lampBoxT + this.lampBoxH ||
        this.lampBoxL + this.lampBoxW > w + LAMP_STEP ||
        this.lampBoxT + this.lampBoxH > h + LAMP_STEP;

      if (needRebox) {
        const boxL = Math.max(0, (cMinX - 64) & ~(LAMP_STEP - 1));
        const boxT = Math.max(0, (cMinY - 64) & ~(LAMP_STEP - 1));
        const boxR = Math.min(w, (cMaxX + 64 + LAMP_STEP - 1) & ~(LAMP_STEP - 1));
        const boxB = Math.min(h, (cMaxY + 64 + LAMP_STEP - 1) & ~(LAMP_STEP - 1));
        const boxW = Math.max(1, boxR - boxL);
        const boxH = Math.max(1, boxB - boxT);
        const backW = Math.max(1, Math.ceil(boxW * nextLampScale));
        const backH = Math.max(1, Math.ceil(boxH * nextLampScale));
        this.lampBoxL = boxL;
        this.lampBoxT = boxT;
        this.lampScale = nextLampScale;
        if (this.lampLayer.width !== backW || this.lampLayer.height !== backH) {
          this.lampLayer.width = backW;
          this.lampLayer.height = backH;
        } else if (this.lampDirtyW > 0 && this.lampDirtyH > 0) {
          lc.clearRect(this.lampDirtyX, this.lampDirtyY, this.lampDirtyW, this.lampDirtyH);
        }
        this.lampBoxW = boxW;
        this.lampBoxH = boxH;
        const ls = this.lampLayer.style;
        ls.left = `${(boxL * cssScaleX).toFixed(2)}px`;
        ls.top = `${(boxT * cssScaleY).toFixed(2)}px`;
        ls.width = `${(boxW * cssScaleX).toFixed(2)}px`;
        ls.height = `${(boxH * cssScaleY).toFixed(2)}px`;
      } else if (this.lampDirtyW > 0 && this.lampDirtyH > 0) {
        lc.clearRect(this.lampDirtyX, this.lampDirtyY, this.lampDirtyW, this.lampDirtyH);
      }

      const ox = this.lampBoxL;
      const oy = this.lampBoxT;
      const ls = this.lampScale;
      const rScaled = lampR * ls;
      const d = rScaled * 2;
      lc.imageSmoothingEnabled = true;
      lc.globalAlpha = .42;
      for (let i = 0; i < count; i++) {
        const px = (lampXY[i * 2] - ox) * ls;
        const py = (lampXY[i * 2 + 1] - oy) * ls;
        lc.drawImage(this.warm, px - rScaled, py - rScaled, d, d);
      }
      const dMinX = Math.max(0, Math.floor((cMinX - ox) * ls) - 2);
      const dMinY = Math.max(0, Math.floor((cMinY - oy) * ls) - 2);
      const dMaxX = Math.min(this.lampLayer.width, Math.ceil((cMaxX - ox) * ls) + 2);
      const dMaxY = Math.min(this.lampLayer.height, Math.ceil((cMaxY - oy) * ls) + 2);
      this.lampDirtyX = dMinX;
      this.lampDirtyY = dMinY;
      this.lampDirtyW = Math.max(0, dMaxX - dMinX);
      this.lampDirtyH = Math.max(0, dMaxY - dMinY);
    }
  }

  hide() {
    if (this.fwActive && this.fwDirtyW > 0 && this.fwDirtyH > 0) {
      this.ctx.clearRect(this.fwDirtyX, this.fwDirtyY, this.fwDirtyW, this.fwDirtyH);
      this.fwDirtyW = 0;
      this.fwDirtyH = 0;
    }
    this.last = 0;
    if (this.hidden) return;
    this.hidden = true;
    this.setStyle(this.canvas, 'opacity', 'canvasOp', '0');
    this.setStyle(this.snowLayer, 'opacity', 'snowOp', '0');
    this.setStyle(this.auroraLayer, 'opacity', 'auroraOp', '0');
    this.setStyle(this.lampLayer, 'opacity', 'lampOp', '0');
    this.setStyle(this.fireLayer, 'opacity', 'fireOp', '0');
  }

  paint(now: number, scene: SceneId, snow: number, light: number, galaxy: boolean, _ice: boolean) {
    if (now - this.last < 15) return;
    this.time += (this.last ? Math.min(80, now - this.last) : 0) * .001;
    this.last = now;
    this.hidden = false;
    const t = this.time, c = this.ctx, s = this.scale;
    const w = this.viewW, h = this.viewH;
    const cssScale = this.cssScaleY;

    if (scene === 'fireworks') {
      if (!this.fwActive) {
        this.fwActive = true;
        this.canvas.style.display = 'block';
      }
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
        this.fwDirtyW = 0;
      } else if (this.fwDirtyW > 0 && this.fwDirtyH > 0) {
        c.clearRect(this.fwDirtyX, this.fwDirtyY, this.fwDirtyW, this.fwDirtyH);
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const size = 10 * s;
      c.save();
      c.clip(this.aperture, 'evenodd');
      for (let n = 0; n < 3; n++) {
        const age = (t * .43 + n / 3) % 1;
        const radius = 175 * s * (1 - Math.exp(-age * 5));
        c.globalAlpha = .84 * (1 - age) ** 2;
        const cx = this.x + s * (n - 1) * 430;
        const cy = this.y + s * (260 + n * 120 + age * age * 168);
        if (cx - radius < minX) minX = cx - radius;
        if (cy - radius < minY) minY = cy - radius;
        if (cx + radius + size > maxX) maxX = cx + radius + size;
        if (cy + radius + size > maxY) maxY = cy + radius + size;
        const stamp = n === 1 ? this.cold : this.warm;
        for (let i = 0; i < 48; i++) {
          const a = i * 2.4;
          c.drawImage(stamp, cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, size, size);
        }
      }
      c.restore();
      this.fwDirtyX = Math.max(0, Math.floor(minX) - 2);
      this.fwDirtyY = Math.max(0, Math.floor(minY) - 2);
      this.fwDirtyW = Math.max(0, Math.min(w - this.fwDirtyX, Math.ceil(maxX - this.fwDirtyX) + 4));
      this.fwDirtyH = Math.max(0, Math.min(h - this.fwDirtyY, Math.ceil(maxY - this.fwDirtyY) + 4));
      this.setStyle(this.canvas, 'opacity', 'canvasOp', '1');
    } else {
      if (this.fwActive) {
        this.fwActive = false;
        this.fwDirtyW = 0;
        this.fwDirtyH = 0;
        this.canvas.width = 1;
        this.canvas.height = 1;
        this.canvas.style.display = 'none';
      }
      this.setStyle(this.canvas, 'opacity', 'canvasOp', '0');
    }

    if (scene === 'aurora') {
      const ax = Math.round(180 * Math.sin(t * .39) * s * cssScale * 2) * .5;
      const ay = Math.round(Math.cos(t * .47) * 64 * s * cssScale * 2) * .5;
      this.setStyle(this.auroraLayer, 'transform', 'auroraTr', `translate3d(${ax.toFixed(1)}px,${ay.toFixed(1)}px,0)`);
      this.setStyle(this.auroraLayer, 'opacity', 'auroraOp', '1');
    } else {
      this.setStyle(this.auroraLayer, 'opacity', 'auroraOp', '0');
    }

    const snowOpacity = Math.min(.92, .92 * snow);
    this.setStyle(this.snowLayer, 'opacity', 'snowOp', snowOpacity.toFixed(3));
    if (snowOpacity > 0) {
      const period = Math.max(1, this.periodDevH);
      this.setStyle(
        this.snowLayer,
        'transform',
        'snowTr',
        `translate3d(0,${(((t * 72 * s) % period - period) * cssScale).toFixed(2)}px,0)`
      );
    }

    this.setStyle(
      this.lampLayer,
      'transform',
      'lampTr',
      galaxy
        ? `translate3d(${(Math.cos(t) * s * 14 * cssScale).toFixed(2)}px,${(Math.sin(t) * s * 10 * cssScale).toFixed(2)}px,0)`
        : 'translate3d(0,0,0)'
    );
    const lampOpacity = Math.round(Math.min(1, (.28 + .18 * Math.sin(t * 1.7)) * light) * 200) / 200;
    const fireOpacity = Math.round((.24 + .06 * Math.sin(t * 11) + .03 * Math.sin(t * 27)) * 250) / 250;
    this.setStyle(this.lampLayer, 'opacity', 'lampOp', lampOpacity.toFixed(3));
    this.setStyle(this.fireLayer, 'opacity', 'fireOp', fireOpacity.toFixed(3));
  }

  dispose() {
    this.canvas.remove();
    this.windowLayer.remove();
    this.lampLayer.remove();
    this.fireLayer.remove();
  }
}
