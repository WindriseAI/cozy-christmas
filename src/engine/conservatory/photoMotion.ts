import { MathUtils, Vector3 } from 'three';
import type { PhotoCard } from './giftsAndPolaroids';
import { metrePerUnit } from './optics';
import { SnowRim } from './printDetails';

// Screen-space destinations, with the original print still in the room's metre space.
type Destination={x:number;y:number;width:number};
const {clamp,lerp,smoothstep}=MathUtils;
export class PhotoMotion {
  slot:number|null=null;
  destination:Destination={x:0,y:0,width:0};
  readonly snow=new SnowRim();
  carrying=false;
  back=false;
  tiltX=0;
  tiltY=0;
  dx=0;
  dy=0;
  private turns=new Float32Array(6);
  private lifts=new Float32Array(6);
  private swings=new Float32Array(6);
  private target=new Vector3();
  focus=0;
  strength=0;

  get inMotion() {
    return this.swings.some(value=>value>0) ||
      this.lifts.some((value,index)=>value!==Number(index===this.slot)) ||
      (this.slot!==null && this.turns[this.slot]!==Number(this.back));
  }

  hold(slot:number,where:Destination,carrying=false){
    this.slot=slot;
    this.destination=where;
    this.carrying=carrying;
    this.back=false;
    this.releasePointer();
  }
  releasePointer(){this.dx=this.dy=this.tiltX=this.tiltY=0}
  putDown(){this.slot=null;this.carrying=false;this.releasePointer()}
  swing(slot:number){this.swings[slot]=1.25}

  update(cards:PhotoCard[],view:Vector3,distance:number,w:number,h:number,dt:number,reduced:boolean,lateral:number){
    this.strength=0;
    const units=1518/view.z/h;
    const {x,y,width}=this.destination;
    for(let i=0;i<cards.length;i++){
      const c=cards[i], sheet=c.sheet, mount=c.group;
      sheet.position.copy(mount.position);
      sheet.scale.copy(mount.scale);
      sheet.rotation.copy(mount.rotation);
      sheet.visible=mount.visible;
      const active=i===this.slot;
      if(this.swings[i]>0){
        this.swings[i]=reduced?0:Math.max(0,this.swings[i]-dt);
        const t=1.25-this.swings[i];
        const angle=.16*Math.sin(15*t)*Math.exp(-3.6*t)*smoothstep(this.swings[i],0,.25);
        // Rotate about the clip, not the centre of the photograph.
        sheet.rotateZ(angle);
        this.target.set(85*Math.sin(angle),85*(1-Math.cos(angle)),0).applyQuaternion(mount.quaternion);
        sheet.position.addScaledVector(this.target,mount.scale.x);
      }
      if(!active && this.lifts[i]===0)continue;
      const drag=active && this.carrying;
      const lift=this.lifts[i]=reduced||drag?Number(active):clamp(this.lifts[i]+dt*(active?2.25:-3.2),0,1);
      const k=smoothstep(lift,0,1);
      c.lift.value=k;
      const flip=this.turns[i]=reduced||drag?Number(active&&this.back):clamp(this.turns[i]+dt*(active&&this.back?2.6:-3.6),0,1);
      const turn=smoothstep(flip,0,1);
      if(flip>0)c.showNote();
      if(k===0)continue;
      sheet.visible=true;
      c.shade.visible=false;
      // Keep a carried print just in front of the canopy, within the tree's focus range.
      const reach=drag ? .75 : Math.min(.42,142/(width*units));
      const scale=reach*units*width/142;
      const px=x+(active?this.dx:0),py=y+(active?this.dy:0);
      this.target.set(1360+lateral*(1-reach)+(view.x-1360+(px-w/2)*units)*reach,
        -765+(765-view.y+(h/2-py)*units)*reach,distance*(1-reach));
      // Pull clear of the peg first. Cross the frame on a shallow arc.
      const z=lerp(mount.position.z,this.target.z,k+.3*k*(1-k));
      sheet.position.lerp(this.target,k);
      sheet.position.z=z;
      sheet.position.y+=Math.sin(k*Math.PI)*32;
      sheet.scale.setScalar(lerp(mount.scale.x,scale,k));
      sheet.rotation.set(lerp(mount.rotation.x,active&&!reduced?this.tiltX:0,k),
        mount.rotation.y*(1-k)+Math.PI*turn+(active&&!reduced?this.tiltY*k:0),
        lerp(mount.rotation.z,drag?-.085:-.017,k));
      if(!drag && k>this.strength){this.focus=(distance-z)*metrePerUnit;this.strength=k}
    }
  }
}
