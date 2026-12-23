import { makeCard } from './cabinAssets';
import { prepareShare } from './mediaStore';
import type { ChristmasShareState } from '@/state/shareContract';

export async function exportStandalone(state: ChristmasShareState, opts: { includeMedia?: boolean; title: string; template?: boolean }): Promise<Blob> {
  const prepared = prepareShare(state, opts.includeMedia === true);
  // Store each wall print once. readEmbeddedShare restores the item reference.
  for (const card of prepared.legacy.polaroids) {
    if (!card.imageDataUrl) continue;
    const item = prepared.items.find(entry => entry.id === 'photo-' + card.slot);
    if (item?.media && item.media.dataUrl === card.imageDataUrl) delete item.media.dataUrl;
  }
  const file = await makeCard(prepared.legacy, prepared.lightingIntensity ?? 100, prepared.snowIntensity ?? 100, prepared, opts.template);
  return new File([file], opts.title || file.name, { type: file.type });
}

export default exportStandalone;
