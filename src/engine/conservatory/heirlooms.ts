import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Ornament } from '@/state/cabinState';
import type { SpruceTreeRig } from './spruceTreeBuilder';

// BufferGeometryUtils warns when the same source is converted repeatedly. Keep
// conversion local to the merge and dispose only the temporary copies.
const merge=(parts:T.BufferGeometry[])=>{
  const flat=parts.map(p=>p.index?p.toNonIndexed():p);
  const merged=mergeGeometries(flat,false);
  flat.forEach((p,i)=>{p.dispose();if(p!==parts[i])parts[i].dispose();});
  return merged!;
};

function pin<G extends T.BufferGeometry>(g: G): G {
  g.dispose = () => {};
  return g;
}

let iceCache: T.BufferGeometry | null = null;
let coneCache: T.BufferGeometry | null = null;
let houseCache: { boards: T.BufferGeometry; snow: T.BufferGeometry; windows: T.BufferGeometry } | null = null;

function cutIce(){
  if (iceCache) return iceCache;
  // A six-sided jewel body keeps a readable silhouette at phone scale. The
  // extra shoulders make the ice catch a hard highlight instead of reading as
  // a flat translucent lozenge.
  const cut=new T.LatheGeometry([[.05,-27],[4.8,-23],[8.6,-12],[12.4,-2],[10.4,8],[7.1,16],[2,23]]
    .map(([x,y])=>new T.Vector2(x,y)),8);
  const points=cut.attributes.position;
  for(let i=0;i<points.count;i++){
    const a=points.getY(i)*.031,x=points.getX(i),z=points.getZ(i);
    points.setXYZ(i,x*Math.cos(a)+z*Math.sin(a),points.getY(i),z*Math.cos(a)-x*Math.sin(a));
  }
  cut.computeVertexNormals();
  const ridges:T.BufferGeometry[]=[cut];
  for(const y of [-14,-3,8]){
    const ring=new T.TorusGeometry(y<0?8.5:7.2,.42,5,18).rotateX(Math.PI/2).translate(0,y,0);
    ridges.push(ring);
  }
  iceCache = pin(merge(ridges));
  return iceCache;
}

function pineCone(){
  if (coneCache) return coneCache;
  const core=new T.SphereGeometry(1,18,16).scale(7.1,14.2,7.1);
  core.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(core.attributes.position.count*3).fill(.045),3));
  const scales:T.BufferGeometry[]=[core];
  const unitScale=new T.SphereGeometry(1,10,7);
  // Each woody scale curves around the core and flares at its lower lip.
  for(let row=0;row<10;row++){
    const t=(row+.5)/10;
    const radius=3.6+7.2*Math.sin(Math.PI*t)**.58;
    const count=Math.round(radius*.8)+2;
    for(let i=0;i<count;i++){
      const variation=Math.sin(12.7*i+4.1*row);
      const angle=row*2.4+i*2*Math.PI/count+.05*variation;
      const scale=unitScale.clone();
      const p=scale.attributes.position;
      const tones=new Float32Array(p.count*3);
      for(let k=0;k<p.count;k++){
        const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
        const width=radius*Math.PI/count*1.08;
        const lip=T.MathUtils.smoothstep(-y,-.4,.92);
        const tone=(.07+.81*lip)*(.84+.15*variation)*(.77+.23*z);
        const k3=k*3;
        tones[k3]=tone;
        tones[k3+1]=tone*(.71+.26*lip);
        tones[k3+2]=tone*(.56+.38*lip);
        p.setXYZ(k,x*width*(1-.29*y),y*(3.4+.49*variation),z*.75-y*2.12-x*x*1.02+.62*lip);
      }
      scale.setAttribute('color',new T.BufferAttribute(tones,3));
      scale.computeVertexNormals();
      scale.translate(0,13-27*t+.38*Math.sin(3*angle),radius).rotateY(angle);
      scales.push(scale);
    }
  }
  unitScale.dispose();
  coneCache = pin(merge(scales));
  return coneCache;
}

function gable(width:number,height:number,depth:number){
  const shape=new T.Shape();
  shape.moveTo(-width/2,0);shape.lineTo(width/2,0);shape.lineTo(0,height);shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:1,bevelSize:.8,bevelThickness:.8})
    .translate(0,0,-depth/2);
}

function houseGeometries() {
  if (houseCache) return houseCache;
  const boards:T.BufferGeometry[]=[new RoundedBoxGeometry(23,23,19,3,2).translate(0,-5,0),gable(25,13,18).translate(0,6,0)];
  const snow:T.BufferGeometry[]=[],windows:T.BufferGeometry[]=[];
  for(const side of [-1,1]){
    const slope=-side*Math.PI/4;
    boards.push(new RoundedBoxGeometry(23,2.1,24,2,.48).rotateZ(slope).translate(side*7.5,12.4,0));
    snow.push(new RoundedBoxGeometry(23,2.4,24.6,3,1.1).rotateZ(slope).translate(side*8.2,14.5,0));
    for(const x of [-5,5]){
      boards.push(new RoundedBoxGeometry(7.9,1.1,2.8,2,.28).translate(x,-11.7,side*10.2));
      boards.push(new T.BoxGeometry(7.6,1,1.8).translate(x,-.4,side*10));
    }
    for(const x of [-5,5])for(const y of [-9,-3]){
      windows.push(new T.BoxGeometry(5.7,4.2,1).translate(x,y,side*9.8));
      boards.push(new T.BoxGeometry(.7,4.7,.5).translate(x,y,side*10.45));
      boards.push(new T.BoxGeometry(5.9,.6,.5).translate(x,y,side*10.45));
    }
    windows.push(new T.CylinderGeometry(2.5,2.5,1.05,12).rotateX(Math.PI/2).translate(0,7,side*9.5));
    boards.push(new T.TorusGeometry(2.8,.56,8,24).translate(0,7,side*10));
    boards.push(new T.BoxGeometry(.55,5,.55).translate(0,7,side*10.2));
    boards.push(new T.BoxGeometry(5,.55,.55).translate(0,7,side*10.2));
    windows.push(new T.BoxGeometry(1.1,8,6).translate(side*11.5,-5,0));
  }
  boards.push(new T.BoxGeometry(4.2,13,4.2).translate(8,14,-5),new T.BoxGeometry(27,2,22).translate(0,-17,0));
  snow.push(new RoundedBoxGeometry(27,1.6,22,2,.75).translate(0,-15.4,0),new RoundedBoxGeometry(5.2,1.8,5.2,1,1).translate(8,20,-5));
  houseCache = {
    boards: pin(merge(boards)),
    snow: pin(merge(snow)),
    windows: pin(merge(windows)),
  };
  return houseCache;
}

export function heirlooms(group:T.Group,capacity:number){
  const ice=new T.InstancedMesh(cutIce(),new T.MeshPhysicalMaterial({
    color:0x9de4ff,metalness:.42,roughness:.105,clearcoat:1,clearcoatRoughness:.04,
    transmission:.24,ior:1.45,thickness:.08,transparent:true,opacity:.84,depthWrite:false,
    envMapIntensity:2.8,emissive:0x133354
  }),capacity);
  (ice.material as T.MeshPhysicalMaterial).userData.baseOpacity=.84;
  const cone=new T.InstancedMesh(pineCone(),new T.MeshStandardMaterial({
    color:0xb57848,vertexColors:true,roughness:.72,envMapIntensity:.54
  }),capacity);
  const { boards, snow, windows } = houseGeometries();
  const houseMaterial=new T.MeshPhysicalMaterial({
    color:0x57271b,roughness:.53,metalness:.06,clearcoat:.22,clearcoatRoughness:.26,
    envMapIntensity:1.25
  });
  houseMaterial.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 cottagePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncottagePos=position;');
    s.fragmentShader='varying vec3 cottagePos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      float grain=sin(cottagePos.x*7.4+cottagePos.z*4.1)+.45*sin(cottagePos.y*13.); 
      float siding=abs(fract(cottagePos.y/2.5)-.5);
      diffuseColor.rgb*=(.76+.105*grain)*(.42+.58*smoothstep(.01,.15,siding));
    `).replace('#include <opaque_fragment>',`
      float eave=12.-abs(cottagePos.x)-cottagePos.y;
      float shadow=.4+.6*smoothstep(0.,6.,eave+6.);
      vec2 pane=vec2(abs(cottagePos.x)-5.,cottagePos.y+6.)/vec2(4.1,6.2);
      float spill=exp(-dot(pane,pane))*smoothstep(9.,10.4,abs(cottagePos.z));
      outgoingLight=outgoingLight*shadow+vec3(.21,.052,.008)*spill;
      #include <opaque_fragment>
    `);
  };
  const house=new T.InstancedMesh(boards,houseMaterial,capacity);
  const roof=new T.InstancedMesh(snow,new T.MeshPhysicalMaterial({color:0xc1b9ad,roughness:.8,clearcoat:.1,clearcoatRoughness:.3,envMapIntensity:.5}),capacity);
  const lantern=new T.InstancedMesh(windows,new T.MeshStandardMaterial({color:0x8c3814,emissive:0xff8929,emissiveIntensity:1.36,roughness:.3}),capacity);
  const all=[ice,cone,house,roof,lantern];
  group.add(...all);
  return {all,put(kind:'ice'|'cone'|'house',matrix:T.Matrix4){
    const parts=kind==='ice'?[ice]:kind==='cone'?[cone]:[house,roof,lantern];
    for(const part of parts)part.setMatrixAt(part.count++,matrix);
  }};
}

const recipes:Ornament['kind'][][]=[
  ['ball','house','bow','drop','ball','cone','drop'],
  ['ice','drop','ice','house','ball','ice','drop'],
  ['cone','bow','ball','house','cone','ball','bow'],
  ['house','drop','bow','ice','drop','ball','house']
];

// v1. Each site has its own stable index. Reserve the pattern before hiding
// any collisions, so moving a personal ornament cannot reshuffle the rest.
export function pattern(tree:SpruceTreeRig,seed:number,random:()=>number){
  const sites:{hook:T.Vector3;kind:Ornament['kind'];size:number}[]=[];
  const recipe=recipes[seed%recipes.length];
  const phase=random()*Math.PI;
  const direction=seed%2===0?1:-1;
  for(let i=0;i<48;i++){
    const theta=phase+direction*i*2.399963+(random()-.5)*.61;
    const level=323+Math.pow((i+random())/48,.72)*743;
    const sin=Math.sin(theta),cos=Math.cos(theta);
    let best=Infinity,hook:T.Vector3|undefined;
    for(const tip of tree.tips){
      const depth=sin*tip.x+cos*tip.z;
      if(depth<28 || Math.abs(tip.y+level)>75)continue;
      const side=tip.x*cos-tip.z*sin;
      const score=side*side+(tip.y+level)**2-82*depth;
      if(score>=best || sites.some(s=>s.hook.distanceToSquared(tip)<83**2))continue;
      best=score;hook=tip;
    }
    const kind=recipe[Math.floor(random()*recipe.length)];
    const size=Math.round((1.19+.4*random())*100)/100;
    if(hook)sites.push({hook,kind,size});
  }
  return sites;
}
