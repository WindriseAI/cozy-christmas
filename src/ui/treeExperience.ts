import type { CabinState, TreeSpecies, TreeThemeId } from '@/state/cabinState';
import { fromLegacy } from '@/state/shareCodec';
import type { ChristmasShareState, SharedMediaRef, SharedOrnament, StableTransform } from '@/state/shareContract';

export type MemoryKind = 'photo-memory' | 'crystal-photo' | 'audio-memory' | 'video-memory' | 'engraved-star';

export interface MemoryOrnamentDraft {
  id: string;
  owner: 'host' | 'guest';
  kind: MemoryKind;
  title: string;
  note: string;
  caption?: string;
  transform: StableTransform;
  media?: SharedMediaRef;
  protected?: boolean;
}

export interface TreeStylePreset {
  id: string;
  name: string;
  detail: string;
  room: CabinState['design']['room'];
  species: TreeSpecies;
  treeTheme: TreeThemeId;
  scene: CabinState['scene'];
  style: NonNullable<ChristmasShareState['style']>;
}

export const treeStylePresets: readonly TreeStylePreset[] = [
  { id: 'aurora-nordmann', name: '极光花房', detail: '金灯映极光', room: 'glass', species: 'nordmann', treeTheme: 'emerald', scene: 'aurora', style: { topper: 'star', bulbs: 'gold', finish: 'glass' } },
  { id: 'cabin-candle', name: '壁炉木屋', detail: '炉火与红丝带', room: 'cabin', species: 'pine', treeTheme: 'emerald', scene: 'candlelight', style: { topper: 'bow', bulbs: 'gold', finish: 'satin' } },
  { id: 'city-champagne', name: '雪夜高层', detail: '月亮挂上树梢', room: 'glass', species: 'classic', treeTheme: 'champagne', scene: 'fireworks', style: { room: 'city', topper: 'moon', bulbs: 'candy', finish: 'brass' } },
  { id: 'storybook-rose', name: '童话雪林', detail: '糖果灯与雪村', room: 'cabin', species: 'snow', treeTheme: 'rose', scene: 'aurora', style: { room: 'forest', topper: 'star', bulbs: 'candy', finish: 'glass' } }
];

export function memoryToShareItem(item: MemoryOrnamentDraft): SharedOrnament {
  return { id: item.id, owner: item.owner, kind: item.kind, transform: { ...item.transform }, media: item.media, title: item.title.slice(0, 32), note: item.note.slice(0, 180), caption: item.caption?.slice(0, 80), protected: item.protected ?? false };
}

export function shareStateFromCabin(cabin: CabinState, memories: readonly MemoryOrnamentDraft[], mode: ChristmasShareState['mode'] = 'solo', shareId?: string): ChristmasShareState {
  const base = fromLegacy(cabin, shareId);
  base.mode = mode;
  base.sealed = mode === 'joined';
  base.returnRequired = mode === 'joined';
  base.items = [...base.items, ...memories.map(memoryToShareItem)];
  return base;
}

const MEMORY_STORAGE_KEY = 'cozy-christmas-memory-drafts-v2';

const largeDraft = 'indexeddb:v1';

// One record per browser profile. A received link never supplies a database key.
function memoryRecord(write?: readonly MemoryOrnamentDraft[]): Promise<MemoryOrnamentDraft[]> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(MEMORY_STORAGE_KEY, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('drafts');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('drafts', write ? 'readwrite' : 'readonly');
      const store = tx.objectStore('drafts');
      const read = write ? undefined : store.get('current');
      if (write) store.put(write, 'current');
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve(read?.result ?? []);
      db.close();
    };
  });
}

export async function loadMemoryDrafts(): Promise<MemoryOrnamentDraft[]> {
  const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
  if (raw === largeDraft) return memoryRecord();
  const value = raw ? JSON.parse(raw) : [];
  return Array.isArray(value) ? value.filter(item => item && typeof item.id === 'string') : [];
}

let pendingSave = Promise.resolve();
export function saveMemoryDrafts(items: readonly MemoryOrnamentDraft[]) {
  const write = async () => {
    if (items.reduce((n, item) => n + (item.media?.bytes ?? 0), 0) < 1024 * 1024) {
      try {
        const replacingLargeDraft = localStorage.getItem(MEMORY_STORAGE_KEY) === largeDraft;
        localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(items));
        if (replacingLargeDraft) await memoryRecord([]);
        return;
      } catch { /* Other photos may already use the localStorage quota. */ }
    }
    await memoryRecord(items);
    localStorage.setItem(MEMORY_STORAGE_KEY, largeDraft);
  };
  pendingSave = pendingSave.then(write, write);
  return pendingSave;
}

