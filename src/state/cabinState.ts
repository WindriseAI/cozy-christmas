import LZString from 'lz-string';
import { portable } from '@/lib/cabinAssets';

const visiting = portable || location.hash.startsWith('#c=');
export const branchLabels = ['左上','右上','左中','右中','左下','右下'];

export type SceneId = 'aurora' | 'fireworks' | 'candlelight';
export type TreeThemeId = 'emerald' | 'champagne' | 'frost' | 'rose';
export type TreeSpecies = 'classic' | 'nordmann' | 'snow' | 'pine';
export interface TreeDesign {
  version: 1;
  room: 'cabin' | 'glass';
  species: TreeSpecies;
  seed: number;
  front?: number;
}

// Keep the first arrangement in the red-and-gold family but vary every site.
export function arrangementSeed(first=false){
  const n=crypto.getRandomValues(new Uint32Array(1))[0];
  return (first?n-n%4:n) || 122024;
}

// Seed zero preserves the old numbered hooks, including edits with only a size.
function readDesign(value?: Partial<TreeDesign>, fresh=false): TreeDesign {
  if (value?.version !== 1) {
    return fresh
      ? { version:1, room:'glass', species:'nordmann', seed:arrangementSeed(true) }
      : { version:1, room:'cabin', species:'classic', seed:0 };
  }
  const {room,species,seed}=value;
  return {
    version:1, room:room==='glass'?'glass':'cabin',
    front:typeof value.front==='number' && Number.isFinite(value.front)?value.front%(2*Math.PI):0,
    species:species==='pine'||species==='snow'||species==='nordmann'?species:'classic',
    seed:typeof seed==='number' && Number.isInteger(seed) ? seed>>>0 : 0
  };
}

export type PhotoLayoutMode = 'gallery' | 'tree';
export type GiftKind = 'velvet_box' | 'snowglobe' | 'bell';
export type GiftPalette = 'champagne' | 'burgundy' | 'emerald' | 'rose';
export type FrostStroke = Array<[number, number]>; // normalized [0..1, 0..1]

// Positions are local to the rotating fir. Wall pins are measured along the plaster.
export type BranchPoint = [number, number, number];
export interface Placement {
  at?: BranchPoint;
  /** Ground gifts keep their own room-space position. */
  floor?: [number, number];
  size?: number;
  hidden?: boolean;
}
export interface Ornament extends Placement {
  id: string;
  kind: 'ball' | 'drop' | 'bow' | 'ice' | 'cone' | 'house';
}
export const maxOrnaments = 112;

export function validFloor(value: unknown): value is [number,number] {
  return Array.isArray(value) && value.length===2 && value.every(Number.isFinite)
    && Math.abs(value[0])<=520 && value[1]>=0 && value[1]<=500;
}

function placement(value: unknown): Placement {
  if (!value || typeof value !== 'object') return {};
  const {at,floor,size,hidden}=value as Placement;
  return {
    at: Array.isArray(at) && at.length===3 && at.every(Number.isFinite) && Math.hypot(at[0],at[2])<=510 && at[1]>=-1150 && at[1]<=-265 ? at : undefined,
    floor: validFloor(floor) ? floor : undefined,
    size: typeof size==='number' && size>=.6 && size<=1.6 ? size : undefined,
    hidden: hidden===true || undefined
  };
}

function photoPlacement(value: unknown) {
  const pin=(value as PolaroidMemory | undefined)?.pin;
  return {...placement(value),pin:Array.isArray(pin) && pin.length===2 && pin.every(Number.isFinite) && pin[0]>=-610 && pin[0]<=-125 && pin[1]>=345 && pin[1]<=865 ? pin : undefined};
}

function readOrnaments(input:unknown):Ornament[] {
  if(!Array.isArray(input))return [];
  const result:Ornament[]=[];
  for(const o of input.slice(0,maxOrnaments)){
    if(!o || typeof o.id!=='string' || !/^(base|new|auto)\w{1,24}$/.test(o.id) || !['ball','drop','bow','ice','cone','house'].includes(o.kind))continue;
    const pos=placement(o);
    if(!result.some(item=>item.id===o.id) && (o.id.startsWith('base') || pos.at))result.push({id:o.id,kind:o.kind,...pos});
  }
  return result;
}

function trimPosition({at,floor,size,hidden}:Placement){return at||floor||size||hidden ? {at,floor,size,hidden} : undefined}

const defaultGiftSlots = ['g1','g3','g4','g2','g5'];

// Resolve unnumbered legacy parcels in their original order. Preserve their
// individual slots before removal so neighbours keep their size and location.
export function giftSlots(items: GiftItem[]) {
  const slots = new Map(defaultGiftSlots.map((id,index)=>[id,index]));
  const used = new Set<number>();
  for (const {id,displaySlot} of items) {
    if (slots.has(id) || displaySlot===undefined || !Number.isInteger(displaySlot)
        || displaySlot<5 || displaySlot>36 || used.has(displaySlot)) continue;
    slots.set(id,displaySlot);
    used.add(displaySlot);
  }
  let next = defaultGiftSlots.length;
  for (const {id} of items) {
    if (slots.has(id)) continue;
    while (used.has(next)) next++;
    slots.set(id,next++);
  }
  while (used.has(next)) next++;
  return {slots,next};
}

export function removeParcel(items: GiftItem[], id:string) {
  const {slots}=giftSlots(items);
  return items.filter(item=>item.id!==id).map(item=>{
    const displaySlot=slots.get(item.id)!;
    return displaySlot<5 || displaySlot===item.displaySlot ? item : {...item,displaySlot};
  });
}

export interface GiftItem extends Placement {
  displaySlot?: number;
  id: string;
  x: number;
  y: number;
  kind: GiftKind;
  palette: GiftPalette;
  hook?: number;
  from: string;
  message: string;
  unlockAt?: string; // Strict ISO-8601 with timezone offset
  opened?: boolean;
}

export interface PolaroidMemory extends Placement {
  pin?: [number, number];
  slot: number;
  x: number;
  y: number;
  tilt: number;
  title: string;
  note: string;
  date: string;
  imageDataUrl?: string;
  mounted?: boolean;
}

export interface CabinState {
  design: TreeDesign;
  scene: SceneId;
  treeTheme: TreeThemeId;
  photoLayout: PhotoLayoutMode;
  hostName: string;
  greeting: string;
  gifts: GiftItem[];
  ornaments: Ornament[];
  polaroids: PolaroidMemory[];
  frostStrokes: FrostStroke[];
  frostReplySplit?: number;
  secretLetter: string;
  secretFrom: string;
}

const LOCAL_PHOTO_KEY = 'cozy_christmas_8k_polaroids_v4';
const LOCAL_DRAFT_KEY = 'cozy_christmas_draft_v1';
const LOCAL_META_KEY = 'cozy_christmas_8k_meta_v4';

export const POLAROID_SLOTS: Array<{
  slot: number; x: number; y: number; tilt: number; defaultTitle: string; defaultNote: string; defaultDate: string;
}> = [
  { slot: 0, x: 0.056, y: 0.258, tilt: -1.2, defaultTitle: '初雪的约定', defaultNote: '窗外下雪的时候，第一个想分享的人就是你。', defaultDate: '12 · 24' },
  { slot: 1, x: 0.130, y: 0.320, tilt: 1.0, defaultTitle: '热红酒与壁炉', defaultNote: '今年冬天，想和你一起看一场真正的大雪。', defaultDate: '12 · 24' },
  { slot: 2, x: 0.058, y: 0.425, tilt: 0.8, defaultTitle: '树下的心愿', defaultNote: '所有浪漫的瞬间，都想悄悄夹进这一面照片墙。', defaultDate: '12 · 25' },
  { slot: 3, x: 0.132, y: 0.462, tilt: -1.0, defaultTitle: '星光与你', defaultNote: '愿你的每一天，都像今晚的烛光一样温柔明亮。', defaultDate: '12 · 25' },
  { slot: 4, x: 0.062, y: 0.590, tilt: -0.8, defaultTitle: '极光之夜', defaultNote: '听说一起看过极光的人，来年都会有好运。', defaultDate: '12 · 31' },
  { slot: 5, x: 0.132, y: 0.608, tilt: 1.2, defaultTitle: '新年第一刻', defaultNote: '新的一年，也请继续住在我的冬天里。', defaultDate: '01 · 01' }
];

export const DEFAULT_GIFTS: GiftItem[] = [
  {
    id: 'g1',
    x: 0.475,
    y: 0.35,
    kind: 'velvet_box',
    palette: 'champagne',
    from: '北境来信',
    message: '推开这扇雪夜木门的时候，愿你被一整年的温柔与好运轻轻抱住。圣诞快乐 ✦'
  },
  {
    id: 'g2',
    x: 0.534,
    y: 0.455,
    kind: 'snowglobe',
    palette: 'rose',
    from: '冬日守护星',
    message: '摇一摇这颗水晶雪花球，把今年所有的烦恼都留在雪地里，明年只留星光。'
  },
  {
    id: 'g3',
    x: 0.458,
    y: 0.555,
    kind: 'velvet_box',
    palette: 'burgundy',
    from: '秘密圣诞老人',
    message: '这是藏在圣诞树下的一份时间锁心意，等圣诞零点钟声敲响再拆开吧 ✦',
    unlockAt: '2026-12-25T00:00:00+08:00'
  },
  {
    id: 'g4',
    x: 0.548,
    y: 0.62,
    kind: 'velvet_box',
    palette: 'emerald',
    from: '松林邮差',
    message: '愿你今年冬天所有许下的小小愿望，都在落雪之前悄悄兑现。'
  },
  {
    id: 'g5',
    x: 0.495,
    y: 0.675,
    kind: 'velvet_box',
    palette: 'champagne',
    from: '跨年星愿',
    message: '谢谢你陪我走过这一年，下一个冬天，也要一起看雪。'
  }
];

/** Safari-safe ISO-8601 UTC timestamp parser */
export function parseSafeTimestamp(iso?: string): number | null {
  if (!iso) return null;
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T');
  const t = Date.parse(normalized);
  return Number.isFinite(t) ? t : null;
}

export function isGiftLocked(gift: GiftItem, now = Date.now()): boolean {
  const t = parseSafeTimestamp(gift.unlockAt);
  return t !== null && t > now;
}

export function formatTimeRemaining(iso: string, now = Date.now()): string {
  const t = parseSafeTimestamp(iso);
  if (t === null) return '即将解锁';
  const diff = Math.max(0, t - now);
  if (diff === 0) return '已解锁';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days} 天 ${pad(hours)}:${pad(mins)}:${pad(secs)} 后解锁`;
  return `${pad(hours)}:${pad(mins)}:${pad(secs)} 后解锁`;
}

/**
 * Auto-Polaroidize any uploaded photo into a crisp, non-blurry 1080x1320 Polaroid print
 * with 2-step downsampling, Nordic warm film harmonization, and binary-search WebP size
 * control targeting 120–180 KB (sharp on Retina screens & ultra-cheap on R2).
 */
export async function polaroidizeImageFile(
  file: File,
  title: string,
  dateStr: string
): Promise<{ dataUrl: string; bytes: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('无法读取该图片文件'));
      img.src = url;
    });

    const W = 1080;
    const H = 1320;
    const padX = 60;
    const padTop = 60;
    const photoW = 960;
    const photoH = 1000;

    // 1. Center-crop source to 960:1000 ratio with 2-step high-quality downsampling (prevents aliasing/blur)
    const targetRatio = photoW / photoH;
    const srcRatio = img.naturalWidth / img.naturalHeight;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (srcRatio > targetRatio) {
      sw = img.naturalHeight * targetRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / targetRatio;
      sy = (img.naturalHeight - sh) / 2;
    }

    const midCanvas = document.createElement('canvas');
    midCanvas.width = photoW * 2;
    midCanvas.height = photoH * 2;
    const midCtx = midCanvas.getContext('2d')!;
    midCtx.imageSmoothingEnabled = true;
    midCtx.imageSmoothingQuality = 'high';
    midCtx.drawImage(img, sx, sy, sw, sh, 0, 0, midCanvas.width, midCanvas.height);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // Warm archival cotton Polaroid paper
    const paperGrad = ctx.createLinearGradient(0, 0, W, H);
    paperGrad.addColorStop(0, '#fbf6ec');
    paperGrad.addColorStop(0.55, '#f5ede0');
    paperGrad.addColorStop(1, '#ebe0cc');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(130, 102, 72, 0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    // Draw crisp photo with Nordic warm film harmonization (so selfies blend into the 8K luxury cabin!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(padX, padTop, photoW, photoH);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'contrast(1.05) saturate(0.95) sepia(0.08) brightness(0.99)';
    ctx.drawImage(midCanvas, 0, 0, midCanvas.width, midCanvas.height, padX, padTop, photoW, photoH);
    ctx.filter = 'none';

    // Warm candlelight tint & subtle optical lens vignette
    ctx.fillStyle = 'rgba(230, 186, 126, 0.045)';
    ctx.fillRect(padX, padTop, photoW, photoH);

    const vig = ctx.createRadialGradient(
      padX + photoW / 2,
      padTop + photoH / 2,
      photoW * 0.34,
      padX + photoW / 2,
      padTop + photoH / 2,
      photoW * 0.76
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(24, 15, 11, 0.24)');
    ctx.fillStyle = vig;
    ctx.fillRect(padX, padTop, photoW, photoH);

    // Subtle film date stamp
    ctx.fillStyle = 'rgba(255, 214, 146, 0.9)';
    ctx.font = '600 28px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.shadowColor = 'rgba(0,0,0,0.68)';
    ctx.shadowBlur = 8;
    ctx.fillText(dateStr || '2026 · 12 · 25', padX + photoW - 26, padTop + photoH - 24);
    ctx.restore();

    ctx.strokeStyle = 'rgba(54, 38, 24, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, padTop, photoW, photoH);

    // Handwritten luxury serif caption
    ctx.fillStyle = '#3b2e26';
    ctx.font = '500 48px "Songti SC", "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText((title || '冬日限定记忆').slice(0, 16), W / 2, padTop + photoH + 124);

    ctx.fillStyle = '#9c8365';
    ctx.font = '500 23px Georgia, serif';
    ctx.fillText(`L'HIVER · ${dateStr || '12 · 25'}`, W / 2, padTop + photoH + 186);

    // Binary-search WebP quality to hit 120–180 KB crisp sweet spot
    const targetMax = 180 * 1024;
    let q = 0.84;
    let lo = 0.70;
    let hi = 0.86;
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
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function loadLocalPolaroidPhotos(): Record<number, string> {
  try {
    const raw = localStorage.getItem(LOCAL_PHOTO_KEY);
    return raw ? (JSON.parse(raw) as Record<number, string>) : {};
  } catch {
    return {};
  }
}

export function saveLocalPolaroidPhoto(slot: number, dataUrl: string): boolean {
  try {
  if (visiting) return false;
    const map = loadLocalPolaroidPhotos();
    map[slot] = dataUrl;
    localStorage.setItem(LOCAL_PHOTO_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function removeLocalPolaroidPhoto(slot: number): void {
  if (visiting) return;
  try {
    const map = loadLocalPolaroidPhotos();
    delete map[slot];
    localStorage.setItem(LOCAL_PHOTO_KEY, JSON.stringify(map));
  } catch {}
}

export interface LocalCabinDraft {
  design?: TreeDesign;
  scene?: SceneId;
  treeTheme?: TreeThemeId;
  photoLayout?: PhotoLayoutMode;
  gifts?: GiftItem[];
  ornaments?: Ornament[];
  secretFrom?: string;
  secretLetter?: string;
  lightingIntensity?: number;
  snowIntensity?: number;
  polaroidMeta?: Record<number, Omit<PolaroidMemory,'imageDataUrl'|'slot'|'x'|'y'|'tilt'>>;
}

export function loadLocalDraft(): LocalCabinDraft {
  try {
    if (visiting) return {};
    const raw = localStorage.getItem(LOCAL_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as LocalCabinDraft) : {};
  } catch {
    return {};
  }
}

export function saveLocalDraft(patch: LocalCabinDraft): void {
  if (visiting) return;
  try {
    const cur = loadLocalDraft();
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify({ ...cur, ...patch }));
  } catch {}
}

export function buildCabinConfigJs(state: CabinState, lightingIntensity = 100, snowIntensity = 100): string {
  const cfg = {
    maxAssetTier: "4k",
    hostName: state.hostName,
    greeting: state.greeting,
    scene: state.scene,
    design: state.design,
    treeTheme: state.treeTheme,
    photoLayout: state.photoLayout,
    lightingIntensity,
    snowIntensity,
    secretFrom: state.secretFrom,
    secretLetter: state.secretLetter,
    gifts: state.gifts.map(({ opened: _opened, ...rest }) => rest),
    frostStrokes: state.frostStrokes,
    frostReplySplit:
      typeof state.frostReplySplit === 'number' &&
      state.frostReplySplit > 0 &&
      state.frostReplySplit < state.frostStrokes.length
        ? state.frostReplySplit
        : undefined,
    ornaments: state.ornaments,
    polaroids: state.polaroids
  };
  const json = JSON.stringify(cfg, null, 2).replace(/<\//g, "<\\/");
  return "// 北境星光 · 浪漫圣诞屋 自定义配置文件\nwindow.__CABIN_CONFIG__ = " + json + ";\n";
}

export function loadLocalMeta(): { hostName?: string; greeting?: string } {
  try {
    const raw = localStorage.getItem(LOCAL_META_KEY);
    return raw ? (JSON.parse(raw) as { hostName?: string; greeting?: string }) : {};
  } catch {
    return {};
  }
}

export function saveLocalMeta(hostName: string, greeting: string): void {
  if (visiting) return;
  try {
    localStorage.setItem(LOCAL_META_KEY, JSON.stringify({ hostName, greeting }));
  } catch {
    // ignore private mode quota
  }
}

export function createDefaultState(shared = false): CabinState {
  const visiting = shared || portable || location.hash.startsWith('#c=');
  const localPhotos:Record<number,string> = visiting ? {} : loadLocalPolaroidPhotos();
  const localMeta:ReturnType<typeof loadLocalMeta> = visiting ? {} : loadLocalMeta();
  const localDraft: LocalCabinDraft = visiting ? {} : loadLocalDraft();
  const ext = (!shared && !location.hash.startsWith('#c=')
    ? (window as unknown as { __CABIN_CONFIG__?: Partial<CabinState> & { photos?: string[]; lightingIntensity?: number; snowIntensity?: number } }).__CABIN_CONFIG__
    : undefined);
  const extPolaroids = Array.isArray(ext?.polaroids) ? ext.polaroids : [];
  const giftsSource = Array.isArray(localDraft.gifts)
    ? localDraft.gifts
    : Array.isArray(ext?.gifts)
      ? ext.gifts
      : DEFAULT_GIFTS;
  return {
    design: readDesign(localDraft.design ?? ext?.design,
      !visiting && !Object.keys(localDraft).length && !Object.keys(ext??{}).length &&
      !Object.keys(localMeta).length && !Object.keys(localPhotos).length),
    scene: localDraft.scene || ext?.scene || "aurora",
    treeTheme: localDraft.treeTheme || ext?.treeTheme || "emerald",
    photoLayout: localDraft.photoLayout || ext?.photoLayout || "gallery",
    hostName: localMeta.hostName || ext?.hostName || "北境星光",
    greeting: localMeta.greeting || ext?.greeting || "在北境的雪夜里，为你留了一颗发光的礼盒",
    gifts: giftsSource.map((g) => ({ ...g })),
    ornaments: readOrnaments(localDraft.ornaments ?? ext?.ornaments),
    polaroids: POLAROID_SLOTS.map((s) => {
      const extItem = extPolaroids.find((x) => x && x.slot === s.slot);
      const draftMeta = localDraft.polaroidMeta?.[s.slot];
      return {
        slot: s.slot,
        x: s.x,
        y: s.y,
        tilt: s.tilt,
        ...photoPlacement(draftMeta ?? extItem),
        title: draftMeta?.title || extItem?.title || s.defaultTitle,
        note: draftMeta?.note || extItem?.note || s.defaultNote,
        date: draftMeta?.date || extItem?.date || s.defaultDate,
        mounted: draftMeta ? draftMeta.mounted : extItem?.mounted,
        imageDataUrl: localPhotos[s.slot] || ext?.photos?.[s.slot] || extItem?.imageDataUrl
      };
    }),
    frostStrokes: ext?.frostStrokes ?? [],
    frostReplySplit:
      typeof ext?.frostReplySplit === 'number' &&
      Number.isInteger(ext.frostReplySplit) &&
      ext.frostReplySplit > 0 &&
      ext.frostReplySplit < (ext.frostStrokes?.length ?? 0)
        ? ext.frostReplySplit
        : undefined,
    secretLetter: localDraft.secretLetter || ext?.secretLetter || "谢谢你在这个冬天照亮了我。有些话平时不好意思说出口，就藏在壁炉暖光里，等雪落下来的时候慢慢读给你听 ✦",
    secretFrom: localDraft.secretFrom || ext?.secretFrom || "守炉人"
  };
}
export function encodeStateToHash(state:CabinState,light=100,snow=100):string {
  const compact = {
    s: state.scene,
    design: state.design,
    tt: state.treeTheme,
    pl: state.photoLayout,
    light, snow,
    h: state.hostName.slice(0, 16),
    gr: state.greeting.slice(0, 80),
    g: state.gifts.map((x) => [
      x.id,
      Math.round(x.x * 1000),
      Math.round(x.y * 1000),
      x.kind === 'snowglobe' ? 1 : x.kind === 'bell' ? 2 : 0,
      x.palette,
      x.from.slice(0, 16),
      x.message.slice(0, 140),
      x.unlockAt || '', x.hook, trimPosition(x), x.displaySlot
    ]),
    p: state.polaroids.map(x=>[x.slot,x.title,x.note,x.date,x.mounted,trimPosition(x)||x.pin ? {...trimPosition(x),pin:x.pin} : undefined]),
    o: state.ornaments,
    fq:state.frostStrokes.length?4096:undefined,
    fr:
      typeof state.frostReplySplit === 'number' &&
      Number.isInteger(state.frostReplySplit) &&
      state.frostReplySplit > 0 &&
      state.frostReplySplit < state.frostStrokes.length
        ? state.frostReplySplit
        : undefined,
    f: state.frostStrokes.map((stroke) =>
      stroke.map(([x, y]) => [Math.round(x * 4096), Math.round(y * 4096)])
    ),
    sl: state.secretLetter.slice(0, 120),
    sf: state.secretFrom.slice(0, 16)
  };
  return '#c=' + LZString.compressToEncodedURIComponent(JSON.stringify(compact));
}

export function decodeStateFromHash(hash = window.location.hash): { state: CabinState; isSharedLink: boolean; hasSecretLetter: boolean; light?:number; snow?:number; invalid?:boolean } {
  const base = createDefaultState(hash.startsWith('#c='));
  try {
    if (!hash.startsWith('#c=')) return { state:base,isSharedLink:portable,hasSecretLetter:portable && !!base.secretLetter };
    const [data,...images]=hash.slice(3).split('~');
    if(data.length>64000 || images.length>6)throw new Error('超出分享容量');
    const raw = LZString.decompressFromEncodedURIComponent(data);
    if(!raw)throw new Error('分享链接不完整');
    const obj = JSON.parse(raw);
    if (!Array.isArray(obj.g) || !Array.isArray(obj.p)) throw new Error('缺少分享内容');
    for(const part of images){
      const match=/^([0-5])\.(webp|jpeg)\.([A-Za-z0-9_-]+)$/.exec(part);
      if(!match || part.length>160000)throw new Error('照片链接不完整');
      base.polaroids[Number(match[1])].imageDataUrl='data:image/'+match[2]+';base64,'+match[3].replaceAll('-','+').replaceAll('_','/');
    }
    if (obj.s === 'aurora' || obj.s === 'fireworks' || obj.s === 'candlelight') base.scene = obj.s;
    if (obj.tt === 'emerald' || obj.tt === 'champagne' || obj.tt === 'frost' || obj.tt === 'rose') base.treeTheme = obj.tt;
    if (obj.pl === 'gallery' || obj.pl === 'tree') base.photoLayout = obj.pl;
    if (typeof obj.h === 'string' && obj.h.trim()) base.hostName = obj.h.slice(0, 16);
    if (typeof obj.gr === 'string' && obj.gr.trim()) base.greeting = obj.gr.slice(0, 80);
    base.design=readDesign(obj.design);
    base.ornaments=readOrnaments(obj.o);
    if (Array.isArray(obj.g)) {
      base.gifts = obj.g.slice(0, 32).map((row: unknown[], idx: number) => ({
        id: String(row[0] ?? 'g' + idx),
        x: Math.max(0.38, Math.min(0.62, Number(row[1] ?? 500) / 1000)),
        y: Math.max(0.24, Math.min(0.72, Number(row[2] ?? 500) / 1000)),
        kind: row[3] === 1 ? 'snowglobe' : row[3] === 2 ? 'bell' : 'velvet_box',
        hook: typeof row[8]==='number' && branchLabels[row[8]] ? row[8] : undefined,
        ...placement(row[9]),
        displaySlot: typeof row[10]==='number' && Number.isInteger(row[10]) && row[10]>=5 && row[10]<=36 ? row[10] : undefined,
        palette: (['champagne', 'burgundy', 'emerald', 'rose'].includes(String(row[4])) ? row[4] : 'champagne') as GiftPalette,
        from: String(row[5] ?? '神秘好友').slice(0, 16),
        message: String(row[6] ?? '圣诞快乐 ✦').slice(0, 140),
        unlockAt: typeof row[7] === 'string' && row[7] ? row[7] : undefined
      }));
    }
    if (Array.isArray(obj.p)) {
      for (const row of obj.p) {
        const slot = Number(row[0]);
        const target = base.polaroids.find((p) => p.slot === slot);
        if (target) {
          target.title = String(row[1] ?? target.title).slice(0, 16);
          target.note = String(row[2] ?? target.note).slice(0, 100);
          target.date = String(row[3] ?? target.date).slice(0, 12);
          target.mounted=typeof row[4]==='boolean' ? row[4] : undefined;
          Object.assign(target,photoPlacement(row[5]));
        }
      }
    }
    if (Array.isArray(obj.f)) {
      const precision=obj.fq===4096?4096:200;
      base.frostStrokes = obj.f
        .slice(0, 24)
        .filter(Array.isArray)
        .map((st: unknown[]) =>
          st
            .slice(0, 80)
            .filter((pt) => Array.isArray(pt) && pt.length >= 2)
            .map((pt) => [
              Math.max(0, Math.min(1, Number((pt as number[])[0]) / precision)),
              Math.max(0, Math.min(1, Number((pt as number[])[1]) / precision))
            ] as [number, number])
        )
        .filter((st: FrostStroke) => st.length >= 2);
      if (
        typeof obj.fr === 'number' &&
        Number.isInteger(obj.fr) &&
        obj.fr > 0 &&
        obj.fr < base.frostStrokes.length
      ) {
        base.frostReplySplit = obj.fr;
      }
    }
    if (typeof obj.sl === 'string') base.secretLetter = obj.sl.slice(0, 120);
    if (typeof obj.sf === 'string' && obj.sf.trim()) base.secretFrom = obj.sf.slice(0, 16);
    const hasSecretLetter = typeof obj.sl === 'string' && obj.sl.trim().length > 0;
    return {state:base,isSharedLink:true,hasSecretLetter,
      light:typeof obj.light==='number'?Math.max(20,Math.min(160,obj.light)):100,
      snow:typeof obj.snow==='number'?Math.max(0,Math.min(150,obj.snow)):100};
  } catch {
    return {state:createDefaultState(true),isSharedLink:false,hasSecretLetter:false,invalid:true};
  }
}

export async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fallback */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
