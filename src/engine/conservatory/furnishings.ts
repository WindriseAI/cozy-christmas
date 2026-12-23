import * as THREE from 'three';
import { Bench, box, finish, grid, oval, own, paint, turned, vec, wire, PI, turn, sin, cos, abs, exp } from './furnishingCraft';
import { bear, stool } from './furnishingTextiles';
import { pines, sled } from './furnishingAlpine';

function lantern(b: Bench) {
  const brass = finish(.32, .78, 'pewter');
  const gold = finish(.23, .71);
  const iron = finish(.54, .57);
  const enamel = 0x44251b, antique = 0xb67736, polished = 0xf8bc67;
  const ring = (radius: number, y: number, thickness: number) =>
    b.add(gold, new THREE.TorusGeometry(radius, thickness, 7, 48).rotateX(PI / 2), polished, 0, y);
  b.add(brass, turned([[0,0],[70,0],[76,2],[78,6],[77,10],[73,12],[70,13],
    [68,17],[62,21],[59,26],[59,30],[64,31],[65,35],[62,38],[53,39],[48,35],[0,35]]), antique);
  ring(76, 10, 1.5);
  ring(62, 32, 2);
  b.add(iron, turned([[0,35],[43,35],[46,38],[45,41],[0,42]]), enamel);
  ring(43, 42, 1.7);
  const wax = finish(.76);
  wax.emissive.setHex(0xff7931).multiplyScalar(.45);
  b.add(wax, turned([[0,42],[32,42],[33,45],[33,88],[32,94],[30,96],[26,95],[21,90],[0,87]]),
    0xffdb9e, 0, 0, 0, (p, c) => c.multiplyScalar(.42 + .92 * (p.y - 42) / 54));
  for (const a of [.42, .55, 2.8, 4.6]) {
    const h = 5 + 6 * abs(sin(a * 7));
    b.add(wax, oval(2.4, h, 2.4, 10), 0xffe0b2, 32 * sin(a), 94 - h, 32 * cos(a));
  }
  b.add(iron, wire([[0,87,0],[0,94,0],[2,98,1]], 1.3, 7), 0x251510);
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const flame = turned([[0,95],[4,96],[6,100],[6.5,104],[4.2,111],[2,118],[0,126]], 18);
  const pos = flame.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + 6 * ((pos.getY(i) - 96) / 30) ** 2);
  b.add(fire, flame, 0xfff7d4, 0, 0, 0, (p, color) => color.lerp(new THREE.Color(0xff9126), abs(p.y - 105) / 21));
  const glow = paint(128, ctx => {
    const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#fff3b5');
    fade.addColorStop(.16, '#ffae4c99');
    fade.addColorStop(.44, '#ff730d43');
    fade.addColorStop(1, '#ff630000');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
  });
  const aura = own(new THREE.MeshBasicMaterial({
    map: glow, blending: THREE.AdditiveBlending, transparent: true, opacity: .74,
    toneMapped: false, side: THREE.DoubleSide, depthWrite: false, vertexColors: true,
  }), glow);
  aura.forceSinglePass = true;
  for (const yaw of [0, PI / 2]) {
    b.add(aura, new THREE.PlaneGeometry(148, 158).rotateY(yaw), 0xffffff, 0, 105);
  }

  const glass = finish(.13, .21);
  glass.transparent = true;
  glass.depthWrite = false;
  glass.opacity = .17;
  glass.emissive.setHex(0xb46429);
  b.add(glass, turned([[50,37],[54,40],[59,49],[61,62],[61,73],[59,91],
    [54,118],[52,139],[54,150],[52,155]], 48), 0xffe0af);
  for (const s of [-1, 1]) {
    b.add(brass, wire([[s*54,22,0],[s*73,33,0],[s*79,57,0],[s*73,131,0],
      [s*68,156,0],[s*50,164,0]], 6.5, 32, 12), antique);
    b.add(iron, new THREE.CylinderGeometry(9,9,15,18).rotateX(PI/2), enamel, s*70,148,0);
    b.add(gold, oval(6,6,3,14), polished, s*70,148,8);
    for (const face of [-1, 1]) {
      b.add(gold, wire([[s*62,37,face*13],[s*45,63,face*46],[0,95,face*60],
        [-s*41,128,face*40],[-s*57,151,face*13]], 1.18, 28), 0xbe873f);
    }
  }
  b.add(brass, turned([[0,148],[57,148],[65,151],[67,154],[66,157],[61,159],[53,162],
    [45,167],[41,172],[39,179],[38,186],[32,189],[0,189]]), antique);
  ring(65,155,1.8);
  ring(40,174,1.6);
  for (let i = 0; i < 20; i++) {
    const a = i * turn / 20;
    b.add(iron, oval(3,5,1.1,10).rotateY(a), 0x29160e, 38.8*sin(a),180,38.8*cos(a));
  }
  b.add(brass, turned([[0,187],[42,187],[44,189],[43,192],[31,195],[19,196],[11,199],[0,199]]), antique);
  ring(42,190,1.5);
  b.add(gold, new THREE.TorusGeometry(10,2,7,24), polished, 0,206);
  b.add(iron, wire([[-70,148,10],[-83,162,8],[-79,199,4],[-55,232,0],[0,248,0],
    [55,232,0],[79,199,4],[83,162,8],[70,148,10]], 2.4, 52), 0x69462c);
  b.add(brass, wire([[-31,243,0],[0,248,0],[31,243,0]], 4.7, 20, 10), antique);
  b.shadow(211,205,[[0,0,105,101,.54],[0,0,86,86,.72]]);
  // Candle spill follows the lantern and fades before the edge of its footprint.
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(528,528),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`varying vec2 floorUV;
      void main(){
        floorUV=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 floorUV;
      void main(){
        float r=length(floorUV);
        float spill=smoothstep(.27,.39,r)*(1.-smoothstep(.36,1.,r));
        float shade=smoothstep(.02,.14,abs(floorUV.y));
        gl_FragColor=vec4(.42,.151,.029,spill*(.24+.58*shade));
      }`
  }));
  pool.rotation.x=-PI/2;
  pool.position.y=.78;
  pool.raycast=()=>{};
  b.group.add(pool);
}

function parcels(b: Bench) {
  const paper = finish(.69, .02, 'paper');
  // Use the assembled height so the folds and the shadow under each lid
  // stay attached when the whole stack is rotated or moved.
  paper.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 parcel;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nparcel=position;');
    shader.fragmentShader = 'varying vec3 parcel;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float base=parcel.y<65.5 ? 0. : (parcel.y<125.5 ? 66. : 126.);
      float lid=base==0. ? 53. : (base==66. ? 47. : 51.);
      float y=parcel.y-base;
      float rim=1.-.6*exp(-abs(y-lid)*.23)*step(y,lid);
      float foot=.54+.46*smoothstep(0.,19.,y);
      float grain=texture2D(map, vMapUv*vec2(3.,1.8)).g;
      float grainShade=clamp(.32+.79*grain,.64,1.14);
      outgoingLight*=rim*foot*grainShade;
      outgoingLight+=vec3(.066,.023,.005)*smoothstep(14.,95.,parcel.x)*foot*rim;
      #include <opaque_fragment>`);
  };
  const satin = finish(.28, .25, 'silk', true);
  const foil = finish(.39, .48);
  const print = 0xffd591;
  // Continuous folded bands straddle the lid lip. Selvedges follow the
  // ribbon as it cups, turns back on itself and pinches into the knot.
  function wrap(w: number, h: number, d: number, tint: number, dye: number, top: boolean) {
    const band = w * .127;
    b.add(paper, box(w-3,h-11,d-3,2.4), tint, 0,(h-11)/2,0,
      (p,c) => c.multiplyScalar(.87 - .37 * exp(-((((h-11)/2-p.y)/5)**2))));
    b.add(paper, box(w,12,d,2.3), tint, 0,h-6);
    for (const side of [-1,1]) {
      for (const direction of [-1,1]) {
        b.add(paper, wire([[side*(w/2-2),h-13,direction*(d/2-3)],
          [side*(w/2-1.45),h*.46,direction*(d/2-h*.5)],
          [side*(w/2-2),2,direction*(d/2-3)]], .75, 5, 5), 0x623621);
      }
      for (let i = -4; i <= 4; i++) {
        if (i === 0) continue;
        const x = i*w*.103;
        const y = (h-11) * (abs(i)%2 ? .34 : .66);
        for (let ray = 0; ray < 4; ray++) {
          const radius=ray%2 ? 2.6 : 4.4;
          b.add(foil, oval(.68,radius,.5,8).rotateZ(ray*PI/4),print,x,y,side*(d-3)/2);
        }
      }
      for (const y of [h-9,h-3]) {
        b.add(foil,box(w-5,.9,.95,.35),print,0,y,side*d/2);
        b.add(foil,box(.95,.9,d-5,.35),print,side*w/2,y,0);
      }
    }
    for (const across of [false,true]) {
      const half = (across ? w : d)/2;
      const rise = across ? .8 : 1.5;
      const path = new THREE.CatmullRomCurve3([
        vec(0,.7,-half+.65),vec(0,h-14,-half+.65),vec(0,h-11,-half-.6),
        vec(0,h-1,-half-.6),vec(0,h+rise,-half+2),vec(0,h+rise,0),
        vec(0,h+rise,half-2),vec(0,h-1,half+.6),vec(0,h-11,half+.6),
        vec(0,h-14,half-.65),vec(0,.7,half-.65),
      ]);
      const ribbon = grid(8,60,(u,t) => {
        const p = path.getPoint(t);
        p.x = band*(u-.5);
        if (abs(p.z) < half-2) p.y += .65*sin(u*PI);
        else p.z += Math.sign(p.z)*.6*sin(u*PI);
        return p;
      });
      b.add(satin,ribbon.rotateY(across ? PI/2 : 0),dye);
    }
    if (!top) return;
    for (const s of [-1,1]) {
      const loop = (u: number, t: number) => {
        const v = u-.5, a = turn*t;
        const span = sin(PI*t);
        return vec(s*(3 + 48*span + v*5*cos(a)),
          h+8+span*(17+s*3)+10*sin(a)+3*cos(v*PI)+v*7*sin(a),
          (11+15*span)*v + s*span*6 + 5*cos(a));
      };
      b.add(satin,grid(9,38,loop),dye);
      for (const edge of [0,1]) {
        const points: [number,number,number][] = [];
        for (let i=0;i<=24;i++) points.push(loop(edge,i/24).toArray());
        b.add(foil,wire(points,.54,30,5),print);
      }
      b.add(satin,grid(10,24,(u,t) => {
        const l = t*(1-.14*(1-abs(2*u-1)));
        return vec(s*(5+50*l)+(u-.5)*12,h+5+sin(l*PI)*6+2*cos(u*PI)+sin(l*9),
          39*l-s*(u-.5)*17+sin(l*5)*5);
      }),dye);
    }
    b.add(satin,box(19,17,21,6,3).rotateZ(.14),dye,0,h+11);
  }
  b.assemble(() => wrap(225,65,165,0x851324,0xc98c44,false),-.19,0,0,0);
  b.assemble(() => wrap(178,59,134,0xd8aa75,0x891120,false),.18,-9,66,-2);
  b.assemble(() => wrap(130,63,108,0x163e30,0xd7a34e,true),-.23,1,126,1);
  b.shadow(260,215,[[0,0,130,107,.79],[-77,0,53,102,.64],[77,0,53,102,.64]]);
}

export function makeFurnishing(kind: 'lantern' | 'parcels' | 'stool' | 'pines' | 'sled' | 'bear'): THREE.Group {
  const bench = new Bench();
  bench.group.name = 'furnishing-' + kind;
  const build = { lantern, parcels, stool, pines, sled, bear };
  build[kind](bench);
  return bench.complete();
}
