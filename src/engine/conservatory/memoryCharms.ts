import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { SharedOrnament } from '@/state/shareContract';
import { resolveMedia } from '@/lib/mediaStore';
import { workshop } from './joinery';

// Local coordinates are shared by the bezel, the enamel and its printed reverse.
function jewelOutline(video:boolean, border:number) {
  const shape=new T.Shape();
  if(!video) {
    shape.absarc(0,0,36+border,0,Math.PI*2,false);
    return shape;
  }
  const w=40+border, h=30+border;
  shape.moveTo(-34,h);
  shape.lineTo(34,h);
  shape.quadraticCurveTo(w,h,w,24);
  shape.lineTo(w,-24);
  shape.quadraticCurveTo(w,-h,34,-h);
  shape.lineTo(-34,-h);
  shape.quadraticCurveTo(-w,-h,-w,-24);
  shape.lineTo(-w,24);
  shape.quadraticCurveTo(-w,h,-34,h);
  return shape;
}

function goldEmblem(video:boolean) {
  const mark=new T.Shape();
  if(video) {
    // Shift the triangle's bounding box right to centre its visual weight.
    mark.moveTo(-12,17);
    mark.quadraticCurveTo(-12,22,-7.5,19.5);
    mark.lineTo(21,2.8);
    mark.quadraticCurveTo(25.5,0,21,-2.8);
    mark.lineTo(-7.5,-19.5);
    mark.quadraticCurveTo(-12,-22,-12,-17);
  } else {
    // One continuous outline keeps the tilted beam, stems and note heads flush.
    mark.moveTo(-12,13);
    mark.quadraticCurveTo(-12,15,-10,15.5);
    mark.lineTo(18,22);
    mark.quadraticCurveTo(21,22.5,21,19.5);
    mark.lineTo(21,-8);
    mark.bezierCurveTo(21,-17,4,-20,4,-11);
    mark.bezierCurveTo(4,-6,10,-3,15.5,-4);
    mark.lineTo(15.5,12);
    mark.lineTo(-6.5,7);
    mark.lineTo(-6.5,-14);
    mark.bezierCurveTo(-6.5,-23,-23.5,-26,-23.5,-17);
    mark.bezierCurveTo(-23.5,-12,-17.5,-9,-12,-10);
  }
  mark.closePath();
  return mark;
}

function jewelFace(video:boolean, back:boolean) {
  const face=new T.ShapeGeometry(jewelOutline(video,0),video?5:20);
  const {position,uv,normal}=face.attributes;
  const tilt=new T.Vector3();
  for(let i=0;i<position.count;i++) {
    const u=position.getX(i)/(video?80:72), v=position.getY(i)/(video?60:72);
    uv.setXY(i,.5+u,.5+v);
    // A shallow optical crown catches the room lights without subdividing the face.
    if(!back) {
      tilt.set(.46*u,.46*v,1).normalize();
      normal.setXYZ(i,tilt.x,tilt.y,tilt.z);
    }
  }
  return face;
}

function paintEnamel(ctx:CanvasRenderingContext2D, video:boolean, mark:T.Shape) {
  const {width,height}=ctx.canvas;
  ctx.translate(width/2,height/2);
  const scale=width/(video?80:72);
  ctx.scale(scale,-scale);
  const glaze=ctx.createRadialGradient(12,16,1,0,0,video?48:36);
  glaze.addColorStop(0,video?'#23856a':'#b52747');
  glaze.addColorStop(.7,video?'#075344':'#75102e');
  glaze.addColorStop(1,video?'#032820':'#360b1a');
  ctx.fillStyle=glaze;
  ctx.fillRect(-40,-36,80,72);
  const gilt=ctx.createLinearGradient(-24,28,18,-28);
  gilt.addColorStop(0,'#bd7839');
  gilt.addColorStop(.44,'#ffedac');
  gilt.addColorStop(1,'#da984d');
  if(video) {
    for(const sign of [-1,1]) {
      ctx.fillStyle='#032d28';
      ctx.fillRect(sign*33.5-6.5,-30,13,60);
      ctx.fillStyle=gilt;
      ctx.fillRect(sign*27-.45,-30,.9,60);
      for(let i=-2;i<=2;i++) {
        ctx.beginPath();
        ctx.roundRect(sign*33.5-3.3,i*10.5-2.6,6.6,5.2,1);
        ctx.fill();
      }
    }
  } else {
    for(let i=0;i<6;i++) {
      ctx.beginPath();
      ctx.arc(0,0,26+i*1.55,0,2*Math.PI);
      ctx.strokeStyle=i===5?gilt:'rgba(255,186,131,.34)';
      ctx.lineWidth=i===5 ? .65 : .32;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0,0,2.1,0,2*Math.PI);
    ctx.fillStyle='#39081a';
    ctx.fill();
    ctx.strokeStyle=gilt;
    ctx.stroke();
  }
  // Fired gold stars and the contact shadow stay in the existing mipmapped print.
  ctx.fillStyle=gilt;
  const stars=video?[[-19,18],[19,-18]]:[[-20,7],[8,-21]];
  for(const [x,y] of stars) {
    ctx.beginPath();
    ctx.moveTo(x,y+4.2);
    ctx.quadraticCurveTo(x+.45,y+.55,x+3,y);
    ctx.quadraticCurveTo(x+.45,y-.55,x,y-4.2);
    ctx.quadraticCurveTo(x-.45,y-.55,x-3,y);
    ctx.quadraticCurveTo(x-.45,y+.55,x,y+4.2);
    ctx.fill();
  }
  ctx.beginPath();
  for(const point of mark.getPoints(6))ctx.lineTo(point.x-.6,point.y-1.2);
  ctx.fillStyle='rgba(28,6,4,.65)';
  ctx.shadowColor='#210b06';
  ctx.shadowBlur=9;
  ctx.fill();
}

// Front and reverse are separate prints. The pivot stays on the twig even when
// the owner changes the size, tilt or orientation of the miniature.
export function memoryCharm(item:SharedOrnament, invalidate:()=>void) {
  const group=new T.Group(), frame=new T.Group();
  const crystal=item.kind==='crystal-photo', star=item.kind==='engraved-star';
  const photo=crystal || item.kind==='photo-memory';
  const video=item.kind==='video-memory';
  const emblem=video || item.kind==='audio-memory' ? goldEmblem(video) : null;
  const metal=new T.MeshStandardMaterial({color:0xffc272,metalness:.77,roughness:.26,envMapIntensity:1.8});
  if(emblem) {
    metal.color.setHex(0xffd78b);
    metal.emissive.setHex(0x976123);
    metal.roughness=.22;
  }
  const radius=star?52:44;
  const top=photo&&!crystal?56:radius;
  const size=item.transform.scale??1;
  const [rx,ry,rz]=item.transform.rotation??[0,0,0];
  const mount=new T.Group();
  // The branch gets wider below each tip. A bent brass hanger brings the
  // print forward while the saved pivot stays on the original twig.
  const reach = 69 * size;
  mount.position.set(0,-21,reach);
  mount.rotation.set(rx,ry,rz);
  mount.scale.setScalar(size);
  group.add(mount);
  mount.add(frame);
  frame.position.y=-top;
  const rig=workshop(group);
  const hook = new T.CatmullRomCurve3([
    new T.Vector3(0,0,0),new T.Vector3(0,4,reach*.61),
    new T.Vector3(0,0,reach),new T.Vector3(0,-20,reach)
  ]);
  // Spend the extra facets on the visible jump ring rather than the wire behind it.
  const wireSides=emblem?6:8;
  rig.place(metal,new T.TubeGeometry(hook,18,1.1,wireSides),0,0,0);
  rig.place(metal,new T.TorusGeometry(3.2,.87,wireSides,emblem?14:20),0,-20,reach,emblem?Math.PI/2:0);
  rig.finish();
  const trim=workshop(frame);
  if(emblem) {
    const loop=video?5.3:3.7;
    trim.place(metal,new T.TorusGeometry(loop,1.3,6,16),0,45-loop,0);
    trim.place(metal,new T.CylinderGeometry(3.4,6,5.6,12),0,video?32:35,0);
    const bezel=new T.ExtrudeGeometry(jewelOutline(video,2),{
      depth:7,bevelThickness:1.6,bevelSize:2,bevelSegments:2,curveSegments:video?5:20
    });
    trim.place(metal,bezel,0,-3,-3.5);
    const relief=new T.ExtrudeGeometry(emblem,{
      depth:1.35,bevelThickness:.7,bevelSize:.85,bevelSegments:1,curveSegments:5
    });
    trim.place(metal,relief,0,-3,5.55);
  } else {
    trim.place(metal,new T.CylinderGeometry(5,7,6,12),0,top-2,0);
    const enamel=new T.MeshPhysicalMaterial({
      color:star?0xf2ae45:photo?0xffedd3:0x92213e,
      roughness:photo?.51:.24,metalness:star?.72:.12,clearcoat:photo?.18:.83,envMapIntensity:1.5
    });
    if(star){
      const shape=new T.Shape();
      for(let i=0;i<10;i++){
        const angle=i*Math.PI/5,r=i%2?26:50;
        if(!i)shape.moveTo(0,r);
        else shape.lineTo(Math.sin(angle)*r,Math.cos(angle)*r);
      }
      shape.closePath();
      const solid=new T.ExtrudeGeometry(shape,{depth:9,bevelSegments:3,bevelSize:2,bevelThickness:2});
      frame.add(new T.Mesh(solid.translate(0,0,-4.5),enamel));
    }else if(!crystal && photo){
      frame.add(new T.Mesh(new RoundedBoxGeometry(92,112,4,2,1.5),enamel));
      trim.board(metal,18,12,7,0,52,0);
    }else{
      const medal=new T.CylinderGeometry(42,42,crystal?4:12,40).rotateX(Math.PI/2);
      frame.add(new T.Mesh(medal,enamel));
      trim.place(metal,new T.TorusGeometry(42,2,8,48),0,0,0);
      if(crystal){
        const globe=new T.Mesh(new T.SphereGeometry(45,32,20),new T.MeshPhysicalMaterial({
          transparent:true,opacity:.19,depthWrite:false,roughness:.085,metalness:.22,
          color:0xb7e4ff,envMapIntensity:2.6,clearcoat:1,clearcoatRoughness:.1
        }));
        globe.renderOrder=3;
        frame.add(globe);
        trim.place(metal,new T.TorusGeometry(44,.67,6,40).rotateY(1.22),0,0,0);
      }
    }
  }
  trim.finish();

  const maps:T.CanvasTexture[]=[];
  let disposed=false;
  let ready=Promise.resolve();
  for(const back of [false,true]){
    const canvas=document.createElement('canvas');
    const rect=photo&&!crystal;
    canvas.width=512;
    canvas.height=rect?628:video?384:512;
    const ctx=canvas.getContext('2d')!;
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    maps.push(texture);
    const paper=emblem?jewelFace(video,back):rect?new T.PlaneGeometry(88,108):new T.CircleGeometry(star?22:40,48);
    const side=new T.Mesh(paper,new T.MeshPhysicalMaterial({map:texture,roughness:back?.72:.26,
      clearcoat:back?.05:.36,clearcoatRoughness:.13,emissiveMap:texture,emissive:0xa48b78}));
    side.position.z=(back?-1:1)*(emblem?5.35:star?6.7:photo?2.15:6.15);
    if(emblem)side.position.y=-3;
    if(back)side.rotation.y=Math.PI;
    frame.add(side);
    if(emblem && !back) {
      side.material.clearcoat=1;
      side.material.clearcoatRoughness=.09;
      side.material.roughness=.21;
      side.material.emissive.setHex(0x999999);
      paintEnamel(ctx,video,emblem);
      continue;
    }
    const ground=ctx.createLinearGradient(0,0,420,canvas.height);
    const ink=back||rect||star?'#532c1b':'#ffe0a0';
    const cotton=back||rect;
    ground.addColorStop(0,cotton?'#fffdf6':star?'#ffeca8':'#772338');
    ground.addColorStop(1,cotton?'#efd7b6':star?'#e79c40':'#401122');
    ctx.fillStyle=ground;
    ctx.fillRect(0,0,512,canvas.height);
    ctx.fillStyle=ink;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    if(back){
      const words=Array.from(item.note||item.title||'圣诞快乐');
      ctx.font='34px serif';
      for(let i=0;i<6;i++)ctx.fillText(words.slice(i*10,i*10+10).join(''),256,canvas.height/2-125+i*48,360);
      ctx.font='26px serif';
      ctx.fillText(item.caption||'',256,canvas.height/2+166,276);
    }else if(photo && item.media){
      if(rect){
        ctx.font='32px serif';
        ctx.fillText(item.title||'',256,555,432);
      }
      const image=new Image();
      ready=resolveMedia(item.media).then(async url=>{
        image.src=url;
        await image.decode();
        if(disposed)return;
        const w=Math.min(image.naturalWidth,image.naturalHeight);
        const side=rect?470:512, margin=rect?21:0;
        ctx.drawImage(image,(image.naturalWidth-w)/2,(image.naturalHeight-w)/2,w,w,margin,margin,side,side);
        texture.needsUpdate=true;
        invalidate();
      });
    }else if(star){
      const letters=Array.from(item.title||'愿');
      ctx.font='bold 115px serif';
      ctx.fillText(letters.slice(0,4).join(''),256,letters.length>4?194:256,402);
      ctx.fillText(letters.slice(4).join(''),256,320,360);
    }else{
      ctx.beginPath();
      ctx.moveTo(196,136);
      ctx.lineTo(384,256);
      ctx.lineTo(196,376);
      ctx.fill();
    }
  }
  const target=new T.Mesh(new T.BoxGeometry(96,top*2,crystal?72:16),new T.MeshBasicMaterial({visible:false}));
  target.userData={type:'memory',id:item.id,label:item.title||'打开回忆'};
  frame.add(target);
  return {group,target,item,ready,showReverse(){frame.rotation.y=Math.PI},dispose(){
    disposed=true;
    group.removeFromParent();
    maps.forEach(m=>m.dispose());
    group.traverse(obj=>{
      if(obj instanceof T.Mesh){obj.geometry.dispose();obj.material.dispose()}
    });
  }};
}
