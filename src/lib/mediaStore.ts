import { newId, ShareError, validateShare, type ChristmasShareState, type SharedMediaRef } from '@/state/shareContract';
import type { CabinState, Placement } from '@/state/cabinState';

type MediaKind = SharedMediaRef['kind'];

const MiB = 1024 * 1024;
export const mediaLimits = { photo: 5 * MiB, audio: 5 * MiB, video: 16 * MiB, total: 24 * MiB };
const formats: Record<MediaKind, readonly string[]> = {
  photo: ['image/jpeg', 'image/webp', 'image/png', 'image/avif'],
  audio: ['audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/aac'],
  video: ['video/mp4', 'video/webm', 'video/quicktime']
};

function checkFormat(kind: MediaKind, mime: string, bytes: number) {
  if (!Object.hasOwn(formats, kind) || !formats[kind].includes(mime) ||
      !Number.isSafeInteger(bytes) || bytes <= 0) {
    throw new ShareError('INVALID_MEDIA', '媒体格式不支持或文件为空。');
  }
  if (bytes > mediaLimits[kind]) {
    throw new ShareError('MEDIA_TOO_LARGE', '单个文件不能超过 ' + mediaLimits[kind] / MiB + ' MB。');
  }
}

// Old #c= fragments deliberately omit base64 padding.
export function inspectDataUrl(url: string, kind: MediaKind) {
  const comma = typeof url === 'string' ? url.indexOf(',') : -1;
  const header = comma > 0 && comma < 64 && /^data:([a-z0-9+/-]+);base64,$/.exec(url.slice(0, comma + 1));
  if (!header || url.length > mediaLimits[kind] * 4 / 3 + 128) {
    throw new ShareError('INVALID_MEDIA', '媒体内容无效，请重新选择。');
  }
  const data = url.slice(comma + 1);
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  if ((data.length - padding) % 4 === 1 || (padding && data.length % 4) || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    throw new ShareError('INVALID_MEDIA', '媒体内容不完整。');
  }
  const bytes = Math.floor((data.length - padding) * 3 / 4);
  checkFormat(kind, header[1], bytes);
  return { mime: header[1], bytes };
}

export function inlineMedia(ref: SharedMediaRef): SharedMediaRef {
  // Never open a local database or file using an identifier supplied by a sender.
  if (ref.storage !== 'inline' || !ref.dataUrl) {
    throw new ShareError('MEDIA_MISSING', '找不到原始媒体，请重新选择文件后再分享。');
  }
  const { id, kind, dataUrl, durationMs, sha256 } = ref;
  const { bytes, mime } = inspectDataUrl(dataUrl, kind);
  if (typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id) || bytes !== ref.bytes || mime !== ref.mime ||
      (durationMs !== undefined && (!Number.isFinite(durationMs) || durationMs < 0)) ||
      (sha256 !== undefined && (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(sha256)))) {
    throw new ShareError('INVALID_MEDIA', '媒体信息与文件不一致。');
  }
  return { id, kind, dataUrl, mime, bytes, durationMs, sha256, storage: 'inline' };
}

export async function readMedia(ref: SharedMediaRef): Promise<string> {
  return inlineMedia(ref).dataUrl!;
}

// Only a Blob explicitly supplied by the caller is read. Names and paths stay local.
export async function importMedia(blob: File, kind: MediaKind, durationMs?: number): Promise<SharedMediaRef> {
  try {
    const mime = blob.type.split(';')[0].trim().toLowerCase();
    checkFormat(kind, mime, blob.size);
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reader.onabort = () => reject(reader.error);
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(blob.slice(0, blob.size, mime));
    });
    return inlineMedia({ id: newId('media'), kind, mime, bytes: blob.size, durationMs, storage: 'inline', dataUrl });
  } catch (error) {
    if (error instanceof ShareError) throw error;
    throw new ShareError('INVALID_MEDIA', '媒体读取失败，请重新选择文件。', error);
  }
}

export async function resolveMedia(ref: SharedMediaRef): Promise<string> {
  return readMedia(ref);
}

function placement({ at, size, hidden }: Placement) {
  return { at, size, hidden };
}

// Whitelist both representations. A local draft can carry additional UI-only
// fields, including the previous embedded card and a file's original name.
export function prepareShare(state: ChristmasShareState, includeMedia = false): ChristmasShareState {
  try {
    validateShare(state);
    const { mode, shareId, host, guest, scene, treeTheme, design, greeting, legacy,
      returnRequired, lightingIntensity, snowIntensity } = state;
    const { version, room, species, seed, front } = design;
    let total = 0;
    const countedMedia = new Set<string>();
    const countMedia = (ref: SharedMediaRef) => {
      const key = `${ref.id}:${ref.dataUrl ?? ''}`;
      if (countedMedia.has(key)) return;
      countedMedia.add(key);
      total += ref.bytes;
    };
    const cabin: CabinState = {
      design: { version, room, species, seed, front },
      scene, treeTheme, greeting, hostName: host.name, photoLayout: legacy.photoLayout,
      secretLetter: legacy.secretLetter, secretFrom: legacy.secretFrom,
      frostStrokes: legacy.frostStrokes, frostReplySplit: legacy.frostReplySplit,
      gifts: legacy.gifts.map(gift => {
        const { id, x, y, kind, palette, hook, floor, displaySlot, from, message, unlockAt } = gift;
        return { id, x, y, kind, palette, hook, floor, displaySlot, from, message, unlockAt, ...placement(gift) };
      }),
      ornaments: legacy.ornaments.map(item => ({ id: item.id, kind: item.kind, ...placement(item) })),
      polaroids: legacy.polaroids.map(card => {
        const { slot, x, y, tilt, title, note, date, mounted, pin } = card;
        const imageDataUrl = includeMedia === true ? card.imageDataUrl : undefined;
        if (imageDataUrl !== undefined) {
          const inspected = inspectDataUrl(imageDataUrl, 'photo');
          countMedia({ id: `photo-${slot}`, kind: 'photo', mime: inspected.mime, bytes: inspected.bytes, storage: 'inline', dataUrl: imageDataUrl });
        }
        return { slot, x, y, tilt, title, note, date, mounted, pin, imageDataUrl, ...placement(card) };
      })
    };
    const items = state.items.map(item => {
      const { id, owner, kind, title, note, caption, legacyKind } = item;
      const { at, floor, x, y, z, rotation, scale, visible } = item.transform;
      const media = includeMedia === true && item.media ? inlineMedia(item.media) : undefined;
      if (media) countMedia(media);
      return {
        id, owner, kind, title, note, caption, media, legacyKind,
        transform: { at, floor, x, y, z, rotation, scale, visible },
        protected: mode === 'joined' || (mode === 'invite' && owner === 'host')
      };
    });
    if (total > mediaLimits.total) throw new ShareError('MEDIA_TOO_LARGE', '本次分享的媒体合计不能超过 24 MB。');
    const result: ChristmasShareState = {
      schemaVersion: 2, mode, shareId, host: { id: host.id, name: host.name },
      guest: guest && { id: guest.id, name: guest.name },
      scene, treeTheme, design: cabin.design, greeting, legacy: cabin, items,
      returnRequired, sealed: mode === 'joined', lightingIntensity, snowIntensity, style: state.style
    };
    validateShare(result);
    return structuredClone(result);
  } catch (error) {
    if (error instanceof ShareError) throw error;
    throw new ShareError('INVALID_PAYLOAD', '无法读取这份分享。', error);
  }
}
