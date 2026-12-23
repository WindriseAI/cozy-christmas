import * as T from 'three';
import { silkBow } from './keepsakes';
import { workshop } from './joinery';
import { snowFox } from './snowFox';
import { floor } from './optics';
import { holidayRoom } from './holidayRooms';
import type { ChristmasShareState } from '@/state/shareContract';

type Style = ChristmasShareState['style'];

export function foxPosition(width:number) {
  return { x: Math.min(359,width*.347), z: 254, size: Math.min(1,width/1040) };
}

function crescent(parent:T.Group) {
  const {place,finish}=workshop(parent);
  const enamel=new T.MeshPhysicalMaterial({
    color:0x526798,emissive:0x172b5e,metalness:.34,roughness:.21,clearcoat:1
  });
  const gold=new T.MeshStandardMaterial({color:0xffdb88,metalness:.56,roughness:.28,emissive:0xaa6425});
  const pearl=new T.MeshBasicMaterial({color:0xfff2c5});
  const shape=new T.Shape();
  shape.moveTo(22,41);
  shape.bezierCurveTo(-60,72,-66,-68,22,-41);
  shape.bezierCurveTo(-20,-32,-20,32,22,41);
  shape.closePath();
  place(enamel,new T.ExtrudeGeometry(shape,{depth:8,bevelThickness:3,bevelSize:2,bevelSegments:5,curveSegments:36}),0,0,-4);
  const edge=shape.getSpacedPoints(96).slice(0,-1);
  for (const z of [-6,6]) {
    const wire=new T.CatmullRomCurve3(edge.map(p=>new T.Vector3(p.x,p.y,z)),true);
    place(gold,new T.TubeGeometry(wire,128,1.9,8,true),0,0,0);
    for(let i=-3;i<=3;i++) {
      place(pearl,new T.OctahedronGeometry(i===0?4:2.1,1),-23+i*i*1.4,i*10,z*1.25);
    }
  }
  place(gold,new T.CylinderGeometry(.7,.7,28,8),17,26,0);
  for(const direction of [0,Math.PI/2]) {
    place(gold,new T.OctahedronGeometry(1).scale(4,15,4),17,0,0,0,direction);
  }
  place(pearl,new T.OctahedronGeometry(5,1),17,0,0);
  finish();
}

export function applySeasonStyle(tree:T.Group, room:T.Group, style:Style) {
  const decor = new T.Group();
  const star = room.getObjectByName('north-star');
  const interior = new T.Group();
  const topperMaterials:T.Material[]=[];
  const lamps = room.getObjectByName('tree-lamps') as T.Points<T.BufferGeometry,T.ShaderMaterial>;
  const baubles = tree.getObjectByName('baubles') as T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial>;
  const ball = baubles.material;
  const original = {metalness:ball.metalness, roughness:ball.roughness, clearcoat:ball.clearcoat};
  if (style?.finish==='satin') Object.assign(ball,{metalness:.08,roughness:.65,clearcoat:.09});
  if (style?.finish==='brass') Object.assign(ball,{metalness:.88,roughness:.28,clearcoat:.4});
  lamps.material.uniforms.lampSet.value = style?.bulbs==='ice'?1:style?.bulbs==='candy'?2:0;
  if (style?.topper==='moon' || style?.topper==='bow') {
    if (star) star.visible=false;
    decor.position.set(0,-185,8);
    if (style.topper==='moon') {
      crescent(decor);
      decor.rotation.z=-.22;
    } else {
      const ribbon=new T.MeshPhysicalMaterial({
        color:0xbc1035,emissive:0x500615,roughness:.61,sheen:.85,side:T.DoubleSide
      });
      decor.add(new T.Mesh(silkBow(),ribbon));
      decor.scale.setScalar(119);
      decor.rotation.z=.09;
    }
    decor.traverse(child=>{
      if (child instanceof T.Mesh) {
        child.material.transparent=true;
        topperMaterials.push(child.material);
      }
    });
  }
  if(style?.room) {
    holidayRoom(interior,style.room,(style.plan?.view ?? 'woodland') === 'woodland');
    room.parent?.add(interior);
  }
  const friend=new T.Group();
  const head = style?.plan?.fox!==false ? snowFox(friend) : undefined;
  if (head) {
    const shadow=new T.Mesh(new T.PlaneGeometry(215,161),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 coord;
        void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 coord;
        void main(){gl_FragColor=vec4(.026,.012,.01,.74*(1.-smoothstep(.12,1.,length(coord))));}`
    }));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.set(10,1.5,5);
    friend.add(shadow);
    room.parent?.add(friend);
  }
  tree.add(decor);
  let lastCount=-1;
  let alertTime=0;
  function update(width:number, galaxy:number, time:number, count:number, hearth:boolean, reduced:boolean) {
    const opacity=1-T.MathUtils.smoothstep(galaxy,0,.65);
    decor.visible=opacity>0;
    for(const material of topperMaterials) material.opacity=opacity;
    if (!head) return;
    // Leave a separate lane outside the low branches and the front parcels.
    const fox=foxPosition(width);
    friend.scale.setScalar(fox.size);
    friend.position.set(1360+fox.x,floor,fox.z);
    if (lastCount!==count) {
      lastCount=count;
      alertTime=time;
    }
    const attention=reduced ? 0 : Math.sin(Math.min(1,(time-alertTime)/1.45)*Math.PI);
    head.rotation.x=-.06-.4*attention;
    head.rotation.y=hearth ? .68 : -.17*attention;
    head.rotation.z=.085+.125*attention;
  }
  function dispose() {
    if(star)star.visible=true;
    lamps.material.uniforms.lampSet.value=0;
    Object.assign(ball,original);
    for(const group of [decor,interior,friend]){
      group.removeFromParent();
      group.traverse(obj=>{
        if (obj instanceof T.InstancedMesh) obj.dispose();
        if(obj instanceof T.Mesh){obj.geometry.dispose();obj.material.dispose()}
      });
    }
  }
  return {dispose,update};
}
