import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bell, silkBow } from './keepsakes';
import { pegWall, hearthCentre, hearthAngle } from './optics';

let cachedWreathSprigs: T.BufferGeometry | null = null;
let cachedWreathRing: T.BufferGeometry | null = null;

// Build all 185 x 26 = 4,810 wreath needles directly into pre-allocated typed
// arrays from a single 4-sided unit ConeGeometry template, avoiding 4,810
// ConeGeometry + BufferAttribute allocations and mergeGeometries overhead.
function getWreathSprigs(): T.BufferGeometry {
  if (cachedWreathSprigs) return cachedWreathSprigs;
  const unitCone = new T.ConeGeometry(1.22, 1, 4).translate(0, .5, 0);
  const srcPos = unitCone.getAttribute('position') as T.BufferAttribute;
  const srcNorm = unitCone.getAttribute('normal') as T.BufferAttribute;
  const srcUv = unitCone.getAttribute('uv') as T.BufferAttribute;
  const srcIdx = unitCone.getIndex()!;
  const vPerCone = srcPos.count;
  const iPerCone = srcIdx.count;
  const coneCount = 185 * 26;

  const positions = new Float32Array(coneCount * vPerCone * 3);
  const normals = new Float32Array(coneCount * vPerCone * 3);
  const uvs = new Float32Array(coneCount * vPerCone * 2);
  const indices = new Uint32Array(coneCount * iPerCone);

  const pArr = srcPos.array as Float32Array;
  const nArr = srcNorm.array as Float32Array;
  const uArr = srcUv.array as Float32Array;
  const iArr = srcIdx.array;

  let vBase = 0;
  let iOffset = 0;
  for (let i = 0; i < 185; i++) {
    const a = i * 2.4;
    const r = 97 + 21 * Math.sin(i * 37);
    const sinA = Math.sin(a), cosA = Math.cos(a);
    const x = r * cosA, y = r * sinA, z = 16 * Math.cos(i * 7);
    for (let j = 0; j < 26; j++) {
      const angle = a + 1.4 + (j % 2 ? 1 : -1) * (.58 + .51 * Math.cos(i * j));
      const h = 17 + 9 * Math.sin(j * 14 + i);
      const rx = .38 * Math.sin(j + i);
      const rz = angle - Math.PI / 2;
      const cx = Math.cos(rx), sx = Math.sin(rx);
      const cz = Math.cos(rz), sz = Math.sin(rz);
      const tx = x - j * .87 * sinA;
      const ty = y + j * .87 * cosA;
      const invH = 1 / h;

      let pOut = vBase * 3;
      let uOut = vBase * 2;
      for (let k = 0; k < vPerCone; k++) {
        const k3 = k * 3;
        const px0 = pArr[k3];
        const py0 = pArr[k3 + 1] * h;
        const pz0 = pArr[k3 + 2];
        // rotateX(rx): y1 = py0*cx - pz0*sx, z1 = py0*sx + pz0*cx
        const y1 = py0 * cx - pz0 * sx;
        const z1 = py0 * sx + pz0 * cx;
        // rotateZ(rz): x2 = px0*cz - y1*sz, y2 = px0*sz + y1*cz
        positions[pOut] = px0 * cz - y1 * sz + tx;
        positions[pOut + 1] = px0 * sz + y1 * cz + ty;
        positions[pOut + 2] = z1 + z;

        // Exact inverse-transpose normal for non-uniform scale (1, h, 1) followed by rotations rx, rz
        const nx0 = nArr[k3];
        const ny0 = nArr[k3 + 1] * invH;
        const nz0 = nArr[k3 + 2];
        const ny1 = ny0 * cx - nz0 * sx;
        const nz1 = ny0 * sx + nz0 * cx;
        const nx2 = nx0 * cz - ny1 * sz;
        const ny2 = nx0 * sz + ny1 * cz;
        const len = Math.hypot(nx2, ny2, nz1) || 1;
        normals[pOut] = nx2 / len;
        normals[pOut + 1] = ny2 / len;
        normals[pOut + 2] = nz1 / len;
        pOut += 3;

        const k2 = k * 2;
        uvs[uOut] = uArr[k2];
        uvs[uOut + 1] = uArr[k2 + 1];
        uOut += 2;
      }
      for (let k = 0; k < iPerCone; k++) {
        indices[iOffset + k] = vBase + iArr[k];
      }
      vBase += vPerCone;
      iOffset += iPerCone;
    }
  }
  unitCone.dispose();

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setIndex(new T.BufferAttribute(indices, 1));
  geo.dispose = () => {};
  cachedWreathSprigs = geo;
  return geo;
}

function getWreathRing(): T.BufferGeometry {
  if (!cachedWreathRing) {
    cachedWreathRing = new T.TorusGeometry(101, 13, 14, 72);
    cachedWreathRing.dispose = () => {};
  }
  return cachedWreathRing;
}

export function trimmings(glass=false) {
  const group=new T.Group();
  const cord:T.BufferGeometry[]=[],brass:T.BufferGeometry[]=[],bulbs:T.Vector3[]=[];
  const addCord=(points:T.Vector3[],r:number)=>{
    const path=new T.CatmullRomCurve3(points);
    cord.push(new T.TubeGeometry(path,48,r,6));
    return path;
  };
  // Hook nails and three catenaries through the centres of the wooden pegs.
  for(const [x1,y1,x2,y2] of [[-500,353,-309,376],[-495,559,-311,567],[-502,761,-304,747]]) {
    const left=pegWall(-654,-y1+32,10),right=pegWall(-148,-y2+26,10);
    const wire=addCord([left,pegWall(x1,-y1,12),pegWall(x2,-y2,12),right],1.03);
    for(const t of [.09,.45,.54,.92]){
      const p=wire.getPointAt(t);
      bulbs.push(p);
      brass.push(new T.SphereGeometry(2.7,12,8).translate(p.x,p.y,p.z));
    }
    for(const p of [left,right]) brass.push(new T.SphereGeometry(5,12,10).translate(p.x,p.y,p.z));
  }
  // Lights fixed to the roof pitch. The short vertical pendants hang under gravity.
  const yAxis=new T.Vector3(0,1,0);
  const mantel=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyAxisAngle(yAxis,hearthAngle).add(hearthCentre);
  const starShape=new T.Shape();
  for(let j=0;j<10;j++) {
    const a=j*Math.PI/5,r=j%2?5.8:13.4;
    const px=r*Math.sin(a),py=r*Math.cos(a);
    if(j)starShape.lineTo(px,py);else starShape.moveTo(px,py);
  }
  const starTemplate=new T.ExtrudeGeometry(starShape,{depth:1.5,bevelThickness:1.1,bevelSize:.72,bevelSegments:2});
  for(const [start,end,n] of [
    [new T.Vector3(624,-232,-328),new T.Vector3(1332,159,-328),23],
    [new T.Vector3(1406,148,-328),new T.Vector3(2224,-306,-328),27],
    [mantel(-323,466,87),mantel(321,466,87),22]
  ] as const) {
    if(glass && start.z===-328)continue;
    const line=new T.LineCurve3(start,end);
    const path=addCord(Array.from({length:9},(_,i)=>{
      const p=line.getPoint(i/8);
      p.y-=Math.sin(i*Math.PI/4)**2*32;
      return p;
    }),1.55);
    for(let i=0;i<=n;i++) {
      const p=path.getPointAt(i/n);
      bulbs.push(p);
      if(i%8!==3)continue;
      const l=28+(i*23)%42;
      cord.push(new T.CylinderGeometry(.57,.57,l,6).translate(p.x,p.y-l/2,p.z));
      brass.push(starTemplate.clone().rotateY(.54*Math.sin(i)).translate(p.x,p.y-l-12,p.z));
    }
  }
  starTemplate.dispose();
  const wreath=new T.Group();wreath.position.copy(mantel(-57,755,46));wreath.rotation.y=hearthAngle;
  for(let i=0;i<185;i++){
    const a=i*2.4,r=97+21*Math.sin(i*37),x=r*Math.cos(a),y=r*Math.sin(a),z=16*Math.cos(i*7);
    if(i%5===0){
      const theta=i*.48*2.4+.17*Math.cos(i*13);
      bulbs.push(mantel(r*Math.cos(theta)-57,r*Math.sin(theta)+755,79+z*.5));
    }
    if(i%6===1)brass.push(new T.SphereGeometry(4+i%5,12,8).translate(x,y,16).rotateY(hearthAngle).translate(wreath.position.x,wreath.position.y,wreath.position.z));
  }
  const green=new T.MeshStandardMaterial({color:0x234126,roughness:.68});
  wreath.add(new T.Mesh(getWreathSprigs(),green),new T.Mesh(getWreathRing(),green));
  group.add(wreath);
  const wire=new T.MeshStandardMaterial({color:0x764725,roughness:.71});
  const gilt=new T.MeshStandardMaterial({color:0xd49d52,metalness:.79,roughness:.29});
  const flatBrass=brass.map(g=>g.index?g.toNonIndexed():g);
  const mergedBrass=mergeGeometries(flatBrass);
  flatBrass.forEach((g,i)=>{g.dispose();if(g!==brass[i])brass[i].dispose()});
  const mergedCord=mergeGeometries(cord);
  cord.forEach(g=>g.dispose());
  group.add(new T.Mesh(mergedCord,wire),new T.Mesh(mergedBrass,gilt));
  const geometry=new T.BufferGeometry().setFromPoints(bulbs);
  const uniforms={size:{value:29},brightness:{value:1}};
  const lights=new T.Points(geometry,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float size; void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*(.93+.13*cos(position.x));}`,
    fragmentShader:`uniform float brightness; void main(){vec2 p=gl_PointCoord-.5;float q=dot(p,p);gl_FragColor=vec4(brightness*(vec3(1.,.39,.081)*exp(-q*22.)*.23+vec3(1.,.69,.29)*exp(-q*429.)*2.3),1.);}`
  }));
  group.add(lights);
  const velvet=new T.MeshStandardMaterial({color:0x720c1c,side:T.DoubleSide,roughness:.55});
  const knot=new T.Mesh(silkBow(),velvet);
  knot.position.set(0,110,34);
  knot.scale.setScalar(106);
  wreath.add(knot);
  for(const s of [-1,1]) {
    const chime=bell('burgundy');
    chime.scale.setScalar(29);
    chime.rotation.z=s*.27;
    chime.position.set(s*21,62+s*8,46);
    wreath.add(chime);
  }
  return {group,update(scale:number,light:number,galaxy:number){
    uniforms.size.value=scale*41;
    uniforms.brightness.value=light*(1-galaxy*.84);
    gilt.envMapIntensity=.83-.65*galaxy;
  }};
}
