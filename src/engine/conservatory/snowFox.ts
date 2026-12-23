import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const { sin, cos, PI, abs, sqrt, exp } = Math;
const { smoothstep } = T.MathUtils;
const tau = 2 * PI;
const ivory = new T.Color(0xfffcf5);
const pearl = new T.Color(0xe0e1e3);
const sable = new T.Color(0x948579);
const rose = new T.Color(0xd59389);
const cocoa = new T.Color(0x321f22);
const point = (x:number, y:number, z:number) => new T.Vector3(x,y,z);
const falloff = (x:number) => exp(-x*x);
const circleRadius = (t:number) => sqrt(Math.max(0,1-t*t));

const loftPt = new T.Vector3();
const loftCol = new T.Color();
const combOut = new T.Vector3();

function pinGeo<G extends T.BufferGeometry>(g: G): G {
  g.dispose = () => {};
  return g;
}

// A closed ring of samples at each height. Share the seam and the two
// poles so the pile has a continuous normal to follow all the way round.
type Sample = (angle:number, t:number) => [T.Vector3,T.Color];
function loft(sides:number, rows:number, sample:Sample, loop=false) {
  const xyz:number[] = [], rgb:number[] = [], indices:number[] = [];
  let previous:number[] = [];
  for (let j=0; j<=rows; j++) {
    const ring:number[] = [];
    const pole = !loop && (j===0 || j===rows);
    for (let i=0; i<sides; i++) {
      if (loop && j===rows) ring.push(i);
      else if (pole && i>0) ring.push(ring[0]);
      else {
        const [p,c] = sample(tau*i/sides,j/rows);
        ring.push(xyz.length/3);
        xyz.push(p.x,p.y,p.z);
        rgb.push(c.r,c.g,c.b);
      }
    }
    if (j>0) for (let i=0; i<sides; i++) {
      const next = (i+1)%sides;
      if (previous[i]!==previous[next]) indices.push(previous[i],previous[next],ring[i]);
      if (ring[i]!==ring[next]) indices.push(previous[next],ring[next],ring[i]);
    }
    previous = ring;
  }
  const mesh = new T.BufferGeometry();
  mesh.setIndex(indices);
  mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  mesh.computeVertexNormals();
  return mesh;
}

function randomStream(seed:number) {
  return () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}

let cachedWoolSwatch: T.DataTexture | null = null;

// A seamless swatch of downhill fibres. The broad comb marks still show
// through the fine undercoat when mipmapped down to the room-wide view.
function woolSwatch() {
  if (cachedWoolSwatch) return cachedWoolSwatch;
  const size = 256;
  const random = randomStream(417);
  const height = new Float32Array(size*size);
  const mask = size-1;
  const index = (x:number,y:number) => (y & mask)*size+(x & mask);
  function stroke(count:number, width:number, length:number, strength:number) {
    for (let i=0; i<count; i++) {
      const x = random()*size, y = Math.floor(random()*size);
      const drift = (random()-.5)*length*.32, curl = (random()-.5)*length*.23;
      const span = length*(.55+random()*.7);
      const relief = strength*(random()-.46);
      for (let j=0; j<span; j++) {
        const t = j/span;
        const arc = 4*t*(1-t);
        const centre = x+drift*t+curl*arc;
        const radius = .68+width*(1-t);
        for (let k=Math.ceil(centre-radius); k<=centre+radius; k++) {
          const d = (k-centre)/radius;
          height[index(k,y+j)] += relief*arc*(1-d*d);
        }
      }
    }
  }
  stroke(450,6,57,.45);
  stroke(2100,2,37,.48);
  stroke(6400,.58,22,.56);
  const pixels = new Uint8ClampedArray(size*size*4);
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const i = index(x,y);
    pixels[i*4] = 128+96*(height[index(x-1,y)]-height[index(x+1,y)]);
    pixels[i*4+1] = 128+96*(height[index(x,y-1)]-height[index(x,y+1)]);
    pixels[i*4+2] = 255;
    pixels[i*4+3] = 110+150*height[i];
  }
  const swatch = new T.DataTexture(new Uint8Array(pixels.buffer),size,size);
  swatch.wrapS = swatch.wrapT = T.RepeatWrapping;
  swatch.magFilter = T.LinearFilter;
  swatch.minFilter = T.LinearMipmapLinearFilter;
  swatch.generateMipmaps = true;
  swatch.needsUpdate = true;
  swatch.dispose = () => {};
  cachedWoolSwatch = swatch;
  return swatch;
}

// Pair a brushed undercoat with opaque, ridged guard locks. Both layers
// share a single batch per moving part and require no alpha sorting.
type Comb = (p:T.Vector3) => T.Vector3;
type Grain = (p:T.Vector3) => [number,number];
const down:Grain = p => [p.x+.48*p.z, -p.y+.34*p.z];
function pile(parts:T.BufferGeometry[], surface:T.BufferGeometry, comb:Comb, length:number, grain:Grain=down) {
  parts.push(surface);
  const {position,normal,color} = surface.attributes;
  const faces = surface.getIndex()!;
  const xyz:number[] = [], normals:number[] = [], rgb:number[] = [], indices:number[] = [];
  const random = randomStream(position.count);
  const sRead = new T.Vector3();
  const root = new T.Vector3();
  const edge = new T.Vector3();
  const up = new T.Vector3();
  const crossV = new T.Vector3();
  const n = new T.Vector3();
  const nTmp = new T.Vector3();
  const across = new T.Vector3();
  const along = new T.Vector3();
  const tip = new T.Vector3();
  const p = new T.Vector3();
  const fibre = new T.Vector3();
  const tintC = new T.Color();
  const cTmp = new T.Color();

  const uv = new Float32Array(position.count * 2);
  for (let i=0; i<position.count; i++) {
    const [u,v] = grain(sRead.fromBufferAttribute(position,i));
    uv[i*2] = u/48;
    uv[i*2+1] = v/48;
  }
  surface.setAttribute('uv',new T.BufferAttribute(uv,2));
  const lockUV:number[] = [];
  for (let i=0; i<faces.count; i+=3) {
    const a=faces.getX(i), b=faces.getX(i+1), c=faces.getX(i+2);
    root.fromBufferAttribute(position,a);
    edge.fromBufferAttribute(position,b).sub(root);
    up.fromBufferAttribute(position,c).sub(root);
    const area = crossV.copy(edge).cross(up).length()*.5;
    if (random() > area*.115) continue;
    const u = sqrt(random()), v = random()*u;
    root.addScaledVector(edge,u-v).addScaledVector(up,v);
    if (root.y<2) continue;
    const flow = comb(root);
    const flowLenSq = flow.lengthSq();
    if (flowLenSq<.001) continue;
    n.fromBufferAttribute(normal,a).multiplyScalar(1-u)
      .addScaledVector(nTmp.fromBufferAttribute(normal,b),u-v)
      .addScaledVector(nTmp.fromBufferAttribute(normal,c),v).normalize();
    across.copy(flow).cross(n);
    if (across.lengthSq()<.001) continue;
    across.normalize();
    along.copy(n).cross(across);
    const size = length*(.48+.61*random())*Math.min(1,sqrt(flowLenSq));
    const half = (.09+.13*random())*size;
    tip.copy(root).addScaledVector(along,size)
      .addScaledVector(n,(.19+.27*random())*size).addScaledVector(across,(random()-.5)*size*.44);
    if (tip.y<.3) continue;
    root.addScaledVector(n,-.16);
    const start = xyz.length/3;
    tintC.fromBufferAttribute(color,a).multiplyScalar(1-u)
      .add(cTmp.fromBufferAttribute(color,b).multiplyScalar(u-v))
      .add(cTmp.fromBufferAttribute(color,c).multiplyScalar(v));
    const gloss = .96+.23*random();
    const [s,t] = grain(root);
    for (let j=0; j<4; j++) {
      const side = j===3 ? 0 : j-1;
      if (j===3) p.copy(tip);
      else p.copy(root).addScaledVector(across,side*half);
      if (j===1) p.addScaledVector(n,.33).addScaledVector(along,.13*size);
      fibre.copy(n).addScaledVector(across,side*.32).normalize();
      const tone = j===3 ? 1.14*gloss : j===1 ? gloss : .69;
      xyz.push(p.x,p.y,p.z);
      normals.push(fibre.x,fibre.y,fibre.z);
      rgb.push(tone*tintC.r,tone*tintC.g,tone*tintC.b);
      lockUV.push((s+side*half)/48,(t+(j===3 ? size : 0))/48);
    }
    indices.push(start,start+1,start+3,start+1,start+2,start+3);
  }
  const locks = new T.BufferGeometry();
  locks.setIndex(indices);
  locks.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  locks.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  locks.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  locks.setAttribute('uv',new T.Float32BufferAttribute(lockUV,2));
  parts.push(locks);
}

function fleece() {
  const swatch = woolSwatch();
  const mat = new T.MeshStandardMaterial({vertexColors:true,normalMap:swatch,roughness:.93,envMapIntensity:.28});
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec4 nap = texture2D(normalMap, vNormalMapUv);
      normal = normalize(tbn * vec3((nap.xy-.5)*1.65,1.0));
      diffuseColor.rgb *= .63+.74*nap.a;
    `).replace('#include <opaque_fragment>',`
      float fringe = 1.0 - saturate(dot(normal,normalize(vViewPosition)));
      outgoingLight += diffuseColor.rgb * (vec3(.145,.177,.23) + fringe*fringe*vec3(.32,.36,.39));
      #include <opaque_fragment>`);
  };
  return mat;
}

// All of the facial embroidery uses the same relief as the face. In
// particular the bridge, muzzle and chin are one continuous piece of cloth.
function cheekWidth(y:number) {
  const ruff = 9.3*falloff((y-32)/12)+2.7*falloff((y-23)/6);
  return circleRadius((y-41)/47)*(46.2+ruff+1.8*falloff((y-60)/19));
}

function faceDepth(x:number,y:number,front:number) {
  const side = abs(x);
  const cap = 42*circleRadius((y-41)/47)*front;
  const bridge = 11*falloff(x/12)*falloff((y-37)/15);
  const muzzle = 10*falloff((side-6)/11)*falloff((y-29)/8.7);
  const chin = 6*falloff(x/14)*falloff((y-18)/6);
  const cheek = 6.4*falloff((side-29)/15)*falloff((y-32)/9);
  const brow = 3*falloff((side-20)/14)*falloff((y-56)/7);
  const socket = 3.1*falloff((side-21)/9)*falloff((y-45)/8);
  return 4+cap+(bridge+muzzle+chin+cheek+brow-socket)*Math.max(0,front)**2;
}

function onFace(x:number,y:number) {
  return faceDepth(x,y,circleRadius(x/cheekWidth(y)));
}

function sculptHead(parts:T.BufferGeometry[]) {
  const face = loft(104,54,(a,t) => {
    const y = 41-47*cos(PI*t);
    const x = cheekWidth(y)*sin(a);
    const z = faceDepth(x,y,cos(a));
    const side = abs(x), front = smoothstep(z,10,32);
    const mask = 35+25*falloff(x/11)+10*falloff((side-47)/13)+1.2*sin(13*a);
    const white = (1-smoothstep(y,mask-4,mask+5))*smoothstep(z,-8,12);
    const tint = loftCol.copy(pearl).lerp(ivory,.12+.88*white);
    const temple = falloff((side-34)/15)*falloff((y-53)/21);
    const socket = falloff((side-21)/10)*falloff((y-45)/10)*front;
    const brow = falloff((side-19)/10)*falloff((y-57)/5)*front;
    const blush = falloff((side-33)/9)*falloff((y-33)/6)*front;
    const lip = falloff(x/9)*falloff((y-24)/2.6)*front;
    const earRoot = falloff((side-30)/13)*falloff((y-74)/9)*(1-smoothstep(z,6,24));
    tint.lerp(sable,.38*temple+.57*socket).lerp(ivory,.93*brow).lerp(rose,.26*blush);
    tint.multiplyScalar((.53+.47*smoothstep(y,3,25))*(1-.48*socket-.26*lip-.4*earRoot));
    return [loftPt.set(x,y,z),tint];
  });
  pile(parts,face,p => {
    const x = abs(p.x);
    if (p.z>24 && (Math.hypot(x-21,p.y-45)<10 || (x<13 && p.y<40))) return combOut.set(0,0,0);
    const cheek = smoothstep(x,16,42)*(1-smoothstep(p.y,38,58));
    return combOut.set(p.x*.046,(p.y-43)*.046-.31*cheek,-.94).normalize().multiplyScalar(.58+.49*cheek);
  },7.6,p => {
    // Fan the pile out from the bridge, continuing it over the crown.
    const u = 37*Math.atan2(p.y-39,abs(p.x)+8)+.15*p.z;
    const v = Math.hypot(p.x,p.y-39)-.58*p.z;
    return [u+.07*p.x,v];
  });

  for (const side of [-1,1]) {
    const ear = loft(40,28,(a,t) => {
      const y = 51+68*t;
      const span = 22.4*(1-t)**.57*smoothstep(t,0,.28);
      const x = side*(28+10*t+2*sin(PI*t))+span*sin(a);
      const inner = smoothstep(cos(a),.56,.9)*smoothstep(t,.24,.46)*(1-smoothstep(t,.77,.94));
      const z = -4-6*t+span*(.79*cos(a)-.62*inner)+side*span*sin(a)*.23;
      const tint = loftCol.copy(ivory).lerp(pearl,.6*t).lerp(sable,.44*smoothstep(t,.76,1));
      tint.lerp(rose,.81*inner).multiplyScalar(1-.56*inner*falloff((t-.49)/.26));
      return [loftPt.set(x,y,z),tint];
    });
    pile(parts,ear,p => {
      const tuft = falloff((p.y-82)/11);
      return combOut.set((side*37-p.x)*.055,.85+.6*tuft,.35).normalize().multiplyScalar(.42+.67*tuft);
    },5.8,p => [p.x-side*.16*p.y,p.y+.4*p.z]);
  }
}

// Constant-colour pieces join the same indexed batch as the lofts.
function tint(geometry:T.BufferGeometry, color:T.Color) {
  const count = geometry.attributes.position.count;
  const rgb = new T.BufferAttribute(new Float32Array(count*3),3);
  for (let i=0; i<count; i++) rgb.setXYZ(i,color.r,color.g,color.b);
  geometry.deleteAttribute('uv');
  return geometry.setAttribute('color',rgb);
}

function buildExpressionGeometry(): T.BufferGeometry {
  const beads:T.BufferGeometry[] = [];
  const iris = new T.Color(0xbd7237);
  const pupil = new T.Color(0x100e14);
  const sky = new T.Color(0x869bb0);
  const glint = new T.Color(0xfff7df).multiplyScalar(6);
  const thread = (path:T.Vector3[],radius:number,ink=cocoa) =>
    tint(new T.TubeGeometry(new T.CatmullRomCurve3(path),16,radius,7),ink);
  const stitch = (x:number,y:number) => point(x,y,onFace(x,y)+.18);
  for (const side of [-1,1]) {
    const cx = side*21, cy = 45;
    const centreDepth = onFace(cx,cy);
    const eyeDepth = (x:number,y:number,w:number) => {
      const plane = centreDepth-side*.39*(x-cx);
      return onFace(x,y)*(1-.8*w*w)+plane*.8*w*w+5.85*w-.36;
    };
    const eye = loft(36,24,(a,t) => {
      const u = sin(a)*sin(PI*t), v = -cos(PI*t);
      const x = cx+7.05*u, y = cy+7.85*v+.72*u*side;
      const z = eyeDepth(x,y,cos(a)*sin(PI*t));
      const rim = Math.hypot(u,v);
      const amber = smoothstep(rim,.48,.66)*(1-smoothstep(rim,.78,.96));
      const ray = .82+.18*sin(24*Math.atan2(u,v)+3*rim);
      const tintC = loftCol.copy(pupil).lerp(iris,amber*ray*(.42-.4*v));
      tintC.lerp(sky,.18*smoothstep(v,.12,.8));
      return [loftPt.set(x,y,z),tintC];
    });
    beads.push(eye);
    // A sewn upper lid and a thinner, warm lower waterline meet at the duct.
    for (const upper of [true,false]) {
      const lid = Array.from({length:17},(_,i) => {
        const a = PI*i/16;
        const dx = 7.1*cos(a)-1.55*falloff((i-16)/1.4);
        return stitch(cx+side*dx,cy+.13*dx+(upper ? 7.9 : -7.75)*sin(a));
      });
      beads.push(thread(lid,upper ? .93 : .53,upper ? pupil : cocoa));
    }
    for (const [dx,dy,radius] of [[-1.93,2.75,1.54],[2.55,-2.03,.68]]) {
      const x = cx+dx, y = cy+dy;
      const u = dx/7.05, v = (dy-.72*side*u)/7.85;
      const z = eyeDepth(x,y,circleRadius(Math.hypot(u,v)));
      const highlight = new T.SphereGeometry(radius,12,8).scale(.84,1,.48)
        .rotateZ(.4).rotateY(.39*side).translate(x,y,z+.04);
      beads.push(tint(highlight,glint));
    }
  }

  // Rounded leather, with a recessed nostril on each wing and a moist ridge.
  const leather = new T.Color(0x18151a);
  const shine = new T.Color(0x99acbe);
  beads.push(loft(48,24,(a,t) => {
    const v = -cos(PI*t), r = sin(PI*t);
    const x = 6.92*(1+.39*v)*sin(a)*r, y = 34+4.85*v;
    const nostril = falloff((abs(x)-4.45)/1.45)*falloff((y-33.6-.4*(abs(x)-4))/1.03);
    const z = onFace(x,y)-.36+(5.3-1.52*nostril)*cos(a)*r;
    const wet = falloff((x+1.35)/3.15)*falloff((y-36.33+.042*x*x)/.76);
    const tintC = loftCol.copy(leather).lerp(shine,.85*wet+.13*smoothstep(v,.24,.92));
    return [loftPt.set(x,y,z),tintC.multiplyScalar(1-.95*nostril)];
  }));
  beads.push(thread([stitch(0,31),stitch(0,28),stitch(0,25.5)],.7));
  for (const side of [-1,1]) {
    const arc = Array.from({length:13},(_,i) => {
      const t = i/12;
      return stitch(side*10.2*t,25.5-2.35*sin(PI*t)+1.32*t);
    });
    beads.push(thread(arc,.75));
    const end = arc[arc.length-1];
    beads.push(tint(new T.SphereGeometry(.77,8,6).translate(end.x,end.y,end.z),cocoa));
  }
  const merged = mergeGeometries(beads);
  beads.forEach(g => g.dispose());
  return pinGeo(merged);
}

function seatedBody(parts:T.BufferGeometry[]) {
  const chest = loft(48,28,(a,t) => {
    const v = -cos(PI*t), r = sin(PI*t)*(1-.24*v);
    const x = 39*r*sin(a), y = Math.max(0,45+48*v), z = 35*r*cos(a)-1;
    const bib = smoothstep(z,4,18)*(1-smoothstep(abs(x),12+5*sin(PI*t),26));
    const color = loftCol.copy(pearl).lerp(ivory,bib);
    const armShadow = falloff((abs(x)-22)/16)*falloff((y-49)/14)*smoothstep(z,0,23);
    color.multiplyScalar((.48+.52*smoothstep(y,0,33))*(1-.56*smoothstep(y,55,77)-.36*armShadow));
    return [loftPt.set(x,y,z),color];
  });
  pile(parts,chest,p => combOut.set(p.x*.02,-1,.18),4.7);

  for (const side of [-1,1]) {
    const haunch = loft(28,18,(a,t) => {
      const v = -cos(PI*t), r = sin(PI*t);
      const x = side*(30-4*v)+20*sin(a)*r;
      const y = Math.max(0,23+26*v);
      const z = 24*cos(a)*r-4;
      return [loftPt.set(x,y,z),loftCol.copy(pearl).lerp(sable,.14).multiplyScalar(.49+.51*t)];
    });
    pile(parts,haunch,() => combOut.set(.1*side,-1,-.7),4.8);
    const foot = loft(36,16,(a,t) => {
      const u = sin(a)*sin(PI*t), v = -cos(PI*t), w = cos(a)*sin(PI*t);
      const seam = falloff((abs(u)-.29)/.073)*smoothstep(w,.46,.86);
      const x = side*(26+4*w)+17*u;
      const y = Math.max(0,10.5+12.7*v-seam);
      const z = 23+22*w-1.45*seam;
      const color = loftCol.copy(ivory).lerp(pearl,1-smoothstep(z,21,37));
      return [loftPt.set(x,y,z),color.multiplyScalar((.66+.34*smoothstep(y,0,12))*(1-.26*seam))];
    });
    pile(parts,foot,() => combOut.set(.24*side,-.52,.82),2.9);

    // Bend the foreleg from the shoulder around the chest, curling up
    // towards the opposite mitten. The light cuffs are part of the sweep.
    const arm = new T.CatmullRomCurve3([
      point(side*23,71,9),point(side*31,59,20),point(side*30,48,31),
      point(side*20,49,40),point(side*10.7,55,43),point(side*6,60,42)
    ]);
    const steps = 30;
    const frames = arm.computeFrenetFrames(steps,false);
    const sleeve = loft(24,steps,(a,t) => {
      const i = Math.round(t*steps);
      const end = Math.max(0,1-t/.22,(t-.76)/.24);
      const radius = 11.4*circleRadius(end)*(1-.12*falloff((t-.61)/.11));
      const p = arm.getPointAt(t, loftPt).addScaledVector(frames.normals[i],radius*cos(a))
        .addScaledVector(frames.binormals[i],radius*sin(a));
      const c = loftCol.copy(pearl).lerp(ivory,smoothstep(t,.51,.7));
      const crease = falloff((t-.61)/.064);
      return [p,c.multiplyScalar((.56+.44*smoothstep(t,.16,.56))*(1-.14*crease))];
    });
    pile(parts,sleeve,p => combOut.set(-side,.04*(p.y-45),.32),3.35,p => [p.y+.34*p.z,-side*p.x+.4*p.z]);
  }
}

function brush(parts:T.BufferGeometry[]) {
  // Wrap the plume around the outside of the haunch. Compress the lower
  // fibres against the floor and let the white end flick back up.
  const tail = loft(36,54,(a,t) => {
    const turn = .17+3.61*t;
    const r = sin(PI*t)**.48*(.87+.24*t);
    const tip = smoothstep(t,.75,1);
    const ripple = 1+.047*sin(5*a+10*t)+.025*sin(9*a-14*t);
    const width = 20.8*r*ripple, depth = 25.6*r*ripple;
    const x = 7+(51-width*sin(a))*sin(turn);
    const z = 12-(51-width*sin(a))*cos(turn);
    const y = Math.max(0,22+depth*cos(a)+16*tip-5*falloff((t-.77)/.16));
    const white = smoothstep(t+.043*sin(5*a+t*8),.56,.69);
    const shade = (.44+.56*smoothstep(y,0,24))*(.68+.32*smoothstep(t,.12,.46));
    const guard = .13+.39*falloff((t-.47)/.19)*(.72+.28*cos(a));
    return [loftPt.set(x,y,z),loftCol.copy(pearl).lerp(sable,guard).lerp(ivory,white).multiplyScalar(shade)];
  });
  pile(parts,tail,p => combOut.set(12-p.z,p.x<0 ? 19 : -5,p.x-7),8.7,p => {
    const radial = Math.hypot(p.x-7,p.z-12);
    return [p.y+.66*radial,52*Math.atan2(p.z-12,p.x-7)];
  });
}

function buildScarfGeometry(): T.BufferGeometry {
  const crimson = new T.Color(0xb4122a);
  const yarn:number[] = [];
  const scarf = loft(80,36,(a,t) => {
    const b = t*tau;
    const h = Math.sign(sin(b))*abs(sin(b))**.72;
    const r = Math.sign(cos(b))*abs(cos(b))**.56;
    const piping = 1.66*falloff((abs(h)-.81)/.13)-1.1*falloff((abs(h)-.64)/.085);
    const fold = 1.22*sin(3*a+1.8*h)+.64*sin(5*a-h)+.32*sin(10*a+3*h);
    const x = (33+11*r+piping+fold)*sin(a);
    const y = 83+13*h-2.1*cos(a)+2.7*sin(a)+1.2*sin(2*a+.2);
    const z = 2+(30+10*r+piping+fold)*cos(a);
    // Interpolate around the cylinder without a jump across the front.
    yarn.push(sin(a),cos(a),h);
    const shade = (.68+.32*r)*(1-.41*falloff((abs(h)-.64)/.085))*(1-.42*smoothstep(h,.64,1));
    return [loftPt.set(x,y,z),loftCol.copy(crimson).multiplyScalar(shade)];
  },true);
  scarf.setAttribute('yarn',new T.Float32BufferAttribute(yarn,3));
  return pinGeo(scarf);
}

function buildBellGeometry(): T.BufferGeometry {
  const brass = new T.Color(0xffbb4a);
  const cavity = new T.Color(0x190e07);
  const shell = loft(48,26,(a,t) => {
    const v = -cos(PI*t), r = sin(PI*t);
    const x = 7.3*sin(a)*r, y = 7.45*v, z = 7.3*cos(a)*r;
    const slot = Math.min(abs(x),abs(z))<.6 && v<-.39;
    const eyelet = Math.hypot(Math.min(abs(x),abs(z)),y+3.2)<1.37;
    const tintC = loftCol.copy(brass).multiplyScalar(.53+.47*smoothstep(v,-.6,.6));
    return [loftPt.set(x,y,z),slot || eyelet ? cavity : tintC];
  });
  const lip = tint(new T.TorusGeometry(7.25,.63,8,32).rotateX(PI/2),brass);
  const loop = tint(new T.TorusGeometry(2.9,.89,8,20).rotateX(-.58).translate(0,9,-1.2),brass);
  const cord = new T.CatmullRomCurve3([
    point(-4,13,-13),point(-3,13,-6),point(0,9,-.6),point(2,12,0),point(2,15,-11)
  ]);
  const knot = tint(new T.TubeGeometry(cord,24,1.08,7),new T.Color(0xe99729));
  const parts = [shell, lip, loop, knot];
  const merged = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return pinGeo(merged);
}

type FoxGeometryCache = {
  coat: T.BufferGeometry;
  hood: T.BufferGeometry;
  eyes: T.BufferGeometry;
  scarf: T.BufferGeometry;
  bell: T.BufferGeometry;
};

let foxCache: FoxGeometryCache | null = null;

function getFoxGeometries(): FoxGeometryCache {
  if (foxCache) return foxCache;
  const coatParts: T.BufferGeometry[] = [];
  seatedBody(coatParts);
  brush(coatParts);
  const coat = pinGeo(mergeGeometries(coatParts));
  coatParts.forEach(g => g.dispose());

  const hoodParts: T.BufferGeometry[] = [];
  sculptHead(hoodParts);
  const hood = pinGeo(mergeGeometries(hoodParts));
  hoodParts.forEach(g => g.dispose());

  foxCache = {
    coat,
    hood,
    eyes: buildExpressionGeometry(),
    scarf: buildScarfGeometry(),
    bell: buildBellGeometry(),
  };
  return foxCache;
}

function knittedScarf(body:T.Group, scarfGeo:T.BufferGeometry) {
  const knit = new T.MeshStandardMaterial({vertexColors:true,roughness:.94});
  knit.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 yarn; varying vec3 stitch;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nstitch = yarn;');
    shader.fragmentShader = 'varying vec3 stitch;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // Ten Nordic stars. Keep the pattern legible after the individual
        // knit loops fall below one pixel on a distant or mobile view.
        float turn = atan(stitch.x,stitch.y) * 1.59154943;
        vec2 repeatPos = vec2(turn,stitch.z*.5);
        vec2 grid = repeatPos*14.;
        float resolved = 1.-smoothstep(.35,1.2,max(fwidth(grid.x),fwidth(grid.y)));
        vec2 cell = fract(grid+.5)-.5;
        float rib = cos(6.2831853*(abs(cell.x)*1.76-cell.y*.54-.42));
        vec2 q = abs(vec2(fract(turn+.5)-.5,repeatPos.y)-resolved*cell*.025);
        float major = max(q.x,q.y);
        float minor = min(q.x,q.y);
        float spoke = abs(major-.153)*.54+minor-.086;
        float diagonal = abs((major+minor)*.7071-.191)*.53+(major-minor)*.7071-.089;
        vec2 pixel = fwidth(repeatPos);
        float aa = clamp(max(pixel.x,pixel.y)*.5,.009,.069);
        float motif = min(spoke,diagonal);
        float wool = 1.-smoothstep(-aa,aa,motif);
        float seed = abs(q.x-.5)+q.y-.114;
        float couch = abs(q.y-.39)-.023+.009*cos(37.6991*turn);
        float gold = 1.-smoothstep(-aa,aa,min(min(seed,couch),q.x+q.y-.058));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.,.86,.65),wool);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.,.55,.12),gold);
        diffuseColor.rgb *= 1.+resolved*(.245*rib-.13*cos(6.2831853*cell.y));`)
      .replace('#include <opaque_fragment>',`
        outgoingLight += diffuseColor.rgb * vec3(.23,.15,.14);
        #include <opaque_fragment>`);
  };
  body.add(new T.Mesh(scarfGeo,knit));
}

function jingleBell(body:T.Group, bellGeo:T.BufferGeometry) {
  const metal = new T.MeshStandardMaterial({
    vertexColors:true,metalness:.74,roughness:.22,envMapIntensity:1.28
  });
  // The lean renderer has no environment probe. Reflect the tall window
  // and warm hearth in view space so the brass still reads as polished.
  metal.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',`
      #ifndef USE_ENVMAP
        vec3 ray = reflect(-normalize(vViewPosition), normal);
        vec2 pane = abs(ray.xy-vec2(-.36,.43));
        float windowLight = (1.-smoothstep(.08,.23,pane.x))*(1.-smoothstep(.27,.5,pane.y));
        float fireLight = smoothstep(.62,.99,dot(ray,vec3(.83,-.37,.41)));
        outgoingLight += diffuseColor.rgb*(.24+windowLight*vec3(2.,2.7,3.7)+fireLight*vec3(1.9,.79,.26));
      #endif
      #include <opaque_fragment>`);
  };
  const bell = new T.Mesh(bellGeo,metal);
  bell.position.set(-23.5,66,46);
  bell.rotation.z = -.12;
  body.add(bell);
}

export function snowFox(parent:T.Group):T.Group {
  const { coat, hood, eyes, scarf, bell } = getFoxGeometries();
  const body = new T.Group();
  body.position.x = 5;
  body.rotation.y = -.24;
  parent.add(body);

  const fur = fleece();
  body.add(new T.Mesh(coat,fur));
  knittedScarf(body, scarf);
  jingleBell(body, bell);

  // Keep the pivot inside the cowl as the existing animation looks up.
  const head = new T.Group();
  head.position.y = 84;
  body.add(head);
  head.add(new T.Mesh(hood,fur));
  const glass = new T.MeshStandardMaterial({vertexColors:true,roughness:.24,envMapIntensity:.39});
  head.add(new T.Mesh(eyes,glass));
  return head;
}
