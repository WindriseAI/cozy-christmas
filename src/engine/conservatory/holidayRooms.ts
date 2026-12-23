import * as T from 'three';
import { workshop } from './joinery';
import { grid } from './furnishingCraft';

const FLOOR = -1260;
const TREE_X = 1360;

function archCurve(cx:number, cy:number, rx:number, ry:number, z:number, start = Math.PI, end = 0) {
  return new T.CatmullRomCurve3(Array.from({length:25}, (_, i) => {
    const a = start + (end - start) * i / 24;
    return new T.Vector3(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z);
  }));
}

function starGeometry(outer:number, inner:number, depth:number) {
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? inner : outer;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new T.ExtrudeGeometry(shape, {depth, bevelEnabled:true, bevelSize:2, bevelThickness:2, bevelSegments:2});
}

function cityRoom(parent:T.Group) {
  const room = new T.Group();
  room.name = 'holiday-city-art-deco';
  parent.add(room);
  const {board, place, finish} = workshop(room);
  const midnight = new T.MeshBasicMaterial({color:0x0a1730});
  const recess = new T.MeshBasicMaterial({color:0x071021});
  const steel = new T.MeshStandardMaterial({color:0x263e61, roughness:.31, metalness:.66, envMapIntensity:.72});
  const champagne = new T.MeshStandardMaterial({color:0xd7a65b, roughness:.23, metalness:.82, envMapIntensity:1.05});
  const amber = new T.MeshBasicMaterial({color:0xffd78b});

  // Frame the opening at the sides. The skyline is behind this plane.
  for (const x of [450,2270]) {
    board(midnight,160,1500,32,x,FLOOR+750,-690);
    board(recess,94,1320,16,x,FLOOR+740,-664);
  }
  board(steel, 1990, 38, 48, TREE_X, FLOOR + 35, -667, 0, 0, 3);
  board(champagne, 1940, 7, 42, TREE_X, FLOOR + 78, -660, 0, 0, 1.5);

  // Tall fluted portals read as a new room at phone scale. Their clear span
  // keeps the tree, fox and fireplace visually legible between the uprights.
  for (const x of [470, 2245]) {
    board(steel, 74, 1450, 54, x, FLOOR + 725, -648, 0, 0, 5);
    board(champagne, 18, 1430, 62, x - 28, FLOOR + 715, -617, 0, 0, 3);
    board(champagne, 18, 1430, 62, x + 28, FLOOR + 715, -617, 0, 0, 3);
    board(champagne, 108, 18, 66, x, FLOOR + 1408, -618, 0, 0, 3);
    board(champagne, 108, 18, 66, x, FLOOR + 92, -618, 0, 0, 3);
  }
  for (const x of [720, 1000, 1720, 2000]) {
    board(champagne, 12, 1060, 30, x, FLOOR + 628, -716, 0, 0, 2);
    board(steel, 32, 10, 38, x, FLOOR + 1185, -710, 0, 0, 2);
    board(steel, 32, 10, 38, x, FLOOR + 615, -710, 0, 0, 2);
  }
  board(champagne, 1450, 14, 34, TREE_X, FLOOR + 1190, -716, 0, 0, 2);

  // Fanlight above the tree. It is high enough to frame the topper rather than
  // cover it, and the repeated rib geometry is merged into one material batch.
  place(champagne, new T.TubeGeometry(archCurve(TREE_X, FLOOR + 1170, 840, 410, -612), 32, 10, 7), 0, 0, 0);
  place(steel, new T.TubeGeometry(archCurve(TREE_X, FLOOR + 1170, 780, 350, -626), 32, 24, 7), 0, 0, 0);
  for (let i = -4; i <= 4; i++) {
    const x = TREE_X + i * 185;
    const top = new T.Vector3(x, FLOOR + 1170 + Math.sqrt(Math.max(0, 840 * 840 - (x - TREE_X) ** 2)) * .49, -602);
    place(champagne, new T.TubeGeometry(new T.LineCurve3(new T.Vector3(x, FLOOR + 155, -602), top), 1, 4, 6), 0, 0, 0);
  }

  // A compact geometric pendant occupies the empty upper-right bay instead of
  // hanging over the tree star.
  const pendantX = 2080;
  place(champagne, new T.TorusGeometry(58, 7, 8, 28), pendantX, FLOOR + 1310, -575, 0, 0, Math.PI / 2);
  place(champagne, new T.TorusGeometry(35, 5, 8, 24), pendantX, FLOOR + 1310, -575, 0, 0, Math.PI / 2);
  place(champagne, new T.CylinderGeometry(4, 4, 115, 8), pendantX, FLOOR + 1365, -575);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    place(amber, new T.SphereGeometry(8, 8, 6), pendantX + Math.cos(a) * 53, FLOOR + 1310 + Math.sin(a) * 53, -575);
  }
  finish();
}

// Separate the snow-covered roofs from the distant forest for parallax.
function village(parent: T.Group) {
  const { board, place, finish } = workshop(parent);
  const beams = new T.MeshStandardMaterial({color:0x582c22, roughness:.91});
  const snow = new T.MeshStandardMaterial({color:0xfffafa, emissive:0x676784, roughness:.87});
  const windows = new T.MeshStandardMaterial({color:0xffcc80, emissive:0xff9f35, emissiveIntensity:1.9});
  for (const [cx,z,size] of [[155,-2380,.79],[2450,-2090,.87],[510,-1920,1],[2800,-2450,.75]]) {
    const y = -1270 + (1-size)*93;
    place(snow,new T.SphereGeometry(1,40,18).scale(585,105,312),cx,y-69,z);
    board(beams,315*size,166*size,166*size,cx,y+99*size,z);
    board(beams,31*size,93*size,34*size,cx+83*size,y+255*size,z);
    board(snow,43*size,12*size,43*size,cx+83*size,y+304*size,z);
    for (const side of [-1,1]) {
      const x = cx+side*88*size;
      board(beams,219*size,18*size,220*size,x,y+217*size,z,0,-side*.52);
      board(snow,227*size,27*size,231*size,x,y+238*size,z,0,-side*.52,10);
      for (let row=0;row<8;row++) board(beams,18*size,(9-row)*9*size,162*size,
        cx+side*(9+row*18)*size,y+(212-row*4.5)*size,z);
    }
    for (const offset of [-106,-37,37,106]) {
      const x = cx+offset*size;
      board(windows,42*size,64*size,4,x,y+107*size,z+84*size);
      board(beams,4,64*size,5,x,y+107*size,z+87*size);
      board(beams,42*size,4,5,x,y+110*size,z+87*size);
      board(snow,54*size,7,12,x,y+72*size,z+85*size);
    }
  }
  finish();
}

function forestRoom(parent:T.Group) {
  const room = new T.Group();
  room.name = 'holiday-forest-cabin';
  parent.add(room);
  const {board, place, finish} = workshop(room);
  const wall = new T.MeshStandardMaterial({color:0x211916, roughness:.88, metalness:.02, envMapIntensity:.25});
  const log = new T.MeshStandardMaterial({color:0x5a2f1d, roughness:.76, metalness:.02, envMapIntensity:.27});
  const red = new T.MeshPhysicalMaterial({
    color:0x690f20, roughness:.78, sheen:.84, sheenColor:0xc16a62, side:T.DoubleSide
  });
  const tassel = new T.MeshStandardMaterial({color:0xd39c4c,metalness:.69,roughness:.34});
  const pine = new T.MeshStandardMaterial({color:0x173a2d, roughness:.8, metalness:.02, emissive:0x07140f});
  const paper = new T.MeshStandardMaterial({color:0xffd58a, emissive:0xf89432, emissiveIntensity:.54, roughness:.68});
  red.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cloth;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ncloth=position;');
    shader.fragmentShader='varying vec3 cloth;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float nap = fract(52.982 * fract(dot(floor(cloth.xy * .65),vec2(.06711,.00584))));
      float ridge = smoothstep(-332.,-290.,cloth.z);
      float gather = smoothstep(7.,61.,abs(cloth.y+726.));
      float hem = 1.-smoothstep(.45,1.7,abs(cloth.y+904.+(cloth.z+313.)*.27));
      outgoingLight *= (.46+.56*ridge)*(.38+.62*gather)*(.89+.22*nap);
      outgoingLight += vec3(.26,.112,.026)*hem*(.32+.68*ridge);
      #include <opaque_fragment>`);
  };

  for (const x of [432,2288]) board(wall,136,1490,34,x,FLOOR+745,-690);
  board(log, 2060, 58, 58, TREE_X, FLOOR + 48, -655, 0, 0, 5);
  for (const y of [FLOOR + 260, FLOOR + 520, FLOOR + 780, FLOOR + 1040, FLOOR + 1300]) {
    for(const x of [432,2288]) board(log,136,34,58,x,y,-652);
  }
  for (const x of [500, 2220]) {
    board(log, 78, 1460, 70, x, FLOOR + 730, -632, 0, 0, 6);
    const direction=x<TREE_X?1:-1;
    // Hang below the lintel, on the room side of the window and clear of the chair.
    const edge = x + direction*248;
    const centre = edge + direction*58;
    place(tassel,new T.CylinderGeometry(4,4,158,16),centre,-405,-311,0,Math.PI/2);
    for(const end of [-1,1]) place(tassel,new T.SphereGeometry(7,12,8),centre+end*80,-405,-311);
    const drape=grid(84,48,(u,t)=>{
      const gather=Math.exp(-(((t-.62)/.17)**2));
      const width=116-62*gather+9*t;
      const phase=u*34+.67*Math.sin(12*u+4*t)+.55*t+1.3*Math.sin(5*t+u*2);
      const pleat=Math.cos(phase)+.23*Math.cos(2*phase);
      return new T.Vector3(
        edge+direction*(u*width-4*t),
        -406-508*t+5*pleat*t**4,
        -313+(16-9*gather)*pleat+3*Math.sin(t*9+3*u)
      );
    });
    place(red,drape,0,0,0);
    const tie=edge+direction*27;
    for(const dy of [-4,0,4]){
      const cord=new T.CatmullRomCurve3([
        new T.Vector3(-36,2,-11),new T.Vector3(-27,0,13),
        new T.Vector3(0,-6,19),new T.Vector3(27,0,13),new T.Vector3(36,2,-11)
      ]);
      place(tassel,new T.TubeGeometry(cord,20,2.2,8),tie,-721+dy,-313);
    }
    place(tassel,new T.SphereGeometry(8,12,10),tie+12*direction,-735,-291);
    place(tassel,new T.CylinderGeometry(4,11,36,20),tie+12*direction,-757,-291);
    board(log, 218, 28, 80, x, FLOOR + 1368, -620, 0, 0, 4);
    board(log, 218, 28, 80, x, FLOOR + 82, -620, 0, 0, 4);
  }
  board(log, 1510, 42, 70, TREE_X, FLOOR + 1380, -627, 0, 0, 4);
  board(red, 1480, 12, 30, TREE_X, FLOOR + 1130, -716, 0, 0, 2);

  // Branch arch and forked tips provide the forest identity without a texture
  // or a light. The broad opening leaves the tree crown unobscured.
  const branch = archCurve(TREE_X, FLOOR + 1110, 820, 390, -602);
  place(pine, new T.TubeGeometry(branch, 28, 20, 7), 0, 0, 0);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * i / 8;
    const x = TREE_X + Math.cos(a) * 820;
    const y = FLOOR + 1110 + Math.sin(a) * 390;
    const end = new T.Vector3(x + Math.cos(a) * 100, y + Math.sin(a) * 90 + 44, -600);
    place(pine, new T.TubeGeometry(new T.LineCurve3(new T.Vector3(x, y, -602), end), 10, 6, 5), 0, 0, 0);
  }

  // Paper stars are small, warm wayfinding accents on the two side bays.
  for (const [x, y, scale] of [[969, FLOOR + 1090, .82], [1751, FLOOR + 1170, .72], [902, FLOOR + 510, .54]] as const) {
    const length=120-y;
    place(tassel,new T.CylinderGeometry(1.2,1.2,length,6),x,120-length/2,-230);
    place(paper, starGeometry(54 * scale, 23 * scale, 7), x, y, -230);
  }
  finish();
}

/** Add the architectural shell for the selected holiday room to a world-space group. */
export function holidayRoom(parent:T.Group, room:'city'|'forest', showVillage: boolean):void {
  if (room === 'city') cityRoom(parent);
  else {
    forestRoom(parent);
    if (showVillage) village(parent);
  }
}
