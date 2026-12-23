import * as T from 'three';
import { Bench, box, finish, grid, oval, randomStream, turned, vec, wire, PI, cos, sin, abs, exp } from './furnishingCraft';
import type { Point } from './furnishingCraft';

export function stool(b: Bench) {
  const oak = finish(.42,.05,'ash');
  const studs = finish(.36,.72);
  const cloth = finish(.91,0,'linen');
  const wool = finish(.96,0,'knit',true);
  const thread = finish(.93);
  const cream = 0xffe6bd;
  for (const s of [-1,1]) for (const t of [-1,1]) {
    const x = 83*s, z = 57*t;
    const leg = turned([[0,0],[10,0],[12,3],[12,8],[9,12],[8,20],[10,33],[15,49],
      [15,56],[13,60],[10,62],[10,67],[15,69],[16,79],[0,79]],20);
    b.add(oak,leg,0x7b3f21,x,0,z);
    for (const y of [9,64]) b.add(studs,new T.TorusGeometry(10.5,1.7,6,20).rotateX(PI/2),0xe8a450,x,y,z);
  }
  b.add(oak,box(214,21,154,9),0x703d23,0,81);
  b.add(cloth,box(224,53,164,17,4),0xb27c55,0,113);
  const cushion = box(232,61,172,24,5);
  const { position, uv } = cushion.attributes;
  for (let i=0;i<position.count;i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const rise = cos(x*PI/232)*cos(z*PI/172);
    position.setXYZ(i,x,y+rise*7,z+Math.sign(z)*cos(y*PI/61)*cos(x*PI/232)*3);
    uv.setXY(i,(x+.66*z)/117,(y-z*.86)/117);
  }
  b.add(cloth,cushion,0xe0b98b,0,158,0,(p,c)=>{
    const shade = exp(-(((p.x-41)/58)**4));
    c.multiplyScalar((.73+.27*T.MathUtils.smoothstep(p.y,-22,5))*(1-.41*shade));
  });
  for (const y of [100,144,172]) {
    const x = y===100 ? 111 : 115;
    const z = x-30;
    const seam: Point[] = [[-x+18,y,z],[0,y,z+2],[x-18,y,z],[x-5,y,z-5],[x,y,z-17],
      [x,y,0],[x,y,-z+17],[x-5,y,-z+5],[x-18,y,-z],[0,y,-z-2],[-x+18,y,-z],
      [-x+5,y,-z+5],[-x,y,-z+17],[-x,y,0],[-x,y,z-17],[-x+5,y,z-5]];
    b.add(cloth,wire(seam,1.9,72,6,true),y===100?0x895838:0xbf8b5d);
  }
  for (const s of [-1,1]) {
    for (let i=-6;i<=6;i++) b.add(studs,oval(3.3,3.3,2,10),0xcf9651,i*14,106,s*82);
    for (let i=-4;i<=4;i++) b.add(studs,oval(2,3.3,3.3,10),0xcf9651,s*112,106,i*14);
  }

  const bend = new T.CatmullRomCurve3([[135,-88],[174,-86],[190,-70],[195,-35],
    [197,0],[193,55],[185,78],[162,89],[95,92],[41,94]].map(([y,z])=>vec(0,y,z)));
  const drape = (u: number, t: number) => {
    const p = bend.getPointAt(t), n = bend.getTangentAt(t);
    const x = 34+116*(u-.5)+9*sin(t*5)+6*sin(t*11+u);
    const phase = u*22+sin(t*8+u*3)+t*2;
    const depth = 7+4*cos(phase)+2.2*sin(phase*2.08)+1.8*cos(u*9+t*16);
    let y=p.y+depth*n.z+(19*u+4*sin(15*u))*t**4;
    // Wrap the folds around the seat and its piping. The cloth and its
    // stitched edges use the same envelope, including the turn at the front.
    let z = p.z - depth * n.y;
    const crown = 188.5 + 7 * cos(x * PI / 232) * cos(z * PI / 172);
    const seat = 1 - T.MathUtils.smoothstep(abs(p.z), 62, 82);
    y += seat * Math.max(0, crown + 3 - y);
    const outside = 1 - seat;
    const edge = 92 + 0.35 * Math.max(0, depth);
    const clearance = Math.max(0, edge - abs(z));
    z += Math.sign(p.z) * outside * clearance;
    return vec(x, y, z);
  };
  const shawl = grid(48,68,drape);
  const tex = shawl.attributes.uv;
  for (let i=0;i<tex.count;i++) tex.setXY(i,tex.getX(i)*1.58,tex.getY(i)*4.8);
  b.add(wool,shawl,cream);
  for (const u of [0,.055,.945,1]) {
    const seam: Point[] = [];
    for (let j=0;j<=40;j++) seam.push(drape(u,j/40).toArray());
    b.add(thread,wire(seam,1.65,48,6),cream);
  }
  for (const t of [.898,.916,.963]) {
    const hem: Point[] = [];
    for (let j=0;j<=36;j++) hem.push(drape(j/36,t).toArray());
    b.add(thread,wire(hem,1.5,44,6),0xaa4a35);
  }
  for (let i=0;i<=36;i++) {
    const p = drape(i/36,1);
    const length = 20+6*sin(i*4);
    b.add(thread,wire([p.toArray(),[p.x+1,p.y-8,p.z+2],[p.x+sin(i)*3,p.y-length,p.z+4]],1.45,6,5),cream);
  }
  b.shadow(255,215,[[0,0,127,106,.47],[-83,-57,30,25,.83],[83,-57,30,25,.83],
    [-83,57,30,25,.83],[83,57,30,25,.83]]);
}

export function bear(b: Bench) {
  const fur = finish(.92,0,'nap',true);
  const felt = finish(.91,0,'linen');
  const bead = finish(.19,.08);
  const scarf = finish(.89,0,'knit',true);
  const stitch = finish(.82);
  const caramel = 0xc58a53, biscuit = 0xffdb9b, cocoa = 0x381e16, cranberry = 0xb4202a;
  const rand = randomStream(9932);
  function plush(rx: number, ry: number, rz: number, x: number, y: number, z: number,
    rotation = 0, tint = caramel, head = false) {
    const tufts: number[] = [], normals: number[] = [];
    const shape = oval(rx,ry,rz,head ? 40 : 24);
    const { position, uv } = shape.attributes;
    for (let i=0;i<position.count;i++) {
      const a = position.getX(i), h = position.getY(i), depth = position.getZ(i);
      const fullness = 1-.13*h/ry;
      const seam = 1-.021*exp(-((a/2.5)**2));
      const dent = head && depth>0 ? 6*exp(-(((abs(a)-28)/12)**2)-((h-4)/11)**2) : 0;
      position.setXYZ(i,a*fullness,h,depth*fullness*seam-dent);
      uv.setXY(i,uv.getX(i)*rx/19,uv.getY(i)*ry/27);
    }
    shape.computeVertexNormals();
    shape.rotateZ(rotation);
    const normal = shape.attributes.normal;
    for (let i=0;i<position.count;i++) {
      const root = new T.Vector3().fromBufferAttribute(position,i).add(vec(x,y,z));
      if ((y===32 && root.y<5) || rand()<.21) continue;
      const n = new T.Vector3().fromBufferAttribute(normal,i);
      const edge = vec(n.z,0,-n.x).normalize().multiplyScalar(.46+rand()*.48);
      const tip = root.clone().addScaledVector(n,1.2+rand()*1.8).add(vec(rand()-.5,-2.4,0));
      for (const p of [root.clone().sub(edge),root.add(edge),tip]) {
        tufts.push(p.x,p.y,p.z);
        normals.push(n.x,n.y,n.z);
      }
    }
    b.add(fur,shape,tint,x,y,z,(p,c)=>c.multiplyScalar(.83+.17*sin(p.y/ry*2)+.08*cos(p.x*.11+p.y*.09)));
    const pile = new T.BufferGeometry();
    pile.setAttribute('position',new T.Float32BufferAttribute(tufts,3));
    pile.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    pile.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(tufts.length/3*2),2));
    b.add(fur,pile,0xd3975f);
  }
  plush(68,74,55,0,77,-16,0,0xb57743);
  b.add(felt,oval(42,48,15,24),biscuit,0,77,30);
  for (const s of [-1,1]) {
    plush(26,50,27,s*60,83,18,s*.53);
    plush(35,32,45,s*45,32,48,s*.18);
    b.add(felt,oval(22,19,6).rotateZ(s*.19),0x965333,s*45,29,90);
    for (let i=-1;i<=1;i++) {
      b.add(felt,oval(5,6,3,10),0xeeb774,s*45+i*11,48-3*abs(i),86-2*abs(i));
    }
  }
  b.assemble(()=>{
    for (const s of [-1,1]) {
      plush(29,30,18,s*55,38,-12,-s*.21);
      b.add(felt,oval(19,20,9),0x874226,s*55,39,0);
      b.add(felt,oval(15,16,7),0xe0a16b,s*55,39,4);
    }
    plush(72,61,56,0,0,0,0,caramel,true);
    for (const s of [-1,1]) {
      b.add(felt,oval(10,11,5),0x8a502d,s*28,4,47);
      b.add(bead,oval(7.2,8,6.5),0x211412,s*28,4,51);
      b.add(bead,oval(2.1,2.1,1.4,10),0xfff6dc,s*28-2,7,57);
    }
    b.add(felt,oval(34,25,22,32),biscuit,0,-17,52);
    b.add(bead,oval(12,8.6,6),cocoa,0,-9,74);
    b.add(stitch,wire([[0,-13,74],[0,-20,75],[0,-25,73]],1.35,8),cocoa);
    for (const s of [-1,1]) {
      b.add(stitch,wire([[0,-25,73],[s*7,-29,71],[s*13,-27,69]],1.25,10),cocoa);
      for (let i=0;i<3;i++) b.add(stitch,oval(1,1,1,7),0x75472d,s*(15+i*3),-16-i*2,72-i*1.6);
    }
  },-.085,0,176,-8,.082);
  for (const dy of [0,10]) {
    const wrap = new T.TorusGeometry(50,11,12,48).rotateX(PI/2).scale(1,.92,.85).rotateZ(.07);
    b.add(scarf,wrap,dy ? cranberry : 0x851623,0,126+dy,-7);
  }
  const flap = (u: number,t: number) => vec(23+19*t+28*(u-.5)+4*sin(t*6),
    137-76*t-8*u,44+11*sin(t*PI)+3*cos(u*9));
  b.add(scarf,grid(12,23,flap),cranberry);
  for (const t of [.72,.77,.91]) b.add(stitch,wire([flap(0,t).toArray(),flap(.5,t).toArray(),
    flap(1,t).toArray()],1.35,12),0xffdfaa);
  for (let i=0;i<10;i++) {
    const p = flap(i/9,1);
    b.add(stitch,wire([p.toArray(),[p.x+3,p.y-9,p.z+2]],1.2,4,5),cranberry);
  }
  b.shadow(218,212,[[0,0,108,104,.59],[0,-18,81,76,.76],[-45,48,47,54,.73],[45,48,47,54,.73]]);
}
