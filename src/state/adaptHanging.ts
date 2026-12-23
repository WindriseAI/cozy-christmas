import { retarget } from '@/engine/conservatory/retarget';
import type { MemoryOrnamentDraft } from '@/ui/treeExperience';
import type { CabinState, TreeDesign, TreeSpecies } from './cabinState';

type Arrangement = Pick<CabinState, 'design' | 'ornaments' | 'gifts' | 'polaroids'>;

// Only explicit positions travel with the owner. Automatic slots belong to
// the new tree's own branches. History entries already hold their coordinates.
export function adaptHanging(current: Arrangement, design: TreeDesign): Arrangement {
  const { ornaments, gifts, polaroids } = current;
  const from = current.design.species;
  const to = design.species;
  if (from === to) return { design, ornaments, gifts, polaroids };
  return {
    design,
    ornaments: ornaments.map(o => o.at ? { ...o, at: retarget(o.at, from, to, o.kind) } : o),
    gifts: gifts.map(g => g.at ? { ...g, at: retarget(g.at, from, to, g.kind) } : g),
    polaroids: polaroids.map(p => p.at ? { ...p, at: retarget(p.at, from, to, 'photo') } : p)
  };
}

export function adaptMemories(items: MemoryOrnamentDraft[], from: TreeSpecies, to: TreeSpecies) {
  return items.map(item => {
    const { at, x, y, z, ...rest } = item.transform;
    if (!at && (x === undefined || y === undefined || z === undefined)) return item;
    const hook = retarget(at ?? [x!, y!, z!], from, to, 'memory');
    return { ...item, transform: { ...rest, at: hook } };
  });
}
