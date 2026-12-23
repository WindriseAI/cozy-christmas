import { CabinGlass } from './CabinGlass';
import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  Bell, Camera, Check, Circle, Diamond, Droplet, Gift, House, ImagePlus, Images, Minus,
  Plus, Redo2, Ribbon, Shuffle, Snowflake, TreePine, Undo2, X, ZoomIn, ZoomOut
} from 'lucide-react';
import { Vector3 } from 'three';
import { branchPoint, hangDistance } from '@/engine/conservatory/hanging';
import { asset } from '@/lib/cabinAssets';
import { toastBus as toast } from '@/lib/toastBus';
import { adaptHanging } from '@/state/adaptHanging';
import { arrangementSeed, maxOrnaments, removeParcel, polaroidizeImageFile, type CabinState, type GiftKind, type Ornament, type PolaroidMemory } from '@/state/cabinState';
import type { DropTarget, Picked, RoomView } from '@/engine/LuxuryCabinStage';
import type { CabinStageHandle } from './CabinStageView';
import './arrange.css';

const tools = {
  ball: ['彩球', Circle], drop: ['金坠', Droplet], bow: ['蝴蝶结', Ribbon],
  ice: ['冰晶', Diamond], cone: ['松果', TreePine], house: ['灯屋', House],
  bell: ['金铃', Bell], velvet_box: ['礼盒', Gift], snowglobe: ['雪花球', Snowflake]
} as const;
type Tool = keyof typeof tools;
const decorations:Ornament['kind'][]=['ball','drop','bow','ice','cone','house'];
const parcels:GiftKind[]=['bell','velvet_box','snowglobe'];
export const speciesNames={classic:'原杉',nordmann:'诺德曼杉',snow:'雪杉',pine:'层松'} as const;
const categories = { decorations: '挂饰', presents: '礼物' };

function Segments<Key extends string>({ label, names, value, onChange }: {
  label: string;
  names: Record<Key, string>;
  value: Key;
  onChange: (key: Key) => void;
}) {
  const keys = Object.keys(names) as Key[];
  const current = keys.indexOf(value);
  return (
    <div className="arrange-segments" role="group" aria-label={label}
      onKeyDown={event => {
        let next: number;
        switch (event.key) {
          case 'ArrowLeft': next = (current + keys.length - 1) % keys.length; break;
          case 'ArrowRight': next = (current + 1) % keys.length; break;
          case 'Home': next = 0; break;
          case 'End': next = keys.length - 1; break;
          default: return;
        }
        event.preventDefault();
        event.currentTarget.querySelectorAll('button')[next].focus();
        if (next !== current) onChange(keys[next]);
      }}>
      <span aria-hidden="true" style={{width: `${100 / keys.length}%`, transform: `translateX(${current * 100}%)`}}/>
      {keys.map(key => (
        <button key={key} aria-pressed={key === value} tabIndex={key === value ? 0 : -1}
          onClick={() => onChange(key)}>{names[key]}</button>
      ))}
    </div>
  );
}
const looks = [
  {theme:'emerald', name:'复古红金', accent:'bow'},
  {theme:'champagne', name:'奶油香槟', accent:'drop'},
  {theme:'rose', name:'莓果丝绒', accent:'bow'},
  {theme:'frost', name:'冰川蓝调', accent:'ice'}
] as const;

function Keepsake({kind}: {kind: Tool}) {
  return <span className={'trinket trinket-' + kind} aria-hidden="true"><i/><b/></span>;
}

type Action = Picked | {type:'add';kind:Tool};
interface Gesture {
  id:number;
  x:number;
  y:number;
  offsetX:number;
  offsetY:number;
  action:Action;
  drag:boolean;
  tray:boolean;
}
export type Arrangement = Pick<CabinState,'treeTheme'|'design'|'gifts'|'polaroids'|'ornaments'>;
interface Props {
  state:CabinState;
  stage:RefObject<CabinStageHandle|null>;
  view:RoomView;
  initial:Picked|null;
  paused:boolean;
  navigate:(view:RoomView)=>void;
  apply:(next:Arrangement)=>void;
  onPhoto:(slot:number)=>void;
  onRead:(slot:number)=>void;
  onGift:()=>void;
  onDone:()=>void;
  onSavePhoto:()=>void;
}

function arrangement({design,gifts,polaroids,ornaments,treeTheme}:CabinState){return {design,gifts,polaroids,ornaments,treeTheme}}
const isGift=(kind:Tool):kind is GiftKind=>kind==='bell'||kind==='velvet_box'||kind==='snowglobe';
const photoOnTree=(p:PolaroidMemory,state:CabinState)=>p.mounted??state.photoLayout==='tree';

const initialSize=(kind:Tool)=>isGift(kind)?1:1.4;
export default function ArrangeCabin({state,stage,view,initial,paused,navigate,apply,onPhoto,onRead,onGift,onDone,onSavePhoto}:Props){
  const [selected,setSelected]=useState<Action|null>(initial);
  const [near,setNear]=useState(false);
  const [replacing,setReplacing]=useState(false);
  const [category, setCategory] = useState<keyof typeof categories>('decorations');
  const presents = category === 'presents';
  function select(item:Action|null){
    setReplacing(false);
    setSelected(item);
  }
  function design(patch:Partial<CabinState['design']>){
    select(null);
    if (patch.species && patch.species !== state.design.species) {
      apply({...adaptHanging(arrangement(state), {...state.design, ...patch}),treeTheme:state.treeTheme});
      return;
    }
    apply({...arrangement(state),design:{...state.design,...patch}});
  }
  function shuffle(){
    const seed=arrangementSeed();
    design({seed:seed===state.design.seed?seed%4294967295+1:seed});
  }
  function done(){
    const front=stage.current?.front()??0;
    if(front!==(state.design.front??0))design({front});
    onDone();
  }
  const [busy,setBusy]=useState(false);
  const undo=useRef<Arrangement[]>([]), redo=useRef<Arrangement[]>([]);
  const last=useRef(arrangement(state));
  const [,refresh]=useState(0);
  const upload=useRef<HTMLInputElement>(null);
  const marker=useRef<HTMLDivElement>(null);
  const [dragging,setDragging]=useState<Action|null>(null);
  const pointer=useRef<Gesture|null>(null);
  const wall=view==='polaroid';
  const photo=selected?.type==='photo'?state.polaroids[selected.slot]:undefined;
  const gift=selected?.type==='gift'?state.gifts.find(g=>g.id===selected.id):undefined;
  const ornament=selected?.type==='ornament'?state.ornaments.find(o=>o.id===selected.id):undefined;
  const size=photo?.size??gift?.size??ornament?.size??(selected?.type==='ornament'?selected.size:1);
  const label=photo?.title??(gift?tools[gift.kind][0]:selected && 'kind' in selected?tools[selected.kind][0]:'');
  const editing=selected && selected.type!=='add';
  const canUpload=state.polaroids.some(p=>!p.imageDataUrl);
  const previewPhoto=dragging?.type==='photo'?state.polaroids[dragging.slot]:undefined;
  const previewKind=dragging?.type==='gift'?state.gifts.find(g=>g.id===dragging.id)?.kind:dragging && 'kind' in dragging?dragging.kind:undefined;
  const PreviewIcon=previewKind && tools[previewKind][1];

  // A completed gesture, upload batch or dialog edit is one undo step. Images
  // are immutable strings shared between snapshots, never copied per pointer move.
  useEffect(()=>{
    const prev=last.current;
    if(prev.treeTheme===state.treeTheme && prev.design===state.design && prev.gifts===state.gifts && prev.polaroids===state.polaroids && prev.ornaments===state.ornaments)return;
    undo.current.push(prev);
    if(undo.current.length>32)undo.current.shift();
    redo.current=[];
    last.current=arrangement(state);
    refresh(n=>n+1);
  },[state.design,state.gifts,state.polaroids,state.ornaments,state.treeTheme]);

  function step(back:boolean){
    const next=(back?undo:redo).current.pop();
    if(!next)return;
    (back?redo:undo).current.push(last.current);
    last.current=next;
    apply(next);select(null);
  }
  function changePhoto(slot:number,patch:Partial<PolaroidMemory>){
    apply({...arrangement(state),polaroids:state.polaroids.map(p=>p.slot===slot?{...p,...patch}:p)});
  }
  function putOrnament(o:Ornament){
    const list=state.ornaments;
    const exists=list.some(v=>v.id===o.id);
    if(!exists && list.length>=maxOrnaments)return toast.error('请先取下一件新增装饰');
    apply({...arrangement(state),ornaments:exists?list.map(v=>v.id===o.id?o:v):[...list,o]});
  }
  function replace(kind:Ornament['kind']){
    if(selected?.type!=='ornament')return;
    const hook=new Vector3(...selected.at);
    hook.y+=hangDistance(selected.kind,1);
    const at=branchPoint(hook,kind);
    putOrnament({id:selected.id,kind,size,at});
    select({...selected,kind,size,at});
  }
  function adjust(patch:{size?:number;hidden?:boolean}){
    if(!selected)return;
    if(photo)changePhoto(photo.slot,patch);
    if(gift)apply({...arrangement(state),gifts:patch.hidden?removeParcel(state.gifts,gift.id):state.gifts.map(g=>g===gift?{...g,...patch}:g)});
    if(selected.type==='ornament'){
      if(patch.hidden && selected.id.startsWith('new'))apply({...arrangement(state),ornaments:state.ornaments.filter(o=>o.id!==selected.id)});
      else putOrnament({id:selected.id,kind:selected.kind,at:selected.at,size,...ornament,...patch});
    }
    if(patch.hidden)select(null);
  }
  function place(item:Action,target:DropTarget|undefined){
    const parcel = item.type==='gift' || (item.type==='add' && isGift(item.kind));
    if(!target || ('pin' in target && item.type!=='photo') || ('floor' in target && !parcel)){
      toast.info(item.type==='photo' ? '请放在照片墙或树枝上' : parcel ? '请放在树枝或地毯上' : '请放在树枝上');
      return;
    }
    if(item.type==='photo'){
      if ('floor' in target) return;
      changePhoto(item.slot,{...target,mounted:'at' in target,hidden:undefined});
      select(item);
      return;
    }
    if('pin' in target)return;
    if(item.type==='gift'){
      const gifts = state.gifts.map(g=>g.id===item.id ? {...g,hook:undefined,at:undefined,floor:undefined,...target} : g);
      apply({...arrangement(state),gifts});
      select(item);
      return;
    }
    if(item.type==='add' && isGift(item.kind)){
      if(state.gifts.length>=32)return toast.error('礼物已满，请先取下一份');
      const id='new'+Date.now().toString(36);
      const newGift={id,kind:item.kind,...target,x:.5,y:.5,from:state.hostName,message:state.greeting,palette:'burgundy' as const};
      apply({...arrangement(state),gifts:[...state.gifts,newGift]});
      select({type:'gift',id});
      return;
    }
    if(!('at' in target))return;
    const {at}=target;
    if(item.type==='add'){
      if(isGift(item.kind))return;
      if(state.ornaments.filter(o=>o.id.startsWith('new')).length>=44)return toast.error('请先取下一件新增装饰');
      const entry={id:'new'+Date.now().toString(36),kind:item.kind,at,size:initialSize(item.kind)};
      putOrnament(entry);
      select({type:'ornament',...entry});
    }else{
      putOrnament({kind:item.kind,id:item.id,size:item.size,...state.ornaments.find(o=>o.id===item.id),at});
      select({...item,at});
    }
  }

  async function importPhotos(files:File[]){
    const slots=state.polaroids.filter(p=>!p.imageDataUrl);
    if(!files.length || !slots.length)return;
    setBusy(true);
    const polaroids=state.polaroids.slice();
    let count=0;
    for(const file of files){
      const p=slots[count];if(!p)break;
      try{
        const {dataUrl}=await polaroidizeImageFile(file,p.title,p.date);
        polaroids[p.slot]={...p,imageDataUrl:dataUrl,hidden:undefined,mounted:false};count++;
      }catch{toast.error('无法读取 '+file.name)}
    }
    if(count){
      apply({...arrangement(state),polaroids});select({type:'photo',slot:slots[0].slot});
      toast.success(`已挂上 ${count} 张照片`+(files.length>slots.length?'，已保留原有照片':''));
    }
    setBusy(false);
  }

  useEffect(()=>{
    const node=marker.current;
    if(!editing || paused){
      if(node && !pointer.current?.drag)node.hidden=true;
      return;
    }
    let frame=0;
    function follow(){
      if(node && selected && selected.type!=='add' && !pointer.current?.drag){
        const p=stage.current?.locate(selected);
        node.hidden=!p;
        if(p)node.style.transform=`translate3d(${p.x}px,${p.y}px,0)`;
      }
      frame=requestAnimationFrame(follow);
    }
    follow();return ()=>cancelAnimationFrame(frame);
  },[selected,paused,editing,stage]);

  useEffect(()=>{
    if(paused || busy)return;
    function down(e:PointerEvent){
      if(!(e.target instanceof HTMLCanvasElement) || e.button!==0)return;
      // A second finger must never commit the ornament under the first one.
      if(!e.isPrimary){
        if(pointer.current){
          e.stopPropagation();
          pointer.current=null;
          setDragging(null);
          if(marker.current){marker.current.hidden=true;delete marker.current.dataset.valid}
        }
        return;
      }
      const pick=stage.current?.pick(e.clientX,e.clientY);
      const action=selected?.type==='add'?selected:pick??selected;
      if(!action)return;
      e.stopPropagation();e.target.setPointerCapture(e.pointerId);
      const centre = pick && action===pick ? stage.current?.locate(pick) : undefined;
      const offsetX = centre ? centre.x-e.clientX : 0;
      const offsetY = centre ? centre.y-e.clientY : 0;
      pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,offsetX,offsetY,action,drag:false,tray:false};
      if(pick && action===pick)select(pick);
    }
    function dropAt({action,offsetX,offsetY}:Gesture,e:PointerEvent){
      const x=e.clientX+offsetX, y=e.clientY+offsetY;
      if(action.type==='add')return stage.current?.drop(x,y,action.kind,initialSize(action.kind));
      if(action.type==='photo')return stage.current?.drop(x,y,'photo',state.polaroids[action.slot].size??1);
      if(action.type==='gift'){
        const item=state.gifts.find(g=>g.id===action.id);
        return item && stage.current?.drop(x,y,item.kind,item.size??1,item.id);
      }
      const size=state.ornaments.find(o=>o.id===action.id)?.size??action.size;
      return stage.current?.drop(x,y,action.kind,size,action.id);
    }
    function move(e:PointerEvent){
      const pt=pointer.current,node=marker.current;
      if(!pt || pt.id!==e.pointerId || !node)return;
      e.stopPropagation();
      if(!pt.drag && Math.hypot(e.clientX-pt.x,e.clientY-pt.y)<5)return;
      if(!pt.drag){pt.drag=true;setDragging(pt.action)}
      const drop=dropAt(pt,e);
      node.dataset.valid=String(!!drop);
      node.hidden=false;
      node.style.transform=`translate3d(${drop?.preview.x??e.clientX}px,${drop?.preview.y??e.clientY}px,0)`;
    }
    function up(e:PointerEvent){
      const pt=pointer.current;
      if(!pt || pt.id!==e.pointerId)return;
      e.stopPropagation();pointer.current=null;
      setDragging(null);
      if(marker.current){marker.current.hidden=true;delete marker.current.dataset.valid}
      if(e.type==='pointercancel')return;
      if(!pt.drag && (pt.tray || (pt.action.type!=='add' && stage.current?.pick(pt.x,pt.y))))return;
      place(pt.action,dropAt(pt,e)?.target);
    }
    function key(e:KeyboardEvent){
      if(e.key==='Escape'){
        pointer.current=null;setDragging(null);
        if(marker.current){marker.current.hidden=true;delete marker.current.dataset.valid}
        if(selected || dragging)select(null);else done();
      }
      if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z'){e.preventDefault();step(!e.shiftKey)}
      if(e.key==='Delete' && editing)adjust({hidden:true});
    }
    const events=new AbortController(),options={capture:true,signal:events.signal};
    window.addEventListener('pointerdown',down,options);
    window.addEventListener('pointermove',move,options);
    window.addEventListener('pointerup',up,options);
    window.addEventListener('pointercancel',up,options);
    window.addEventListener('keydown',key,options);
    return ()=>events.abort();
  });

  function movePhoto(){
    if(!photo)return;
    const mounted=!photoOnTree(photo,state);
    setNear(false);
    changePhoto(photo.slot,{mounted,hidden:undefined});
    navigate(mounted?'full':'polaroid');
  }
  const canTidy = state.polaroids.some(p=>p.hidden || p.pin || photoOnTree(p,state));
  function tidyPhotos(){
    const polaroids=state.polaroids.map(p=>({...p,hidden:undefined,mounted:false,pin:undefined}));
    apply({...arrangement(state),polaroids});
    select(null);
  }
  const browsing = !editing && !wall;
  const SelectedIcon = gift ? tools[gift.kind][1] : selected?.type === 'ornament' ? tools[selected.kind][1] : null;
  const hint = replacing ? '换个挂饰，位置和大小照旧'
    : busy ? '正在冲印照片…'
    : selected?.type === 'add' ? (isGift(selected.kind) ? '点树枝或地毯放下礼物' : `点树枝挂上${label}`)
    : wall ? '点照片换图，拖一拖换位置'
    : near ? '拖动画面转树，点挂饰调整'
    : presents ? '拖到树枝或地毯上' : '把挂饰拖到树枝上';

  return <div className="arrange" data-theme-look={state.treeTheme} hidden={paused}>
    <div className="arrange-top">
      <div data-glass-host="" data-cabin-glass="bar" className="arrange-row actions" role="group" aria-label="编辑操作">
        <CabinGlass/>
        <button aria-label="撤销" disabled={busy || !undo.current.length} onClick={() => step(true)}><Undo2/>撤销</button>
        <button className="arrange-icon" aria-label="重做" disabled={busy || !redo.current.length} onClick={() => step(false)}><Redo2/></button>
        <span className="arrange-divider" aria-hidden="true"/>
        {!wall && <button aria-pressed={near} onClick={() => {
          select(null);
          setNear(!near);
          stage.current?.inspect(!near);
        }}>{near ? <><ZoomOut/>全树</> : <><ZoomIn/>近看</>}</button>}
        <button className="arrange-switch" disabled={busy} onClick={() => {
          select(null);
          setNear(false);
          navigate(wall ? 'full' : 'polaroid');
        }}>{wall ? <><TreePine/>去圣诞树</> : <><Images/>去照片墙</>}</button>
        <button className="honey" disabled={busy} onClick={done}><Check/>完成</button>
      </div>
      {!wall && <div data-glass-host="" data-cabin-glass="bar" className="arrange-row habitat">
        <CabinGlass/>
        <Segments label="树形" names={speciesNames} value={state.design.species} onChange={species => design({species})}/>
      </div>}
    </div>
    <div className="arrange-marker" ref={marker} hidden aria-hidden="true">
      {dragging && <div className="arrange-preview">
        {previewPhoto && <img src={previewPhoto.imageDataUrl||asset(`polaroids/polaroid_${previewPhoto.slot+1}.webp`)} alt=""/>}
        {previewKind && PreviewIcon && <><Keepsake kind={previewKind}/>{tools[previewKind][0]}</>}
      </div>}
    </div>
    <div data-glass-host="" data-cabin-glass="tray" className="arrange-dock" data-compact={editing && !photo && !replacing}>
      <CabinGlass surface="tray"/>
      {browsing && <div className="lookbook" role="group" aria-label="整树配色">
        {looks.map(look => <button key={look.theme} data-theme-look={look.theme}
          aria-pressed={state.treeTheme===look.theme}
          onClick={()=>{
            select(null);
            if (look.theme !== state.treeTheme) {
              apply({...arrangement(state),treeTheme:look.theme});
            }
          }}>
          <span className="look-sample" aria-hidden="true">
            <Keepsake kind="drop"/><Keepsake kind="ball"/><Keepsake kind={look.accent}/>
          </span>
          {look.name}
        </button>)}
      </div>}
      <div className="arrange-caption">
        {browsing && <Segments label="装饰类别" names={categories} value={category}
          onChange={next => {
            if (next === category) return;
            select(null);
            setCategory(next);
          }}/>}
        {editing && !replacing ? <>
          <div className="arrange-selection" role="status">
            {photo && <img draggable={false} src={photo.imageDataUrl || asset(`polaroids/polaroid_${photo.slot + 1}.webp`)} alt=""/>}
            {SelectedIcon && <SelectedIcon/>}
            <div><strong>{label}</strong><span>{gift ? '拖到树上或地面' : '拖动可移位'}</span></div>
          </div>
          <div className="arrange-size" role="group" aria-label="大小">
            <button className="arrange-icon" aria-label="缩小" disabled={size <= .6}
              onClick={() => adjust({size: Math.max(.6, Math.round(size * 10 - 2) / 10)})}><Minus/></button>
            <span>{Math.round(size * 100)}%</span>
            <button className="arrange-icon" aria-label="放大" disabled={size >= 1.6}
              onClick={() => adjust({size: Math.min(1.6, Math.round(size * 10 + 2) / 10)})}><Plus/></button>
          </div>
          <button className="arrange-icon" aria-label="取消选择" onClick={() => select(null)}><X/></button>
        </> : <>
          <p role="status">{hint}</p>
          {replacing && <button className="arrange-icon" aria-label="取消更换" onClick={() => setReplacing(false)}><X/></button>}
          {browsing && <>
            <button className="mix" aria-label="随机重排预设挂饰" title="随机重排预设挂饰" onClick={shuffle}><Shuffle/></button>
            <button className="shoot" aria-label="保存当前画面" onClick={onSavePhoto}><Camera/>拍照</button>
          </>}
          {wall && !editing && <>
            <input hidden ref={upload} type="file" accept="image/*" multiple onChange={e => {
              void importPhotos(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}/>
            {canTidy && <button className="mix" disabled={busy} onClick={tidyPhotos}>整理上墙</button>}
            {canUpload && <button disabled={busy} className="honey" onClick={() => upload.current?.click()}><ImagePlus/>选照片</button>}
          </>}
        </>}
      </div>
      {replacing || browsing ? (
        <div className="arrange-row arrange-tools" role="group" aria-label={replacing ? '更换挂饰' : presents ? '礼物' : '挂饰'}>
          {(replacing || !presents ? decorations : parcels).map((kind: Tool) => {
            const [name] = tools[kind];
            const active = replacing ? selected?.type === 'ornament' && kind === selected.kind
              : selected?.type === 'add' && selected.kind === kind;
            return <button className="tool" key={kind} data-kind={kind} aria-pressed={active}
              onPointerDown={e => {
                if (replacing || !e.isPrimary || e.button !== 0) return;
                const action = {type: 'add' as const, kind};
                e.currentTarget.setPointerCapture(e.pointerId);
                pointer.current = {id: e.pointerId, x: e.clientX, y: e.clientY, offsetX: 0, offsetY: 0, action, drag: false, tray: true};
                select(active ? null : action);
              }}
              onClick={e => {
                if (replacing && !isGift(kind)) replace(kind);
                else if (e.detail === 0) select(active ? null : {type: 'add', kind});
              }}><Keepsake kind={kind}/>{name}</button>;
          })}
          {presents && !replacing && <button className="tool write-gift" onClick={onGift}><Gift/>写祝福</button>}
        </div>
      ) : editing ? (
        <div className="arrange-row arrange-edit">
          {selected?.type === 'ornament' && <button className="honey" onClick={() => setReplacing(true)}><Ribbon/>换挂件</button>}
          {photo && <>
            <button onClick={() => onRead(photo.slot)}>看照片</button>
            <button className="honey" onClick={() => onPhoto(photo.slot)}>换照片</button>
            <button onClick={movePhoto}>{photoOnTree(photo, state) ? '挂回墙上' : '挂上树'}</button>
          </>}
          {gift && <button onClick={() => apply({...arrangement(state),
            gifts: state.gifts.map(g => g === gift ? {...g, at: undefined, floor: undefined, hook: undefined} : g)
          })} disabled={!gift.at && gift.hook === undefined}><TreePine/>放树下</button>}
          <span className="arrange-divider" aria-hidden="true"/>
          <button className="remove" onClick={() => adjust({hidden: true})}>取下</button>
        </div>
      ) : (
        <div className="arrange-row arrange-film" role="group" aria-label="照片">
          {state.polaroids.map(p => <button key={p.slot} className="mini" disabled={busy}
            aria-label={`照片 ${p.slot + 1} ${p.title}`} onClick={() => {
              if (p.hidden) changePhoto(p.slot, {hidden: undefined, mounted: false});
              else if (photoOnTree(p, state)) navigate('full');
              select({type: 'photo', slot: p.slot});
            }}>
            <img draggable={false} src={p.imageDataUrl || asset(`polaroids/polaroid_${p.slot + 1}.webp`)} alt=""/>
            {p.hidden ? <Plus/> : photoOnTree(p, state) ? <span>树</span> : null}
          </button>)}
        </div>
      )}
    </div>
  </div>;
}
