import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from 'react';
import {ChevronLeft,ChevronRight,FlipHorizontal2,ImagePlus,TreePine,GalleryVerticalEnd,X} from 'lucide-react';
import type {CabinStageHandle} from './CabinStageView';
import type {RoomView} from '@/engine/LuxuryCabinStage';
import type {PhotoLayoutMode, PolaroidMemory} from '@/state/cabinState';
import './photoReader.css';

interface Props {
  readOnly?: boolean;
  stage:RefObject<CabinStageHandle|null>;
  photos:PolaroidMemory[];
  layout:PhotoLayoutMode;
  galaxy:boolean;
  slot:number|null;
  select:(slot:number|null)=>void;
  edit:(slot:number)=>void;
  update:(slot:number,patch:Partial<PolaroidMemory>)=>void;
  navigate:(view:RoomView)=>void;
}

// The transparent dialog only owns gestures, keyboard focus and accessible text.
// The picture and its reverse are the actual sheet in the WebGL scene.
export default function PhotoReader({stage,photos,layout,galaxy,slot,select,edit,update,navigate,readOnly}:Props){
  const dialog=useRef<HTMLDialogElement>(null), paper=useRef<HTMLDivElement>(null), marker=useRef<HTMLDivElement>(null);
  const [back,setBack]=useState(false);
  const gesture=useRef<{id:number;slot:number;x:number;y:number;timer:number;drag:boolean;moved:boolean}|null>(null);
  const [carrying,setCarrying]=useState(false);
  const visible=photos.filter(p=>!p.hidden);
  const current=slot===null?undefined:photos[slot];
  const mounted=(p:PolaroidMemory)=>p.mounted??layout==='tree';
  const index=visible.findIndex(p=>p.slot===slot);
  function turn(direction:number){
    if(visible.length<2)return;
    select(visible[(index+direction+visible.length)%visible.length].slot);
  }
  function flip(){
    const print=stage.current?.print();
    if(!print)return;
    print.snow.shake();print.back=!print.back;setBack(print.back);
  }
  useLayoutEffect(()=>{
    const print=stage.current?.print(), node=dialog.current,area=paper.current;
    if(!node || !area || !print || slot===null)return;
    node.showModal();
    const bounds=()=>{
      const r=area.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2,width:r.width};
    };
    setBack(false);
    print.hold(slot,bounds());
    stage.current?.facePhoto(slot);
    const observer=new ResizeObserver(()=>{if(!print.carrying)print.destination=bounds()});
    observer.observe(node);observer.observe(area);
    return ()=>{observer.disconnect();node.close();print.putDown()};
  },[slot,stage]);

  useEffect(()=>()=>{
    if(gesture.current){clearTimeout(gesture.current.timer);stage.current?.print()?.putDown()}
  },[stage]);
  useEffect(()=>{
    const api=stage.current,print=api?.print();
    if(!api||!print)return;
    function down(e:PointerEvent){
      if(gesture.current){cancel();return}
      if(!e.isPrimary||e.button!==0 || !(e.target instanceof HTMLElement))return;
      const canvas=e.target.matches('.cabin-stage canvas');
      if(canvas && slot!==null)return;
      if(!canvas && e.target!==paper.current)return;
      const hit=canvas?api!.pick(e.clientX,e.clientY):null;
      const id=canvas?(hit?.type==='photo'?hit.slot:null):slot;
      if(id===null)return;
      const x=e.clientX,y=e.clientY;
      e.target.setPointerCapture(e.pointerId);
      print!.snow.shake();
      const timer=window.setTimeout(()=>{
        const pt=gesture.current;
        if(readOnly||!pt||pt.moved)return;
        pt.drag=true;api!.beginCarry();
        print!.hold(id,{x,y,width:Math.min(82,innerWidth*.21)},true);
        setCarrying(true);
        if(!mounted(photos[id]) || slot!==null || galaxy)navigate('full');
      },430);
      gesture.current={id:e.pointerId,slot:id,x,y,timer,drag:false,moved:false};
    }
    function move(e:PointerEvent){
      const pt=gesture.current;
      if(!pt){
        if(e.target===paper.current && e.pointerType==='mouse' && !matchMedia('(prefers-reduced-motion: reduce)').matches){
          const d=print!.destination;
          print!.tiltY=(e.clientX-d.x)/d.width*.22;print!.tiltX=(d.y-e.clientY)/d.width*.16;
        }
        return;
      }
      if(pt.id!==e.pointerId)return;
      const dx=e.clientX-pt.x,dy=e.clientY-pt.y;
      if(Math.hypot(dx,dy)>7){clearTimeout(pt.timer);pt.moved=true}
      if(pt.drag){
        e.stopPropagation();
        const drop=api!.drop(e.clientX,e.clientY,'photo',photos[pt.slot].size??1);
        const d=print!.destination;
        d.x=drop?.preview.x??e.clientX;d.y=drop?.preview.y??e.clientY;
        const node=marker.current;
        if(!node)return;
        node.hidden=false;node.dataset.valid=String(!!drop);
        node.style.transform=`translate3d(${d.x}px,${d.y}px,0)`;
      }else if(slot!==null){
        print!.dx=dx*.56;print!.dy=dy*.6;
        print!.tiltY=Math.max(-.44,Math.min(.44,dx*.004));
        print!.tiltX=Math.max(-.3,Math.min(.3,-dy*.004));
      }
    }
    function cancel(){
      const pt=gesture.current;if(!pt)return;
      clearTimeout(pt.timer);gesture.current=null;print!.releasePointer();
      if(pt.drag){
        print!.putDown();setCarrying(false);select(null);
        if(marker.current)marker.current.hidden=true;
        if(!mounted(photos[pt.slot]))navigate('polaroid');
      }
    }
    function up(e:PointerEvent){
      const pt=gesture.current;if(!pt||pt.id!==e.pointerId)return;
      if(pt.drag){
        e.stopPropagation();
        const drop=pt.moved && api!.drop(e.clientX,e.clientY,'photo',photos[pt.slot].size??1);
        if(!drop){cancel();return}
        update(pt.slot,{...drop.target,mounted:'at' in drop.target,hidden:undefined});
        gesture.current=null;print!.putDown();setCarrying(false);select(null);
        if(marker.current)marker.current.hidden=true;
        return;
      }
      cancel();
      if(slot===null)return;
      const dx=e.clientX-pt.x,dy=e.clientY-pt.y;
      if(dy>58 && dy>Math.abs(dx))select(null);
      else if(Math.abs(dx)>44 && Math.abs(dx)>Math.abs(dy))turn(dx<0?1:-1);
      else if(!pt.moved)flip();
    }
    const events=new AbortController(),opts={signal:events.signal,capture:true};
    window.addEventListener('pointerdown',down,opts);window.addEventListener('pointermove',move,opts);
    window.addEventListener('pointerup',up,opts);window.addEventListener('pointercancel',cancel,opts);
    window.addEventListener('blur',cancel,opts);
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape' && gesture.current){cancel();e.preventDefault();return}
      if(slot===null||gesture.current)return;
      if(e.key==='ArrowLeft')turn(-1);
      if(e.key==='ArrowRight')turn(1);
    },opts);
    return ()=>events.abort();
  });

  const dropGuide=<><div ref={marker} className="print-drop" hidden/><p className="print-guide" role="status">{carrying?'拖到树枝上，金圈亮起时松手':''}</p></>;
  if(!current)return carrying?dropGuide:null;
  return <dialog ref={dialog} className="print-reader" aria-label="查看拍立得" data-carry={carrying}
    onCancel={e=>{e.preventDefault();select(null)}} onContextMenu={e=>e.preventDefault()}
    onPointerDown={e=>{if(e.isPrimary && e.target===dialog.current)select(null)}}>
    <div className="print-controls">
      <div className="print-heading"><span>{index+1}　/　{visible.length}</span>
        <button aria-label="放回照片" onClick={()=>select(null)}><X/></button></div>
      <div className="print-area" ref={paper} role="img" aria-live="polite" aria-label={back?current.note:current.title+' '+current.date}
        onPointerLeave={()=>{if(!gesture.current)stage.current?.print()?.releasePointer()}} />
      <div className="print-paging">
        <button aria-label="上一张拍立得" disabled={visible.length<2} onClick={()=>turn(-1)}><ChevronLeft/></button>
        <button onClick={flip}><FlipHorizontal2/>{back?'翻回正面':'翻看寄语'}</button>
        <button aria-label="下一张拍立得" disabled={visible.length<2} onClick={()=>turn(1)}><ChevronRight/></button>
      </div>
      {!readOnly && <div className="print-actions">
        <button onClick={()=>{select(null);edit(current.slot)}}><ImagePlus/>换照片 · 写寄语</button>
        <button onClick={()=>{
          const tree=!mounted(current);select(null);
          update(current.slot,{mounted:tree});navigate(tree?'full':'polaroid');
          if(tree)requestAnimationFrame(()=>stage.current?.facePhoto(current.slot));
        }}>{mounted(current)?<><GalleryVerticalEnd/>挂回墙上</>:<><TreePine/>挂上树</>}</button>
      </div>}
      <p>左右滑动换照片{!readOnly && ' · 长按拖到树上'} · 下滑放回</p>
    </div>
    {carrying && dropGuide}
  </dialog>;
}
