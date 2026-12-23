import { migrateWindow } from './roomPlan';
import LZString from 'lz-string';
import {
  DEFAULT_GIFTS,
  POLAROID_SLOTS,
  decodeStateFromHash,
  type CabinState,
  type FrostStroke,
  type GiftItem,
  type PolaroidMemory,
  type SceneId,
  type TreeSpecies,
  type TreeThemeId
} from './cabinState';
import { inspectDataUrl, prepareShare } from '@/lib/mediaStore';
import { exportStandalone } from '@/lib/standaloneExport';
import {
  invalidShare, newId, ShareError, validateShare,
  type ChristmasSharePreview, type ChristmasShareState, type ShareCodec, type ShareMode, type SharedOrnament
} from './shareContract';

const prefix = 'v2.';
const compactPrefix = 'v3.';
const copy = <T>(value: T): T => structuredClone(value);

const DEFAULT_HOST_NAME = '北境星光';
const DEFAULT_GREETING = '在北境的雪夜里，为你留了一颗发光的礼盒';
const DEFAULT_SECRET_LETTER = '谢谢你在这个冬天照亮了我。有些话平时不好意思说出口，就藏在壁炉暖光里，等雪落下来的时候慢慢读给你听 ✦';
const DEFAULT_SECRET_FROM = '守炉人';

const MODES: readonly ShareMode[] = ['solo', 'invite', 'joined'];
const SCENES: readonly SceneId[] = ['aurora', 'fireworks', 'candlelight'];
const THEMES: readonly TreeThemeId[] = ['emerald', 'champagne', 'frost', 'rose'];
const SPECIES: readonly TreeSpecies[] = ['classic', 'nordmann', 'snow', 'pine'];

function itemsFromLegacy(state: CabinState, protect = true): SharedOrnament[] {
  return [
    ...state.gifts.map(gift => ({ id: gift.id, owner: 'host' as const, kind: 'gift' as const,
      transform: { at: gift.at, floor: gift.floor, x: gift.x, y: gift.y, scale: gift.size, visible: !gift.hidden },
      title: gift.from, note: gift.message, protected: protect })),
    ...state.ornaments.map(item => ({ id: item.id, owner: 'host' as const, kind: 'ornament' as const,
      legacyKind: item.kind, transform: { at: item.at, scale: item.size, visible: !item.hidden }, protected: protect })),
    ...state.polaroids.map(card => ({ id: `photo-${card.slot}`, owner: 'host' as const,
      kind: 'photo-memory' as const, transform: { x: card.x, y: card.y, rotation: [0, 0, card.tilt] as [number, number, number], visible: card.mounted !== false },
      media: card.imageDataUrl ? (() => {
        const { mime, bytes } = inspectDataUrl(card.imageDataUrl, 'photo');
        return { id: `photo-${card.slot}`, kind: 'photo' as const, mime, bytes, storage: 'inline' as const, dataUrl: card.imageDataUrl };
      })() : undefined,
      title: card.title, note: card.note, protected: protect }))
  ];
}

export function fromLegacy(legacy: CabinState, shareId = newId('share')): ChristmasShareState {
  return { schemaVersion: 2, mode: 'solo', shareId, host: { id: newId('host'), name: legacy.hostName },
    design: legacy.design, scene: legacy.scene, treeTheme: legacy.treeTheme, greeting: legacy.greeting,
    items: itemsFromLegacy(legacy), legacy: copy(legacy), returnRequired: false };
}

function makePreview(state: ChristmasShareState, includeMedia: boolean): ChristmasSharePreview {
  const media = state.items.map(i => i.media).filter(Boolean);
  return { mode: state.mode, shareId: state.shareId, hostName: state.host.name,
    giftCount: state.legacy.gifts.length, mediaCount: media.length,
    photoCount: media.filter(m => m!.kind === 'photo').length,
    audioCount: media.filter(m => m!.kind === 'audio').length,
    videoCount: media.filter(m => m!.kind === 'video').length,
    hasSecretLetter: Boolean(state.legacy.secretLetter.trim()), hasFrost: state.legacy.frostStrokes.length > 0,
    hasFrostReply: state.legacy.frostReplySplit !== undefined, includeMedia };
}

function giftsMatchDefault(gifts: GiftItem[]): boolean {
  if (gifts.length !== DEFAULT_GIFTS.length) return false;
  return gifts.every((g, i) => {
    const d = DEFAULT_GIFTS[i];
    return g.id === d.id && g.x === d.x && g.y === d.y && g.kind === d.kind &&
      g.palette === d.palette && g.from === d.from && g.message === d.message &&
      g.unlockAt === d.unlockAt && g.hook === d.hook && g.displaySlot === d.displaySlot &&
      g.at === undefined && g.floor === undefined && g.size === undefined && !g.hidden;
  });
}

function defaultPolaroid(slot: number): PolaroidMemory {
  const s = POLAROID_SLOTS[slot];
  return {
    slot: s.slot, x: s.x, y: s.y, tilt: s.tilt,
    title: s.defaultTitle, note: s.defaultNote, date: s.defaultDate
  };
}

interface CompactV3Payload {
  m?: number;
  id: string;
  hi: string;
  hn?: string;
  gu?: [string, string];
  d: [number, number, number] | [number, number, number, number];
  s?: number;
  t?: number;
  pl?: 'tree';
  gr?: string;
  sl?: string;
  sf?: string;
  li?: number;
  si?: number;
  st?: ChristmasShareState['style'];
  g?: GiftItem[];
  p?: Array<Partial<PolaroidMemory> & { slot: number }>;
  o?: CabinState['ornaments'];
  f?: number[][][];
  fr?: number;
  mi?: SharedOrnament[];
}

function packV3(clean: ChristmasShareState): CompactV3Payload {
  const out: CompactV3Payload = {
    id: clean.shareId,
    hi: clean.host.id,
    d: clean.design.front !== undefined
      ? [clean.design.room === 'glass' ? 1 : 0, SPECIES.indexOf(clean.design.species), clean.design.seed, clean.design.front]
      : [clean.design.room === 'glass' ? 1 : 0, SPECIES.indexOf(clean.design.species), clean.design.seed]
  };
  const mIdx = MODES.indexOf(clean.mode);
  if (mIdx > 0) out.m = mIdx;
  if (clean.host.name !== DEFAULT_HOST_NAME) out.hn = clean.host.name;
  if (clean.guest) out.gu = [clean.guest.id, clean.guest.name];
  const sIdx = SCENES.indexOf(clean.scene);
  if (sIdx > 0) out.s = sIdx;
  const tIdx = THEMES.indexOf(clean.treeTheme);
  if (tIdx > 0) out.t = tIdx;
  if (clean.legacy.photoLayout === 'tree') out.pl = 'tree';
  if (clean.greeting !== DEFAULT_GREETING) out.gr = clean.greeting;
  if (clean.legacy.secretLetter !== DEFAULT_SECRET_LETTER) out.sl = clean.legacy.secretLetter;
  if (clean.legacy.secretFrom !== DEFAULT_SECRET_FROM) out.sf = clean.legacy.secretFrom;
  if (clean.lightingIntensity !== undefined && clean.lightingIntensity !== 100) out.li = clean.lightingIntensity;
  if (clean.snowIntensity !== undefined && clean.snowIntensity !== 100) out.si = clean.snowIntensity;
  if (clean.style && Object.keys(clean.style).length > 0) out.st = clean.style;

  if (!giftsMatchDefault(clean.legacy.gifts)) {
    out.g = clean.legacy.gifts;
  }

  const pDiffs: Array<Partial<PolaroidMemory> & { slot: number }> = [];
  for (const card of clean.legacy.polaroids) {
    const def = POLAROID_SLOTS[card.slot];
    if (!def) continue;
    const diff: Partial<PolaroidMemory> & { slot: number } = { slot: card.slot };
    let changed = false;
    if (card.x !== def.x) { diff.x = card.x; changed = true; }
    if (card.y !== def.y) { diff.y = card.y; changed = true; }
    if (card.tilt !== def.tilt) { diff.tilt = card.tilt; changed = true; }
    if (card.title !== def.defaultTitle) { diff.title = card.title; changed = true; }
    if (card.note !== def.defaultNote) { diff.note = card.note; changed = true; }
    if (card.date !== def.defaultDate) { diff.date = card.date; changed = true; }
    if (card.mounted !== undefined) { diff.mounted = card.mounted; changed = true; }
    if (card.pin !== undefined) { diff.pin = card.pin; changed = true; }
    if (card.at !== undefined) { diff.at = card.at; changed = true; }
    if (card.floor !== undefined) { diff.floor = card.floor; changed = true; }
    if (card.size !== undefined) { diff.size = card.size; changed = true; }
    if (card.hidden !== undefined) { diff.hidden = card.hidden; changed = true; }
    if (card.imageDataUrl !== undefined) { diff.imageDataUrl = card.imageDataUrl; changed = true; }
    if (changed) pDiffs.push(diff);
  }
  if (pDiffs.length > 0) out.p = pDiffs;

  if (clean.legacy.ornaments.length > 0) out.o = clean.legacy.ornaments;
  if (clean.legacy.frostStrokes.length > 0) {
    out.f = clean.legacy.frostStrokes.map(stroke =>
      stroke.map(([x, y]) => [Math.round(x * 4096), Math.round(y * 4096)])
    );
    if (clean.legacy.frostReplySplit !== undefined) out.fr = clean.legacy.frostReplySplit;
  }

  const legacyIds = new Set([
    ...clean.legacy.gifts.map(g => g.id),
    ...clean.legacy.ornaments.map(o => o.id),
    ...clean.legacy.polaroids.map(c => `photo-${c.slot}`)
  ]);
  const extraItems = clean.items.filter(item =>
    !legacyIds.has(item.id) || item.owner === 'guest' || item.caption !== undefined
  );
  if (extraItems.length > 0) out.mi = extraItems;
  return out;
}

function unpackV3(rawObj: unknown): ChristmasShareState {
  if (!rawObj || typeof rawObj !== 'object') invalidShare();
  const c = rawObj as CompactV3Payload;
  if (!Array.isArray(c.d) || c.d.length < 3) invalidShare();
  const mode = MODES[c.m ?? 0];
  const scene = SCENES[c.s ?? 0];
  const treeTheme = THEMES[c.t ?? 0];
  const species = SPECIES[c.d[1]];
  if (!mode || !scene || !treeTheme || !species) invalidShare();

  const design: CabinState['design'] = {
    version: 1,
    room: c.d[0] === 1 ? 'glass' : 'cabin',
    species,
    seed: c.d[2],
    ...(c.d.length >= 4 && typeof c.d[3] === 'number' ? { front: c.d[3] } : {})
  };
  const hostName = c.hn !== undefined ? c.hn : DEFAULT_HOST_NAME;
  const greeting = c.gr !== undefined ? c.gr : DEFAULT_GREETING;
  const polaroids = POLAROID_SLOTS.map(s => defaultPolaroid(s.slot));
  if (Array.isArray(c.p)) {
    for (const patch of c.p) {
      if (!patch || !Number.isInteger(patch.slot) || patch.slot < 0 || patch.slot > 5) invalidShare();
      Object.assign(polaroids[patch.slot], patch);
    }
  }
  const frostStrokes: FrostStroke[] = Array.isArray(c.f)
    ? c.f.map(stroke =>
        Array.isArray(stroke)
          ? stroke.map(pt => [
              Math.max(0, Math.min(1, Number(pt[0]) / 4096)),
              Math.max(0, Math.min(1, Number(pt[1]) / 4096))
            ] as [number, number])
          : []
      )
    : [];

  const legacy: CabinState = {
    design,
    scene,
    treeTheme,
    photoLayout: c.pl === 'tree' ? 'tree' : 'gallery',
    hostName,
    greeting,
    gifts: Array.isArray(c.g) ? copy(c.g) : DEFAULT_GIFTS.map(g => ({ ...g })),
    ornaments: Array.isArray(c.o) ? copy(c.o) : [],
    polaroids,
    frostStrokes,
    ...(c.fr !== undefined ? { frostReplySplit: c.fr } : {}),
    secretLetter: c.sl !== undefined ? c.sl : DEFAULT_SECRET_LETTER,
    secretFrom: c.sf !== undefined ? c.sf : DEFAULT_SECRET_FROM
  };

  const baseItems = itemsFromLegacy(legacy, mode === 'joined' || mode === 'invite');
  const byId = new Map<string, SharedOrnament>(baseItems.map(item => [item.id, item]));
  if (Array.isArray(c.mi)) {
    for (const item of c.mi) {
      if (!item || typeof item.id !== 'string') invalidShare();
      byId.set(item.id, {
        ...item,
        protected: mode === 'joined' || (mode === 'invite' && item.owner === 'host')
      });
    }
  }

  const value: ChristmasShareState = {
    schemaVersion: 2,
    mode,
    shareId: c.id,
    host: { id: c.hi, name: hostName },
    ...(Array.isArray(c.gu) && c.gu.length === 2 ? { guest: { id: c.gu[0], name: c.gu[1] } } : {}),
    design,
    scene,
    treeTheme,
    greeting,
    items: [...byId.values()],
    legacy,
    returnRequired: mode === 'joined',
    ...(mode === 'joined' ? { sealed: true } : {}),
    ...(c.li !== undefined ? { lightingIntensity: c.li } : {}),
    ...(c.si !== undefined ? { snowIntensity: c.si } : {}),
    ...(c.st !== undefined ? { style: copy(c.st) } : {})
  };
  migrateWindow(value.style?.plan);
  validateShare(value);
  return copy(value);
}

export function encodeShare(state: ChristmasShareState, opts: { includeMedia?: boolean } = {}): string {
  const includeMedia = opts.includeMedia === true;
  const clean = prepareShare(state, includeMedia);
  const packed = packV3(clean);
  const json = JSON.stringify(packed);
  const payload = compactPrefix + LZString.compressToEncodedURIComponent(json);
  if (payload.length > 200000) throw new ShareError('PAYLOAD_TOO_LARGE', '分享内容过长，请导出互动网页文件。');
  return payload;
}

export function decodeShare(input: string): ChristmasShareState {
  try {
    if (typeof input !== 'string') invalidShare();
    const raw = input.startsWith('#c=') ? input.slice(3) : input;
    if (raw.startsWith(compactPrefix)) {
      if (raw.length > 200000 || raw.includes('~')) invalidShare();
      const json = LZString.decompressFromEncodedURIComponent(raw.slice(compactPrefix.length));
      if (!json) invalidShare();
      return unpackV3(JSON.parse(json));
    }
    if (!raw.startsWith(prefix)) {
      if (raw.length > 64000 + 6 * 160001) invalidShare();
      const result = decodeStateFromHash('#c=' + raw);
      if (result.invalid || !result.isSharedLink) invalidShare();
      return { ...fromLegacy(result.state), lightingIntensity: result.light, snowIntensity: result.snow };
    }
    if (raw.length > 200000 || raw.includes('~')) invalidShare();
    const json = LZString.decompressFromEncodedURIComponent(raw.slice(prefix.length));
    if (!json) invalidShare();
    const value = JSON.parse(json) as ChristmasShareState;
    migrateWindow(value?.style?.plan);
    validateShare(value);
    return copy(value);
  } catch (error) {
    if (error instanceof ShareError) throw error;
    throw new ShareError('INVALID_PAYLOAD', '分享内容不完整或已损坏，请重新获取。', error);
  }
}

export function createInviteState(state: ChristmasShareState): ChristmasShareState {
  const next = copy(state);
  if (next.mode === 'joined' || next.sealed) throw new ShareError('INVALID_MODE', '封存合成版不能重新发起邀请。');
  next.mode = 'invite';
  next.guest = undefined;
  next.sealed = undefined;
  next.returnRequired = false;
  next.items = next.items.map(item => ({ ...item, owner: 'host', protected: true }));
  validateShare(next);
  return next;
}

export function mergeReply(host: ChristmasShareState, reply: ChristmasShareState): ChristmasShareState {
  validateShare(host); validateShare(reply);
  if (host.shareId !== reply.shareId || reply.mode !== 'invite' || host.mode === 'joined' || host.sealed) throw new ShareError('SHARE_MISMATCH', '这份邀请已经封存，不能重复合成。');
  const byId = new Map(host.items.map(item => [item.id, item]));
  for (const item of reply.items) if (!byId.has(item.id)) byId.set(item.id, { ...item, owner: 'guest', protected: true });
  const result: ChristmasShareState = { ...host, mode: 'joined', guest: reply.guest,
    legacy: { ...host.legacy },
    items: [...byId.values()], sealed: true, returnRequired: true };
  const newOrnaments = result.items.filter(item => item.owner === 'guest' && item.kind === 'ornament' && item.transform.at && item.legacyKind)
    .map(item => ({ id: item.id, kind: item.legacyKind!, at: item.transform.at, size: item.transform.scale }));
  result.legacy.ornaments = [...result.legacy.ornaments.filter(item => !newOrnaments.some(next => next.id === item.id)), ...newOrnaments];
  validateShare(result);
  return copy(result);
}

export function saveAsNewTree(state: ChristmasShareState, name = state.guest?.name || state.host.name): ChristmasShareState {
  validateShare(state);
  const result = copy(state);
  result.shareId = newId('share');
  result.mode = 'solo';
  result.host = { id: newId('host'), name };
  result.guest = undefined;
  result.sealed = undefined;
  result.returnRequired = false;
  result.items = result.items.map(item => ({ ...item, owner: 'host' as const, protected: false }));
  result.legacy.hostName = name;
  const existing = new Set(result.legacy.ornaments.map(item => item.id));
  for (const item of result.items) {
    if (item.kind !== 'ornament' || existing.has(item.id) || !item.transform.at || !item.legacyKind) continue;
    result.legacy.ornaments.push({ id: item.id, kind: item.legacyKind, at: item.transform.at,
      size: item.transform.scale, hidden: item.transform.visible === false });
  }
  validateShare(result);
  return result;
}

export const shareCodec: ShareCodec = {
  encode: encodeShare,
  decode: decodeShare,
  createInvite: async state => { const invite = createInviteState(state); return { payload: encodeShare(invite), preview: makePreview(invite, false) }; },
  mergeReply,
  exportStandalone
};

export { makePreview as previewShare };
export const readEmbeddedShare = (): ChristmasShareState | null => {
  const config = (globalThis as unknown as { __CABIN_CONFIG__?: { share?: ChristmasShareState } }).__CABIN_CONFIG__;
  if (!config?.share) return null;
  try {
    const share = copy(config.share);
    migrateWindow(share.style?.plan);
    validateShare(share);
    for (const card of share.legacy.polaroids) {
      if (!card.imageDataUrl) continue;
      const item = share.items.find(entry => entry.id === 'photo-' + card.slot);
      if (item?.media?.storage === 'inline' && !item.media.dataUrl) item.media.dataUrl = card.imageDataUrl;
    }
    return share;
  } catch {
    return null;
  }
};
