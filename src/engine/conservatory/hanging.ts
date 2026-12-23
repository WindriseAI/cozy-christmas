import type { BranchPoint, GiftKind, Ornament } from '@/state/cabinState';
import type { Vector3 } from 'three';

export type HangingKind = Ornament['kind'] | GiftKind | 'photo';
export const pendantScale = {bell:36,snowglobe:24,velvet_box:25};

// Height of the attachment above the model origin, in local tree units.
const top = {ball:16,drop:21,bow:0,ice:22,cone:20,house:20,photo:56,bell:36*.71,snowglobe:24*1.09,velvet_box:25*.71};
export function hangDistance(kind:HangingKind,size:number) {
  const cord=kind==='bow'?0:kind==='photo'?21:18;
  return top[kind]*size+cord;
}

// Store the centre at unit scale, even when the selected object is larger.
// Keep sub-unit precision so picking or changing kind never quantises a drag.
export function branchPoint(hook:Vector3,kind:HangingKind):BranchPoint {
  return [hook.x,hook.y-hangDistance(kind,1),hook.z];
}
