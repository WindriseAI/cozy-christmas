import { validPlan, type RoomPlan } from './roomPlan';
import { validFloor, type CabinState } from './cabinState';

export type ShareMode = 'solo' | 'invite' | 'joined';
export type ContributionOwner = 'host' | 'guest';

export interface StableTransform {
  at?: [number, number, number];
  floor?: [number, number];
  x?: number;
  y?: number;
  z?: number;
  rotation?: [number, number, number];
  scale?: number;
  visible?: boolean;
}

export interface SharedMediaRef {
  id: string;
  kind: 'photo' | 'audio' | 'video';
  mime: string;
  bytes: number;
  durationMs?: number;
  sha256?: string;
  storage: 'inline' | 'indexeddb' | 'file';
  sourceName?: string;
  dataUrl?: string;
}

export interface SharedOrnament {
  id: string;
  owner: ContributionOwner;
  kind: 'photo-memory' | 'crystal-photo' | 'audio-memory' | 'video-memory'
    | 'engraved-star' | 'gift' | 'ornament';
  transform: StableTransform;
  media?: SharedMediaRef;
  title?: string;
  note?: string;
  caption?: string;
  protected?: boolean;
  legacyKind?: 'ball' | 'drop' | 'bow' | 'ice' | 'cone' | 'house';
}

export interface ChristmasShareState {
  schemaVersion: 2;
  mode: ShareMode;
  shareId: string;
  host: { id: string; name: string };
  guest?: { id: string; name: string };
  design: CabinState['design'];
  scene: CabinState['scene'];
  treeTheme: CabinState['treeTheme'];
  greeting: string;
  items: SharedOrnament[];
  legacy: CabinState;
  returnRequired: boolean;
  sealed?: boolean;
  lightingIntensity?: number;
  snowIntensity?: number;
  style?: { plan?: RoomPlan; room?: 'city' | 'forest'; topper?: 'star' | 'bow' | 'moon'; bulbs?: 'gold' | 'ice' | 'candy'; finish?: 'glass' | 'satin' | 'brass' };
}

export interface ChristmasSharePreview {
  mode: ShareMode;
  shareId: string;
  hostName: string;
  giftCount: number;
  mediaCount: number;
  photoCount: number;
  audioCount: number;
  videoCount: number;
  hasSecretLetter: boolean;
  hasFrost: boolean;
  hasFrostReply: boolean;
  includeMedia: boolean;
}

export interface ShareOptions {
  includeMedia?: boolean;
}

export interface ShareCodec {
  encode(state: ChristmasShareState, opts?: ShareOptions): Promise<string> | string;
  decode(input: string): Promise<ChristmasShareState> | ChristmasShareState;
  createInvite(state: ChristmasShareState, opts?: ShareOptions): Promise<{
    payload: string;
    preview: ChristmasSharePreview;
  }>;
  mergeReply(host: ChristmasShareState, reply: ChristmasShareState): ChristmasShareState;
  exportStandalone(state: ChristmasShareState, opts: ShareOptions & { title: string; template?: boolean }): Promise<Blob>;
}

export type ShareErrorCode = 'INVALID_PAYLOAD' | 'UNSUPPORTED_VERSION' | 'INVALID_MODE'
  | 'SHARE_MISMATCH' | 'INVALID_MEDIA' | 'MEDIA_TOO_LARGE' | 'MEDIA_MISSING'
  | 'PAYLOAD_TOO_LARGE' | 'EXPORT_FAILED';

export class ShareError extends Error {
  constructor(readonly code: ShareErrorCode, message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'ShareError';
  }
}

export function invalidShare(): never {
  throw new ShareError('INVALID_PAYLOAD', '分享内容不完整或已损坏，请重新获取。');
}

export function newId(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return prefix + '-' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function validId(id: string) {
  return typeof id === 'string' && /^[\w:.-]{1,128}$/.test(id);
}

function vector(point: number[], length: number) {
  return Array.isArray(point) && point.length === length && point.every(Number.isFinite);
}

function validText(value: string) {
  return typeof value === 'string' && value.length <= 4096;
}

function validateCabin(state: CabinState) {
  const { gifts, ornaments, polaroids, frostStrokes, frostReplySplit, design } = state;
  if (design?.version !== 1 || !Number.isInteger(design.seed) || design.seed < 0 || design.seed > 0xffffffff ||
      !['cabin', 'glass'].includes(design.room) || !['classic', 'nordmann', 'snow', 'pine'].includes(design.species) ||
      !['aurora', 'fireworks', 'candlelight'].includes(state.scene) ||
      !['emerald', 'champagne', 'frost', 'rose'].includes(state.treeTheme) ||
      ![design.room, design.species, state.scene, state.treeTheme, state.hostName,
        state.secretFrom, state.secretLetter, state.greeting].every(validText) ||
      !['gallery', 'tree'].includes(state.photoLayout) ||
      !Array.isArray(gifts) || gifts.length > 32 || !Array.isArray(ornaments) || ornaments.length > 112 ||
      !Array.isArray(polaroids) || polaroids.length > 6 ||
      !Array.isArray(frostStrokes) || frostStrokes.length > 24) invalidShare();

  for (const placement of [...gifts, ...ornaments, ...polaroids]) {
    if (!placement || (placement.at !== undefined && !vector(placement.at, 3)) ||
        (placement.size !== undefined && !Number.isFinite(placement.size))) invalidShare();
  }
  for (const gift of gifts) {
    if (gift.displaySlot !== undefined && (!Number.isInteger(gift.displaySlot) ||
        gift.displaySlot < 5 || gift.displaySlot > 36)) invalidShare();
    if ((gift.floor !== undefined && !validFloor(gift.floor)) || !validId(gift.id) || ![gift.x, gift.y].every(Number.isFinite) ||
        ![gift.from, gift.message].every(validText) || (gift.unlockAt !== undefined && !validText(gift.unlockAt)) ||
        !['velvet_box', 'bell', 'snowglobe'].includes(gift.kind) ||
        !['champagne', 'burgundy', 'emerald', 'rose'].includes(gift.palette)) invalidShare();
  }
  for (const item of ornaments) {
    if (!validId(item.id) || !['ball', 'drop', 'bow', 'ice', 'cone', 'house'].includes(item.kind)) invalidShare();
  }
  for (const card of polaroids) {
    if (!Number.isInteger(card.slot) || card.slot < 0 || card.slot > 5 ||
        ![card.x, card.y, card.tilt].every(Number.isFinite) || ![card.title, card.note, card.date].every(validText) ||
        (card.pin !== undefined && !vector(card.pin, 2))) invalidShare();
  }
  const ids = [...gifts, ...ornaments].map(item => item.id).concat(polaroids.map(card => 'photo-' + card.slot));
  if (new Set(ids).size !== ids.length) invalidShare();
  for (const stroke of frostStrokes) {
    if (!Array.isArray(stroke) || stroke.length < 2 || stroke.length > 80 ||
        !stroke.every(point => vector(point, 2) && point.every(n => n >= 0 && n <= 1))) invalidShare();
  }
  if (frostReplySplit !== undefined && (!Number.isInteger(frostReplySplit) ||
      frostReplySplit < 1 || frostReplySplit >= frostStrokes.length)) invalidShare();
}

const itemKinds = ['photo-memory', 'crystal-photo', 'audio-memory', 'video-memory', 'engraved-star', 'gift', 'ornament'];

export function validateShare(state: ChristmasShareState) {
  if (!state || typeof state !== 'object') invalidShare();
  if (state.schemaVersion !== 2) throw new ShareError('UNSUPPORTED_VERSION', '暂不支持这个分享版本。');
  if (!['solo', 'invite', 'joined'].includes(state.mode) || !validId(state.shareId) ||
      !validId(state.host?.id) || !validText(state.host.name) ||
      (state.guest !== undefined && (!validId(state.guest?.id) || !validText(state.guest.name))) ||
      typeof state.returnRequired !== 'boolean' ||
      (state.mode === 'joined' ? state.sealed !== true || !state.returnRequired : state.sealed === true) ||
      !Array.isArray(state.items) || state.items.length > 256 || !state.legacy ||
      ![state.greeting, state.scene, state.treeTheme].every(validText) ||
      ![state.lightingIntensity, state.snowIntensity].every(n => n === undefined || Number.isFinite(n))) invalidShare();
  if (state.style !== undefined && (!state.style || typeof state.style !== 'object' ||
      (state.style.plan !== undefined && !validPlan(state.style.plan)) ||
      (state.style.room !== undefined && !['city', 'forest'].includes(state.style.room)) ||
      (state.style.topper !== undefined && !['star', 'bow', 'moon'].includes(state.style.topper)) ||
      (state.style.bulbs !== undefined && !['gold', 'ice', 'candy'].includes(state.style.bulbs)) ||
      (state.style.finish !== undefined && !['glass', 'satin', 'brass'].includes(state.style.finish)))) invalidShare();
  validateCabin(state.legacy);
  if (!state.design || state.design.version !== 1 ||
      state.design.room !== state.legacy.design.room || state.design.species !== state.legacy.design.species ||
      state.design.seed !== state.legacy.design.seed || state.design.front !== state.legacy.design.front ||
      (state.design.front !== undefined && !Number.isFinite(state.design.front)) ||
      state.scene !== state.legacy.scene || state.treeTheme !== state.legacy.treeTheme) invalidShare();
  const ids = new Set<string>();
  for (const item of state.items) {
    if (!item || !validId(item.id) || ids.has(item.id) || !itemKinds.includes(item.kind) ||
        !['host', 'guest'].includes(item.owner) || !item.transform ||
        ![item.title, item.note, item.caption].every(value => value === undefined || validText(value)) ||
        (item.legacyKind !== undefined && !['ball', 'drop', 'bow', 'ice', 'cone', 'house'].includes(item.legacyKind))) invalidShare();
    const { at, rotation, scale, x, y, z, visible } = item.transform;
    if (typeof item.transform !== 'object' || Array.isArray(item.transform) ||
        (at !== undefined && !vector(at, 3)) ||
        (item.transform.floor !== undefined && !validFloor(item.transform.floor)) ||
        (rotation !== undefined && !vector(rotation, 3)) ||
        (visible !== undefined && typeof visible !== 'boolean') ||
        ![scale, x, y, z].every(n => n === undefined || Number.isFinite(n))) invalidShare();
    if (item.media !== undefined) {
      const media = item.media;
      if (!media || !validId(media.id) || !['photo', 'audio', 'video'].includes(media.kind) ||
          typeof media.mime !== 'string' || !Number.isSafeInteger(media.bytes) || media.bytes <= 0 ||
          !['inline', 'indexeddb', 'file'].includes(media.storage) ||
          (media.dataUrl !== undefined && typeof media.dataUrl !== 'string')) invalidShare();
    }
    ids.add(item.id);
  }
}
