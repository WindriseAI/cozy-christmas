import { migrateWindow } from './roomPlan';
import LZString from 'lz-string';
import { decodeStateFromHash, type CabinState } from './cabinState';
import { inspectDataUrl, prepareShare } from '@/lib/mediaStore';
import { exportStandalone } from '@/lib/standaloneExport';
import {
  invalidShare, newId, ShareError, validateShare,
  type ChristmasSharePreview, type ChristmasShareState, type ShareCodec, type SharedOrnament
} from './shareContract';

const prefix = 'v2.';
const copy = <T>(value: T): T => structuredClone(value);

function itemsFromLegacy(state: CabinState): SharedOrnament[] {
  return [
    ...state.gifts.map(gift => ({ id: gift.id, owner: 'host' as const, kind: 'gift' as const,
      transform: { at: gift.at, floor: gift.floor, x: gift.x, y: gift.y, scale: gift.size, visible: !gift.hidden },
      title: gift.from, note: gift.message, protected: true })),
    ...state.ornaments.map(item => ({ id: item.id, owner: 'host' as const, kind: 'ornament' as const,
      legacyKind: item.kind, transform: { at: item.at, scale: item.size, visible: !item.hidden }, protected: true })),
    ...state.polaroids.map(card => ({ id: `photo-${card.slot}`, owner: 'host' as const,
      kind: 'photo-memory' as const, transform: { x: card.x, y: card.y, rotation: [0, 0, card.tilt] as [number, number, number], visible: card.mounted !== false },
      media: card.imageDataUrl ? (() => {
        const { mime, bytes } = inspectDataUrl(card.imageDataUrl, 'photo');
        return { id: `photo-${card.slot}`, kind: 'photo' as const, mime, bytes, storage: 'inline' as const, dataUrl: card.imageDataUrl };
      })() : undefined,
      title: card.title, note: card.note, protected: true }))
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

export function encodeShare(state: ChristmasShareState, opts: { includeMedia?: boolean } = {}): string {
  const includeMedia = opts.includeMedia === true;
  const clean = prepareShare(state, includeMedia);
  const json = JSON.stringify(clean);
  const payload = prefix + LZString.compressToEncodedURIComponent(json);
  if (payload.length > 200000) throw new ShareError('PAYLOAD_TOO_LARGE', '分享内容过长，请导出互动网页文件。');
  return payload;
}

export function decodeShare(input: string): ChristmasShareState {
  try {
    if (typeof input !== 'string') invalidShare();
    const raw = input.startsWith('#c=') ? input.slice(3) : input;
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
