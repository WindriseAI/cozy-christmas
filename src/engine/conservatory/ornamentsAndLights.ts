import { workshop } from './joinery';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SpruceTreeRig } from './spruceTreeBuilder';
import { silkBow } from './keepsakes';
import { maxOrnaments, type Ornament, type TreeThemeId } from '@/state/cabinState';
import { heirlooms, pattern } from './heirlooms';
import { hangDistance } from './hanging';

export interface OrnamentsAndLightsRig {
  group: THREE.Group;
  ornaments: ReturnType<typeof hangOrnaments>;
  update(time: number, galaxy: number, light: number, scale: number, width: number, yaw: number, theme:TreeThemeId, blend:number): void;
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const starCentre = 183;
const rayLength = 52;
export const starTip = starCentre - rayLength;

function northStar() {
  const star = new THREE.Group();
  star.name = 'north-star';
  star.position.y = -starCentre;
  const { place, finish } = workshop(star);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xffce79, metalness: .91, roughness: .21, envMapIntensity: 2.6
  });
  const glass = new THREE.MeshPhysicalMaterial({
    vertexColors: true, metalness: .25, roughness: .13, clearcoat: 1,
    emissive: 0xffb43d, envMapIntensity: 1.9, side: THREE.DoubleSide
  });
  const core = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: .16, metalness: .36, clearcoat: 1,
    envMapIntensity: 1.25, emissive: 0xffab44, flatShading: true
  });

  // Solder a bezel around the two folded faces and join them along the edge.
  const positions: number[] = [];
  const tints: number[] = [];
  function pane(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, tint: number) {
    positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    const color = new THREE.Color(tint);
    tints.push(...color.toArray(), ...color.toArray(), ...color.toArray());
  }
  function seam(a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    const axis = b.clone().sub(a);
    const bar = new THREE.CylinderGeometry(radius, radius, axis.length()+radius, 8);
    bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), axis.normalize()));
    const mid = a.clone().lerp(b, .5);
    place(gold, bar, mid.x, mid.y, mid.z);
  }
  const edge = Array.from({length:16}, (_, i) => {
    const angle = i * Math.PI / 8;
    const length = i%2 ? 15 : i%4 ? 32 : rayLength;
    return new THREE.Vector3(Math.cos(angle)*length*.91, Math.sin(angle)*length, 0);
  });
  for (const [i, p] of edge.entries()) {
    const q = edge[(i+1)%edge.length];
    const front = p.clone().setZ(2);
    const back = p.clone().setZ(-2);
    pane(front, back, q.clone().setZ(2), 0xb26117);
    pane(back, q.clone().setZ(-2), q.clone().setZ(2), 0xe19940);
    seam(front, back, .72);
    for (const side of [-1, 1]) {
      const a = p.clone().setZ(2*side);
      const b = q.clone().setZ(2*side);
      const centre = new THREE.Vector3(0,0,15*side);
      pane(centre, a, b, [0xffe29d,0xd78226,0xffca6a,0xfff1c2][i%4]);
      seam(a, b, .86);
      seam(centre, a, i%2 ? .44 : .67);
      const angle = Math.PI * i/8;
      place(gold, new THREE.SphereGeometry(.86,8,6), 9*Math.cos(angle),9*Math.sin(angle),side*13);
    }
  }
  const facets = new THREE.BufferGeometry();
  facets.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  facets.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  facets.computeVertexNormals();
  star.add(new THREE.Mesh(facets, glass));
  for (const side of [-1,1]) {
    place(gold,new THREE.TorusGeometry(8.6,1.1,10,40),0,0,side*12.8);
    // Tint each triangular cut separately so the lit stone retains its facets.
    const jewel = new THREE.IcosahedronGeometry(8.3, 1);
    const cuts = [0xffeba9, 0xe78222, 0xffc24e, 0xfff6d6, 0xb96112].map(hex => new THREE.Color(hex));
    const vertices = jewel.getAttribute('position').count;
    const colours = new Float32Array(vertices * 3);
    for (let i = 0; i < vertices; i += 3) {
      const colour = cuts[(i / 3) % cuts.length];
      for (let corner = 0; corner < 3; corner++) colour.toArray(colours, (i + corner) * 3);
    }
    jewel.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    place(core, jewel, 0, 0, side * 12.6);
  }
  const profile = [[6,-74],[6,-72],[4,-70],[3,-54],[5,-52],[5,-50],[2,-48]];
  place(gold,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),32),0,0,0);
  finish();
  return { star, glass, core };
}

const colors=(...hex:number[])=>hex.map(value=>new THREE.Color(value));
const palettes:Record<TreeThemeId,THREE.Color[]>={
  emerald:colors(0x980e21,0x931323,0xf1bf74),
  champagne:colors(0xce803a,0x8e2430,0xffedc7),
  frost:colors(0x4f9cce,0x244885,0xd5efff),
  rose:colors(0xd35978,0x991c56,0xffc2a2)
};

// A near point light can produce an extreme specular peak on a single
// metal facet. Roll off only the HDR tail before it feeds the bloom mip chain.
const finishHighlight=`
  float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
  float excess=max(peak-4.,0.);
  outgoingLight*=(4.+8.*excess/(8.+excess))/max(peak,4.);
  #include <opaque_fragment>`;

function softenMetal(material:THREE.MeshStandardMaterial) {
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',finishHighlight);
  };
}

const mergeOrnamentGeometries=(parts:THREE.BufferGeometry[])=>{
  const flat=parts.map(part=>part.index?part.toNonIndexed():part);
  const merged=mergeGeometries(flat,false);
  flat.forEach((part,i)=>{if(part!==parts[i])part.dispose();});
  return merged!;
};

function baubleGeometry(compact:boolean){
  const segments=compact?32:48;
  const parts:THREE.BufferGeometry[]=[];
  const profile:number[][]=[];
  for(let i=0;i<=24;i++){
    const angle=Math.PI*i/24;
    profile.push([13.2*Math.sin(angle),-13.2*Math.cos(angle)]);
  }
  parts.push(new THREE.LatheGeometry(profile.map(([radius,y])=>new THREE.Vector2(radius,y)),segments));
  // Shallow ribs keep the lacquered ball legible as the camera pulls away.
  for(const y of [-7.4,0,7.4]){
    const ring=new THREE.TorusGeometry(10.8,.34,compact?5:8,compact?24:40)
      .rotateX(Math.PI/2).translate(0,y,0);
    parts.push(ring);
  }
  parts.push(new THREE.CylinderGeometry(3.2,3.7,2.8,10).translate(0,14,0));
  return mergeOrnamentGeometries(parts);
}

function dropGeometry(compact:boolean){
  // Sample the flutes before de-indexing so their normals stay continuous.
  const profile=[[0,-22],[1.6,-21],[2.2,-19],[2,-17],[3.8,-14],[6.5,-11],[9.2,-7],
    [10.6,-3],[11,1],[10.7,5],[9.1,9],[6.8,12],[4.8,14],[4.1,16],[3.4,19],[2.5,21]];
  const body=new THREE.LatheGeometry(profile.map(([radius,y])=>new THREE.Vector2(radius,y)),compact?56:84);
  const pos=body.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
    const ridge=1+.036*Math.cos(14*Math.atan2(x,z)+y*.16);
    pos.setXYZ(i,x*ridge,y,z*ridge);
  }
  body.computeVertexNormals();
  return body;
}

// Use the original pattern index even when a neighbouring slot is rejected.
// A hidden or moved ornament still owns its slot and its share of the quota.
function presetSlots(tree:SpruceTreeRig,seed:number) {
  const slots:(ReturnType<typeof pattern>[number] & {index:number})[]=[];
  if(!seed)return slots;
  const limits:Partial<Record<Ornament['kind'],number>>={ice:8,house:7,cone:14};
  const counts=new Map<Ornament['kind'],number>();
  pattern(tree,seed,createRng(seed)).forEach((site,index)=>{
    const count=counts.get(site.kind)??0;
    if(count>=(limits[site.kind]??48))return;
    if(slots.some(slot=>slot.hook.distanceToSquared(site.hook)<94**2))return;
    slots.push({...site,index});
    counts.set(site.kind,count+1);
  });
  return slots;
}

// Shape, rib spacing and twist must follow an ID through edits and deletions.
function ornamentVariant(id:string) {
  if(/^auto\d{1,2}$/.test(id))return 200+Number(id.slice(4));
  if(/^base\d{1,2}$/.test(id))return Number(id.slice(4));
  let hash=0;
  for(const char of id)hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
  return 100+hash%44;
}

function hangOrnaments(tree:SpruceTreeRig) {
  const group=new THREE.Group();
  const crystal=dropGeometry(tree.compact);
  // Numbered pendants used different cord lengths. Expose an equivalent
  // standard-length hook to the editor, keeping the original tip for the cord.
  const hooks=tree.pendants.map(({hook,drop},i)=>{
    const nominal=hook.clone();
    nominal.y+=3-i*17%14;
    return {hook,drop,nominal};
  });
  const capacity=hooks.length+maxOrnaments+48;
  const carved=heirlooms(group,capacity);
  const jewels=new THREE.InstancedMesh(crystal,new THREE.MeshPhysicalMaterial({
    color:0xf2c56d,metalness:.92,roughness:.23,clearcoat:.6,clearcoatRoughness:.12,envMapIntensity:1.48
  }),capacity);
  const glass=new THREE.InstancedMesh(baubleGeometry(tree.compact),new THREE.MeshPhysicalMaterial({
    color:0x980e21,metalness:.48,roughness:.18,clearcoat:1,clearcoatRoughness:.07,envMapIntensity:1.55,
    ior:1.49
  }),capacity);
  for(const surface of [jewels.material,glass.material])surface.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 enamel;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nenamel=position;');
    s.fragmentShader='varying vec3 enamel;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float speck=fract(sin(dot(floor(enamel*2.6),vec3(5.81,31.14,65.1)))*8135.);
      float footprint=length(fwidth(enamel));
      speck=mix(speck,.5,smoothstep(.12,.58,footprint));
      roughnessFactor+=.032*speck+.064*smoothstep(.35,2.,footprint);
      diffuseColor.rgb*=.76+.24*smoothstep(-10.,9.,enamel.y)+.072*speck;`).replace('#include <opaque_fragment>',`
      // The reflected window is behind the tree, split by the two tall jambs.
      vec3 eye=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec2 pane=ray.xy/max(.01,-ray.z);
      float window=(1.-smoothstep(.86,1.02,abs(pane.y)))*(1.-smoothstep(1.61,1.79,abs(pane.x)));
      window*=smoothstep(.023,.061,abs(abs(pane.x)-.93))*smoothstep(.048,.086,abs(pane.y-.46));
      outgoingLight+=vec3(.036,.07,.12)*window*max(0.,-ray.z);
      // Tiny reflected filament lights contrast against the dark lower hemisphere.
      float warmKey=max(0.,dot(ray,normalize(vec3(.75,.31,.56))));
      float rimKey=max(0.,dot(ray,normalize(vec3(-.8,.55,-.15))));
      float reflection=pow(warmKey,230.)+.72*pow(rimKey,170.);
      outgoingLight*=.61+.39*smoothstep(-12.,6.,enamel.y);
      outgoingLight+=vec3(1.,.72,.33)*reflection*(1.-roughnessFactor);
      ${finishHighlight}`);
  };
  glass.name='baubles';
  const brass=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,32),new THREE.MeshStandardMaterial({
    color:0xd99b43,metalness:.92,roughness:.19,envMapIntensity:1.9
  }),capacity*2);
  const filigree=new THREE.InstancedMesh(new THREE.TorusGeometry(1,.057,tree.compact?6:10,tree.compact?32:64),new THREE.MeshStandardMaterial({color:0xf4c66d,metalness:.94,roughness:.14,envMapIntensity:2.1}),capacity*3);
  softenMetal(brass.material);
  softenMetal(filigree.material);
  const bows=new THREE.InstancedMesh(silkBow(),new THREE.MeshPhysicalMaterial({color:0x8e1528,sheen:.95,sheenRoughness:.38,sheenColor:new THREE.Color(0xe48a78),side:THREE.DoubleSide,roughness:.78,clearcoat:.25,clearcoatRoughness:.28}),capacity);
  bows.material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 ribbon;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nribbon=position;');
    s.fragmentShader='varying vec3 ribbon;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float nap=fract(52.982*fract(dot(floor(ribbon.xy*93.),vec2(.06711,.00584))));
      float velvet=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight=outgoingLight*(.72+.46*nap)+vec3(.135,.021,.008)*velvet*velvet;
      ${finishHighlight}`);
  };
  const bowSites=[0,5,8,12,16,18];
  const m=new THREE.Matrix4();
  const centres=new Map<string,{position:THREE.Vector3,kind:Ornament['kind'],hook:THREE.Vector3,size:number}>();
  const axis=new THREE.Vector3(0,1,0);
  let previousSeed=-1;
  let sites:ReturnType<typeof presetSlots>=[];
  function arrange(edits:Ornament[],seed:number){
    if(previousSeed!==seed){
      sites=presetSlots(tree,seed);
      previousSeed=seed;
    }
    const remaining=new Map(edits.map(edit=>[edit.id,edit]));
    for(const mesh of carved.all)mesh.count=0;
    centres.clear();
    let count=0,di=0,bi=0,bowCount=0,rings=0;
    function place(id:string,i:number,kind:Ornament['kind'],hook:THREE.Vector3,k:number,anchor=hook){
      const centre=hook.clone().addScaledVector(axis,-hangDistance(kind,k));
      const {x,y,z}=centre;
      centres.set(id,{position:centre,kind,hook,size:k});
      const drop=kind==='drop';
      if(kind==='bow'||(!seed && bowSites.includes(i))){
        const pos=kind==='bow'?centre:anchor.clone().addScaledVector(axis,-6*k);
        bows.setMatrixAt(bowCount++,m.makeRotationY(Math.atan2(x,z)).multiply(new THREE.Matrix4().makeRotationZ(.24*Math.cos(i))).scale(new THREE.Vector3(32+i%9,28+i%7,36).multiplyScalar(k)).setPosition(pos));
        if(kind==='bow')return;
      }
      const cap=y+hangDistance(kind,k)-18;
      brass.setMatrixAt(count*2,m.makeScale(.35,anchor.y-cap,.35).setPosition(x,(cap+anchor.y)/2,z));
      brass.setMatrixAt(count*2+1,m.makeScale(3.4*k,4*k,3.4*k).setPosition(x,cap-2*k,z));
      if(kind==='ice'||kind==='cone'||kind==='house'){
        m.makeRotationY(Math.atan2(x,z)+.18*Math.sin(i)).scale(new THREE.Vector3(k,k,k)).setPosition(centre);
        carved.put(kind,m);
        // Only the suspension ring on relief models. Pack rings independently.
        filigree.setMatrixAt(rings++,m.makeScale(2.4*k,2.4*k,2.4*k).setPosition(x,cap+k,z));
        count++;
        return;
      }
      const size=k*(.87+.21*((i*7.173)%1));
      filigree.setMatrixAt(rings++,m.makeScale(2.2*k,2.2*k,2.2*k).setPosition(x,cap+k,z));
      for(const s of [-1,1]){
        const r=size*(drop ? (s>0?5.05:4.55) : 13.16);
        filigree.setMatrixAt(rings++,m.makeRotationX(Math.PI/2).scale(new THREE.Vector3(r,r,r*.61)).setPosition(x,y+k*(drop?(s>0?13.9:-13.4):1.55*s),z));
      }
      m.makeRotationY(i*2.4).scale(new THREE.Vector3(size,k,size)).setPosition(centre);
      if(drop)jewels.setMatrixAt(di++,m);else glass.setMatrixAt(bi++,m);
      count++;
    }
    hooks.forEach(({hook,drop,nominal},i)=>{
      const id='base'+i,o=remaining.get(id);
      remaining.delete(id);
      if(o?.hidden || (seed && !o))return;
      const k=o?.size??1,kind=o?.kind??(drop?'drop':'ball');
      const point=o?.at?tree.support(o.at,kind):nominal;
      const anchor=point.distanceToSquared(nominal)<1e-12?hook:point;
      place(id,i,kind,point,k,anchor);
    });
    sites.forEach(({hook,kind,size,index})=>{
      const id='auto'+index,o=remaining.get(id);
      remaining.delete(id);
      if(o?.hidden)return;
      const point=o?.at?tree.support(o.at,o.kind):hook;
      place(id,200+index,o?.kind??kind,point,o?.size??size);
    });
    // Also keep manual edits to slots from an earlier seed or tree species.
    for(const o of remaining.values()){
      if(!o.at||o.hidden)continue;
      place(o.id,ornamentVariant(o.id),o.kind,tree.support(o.at,o.kind),o.size??1);
    }
    tree.castShadows(centres);
    jewels.count=di;glass.count=bi;brass.count=count*2;filigree.count=rings;bows.count=bowCount;
    for(const mesh of [jewels,glass,brass,filigree,bows,...carved.all]){mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null}
  }
  group.add(jewels,glass,brass,filigree,bows);
  tree.group.add(group);
  const surfaces=[jewels.material,glass.material,brass.material,filigree.material,bows.material,...carved.all.map(mesh=>mesh.material)];
  for(const material of surfaces)material.transparent=true;
  return {surfaces,centres,arrange,tint(theme:TreeThemeId,blend:number){
    const [sphere,ribbon,metal]=palettes[theme];
    glass.material.color.lerp(sphere,blend);
    bows.material.color.lerp(ribbon,blend);
    jewels.material.color.lerp(metal,blend);
  }};
}

export function buildOrnamentsAndLights(tree:SpruceTreeRig) {
  const bulbs=tree.lamps;
  const ornaments=hangOrnaments(tree);
  const cores=new THREE.InstancedMesh(new THREE.SphereGeometry(1.43,12,9).scale(1,1.45,1),
    new THREE.MeshBasicMaterial({color:0xffedc6,transparent:true}),bulbs.length);
  const mount=new THREE.Matrix4();
  bulbs.forEach((p,i)=>cores.setMatrixAt(i,mount.makeTranslation(p)));
  const wire=new THREE.InstancedMesh(new THREE.CylinderGeometry(.52,.52,1,6),new THREE.MeshStandardMaterial({color:0x876038,metalness:.82,roughness:.31,transparent:true}),4*(bulbs.length-1));
  const axis=new THREE.Vector3(0,1,0),span=new THREE.Vector3(),turn=new THREE.Quaternion();
  const prev=new THREE.Vector3(),knot=new THREE.Vector3(),gauge=new THREE.Vector3(1,1,1);
  const pending=new Set(bulbs);
  let current=bulbs[0],links=0;
  pending.delete(current);
  while(pending.size){
    let next=current,min=Infinity;
    for(const p of pending){const d=p.distanceToSquared(current);if(d<min){next=p;min=d}}
    if(min<114**2){
      prev.copy(current);
      const sag=Math.sqrt(min)*.13;
      for(let j=1;j<=4;j++){
        const t=j*.25;
        knot.lerpVectors(current,next,t);
        knot.y-=sag*4*t*(1-t);
        span.subVectors(knot,prev);gauge.y=span.length();
        turn.setFromUnitVectors(axis,span.normalize());
        mount.compose(span.lerpVectors(prev,knot,.5),turn,gauge);
        wire.setMatrixAt(links++,mount);
        prev.copy(knot);
      }
    }
    pending.delete(next);current=next;
  }
  wire.count=links;
  const sockets=new THREE.InstancedMesh(new THREE.CylinderGeometry(1.78,1.21,3.9,10),
    new THREE.MeshStandardMaterial({color:0xe6b661,metalness:.78,roughness:.26}),bulbs.length);
  softenMetal(wire.material);
  softenMetal(sockets.material);
  bulbs.forEach((p,i)=>sockets.setMatrixAt(i,mount.makeTranslation(p.x,p.y-2.68,p.z)));
  tree.group.add(cores,wire,sockets);
  const glints=new THREE.Points(new THREE.BufferGeometry().setFromPoints(bulbs),new THREE.ShaderMaterial({
    uniforms:{pixel:{value:1},power:{value:1},yaw:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float pixel,yaw;void main(){vec3 p=position;
      p.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*p.xz;
      vec4 reflected=modelMatrix*vec4(p,1.);reflected.z=-2.034-reflected.z;
      gl_Position=projectionMatrix*viewMatrix*reflected;gl_PointSize=pixel*${tree.compact?'36.':'34.'};}`,
    fragmentShader:`uniform float power;void main(){vec2 p=gl_PointCoord-.5;
      float d=dot(p,p);
      float halo=(.86*exp(-d*136.)+.17*exp(-d*21.))*(1.-smoothstep(.12,.25,d));
      gl_FragColor=vec4(1.,.54,.22,power*halo);}`
  }));
  glints.frustumCulled=false;
  glints.renderOrder=1;
  // Reflect each bulb through the floor, then intersect that sightline with
  // the actual deck. Depth testing lets the rug, tree skirt and parcels mask it.
  const floorGlow=new THREE.Points(glints.geometry,new THREE.ShaderMaterial({
    uniforms:glints.material.uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float pixel,yaw;
      varying float intensity;
      void main(){
        vec3 p=position;
        p.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*p.xz;
        vec3 reflected=(modelMatrix*vec4(p,1.)).xyz;
        reflected.y=-reflected.y;
        vec3 floorPoint=mix(cameraPosition,reflected,cameraPosition.y/(cameraPosition.y-reflected.y));
        intensity=smoothstep(.72,.93,length(floorPoint.xz))*(1.-smoothstep(2.8,4.6,floorPoint.z));
        floorPoint.y=.001;
        gl_Position=projectionMatrix*viewMatrix*vec4(floorPoint,1.);
        gl_PointSize=pixel*${tree.compact?'82.':'76.'};
      }`,
    fragmentShader:`
      uniform float power;
      varying float intensity;
      void main(){
        vec2 p=(gl_PointCoord-.5)*vec2(3.8,1.);
        float d=dot(p,p);
        float halo=(.18*exp(-d*38.)+.055*exp(-d*13.))*(1.-smoothstep(.12,.25,d));
        gl_FragColor=vec4(1.,.42,.09,intensity*power*halo);
      }`
  }));
  floorGlow.frustumCulled=false;
  const group = new THREE.Group();
  group.add(glints,floorGlow);
  const rand = createRng(712);
  const count = bulbs.length;
  const positions = new Float32Array(count * 3);
  const spiral = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i=0; i<count; i++) {
    bulbs[i].toArray(positions,i*3);
    const r = rand()**.73;
    const theta = (i%2)*Math.PI + 5.8*r + (rand()+rand()-1)*.85;
    const dx = Math.cos(theta)*r, dy = Math.sin(theta)*r;
    spiral.set([dx,dy*.5+dx*.22+(rand()-.5)*.11,rand()*80],i*3);
    seeds[i]=rand();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('spiral', new THREE.BufferAttribute(spiral,3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds,1));
  const u = { time: {value:0}, galaxy: {value:0}, radius: {value:1000}, scale: {value:1}, light: {value:1}, yaw:{value:0}, lampSet:{value:0} };
  const material = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 spiral;
      attribute float seed;
      uniform float time,galaxy,radius,scale,light,yaw,lampSet;
      varying vec3 lum;
      void main(){
        float a = smoothstep(seed*.18,.8+seed*.2,galaxy);
        float t = time*.035+.74*(1.-a);
        vec2 q=mat2(cos(t),sin(t),-sin(t),cos(t))*vec2(spiral.x,(spiral.y-.22*spiral.x)*2.);
        vec3 goal=vec3(q.x*radius,-697.+(q.y*.46+q.x*.22)*940.,spiral.z+315.);
        vec3 p=position;
        p.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*position.xz;
        p=mix(p,goal,a);
        p.y+=sin(a*3.14159)*(seed-.4)*490.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        float sparkle=${tree.compact?'0.9':'0.9+0.1*sin(time*(2.+seed*2.)+seed*521.)'};
        float size=mix(30.+seed*21.,21.+pow(seed,3.)*32.,a);
        gl_PointSize=max(2.,scale*size);
        vec3 bulb=vec3(1.,.49,.125);
        if(lampSet==1.)bulb=mix(vec3(.23,.64,1.),vec3(.95,.87,.67),step(.7,seed));
        if(lampSet==2.)bulb=seed<.36?vec3(1.,.08,.13):seed<.68?vec3(.08,.88,.64):vec3(1.,.55,.12);
        vec3 color=mix(bulb,vec3(.51,.69,.96),a*step(.64,seed));
        lum=color*light*sparkle*mix(1.73,.09+.22*seed,a);
      }`,
    fragmentShader:`varying vec3 lum;
      void main(){
        vec2 v=gl_PointCoord-.5;
        float d=dot(v,v);
        float halo=exp(-d*22.)*.083+exp(-d*132.)*.47+exp(-d*695.)*3.6;
        gl_FragColor=vec4(lum,halo*(1.-smoothstep(.12,.25,d)));
      }`
  });
  const points = new THREE.Points(geometry,material);
  points.frustumCulled=false;
  points.renderOrder=3;
  const { star, glass, core } = northStar();
  points.name='tree-lamps';
  group.add(points, star);
  return {group,ornaments,update(time:number, galaxy:number, light:number, scale:number, width:number, yaw:number, theme:TreeThemeId, blend:number) {
    ornaments.tint(theme,blend);
    u.yaw.value=yaw;
    cores.material.opacity=Math.min(1,light*1.2)*(1-THREE.MathUtils.smoothstep(galaxy,0,.36));
    cores.visible=cores.material.opacity>0;
    wire.material.opacity=cores.material.opacity;
    floorGlow.visible=sockets.visible=wire.visible=glints.visible=cores.visible;
    glints.material.uniforms.pixel.value=scale;
    glints.material.uniforms.yaw.value=yaw;
    glints.material.uniforms.power.value=cores.material.opacity*light;
    for(const material of ornaments.surfaces){
      material.opacity=(material.userData.baseOpacity??1)*(1-.34*galaxy);
    }
    u.time.value=time;
    u.galaxy.value=galaxy;
    u.light.value=light;
    u.scale.value=scale;
    u.radius.value=Math.min(1150,width*.48);
    const solid=1-.56*galaxy;
    star.rotation.y = .12 + .25 * Math.sin(yaw);
    glass.emissiveIntensity = light * .43 * solid;
    core.emissiveIntensity = light * .25 * solid;
  }};
}

