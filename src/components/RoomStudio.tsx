import { CabinGlass } from './CabinGlass';
import { useRef, useState, type RefObject, type PointerEvent } from 'react';
import { Check, Minus, Move, Plus, RotateCw, Undo2, X } from 'lucide-react';
import { floors, furnishings, moods, starterPieces, views, walls, type Placement, type RoomPlan } from '@/state/roomPlan';
import type { CabinStageHandle } from './CabinStageView';
import './roomStudio.css';

type Props = {
  stage:RefObject<CabinStageHandle|null>;
  plan:RoomPlan;
  defaultView:RoomPlan['view'];
  preview:(plan:RoomPlan)=>void;
  done:(save:boolean)=>void;
};

const tabs = { pieces: '摆件', view: '窗景', mood: '光色' };
const swatches = {
  hearth: '#ffd6a4', dusk: '#ffc1af', moon: '#c1deff',
  oak: '#cd9762', walnut: '#89553b', ash: '#ddcbb1',
  linen: '#b38d6f', pine: '#38645b', blue: '#303d61'
};

function options<T extends string>(
  label: string, values: Record<T, string>, current: T | undefined,
  select: (value: T) => void, colors?: Record<string, string>
) {
  const keys = Object.keys(values) as T[];
  const active = current === undefined ? -1 : keys.indexOf(current);
  return <div className="studio-segments" role="group" aria-label={label}>
    {active >= 0 && <span className="studio-indicator" aria-hidden="true"
      style={{ width: 100 / keys.length + '%', transform: `translateX(${active * 100}%)` }} />}
    {keys.map((key, position) =>
      <button type="button" key={key} aria-pressed={key === current} onClick={() => select(key)}
        onKeyDown={event => {
          let next: number;
          switch (event.key) {
            case 'ArrowLeft': next = (position + keys.length - 1) % keys.length; break;
            case 'ArrowRight': next = (position + 1) % keys.length; break;
            case 'Home': next = 0; break;
            case 'End': next = keys.length - 1; break;
            default: return;
          }
          event.preventDefault();
          event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
          if (keys[next] !== current) select(keys[next]);
        }}>
        {colors && <span className="studio-swatch" aria-hidden="true" style={{ backgroundColor: colors[key] }} />}
        {values[key]}
      </button>
    )}
  </div>;
}

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
// Favour the front corners, then fill gaps around objects already moved by the user.
const positions=[[-.94,.82],[-.35,.9],[.08,1],[.95,.08],[-.46,.3],[.35,.94],
  [.95,.99],[-.72,.03],[.49,.15],[-.12,.58],[.26,.68],[.68,.45],
  [-.64,.95],[-.97,.06],[.08,.22],[.82,.75],[-.36,.56]];
function freePosition(pieces:Placement[], foxVisible:boolean){
  let best=positions[0];
  let largestGap=-Infinity;
  for(const point of positions){
    const [x,depth]=point;
    // Keep the fox's face clear on wide and portrait screens when auto-placing.
    // Hand-placed items can still go anywhere on the floor.
    if(foxVisible && depth>.38 && x>.24)continue;
    const gap=Math.min(...pieces.map(p=>Math.hypot(x-p.x,(depth-p.depth)*.6)-.115*p.size));
    if(gap>.16)return point;
    if(gap>largestGap){
      largestGap=gap;
      best=point;
    }
  }
  return best;
}
export function RoomStudio({stage,plan,defaultView,preview,done}:Props) {
  const [tab,setTab]=useState<keyof typeof tabs>('pieces');
  const [index,select]=useState(-1);
  const [history,setHistory]=useState<RoomPlan[]>([]);
  const framingStart=useRef<RoomPlan|null>(null);
  const drag=useRef<{pointer:number;index:number;dx:number;dz:number;start:RoomPlan;moved:boolean}|undefined>(undefined);
  const pieces=plan.pieces??starterPieces;
  const selected=pieces[index];
  function remember(previous:RoomPlan){
    setHistory(recent=>[...recent.slice(-39),previous]);
  }
  function commit(change:Partial<RoomPlan>){
    remember(plan);
    preview({...plan,...change});
  }
  function update(change:Partial<Placement>){
    commit({pieces:pieces.map((item,i)=>i===index?{...item,...change}:item)});
  }
  function framingControl(key:'zoom'|'offset',label:string,min:number,max:number,initial:number){
    const value=plan[key]??initial;
    return <label>{label}
      <input type="range" aria-label={'窗景'+label} min={min} max={max} step={.05} value={value}
        onPointerDown={event=>{
          framingStart.current=plan;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onChange={event=>{
          const change={[key]:event.currentTarget.valueAsNumber};
          if(framingStart.current)preview({...plan,...change});
          else commit(change);
        }}
        onPointerCancel={()=>{
          if(framingStart.current)preview(framingStart.current);
          framingStart.current=null;
        }}
        onLostPointerCapture={event=>{
          const previous=framingStart.current;
          if(previous && (previous[key]??initial)!==event.currentTarget.valueAsNumber)remember(previous);
          framingStart.current=null;
        }}/>
    </label>;
  }
  function add(kind:Placement['kind']){
    const [x,depth]=freePosition(pieces,plan.fox!==false);
    select(pieces.length);
    commit({pieces:[...pieces,{kind,x,depth,rotation:0,size:.8}]});
  }
  function grab(e:PointerEvent<HTMLDivElement>){
    if(!e.isPrimary||e.button!==0)return;
    const i=stage.current?.pickPiece(e.clientX,e.clientY)??-1;
    select(i);
    const origin=stage.current?.floorPoint(e.clientX,e.clientY);
    if(!origin||!pieces[i])return;
    setTab('pieces');
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current={pointer:e.pointerId,index:i,dx:pieces[i].x-origin.x,dz:pieces[i].depth-origin.depth,start:plan,moved:false};
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const hold=drag.current;
    if(!hold||hold.pointer!==e.pointerId)return;
    const point=stage.current?.floorPoint(e.clientX,e.clientY);
    if(!point)return;
    const x=clamp(point.x+hold.dx,-1,1);
    const depth=clamp(point.depth+hold.dz,0,1);
    const item=pieces[hold.index];
    if(!item || Math.hypot(item.x-x,item.depth-depth)<.001)return;
    hold.moved=true;
    preview({...plan,pieces:pieces.map((item,i)=>i===hold.index?{...item,x,depth}:item)});
  }
  function release(e:PointerEvent<HTMLDivElement>){
    const hold=drag.current;
    if(!hold||hold.pointer!==e.pointerId)return;
    if(e.type==='pointercancel')preview(hold.start);
    else if(hold.moved)remember(hold.start);
    drag.current=undefined;
  }
  const full = pieces.length >= 12;
  const hint = selected
    ? furnishings[selected.kind] + ' · 拖动可移位' + (full ? ' · 已摆满 12 件' : '')
    : full ? '已摆满 12 件，选中摆件可收起' : '点一下添加，拖动摆件换位置';
  return <section className="room-studio" aria-label="布置房间">
    <div className="studio-floor" onPointerDown={grab} onPointerMove={move}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}/>
    <div className="studio-dock">
      <div className="studio-panel" data-glass-host="" data-cabin-glass="tray">
        <CabinGlass surface="tray"/>
        <div className="studio-line studio-toolbar">
          <button type="button" aria-label="取消布置" onClick={() => done(false)}><X/></button>
          {options('布置类别', tabs, tab, key => { setTab(key); select(-1); })}
          <button type="button" aria-label="撤销布置" disabled={!history.length} onClick={() => {
            const previous = history[history.length - 1];
            if (previous) {
              setHistory(recent => recent.slice(0, -1));
              select(-1);
              preview(previous);
            }
          }}><Undo2/></button>
          <button type="button" className="studio-save" onClick={() => done(true)}><Check/>完成</button>
        </div>
        <div key={tab} className="studio-content">
          <div className="studio-line studio-options">
            {tab === 'pieces' && <>
              <div className="studio-catalog">
                {(Object.keys(furnishings) as Placement['kind'][]).map(kind =>
                  <button type="button" key={kind} data-testid={'place-' + kind}
                    disabled={full} onClick={() => add(kind)}>＋{furnishings[kind]}</button>)}
                <button type="button" className="studio-fox" aria-pressed={plan.fox !== false}
                  onClick={() => commit({ fox: plan.fox === false })}>白狐</button>
              </div>
              {selected && <div className="studio-tools" role="group" aria-label={furnishings[selected.kind]}>
                <button type="button" onClick={() => select(-1)}>‹ 摆件</button>
                <button type="button" aria-label="缩小摆件" disabled={selected.size <= .5}
                  onClick={() => update({ size: Math.max(.5, selected.size - .1) })}><Minus/></button>
                <button type="button" aria-label="放大摆件" disabled={selected.size >= 1.5}
                  onClick={() => update({ size: Math.min(1.5, selected.size + .1) })}><Plus/></button>
                <button type="button" aria-label="旋转摆件" onClick={() => {
                  const angle = selected.rotation + Math.PI / 6;
                  update({ rotation: angle > Math.PI ? angle - 2 * Math.PI : angle });
                }}><RotateCw/></button>
                <button type="button" onClick={() => {
                  commit({ pieces: pieces.filter((_, i) => i !== index) });
                  select(-1);
                }}>收起{furnishings[selected.kind]}</button>
              </div>}
            </>}
            {tab === 'view' && options('窗景', views, plan.view ?? defaultView, view => commit({ view }))}
            {tab === 'mood' && <>
              <span>灯光</span>
              {options('灯光', moods, plan.mood ?? 'hearth', mood => commit({ mood }), swatches)}
            </>}
          </div>
          {tab === 'mood' && <>
            <div className="studio-line studio-finish">
              <span>地板</span>
              {options('地板', floors, plan.flooring ?? 'oak', flooring => commit({ flooring }), swatches)}
            </div>
            <div className="studio-line studio-finish">
              <span>墙面</span>
              {options('墙面', walls, plan.wall ?? 'linen', wall => commit({ wall }), swatches)}
            </div>
          </>}
          {tab === 'view' && <div className="studio-framing">
            {framingControl('zoom', '远近', 1, 2, 1)}
            {framingControl('offset', '左右', -1, 1, 0)}
            <button type="button" disabled={(plan.zoom ?? 1) === 1 && !plan.offset}
              onClick={() => commit({ zoom: 1, offset: 0 })}>复位</button>
          </div>}
        </div>
      </div>
      {tab === 'pieces' && <div data-glass-host="" data-cabin-glass="bar" className="studio-hint" role="status">
        <CabinGlass/>
        <Move aria-hidden="true"/>
        {hint}
      </div>}
    </div>
  </section>;
}
