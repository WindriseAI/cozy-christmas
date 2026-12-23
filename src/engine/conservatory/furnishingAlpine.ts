import * as T from 'three';
import { Bench, box, finish, oval, randomStream, turned, vec, wire, PI, turn, sin, cos } from './furnishingCraft';
import type { Point } from './furnishingCraft';

export function pines(b: Bench) {
  const steel = finish(.48,.62,'pewter',true);
  const metal = finish(.31,.73);
  const twig = finish(.91);
  const green = finish(.72,0,undefined,true);
  const fruit = finish(.29);
  const rand = randomStream(7365);
  b.add(steel,turned([[0,0],[47,0],[50,2],[51,7],[50,10],[58,80],[61,88],[60,92],
    [57,92],[56,86],[55,81],[46,10],[0,9]],48),0x8a8e84);
  b.add(twig,turned([[0,75],[55,75],[55,77],[0,78]]),0x2b180f);
  for (const [r,y] of [[50,6],[52,20],[57,72],[60,90]]) {
    b.add(metal,new T.TorusGeometry(r,y===90?3:1.5,7,44).rotateX(PI/2),0xbba27e,0,y);
  }
  for (const s of [-1,1]) {
    b.add(metal,oval(5,8,8,14),0xb7955c,s*58,79);
  }
  b.add(metal,wire([[-62,79,0],[-62,66,26],[-40,46,57],[0,40,68],
    [40,46,57],[62,66,26],[62,79,0]],1.7,30),0x75604b);
  b.add(twig,new T.CylinderGeometry(4,4,34,16).rotateZ(PI/2),0x62351c,0,40,67);

  // Each spray fans out around its own twig. Folded blades have a bright
  // ridge and a darker underside, without alpha cards or sorting.
  const blades: number[] = [], faces: number[] = [];
  function spray(start: T.Vector3, end: T.Vector3, count: number, length: number) {
    const axis = end.clone().sub(start).normalize();
    const across = vec(0,0,1).cross(axis).normalize();
    const up = axis.clone().cross(across);
    b.add(twig,wire([start.toArray(),end.toArray()],count>50?1.5:.82,3,5),0x533622);
    for (let k=0;k<count;k++) {
      const t = k/count;
      const angle = k*2.4 + rand()*.58;
      const out = across.clone().multiplyScalar(cos(angle)).addScaledVector(up,sin(angle));
      const edge = axis.clone().cross(out).multiplyScalar(.65+rand()*.72);
      const root = start.clone().lerp(end,t);
      const size = length*(.68+.45*rand())*(1-.44*t*t);
      const tip = root.clone().addScaledVector(axis,size*(.44+.5*t)).addScaledVector(out,size*.83);
      const mid = root.clone().lerp(tip,.42);
      const n = blades.length/3;
      for (const p of [root,mid.clone().sub(edge),mid.clone().addScaledVector(out,1.2),mid.add(edge),tip]) {
        blades.push(p.x,p.y,p.z);
      }
      faces.push(n,n+1,n+2,n,n+2,n+3,n+1,n+4,n+2,n+2,n+4,n+3);
    }
  }
  for (let i=0;i<17;i++) {
    const a = i*2.399;
    const reach = i<8 ? 99+rand()*12 : i<14 ? 54+rand()*23 : 23;
    const start = vec(sin(a)*18,73,cos(a)*14);
    const end = vec(sin(a)*reach, (i<8 ? 116 : i<14 ? 166 : 215)+rand()*27, cos(a)*reach*.79);
    spray(start,end,88,20);
    for (let j=0;j<7;j++) {
      const t = .26+j*.088;
      const root = start.clone().lerp(end,t);
      const spread = (j%2 ? 1 : -1)*(34-15*t);
      const tip = root.clone().lerp(end,.34).add(vec(cos(a)*spread,10+rand()*12,-sin(a)*spread*.8));
      spray(root,tip,39,16);
    }
  }
  const needles = new T.BufferGeometry();
  needles.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  needles.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(blades.length/3*2),2));
  needles.setIndex(faces);
  needles.computeVertexNormals();
  b.add(green,needles,0x49733f,0,0,0,(p,c)=>{
    const light = T.MathUtils.clamp((p.y-95)/180 + Math.hypot(p.x,p.z)/140,.25,1.35);
    c.multiplyScalar(light*(.72+rand()*.46));
    c.b *= 1+.48*cos(p.x*.077+p.z*.08);
  });
  for (let i=0;i<9;i++) {
    const a = i*turn/9;
    const radius = i%2 ? 65 : 91;
    const end = vec(sin(a)*radius,(i%2 ? 201 : 138)+rand()*22,cos(a)*radius*.88);
    b.add(twig,wire([[0,76,0],end.toArray()],1.4,4,5),0x673322);
    for (let j=0;j<6;j++) {
      const p = end.clone().add(vec(12*sin(j*2.4),j*5-10,10*cos(j*2.4)));
      b.add(twig,wire([end.toArray(),p.toArray()],.7,2,4),0x54251c);
      b.add(fruit,oval(5.6,6,5.6,12),j%3 ? 0xc41616 : 0x8e0f17,p.x,p.y,p.z);
      b.add(twig,oval(1.7,1,1.7,7),0x482018,p.x,p.y+5.7,p.z);
    }
  }
  b.shadow(177,155,[[0,0,88,77,.56],[0,0,62,61,.77]]);
}

export function sled(b: Bench) {
  const wood = finish(.46,.03,'ash');
  const lacquer = finish(.39,.11,'ash');
  const brass = finish(.27,.72);
  const steel = finish(.36,.65);
  const rope = finish(.88,0,'linen');
  const red = 0x992318, maple = 0xe1a059, bolt = 0xfac078;
  // A standing push handle and bent ash runners, seen broadside.
  for (const s of [-1,1]) {
    const z = 65*s;
    const runner: Point[] = [[-112,9,z],[-90,7,z],[22,7,z],[83,8,z],[107,17,z],
      [118,38,z],[114,57,z],[99,66,z],[87,62,z],[82,51,z]];
    b.add(wood,wire(runner,6.7,40,12),maple);
    b.add(steel,wire(runner.slice(0,7).map(([x,y,z])=>[x,y-5.7,z]),1.2,30),0xb0a599);
    for (const x of [-68,59]) {
      const leg = turned([[0,9],[8,9],[8,15],[6,17],[5,27],[8,42],[7,49],
        [5,52],[8,56],[8,66],[0,66]],18);
      b.add(lacquer,leg,red,x,0,z);
      for (const y of [17,52]) b.add(brass,new T.TorusGeometry(6,1,6,16).rotateX(PI/2),bolt,x,y,z);
      b.add(brass,oval(3.6,3.6,2,10),bolt,x,8,z+s*6);
    }
    b.add(wood,wire([[-69,22,z],[-87,72,z],[-91,142,z],[-108,201,z]],6,32,12),maple);
    b.add(lacquer,wire([[-94,150,z],[-78,129,z],[-46,120,z],[-28,99,z],[-26,72,z]],5.5,24,10),red);
    b.add(steel,wire([[-68,14,z],[-11,66,z],[58,14,z]],2.7,16),0x655245);
    for (const [x,y] of [[-90,143],[-27,78],[-85,66],[-108,200],[99,66]]) {
      b.add(brass,oval(3.7,3.7,2.2,12),bolt,x,y,z+s*5.2);
    }
  }
  for (const x of [-68,59]) b.add(wood,box(20,12,150,3),0xa5582f,x,65);
  for (let j=-2;j<=2;j++) {
    const z = j*29;
    const plank = box(168,10,25,4);
    const uv = plank.attributes.uv;
    for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i),.2*uv.getY(i)+j*.21);
    b.add(wood,plank,j%2 ? maple : 0xc27b40,-1,76,z);
    for (const x of [-68,59]) b.add(brass,oval(3,1.2,3,10),bolt,x,81,z);
  }
  for (const [x,y] of [[-108,201],[99,65]]) {
    b.add(lacquer,new T.CylinderGeometry(7,7,152,20).rotateX(PI/2),red,x,y);
    for (const s of [-1,1]) b.add(brass,oval(7,7,3,14),bolt,x,y,76*s);
  }
  for (const y of [113,140,167]) {
    b.add(wood,box(129,20,9,3).rotateY(PI/2).rotateZ(.14),maple,-90-(y-140)*.14,y);
  }
  const cord: Point[] = [[99,65,-48],[121,38,-32],[124,22,2],[120,33,39],
    [99,65,48],[90,65,73],[48,32,82],[4,36,82],[-26,78,71]];
  b.add(rope,wire(cord,2.9,54,8),0xdeba80);
  for (const s of [-1,1]) {
    for (let i=0;i<4;i++) b.add(rope,new T.TorusGeometry(8,1.6,6,16),0xd8b47d,99,65,(43+i*3)*s);
  }
  b.shadow(260,188,[[0,0,129,88,.32],[-5,-65,125,18,.8],[-5,65,125,18,.8]]);
}
