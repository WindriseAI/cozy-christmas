import { CanvasTexture, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry, SRGBColorSpace } from 'three';
import type { PolaroidMemory } from '@/state/cabinState';

export function handwriting(memory:PolaroidMemory){
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=930;
  const ctx=canvas.getContext('2d')!;
  // The back uses the same curled surface, seen through reversed UVs.
  ctx.translate(768,0);ctx.scale(-1,1);
  const paper=ctx.createLinearGradient(0,0,760,930);
  paper.addColorStop(0,'#f8efdb');paper.addColorStop(.62,'#fffaed');paper.addColorStop(1,'#ead7b8');
  ctx.fillStyle=paper;ctx.fillRect(0,0,768,930);
  ctx.fillStyle='#81442c';ctx.font='34px Georgia, serif';
  ctx.fillText(memory.date,68,99,400);
  ctx.textAlign='right';ctx.fillText(`Nº  0${memory.slot+1}`,700,99);
  ctx.fillStyle='#aa783f';ctx.fillRect(68,128,632,2);
  ctx.textAlign='left';ctx.fillStyle='#342a27';
  const text=memory.note.trim().replace(/\s+/g,' ');
  const font=text.length>65?40:48;
  ctx.font=`600 ${font}px STKaiti, KaiTi, 'Kaiti SC', 'Songti SC', serif`;
  const lines:string[]=[];
  let line='';
  for(const ch of text){
    if(ctx.measureText(line+ch).width>622){lines.push(line);line=''}
    line+=ch;
  }
  lines.push(line);
  const step=font*1.52;
  const start=466-(lines.length-1)*step/2;
  ctx.save();ctx.translate(72,start);ctx.rotate(-.026);
  lines.forEach((s,i)=>{
    ctx.fillText(s,0,i*step,633);
    ctx.fillStyle='#8c62312b';ctx.fillRect(0,i*step+19,622,1.5);ctx.fillStyle='#342a27';
  });ctx.restore();
  ctx.font="34px STKaiti, KaiTi, serif";ctx.textAlign='right';ctx.fillStyle='#80563b';
  ctx.fillText(memory.title,696,834,622);
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  return map;
}

// One small batch shared between all prints. A clump detaches as a unit,
// then its grains separate under slightly different initial velocities.
export class SnowRim {
  private grains=new InstancedMesh(new SphereGeometry(1,8,6),new MeshStandardMaterial({color:0xf3f8ff,emissive:0x8996a1,roughness:.89}),180);
  private pose=new Object3D();
  private time=0;
  private falling=false;
  private slot=-1;
  constructor(){this.grains.frustumCulled=false}
  shake(){this.falling=true}
  update(sheet:Object3D|undefined,slot:number,dt:number,amount:number,reduced:boolean){
    if(!sheet || !amount || reduced){this.grains.removeFromParent();this.slot=-1;return}
    const fresh=this.slot!==slot;
    if(fresh){this.slot=slot;sheet.add(this.grains);this.time=0;this.falling=false}
    if(!fresh && (!this.falling || this.time>1))return;
    this.time+=this.falling?dt:0;
    const g=this.grains,p=this.pose;
    g.count=Math.round(120*Math.min(amount,1.5));
    for(let i=0;i<g.count;i++){
      const a=Math.sin(i*41.7+slot),b=Math.cos(i*11.33),x=67*Math.sin(i*5.23+slot);
      const cluster=Math.sin(Math.floor(x/17)*9.7);
      const t=Math.max(0,this.time-.09*(1+cluster));
      const radius=(.69+.31*b+.26*cluster)*Math.max(0,1-t*t*1.7);
      p.position.set(x+t*(32*cluster+14*a),86+radius*.36+a*.44+24*b*t-332*t*t,.2+b*.4+t*(8+6*a));
      p.scale.set(radius*1.8,radius,radius*.86);p.rotation.z=a*.22+t*b*6;
      p.updateMatrix();g.setMatrixAt(i,p.matrix);
    }
    g.instanceMatrix.needsUpdate=true;
    if(this.time>1)g.removeFromParent();
  }
  dispose(){this.grains.removeFromParent();this.grains.dispose();this.grains.geometry.dispose();this.grains.material.dispose()}
}
