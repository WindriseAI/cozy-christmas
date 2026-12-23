import type { BranchPoint, TreeDesign } from '@/state/cabinState';
import { hangDistance, type HangingKind } from './hanging';

type Species = TreeDesign['species'];
type Section = readonly [depth: number, radius: number];

// Approximate the outer leaders in firBranches.ts at their tips (knot depth
// minus rise). Blend overlapping tiers, keeping the gaps between pine shelves.
// All four trees share the same local axis and usable hook depths, 265–1072.
const profiles: Record<Species, readonly Section[]> = {
  classic: [
    [265, 82], [279, 104], [349, 78], [409, 141], [495, 132],
    [546, 198], [638, 184], [696, 254], [770, 229], [823, 309],
    [914, 289], [952, 351], [1041, 348], [1072, 332]
  ],
  nordmann: [
    [265, 68], [286, 85], [349, 111], [397, 136], [452, 169],
    [525, 189], [579, 218], [650, 250], [718, 274], [781, 300],
    [834, 326], [909, 341], [974, 363], [1047, 367], [1072, 357]
  ],
  snow: [
    [265, 40], [303, 54], [372, 78], [435, 94], [498, 126],
    [574, 145], [648, 164], [717, 181], [794, 208], [873, 220],
    [946, 245], [1016, 258], [1072, 261]
  ],
  pine: [
    [265, 76], [309, 133], [356, 92], [453, 214], [520, 139],
    [623, 265], [678, 199], [797, 348], [842, 244], [975, 398],
    [1024, 307], [1072, 276]
  ]
};

export function crownRadius(species: Species, depth: number): number {
  const profile = profiles[species];
  let [start, radius] = profile[0];
  for (let i = 1; i < profile.length; i++) {
    const [end, next] = profile[i];
    if (depth <= end) {
      const fraction = (depth - start) / (end - start);
      return radius + fraction * (next - radius);
    }
    start = end;
    radius = next;
  }
  return radius;
}

export function retarget(
  point: BranchPoint,
  from: TreeDesign['species'],
  to: TreeDesign['species'],
  kind: HangingKind | 'memory'
): BranchPoint {
  if (from === to) return [...point];

  // support() restores the nominal rise. Memory charms use
  // the hook itself, without a second snap or a size-dependent correction.
  const [x, y, z] = point;
  const rise = kind === 'memory' ? 0 : hangDistance(kind, 1);
  const depth = Math.max(265, Math.min(1072, -y - rise));
  const distance = Math.hypot(x, z);
  const relativeRadius = distance / crownRadius(from, depth);
  const edge = crownRadius(to, depth);

  // Keep radial variation within the 28-unit exposed band used by the rig.
  // Limit it proportionally near the narrow peak, even for old interior edits.
  const inset = Math.min(28, edge * 0.1);
  const radius = Math.max(edge - inset, Math.min(edge, edge * relativeRadius));
  const centreY = -depth - rise;
  if (distance === 0) return [0, centreY, radius];
  return [x / distance * radius, centreY, z / distance * radius];
}
