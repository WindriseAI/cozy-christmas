export const views = { forest: '雪松夜色', fjord: '极光雪山', city: '城市灯海', woodland: '奶油雪林' };
// Saved cards keep their original view keys when a photograph changes.
export const viewPhotos: Record<keyof typeof views, string> = {
  forest: 'forest', fjord: 'tromso', city: 'manhattan', woodland: 'ruka'
};
export const moods = { hearth: '暖炉', dusk: '暮色', moon: '月光' };
export const floors = { oak: '橡木', walnut: '胡桃木', ash: '白蜡木' };
export const walls = { linen: '暖亚麻', pine: '松石绿', blue: '午夜蓝' };
export const furnishings = {
  lantern: '提灯', parcels: '礼盒', stool: '软凳', pines: '冬青', sled: '雪橇', bear: '绒熊'
};
export interface Placement {
  kind: keyof typeof furnishings;
  x: number;
  depth: number;
  rotation: number;
  size: number;
}
export interface RoomPlan {
  view?: keyof typeof views;
  zoom?: number;
  offset?: number;
  mood?: keyof typeof moods;
  flooring?: keyof typeof floors;
  wall?: keyof typeof walls;
  fox?: boolean;
  pieces?: Placement[];
}
export const starterPieces: Placement[] = [
  {kind:'stool', x:-.87, depth:.34, rotation:.32, size:1.15},
  {kind:'lantern', x:-.61, depth:.66, rotation:-.25, size:.85},
  {kind:'parcels', x:.82, depth:.52, rotation:-.24, size:.81}
];

// Migrate only the retired window. The lighting mood uses a separate key.
export function migrateWindow(plan: unknown) {
  if (plan && typeof plan === 'object' && 'view' in plan && plan.view === 'dusk') {
    plan.view = 'woodland';
  }
}

const between = (n:number, a:number, b:number) => Number.isFinite(n) && n>=a && n<=b;
export function validPlan(value:unknown): value is RoomPlan {
  if (!value || typeof value!=='object' || Array.isArray(value)) return false;
  const {view,mood,fox,pieces,zoom,offset,flooring,wall}=value as RoomPlan;
  return (view===undefined || typeof view==='string' && Object.hasOwn(views,view)) &&
    (zoom===undefined || between(zoom,1,2)) &&
    (offset===undefined || between(offset,-1,1)) &&
    (mood===undefined || typeof mood==='string' && Object.hasOwn(moods,mood)) &&
    (flooring===undefined || typeof flooring==='string' && Object.hasOwn(floors,flooring)) &&
    (wall===undefined || typeof wall==='string' && Object.hasOwn(walls,wall)) &&
    (fox===undefined || typeof fox==='boolean') &&
    (pieces===undefined || Array.isArray(pieces) && pieces.length<=12 && pieces.every(p=>
      p && typeof p.kind==='string' && Object.hasOwn(furnishings,p.kind) &&
      between(p.x,-1,1) && between(p.depth,0,1) && between(p.size,.5,1.5) &&
      between(p.rotation,-Math.PI,Math.PI)));
}
