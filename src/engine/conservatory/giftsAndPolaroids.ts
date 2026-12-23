import * as THREE from 'three';
import type { GiftItem, PolaroidMemory } from '@/state/cabinState';
import { keepsake } from './keepsakes';
import { asset } from '@/lib/cabinAssets';
import { floor, lensDistance, pegWall, wallAngle } from './optics';
import { hangDistance, pendantScale } from './hanging';
import { handwriting } from './printDetails';

export interface PhotoCard {
  group: THREE.Group;
  sheet: THREE.Group;
  shade: THREE.Mesh;
  lift: {value:number};
  setHook(next:THREE.Vector3):void;
  showNote():void;
  disposeNote():void;
  target: THREE.Mesh;
  map: THREE.CanvasTexture;
  update(width: number, hang: number, galaxy: number, yaw: number, time: number, inset: number, scale: number): void;
}

export interface Present {
  group: THREE.Group;
  target: THREE.Mesh;
  shade?: THREE.Mesh;
  floorSlot?: (width: number, withFox: boolean) => { x: number; z: number; radius: number; scale: number };
  update(width: number, galaxy: number, light: number, time:number, yaw:number, withFox?:boolean): void;
}

const wall = [[-500,435],[-309,458],[-495,641],[-311,649],[-502,843],[-304,829]];
const stagger=[11,22,-11,0,-14];

function plane(map: THREE.Texture, w:number, h:number, order:number, color=0xffffff) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({
    map, color, transparent:true, depthWrite:false
  }));
  m.renderOrder=order;
  return m;
}

function photoPrint(mem:PolaroidMemory, large:boolean) {
  const canvas=document.createElement('canvas');
  canvas.width=large?1024:512;
  canvas.height=large?1240:620;
  const ctx=canvas.getContext('2d')!;
  if(large)ctx.scale(2,2);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  const image=new Image();
  image.onload=()=>{
    ctx.fillStyle='#f6eddd';
    ctx.fillRect(0,0,512,620);
    if (mem.imageDataUrl && Math.abs(image.width/image.height-1080/1320)<.002) {
      ctx.drawImage(image,0,0,image.width,image.height*.81,0,0,512,491);
    } else {
      const side=Math.min(image.width,image.height);
      ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,30,30,452,452);
    }
    ctx.textAlign='center';
    ctx.fillStyle='#32261d';
    ctx.font='600 36px "Microsoft YaHei",serif';
    ctx.fillText(mem.title,256,547,452);
    ctx.fillStyle='#77573b';
    ctx.font='23px Georgia,serif';
    ctx.fillText(mem.date,256,590,452);
    texture.needsUpdate=true;
  };
  image.src=mem.imageDataUrl || asset(`polaroids/polaroid_${mem.slot+1}.webp`);
  return texture;
}

export function photoCard(mem: PolaroidMemory, shadow: THREE.Texture, hook:THREE.Vector3, large=false):PhotoCard {
  const group=new THREE.Group();
  const sheet=new THREE.Group();
  const map=photoPrint(mem,large);
  const paper=new THREE.PlaneGeometry(142,172,18,14);
  const backing=new THREE.BoxGeometry(142,172,1.1,18,14,1).translate(0,0,-.72);
  // Bend the substrate and emulsion together, including the lower paper edge.
  for(const sheet of [paper,backing]){
    const v=sheet.attributes.position;
    for(let i=0;i<v.count;i++){
      const x=v.getX(i)/71,y=v.getY(i)/86;
      v.setZ(i,v.getZ(i)+(1-y)*(1.35*x*x+.59*x*Math.sin(mem.slot*2.3)));
    }
    sheet.computeVertexNormals();
  }
  const card=new THREE.Mesh(paper,new THREE.MeshStandardMaterial({map,roughness:.74,envMapIntensity:.53}));
  card.renderOrder=8;
  const wallMix={value:0},lift={value:0};
  card.material.onBeforeCompile=s=>{
    s.uniforms.wallMix=wallMix;
    s.uniforms.lift=lift;
    s.fragmentShader='uniform float wallMix,lift;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float pin=length((vMapUv-vec2(.5,.989))*vec2(.96,1.));
      float edge=mix(smoothstep(.003,.105,pin),1.,lift);
      float fibre=fract(52.982*fract(dot(floor(vMapUv*670.),vec2(.06711,.00584))));
      float border=1.-smoothstep(.035,.065,min(vMapUv.x,1.-vMapUv.x));
      float rake=.82+.25*vMapUv.y+.18*vMapUv.x+.11*(fibre-.5);
      outgoingLight*=1.52*rake*(.39+.61*edge)*(1.-.05*border);
      // Lift the midtones of a print under the picture light without clipping the paper.
      outgoingLight+=wallMix*diffuseColor.rgb*vec3(.24,.225,.205)*edge/(1.+outgoingLight*2.);
      // One point light stands in for the whole string. Roll off its near-field
      // peak on matte paper before applying the print's ink density.
      vec3 ink=diffuseColor.rgb;
      vec3 printExposure=outgoingLight/max(ink,vec3(.008));
      vec3 excess=max(printExposure-.46,vec3(0.));
      vec3 paperLight=min(printExposure,.46)+.21*excess/(.21+excess);
      paperLight=mix(paperLight,vec3(.70,.66,.61),lift*.64);
      outgoingLight=mix(ink*paperLight,outgoingLight,wallMix*(1.-lift));
      #include <opaque_fragment>`);
  };
  const shade=plane(shadow,304,326,7);
  shade.position.set(-8,-12,-6);
  const contact=new THREE.Mesh(backing,new THREE.MeshStandardMaterial({color:0xbfa789,roughness:.83}));
  const clip=new THREE.Mesh(new THREE.BoxGeometry(10,28,5),new THREE.MeshStandardMaterial({
    color:0x926231,metalness:.16,roughness:.63,transparent:true
  }));
  clip.position.set(0,85,4);
  clip.renderOrder=9;
  const spring=new THREE.Mesh(new THREE.TorusGeometry(4,.87,8,24),new THREE.MeshStandardMaterial({color:0x977448,metalness:.83}));
  spring.position.set(0,86,7);
  spring.renderOrder=10;
  group.add(spring);
  const thread=new THREE.Mesh(new THREE.CylinderGeometry(.56,.56,1,6),new THREE.MeshStandardMaterial({
    color:0xb6925b,metalness:.38,roughness:.57
  }));
  const direction=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  group.add(shade,clip,thread);
  sheet.add(card,contact);
  let message:THREE.CanvasTexture|undefined;
  function showNote(){
    if(message)return;
    message=handwriting(mem);
    const back=new THREE.Mesh(paper.clone().translate(0,0,-1.34),new THREE.MeshBasicMaterial({map:message,side:THREE.BackSide}));
    sheet.add(back);
  }
  card.userData={type:'polaroid',id:`p${mem.slot}`,slot:mem.slot,label:mem.title};

  const col=mem.slot%2, row=Math.floor(mem.slot/2);
  const [wallX,wallY]=mem.pin ?? wall[mem.slot];
  const nail=pegWall(wallX,-wallY,15);
  return {group,sheet,shade,lift,showNote,setHook(next){hook=next},disposeNote:()=>message?.dispose(),target:card,map,
    update(width:number, hang:number, galaxy:number, yaw:number, time:number, inset:number, scale:number) {
    const {x,z}=hook;
    const y=hangDistance('photo',mem.size??1)-hook.y;
    if(mem.mounted!==undefined) hang=Number(mem.mounted);
    const narrow=width<1480;
    const side=col*2-1;
    // The upper prints hang nearest the lens. Cords run behind those prints
    // from the lower pegs to the beam, even at the limit of the camera push.
    const depth=628-row*112+side*18+Math.sin(time*.57+mem.slot)*4;
    const projection=1-depth/lensDistance;
    const arc=row===1 ? 1 : row===0 ? .78 : narrow ? .88 : .43;
    const reach=narrow ? width*.324 : Math.min(width*.35,664);
    const flyX=1360+side*reach*arc*projection;
    const flyY=765+(350+row*324+side*(narrow ? 16 : 38)-765)*projection;
    const rx=x*Math.cos(yaw)+z*Math.sin(yaw);
    const rz=z*Math.cos(yaw)-x*Math.sin(yaw);
    const tx=THREE.MathUtils.lerp(nail.x,1360+rx*scale,hang);
    const ty=THREE.MathUtils.lerp(-nail.y,y+(1260-y)*inset,hang);
    const attached=hang*(1-galaxy);
    group.position.set(THREE.MathUtils.lerp(tx,flyX,galaxy),-THREE.MathUtils.lerp(ty,flyY,galaxy),THREE.MathUtils.lerp(THREE.MathUtils.lerp(nail.z,rz*scale,hang),depth,galaxy));
    const mounted=(1-hang)*(1-galaxy);
    wallMix.value=mounted;
    const mountedSize=THREE.MathUtils.lerp(.97,.56,hang);
    const orbitSize=projection*(narrow ? Math.min(.84,width/842) : .74+row*.024);
    group.scale.setScalar(THREE.MathUtils.lerp(mountedSize*(mem.size??1),orbitSize,galaxy));
    group.rotation.y=wallAngle*mounted+Math.atan2(rx,rz)*attached+galaxy*(-side*.17+.034*Math.cos(time*.75+row));
    group.rotation.x=-.045*galaxy*Math.cos(mem.slot+time*.63);
    shade.visible=mounted+attached>0;
    shade.material.opacity=mounted+.42*attached;
    group.visible=!mem.hidden && Math.cos(group.rotation.y)>0;
    group.rotation.z=mem.tilt*.046+Math.sin(time*.65+row)*.009*(1-mounted);
    thread.visible=(attached>.99 || galaxy>.7) && group.visible;
    if(thread.visible) {
      if(galaxy>.7){
        const beam=THREE.MathUtils.clamp(flyX-1360,-713,693);
        direction.set(1360+beam,252-Math.abs(beam)*.559,187);
      }else{
        direction.set(1360+(hook.x*Math.cos(yaw)+hook.z*Math.sin(yaw))*scale,
          hook.y*(1-inset)-1260*inset,(hook.z*Math.cos(yaw)-hook.x*Math.sin(yaw))*scale);
      }
      group.parent!.localToWorld(direction);
      group.worldToLocal(direction).sub(clip.position);
      thread.position.copy(clip.position).addScaledVector(direction,.5);
      thread.scale.y=direction.length();
      thread.quaternion.setFromUnitVectors(up,direction.normalize());
    }
    card.material.color.copy(warmPaper).lerp(white,.73-.12*attached+galaxy*(.09+.12*side));
  }};
}

const white=new THREE.Color(0xffffff);
const warmPaper=new THREE.Color(0xc4ad95);

export function giftFootprint(kind: GiftItem['kind'], index: number, size: number, width: number) {
  const fit = Math.min(1, width / 970);
  const globe = kind === 'snowglobe', bell = kind === 'bell';
  const scale = (globe ? 48 : bell ? 49 : [53,41,51,40,38][index%5]) * size * fit;
  const height = (globe ? 1.08 : bell ? .67 : .785 * [1.03,1.22,.92,1,.78][index%5]) * scale;
  return { fit, scale, height, radius: scale * (globe ? 1.08 : bell ? .85 : 1.25) };
}

export function present(item:GiftItem,i:number,shadow:THREE.Texture,hook:THREE.Vector3|undefined,compact:boolean):Present {
  const {group:model,snow}=keepsake(item.kind,item.palette,compact);
  const group=new THREE.Group();
  const globe=item.kind==='snowglobe', bell=item.kind==='bell';
  const size=pendantScale[item.kind]*(item.size??1);
  const target=new THREE.Mesh(new THREE.BoxGeometry(1.96,2.04,1.75),new THREE.MeshBasicMaterial({visible:false}));
  target.userData={type:'gift',id:item.id,label:`${item.from}的${globe?'雪花球':bell?'金铃':'礼盒'}`};
  model.add(target);
  group.add(model);
  const row=Math.floor(i/5);
  const offset=i%5-2;
  const shade=hook?undefined:plane(shadow,3.92,3.86,5);
  const angle=hook?Math.atan2(hook.x,hook.z):[.34,-.18,-.48,.28,-.31][i%5];
  if(hook) {
    group.position.copy(hook);
    group.rotation.y=angle;
    model.position.y=-hangDistance(item.kind,item.size??1);
    model.scale.setScalar(size);
    const thread=new THREE.Mesh(new THREE.CylinderGeometry(.56,.48,18,8),new THREE.MeshStandardMaterial({color:0xb58a4d,metalness:.54}));
    thread.position.y=-9;
    group.add(thread);
  } else {
    model.rotation.y=angle;
    if(shade)shade.rotation.x=-Math.PI/2;
  }
  const surfaces=new Map<THREE.MeshStandardMaterial,THREE.Color>();
  group.traverse(obj=>{
    if(obj instanceof THREE.Mesh && obj!==target) surfaces.set(obj.material,obj.material.color.clone());
  });
  let exposure=-1,lastTime=-1;
  // The room editor and the renderer must agree on the occupied floor area.
  function floorSlot(width: number, withFox: boolean) {
    const footprint = giftFootprint(item.kind, i, item.size ?? 1, width);
    const { fit } = footprint;
    if (item.floor) return { ...footprint, x: item.floor[0]*fit, z: item.floor[1] };
    const centre = withFox ? -Math.min(44, Math.max(0, (1190-width)*.12))*fit : 0;
    const x = offset * 117 * fit + centre;
    const front = THREE.MathUtils.lerp(139,236,THREE.MathUtils.smoothstep(width,880,1670));
    const z = front + (stagger[i%5] - 10*offset**2 + (globe?23:0) + (row%2 ? 1 : -1)*Math.ceil(row/2)*124)*fit;
    return { ...footprint, x, z };
  }
  return {group,shade,target,floorSlot:shade ? floorSlot : undefined,update(width,galaxy,light,time,yaw,withFox) {
    if(shade) {
      const slot = floorSlot(width, !!withFox);
      const { scale, z } = slot;
      const x = 1360 + slot.x;
      const y=floor+11;
      group.scale.set(scale,scale*(globe||bell?1:[1.03,1.22,.92,1,.78][i%5]),scale);
      group.position.set(x,y+slot.height,z);
      shade.visible=true;
      shade.position.set(x-5,y+.94,z-4);
      shade.scale.setScalar(scale*(globe?1.01:1.13));
      shade.material.opacity=1;
    }
    if(snow && time!==lastTime) { snow(time);lastTime=time; }
    const next=(.48+.36*light)*(1-.44*galaxy);
    if(next===exposure)return;
    exposure=next;
    for (const [material,base] of surfaces) material.color.copy(base).multiplyScalar(exposure);
  }};
}
