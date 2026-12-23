import * as THREE from 'three';
import { rime } from './rime';
import type { TreeSpecies, TreeThemeId } from '@/state/cabinState';
import { canopyExposure, growFir } from './firBranches';
import { hangDistance, type HangingKind } from './hanging';

const tint: Record<TreeThemeId, THREE.Vector3> = {
  emerald: new THREE.Vector3(1,1,1), champagne: new THREE.Vector3(1.56,1.1,.89),
  rose: new THREE.Vector3(1.7,.88,1.34), frost: new THREE.Vector3(1.19,1.27,1.83)
};

// Local Y spans the twig. For a horizontal shoot, -Z faces the sky.
// The two resolutions share their centre lines, widths and random sequence.
function needleSpray(random:()=>number, count:number, detail:boolean, widthScale:number, pine:boolean) {
  const points:number[]=[],tones:number[]=[],indices:number[]=[];
  for(let i=0;i<count;i++) {
    const bundle=Math.floor(i/3);
    const y=pine?(bundle+.4)*3/count:(i+random())/count;
    const side=i%2?1:-1;
    const bud=y**5;
    // Flat lateral fans, with a shorter rank curling over the top of the twig.
    // Pine fascicles instead share a base and open in threes.
    const crest=!pine && i%5===2;
    const elevation=(crest?1.04:.12)+.18*Math.sin(10*y+side)+.29*bud;
    const angle=pine ? bundle*2.39996+(i%3-1)*.31
      : (side>0?0:Math.PI)-side*(elevation+(random()-.5)*.91);
    const c=Math.cos(angle),s=Math.sin(angle);
    const length=(.84+.31*random())*(crest?.79:1)*(1-.2*bud);
    const reach=(9.3+4.2*random())*length*(1-.41*bud);
    const lift=(pine?1.52:1)*(.112+.137*random()+.17*bud)*length;
    const halfWidth=(.56+.24*random())*widthScale;
    const tone=.85+.29*random();
    const sweep=Math.atan2(lift*46,reach);
    const along=Math.cos(sweep)/46,across=Math.sin(sweep);
    const roll=.44*Math.sin(i*7.38)+.19*Math.cos(y*13);
    const curl=(pine?.52:1.16)+.54*Math.sin(i*4.61);
    const base=points.length/3;

    function vertex(t:number,edge:number,width:number) {
      const twist=roll*(.36+.64*t);
      const cross=edge*width*halfWidth;
      const flat=cross*Math.cos(twist);
      const ridge=(1-Math.abs(edge))*width*halfWidth*.19;
      const offset=cross*Math.sin(twist)+ridge;
      const radial=.68+(reach-.68)*t-flat*across;
      const forward=y+lift*t*(.7+.3*t)+flat*along;
      points.push(c*radial-s*offset,forward,s*radial+c*offset-curl*t*t);
      tones.push(tone*(.6+.45*Math.sqrt(t))*(1+.065*edge+.34*ridge));
    }
    if(detail) {
      // A shallow keel catches light continuously along the waxy upper face.
      for(let row=0;row<4;row++) {
        const t=[0,.37,.81,1][row];
        const width=[.21,1,.69,pine?.035:.17][row];
        for(let k=0;k<3;k++) {
          vertex(t,k-1,width);
          if(!row || !k)continue;
          const v=base+3*row+k;
          indices.push(v-4,v-3,v,v-4,v,v-1);
        }
      }
    } else {
      vertex(0,0,.21);
      vertex(.41,-1,1);
      vertex(1,-1,pine?.19:.35);
      vertex(1,1,pine?.19:.35);
      vertex(.41,1,1);
      indices.push(base,base+1,base+4,base+1,base+2,base+4,base+2,base+3,base+4);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('tone',new THREE.Float32BufferAttribute(tones,1));
  geometry.computeVertexNormals();
  return geometry;
}

export type SpruceTreeRig = ReturnType<typeof buildSpruceTree>;

const LAMP_SLAB_H = 75;
const LAMP_SLAB_COUNT = 22;
const SHADOW_SLAB_H = 53;
const SHADOW_SLAB_COUNT = 30;

export function buildSpruceTree(reference:number[][],compact:boolean,species:TreeSpecies,lean=false) {
  let seed=43567;
  const random=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const {wood,shoots,anchorCount,lamps,pendants,photoHooks,giftHooks}=growFir(reference,random,species);
  const group=new THREE.Group();
  const uniforms={ tint:{value:tint.emerald.clone()}, light:{value:1}, fade:{value:1},
    rim:{value:new THREE.Vector3()}, fire:{value:1}, pixel:{value:1} };
  const woodGeo=new THREE.CylinderGeometry(.86,1,1,9,1,false).translate(0,.5,0);
  const startSeed=seed;
  // High device pixel ratio alone should never trigger macro geometry.
  const count=lean?72:compact?82:108;
  const pine=species==='pine';
  const shade=new THREE.InstancedBufferAttribute(new Float32Array(shoots.length*4),4);
  const exposure=new THREE.InstancedBufferAttribute(canopyExposure(shoots,species),2);
  // Wider shoulders compensate for the single-sample software target.
  const widthScale=lean?1.25:compact?1.29:1.12;
  const spray=needleSpray(random,count,false,widthScale,pine);
  if(!lean)seed=startSeed;
  const macro=lean?null:needleSpray(random,count,true,widthScale,pine);

  // Pre-bucket lamps by Y slab (+/-150 overlap) in original order for exact, O(1)-slab nearest lookup.
  const lampCount = lamps.length;
  const lampXYZ = new Float64Array(lampCount * 3);
  const lampSlabs: number[][] = Array.from({ length: LAMP_SLAB_COUNT }, () => []);
  for (let li = 0; li < lampCount; li++) {
    const l = lamps[li];
    lampXYZ[li * 3] = l.x;
    lampXYZ[li * 3 + 1] = l.y;
    lampXYZ[li * 3 + 2] = l.z;
    const lo = Math.max(0, Math.floor((-l.y - 150) / LAMP_SLAB_H));
    const hi = Math.min(LAMP_SLAB_COUNT - 1, Math.floor((-l.y + 150) / LAMP_SLAB_H));
    for (let s = lo; s <= hi; s++) lampSlabs[s].push(li);
  }

  let leaves!:THREE.InstancedMesh;
  const direction=new THREE.Vector3(),scale=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0);
  const rotation=new THREE.Quaternion(),matrix=new THREE.Matrix4();
  const lateral=new THREE.Vector3(),up=new THREE.Vector3();
  for(const isWood of [true,false]) {
    const parts=isWood?wood:shoots;
    const geometry=isWood?woodGeo:spray;
    const material=new THREE.ShaderMaterial({
      uniforms,side:isWood?THREE.FrontSide:THREE.DoubleSide,
      defines:isWood?{BARK:1}:{},
      vertexShader:`
        uniform vec3 tint,rim;
        uniform float light,fire;
        // A subpixel triangle may miss the pixel centre. Interpolate inside
        // its covered samples so extrapolated lighting cannot blow out to white.
        centroid varying vec3 albedo;
        #ifdef BARK
          varying vec3 bark;
        #else
          attribute float tone;
          attribute vec2 exposure;
          attribute vec3 nearestLamp;
          attribute vec4 shade;
          uniform float pixel;
        #endif
        void main(){
          vec4 p=instanceMatrix*vec4(position,1.);
          mat3 world=mat3(modelMatrix);
          mat3 basis=mat3(instanceMatrix);
          vec3 sq=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
          vec3 n=normalize(world*(basis*(normal/sq)));
          #ifdef BARK
            bark=p.xyz;
            float depth=clamp(length(p.xz)/clamp((-p.y-120.)*.375,62.,337.),0.,1.);
            float foot=smoothstep(1090.,1235.,-p.y);
            albedo=vec3(.235,.154,.085)*(.62+.17*n.z+.32*n.x+.16*n.y)*(.39+.58*max(depth,foot));
          #else
            vec3 eye=normalize(cameraPosition-(modelMatrix*p).xyz);
            float along=clamp(position.y,0.,1.);
            float openSky=mix(exposure.x,exposure.y,along);
            float age=fract(dot(instanceMatrix[3].xyz,vec3(.417,.311,.143)));
            float resolved=smoothstep(.49,2.7,.029*sqrt(sq.y)*pixel);
            // Filter the orientation response of subpixel blades, retaining
            // whole-shoot shadows even without temporal sampling on mobile.
            float sky=abs(dot(n,vec3(-.27,.9,.34)));
            float diffuse=mix(.61,sky,.32+.68*resolved);
            float growth=clamp(.49*along+.31*age+.2*diffuse,0.,1.);
            vec3 green=mix(vec3(.083,.185,.119),vec3(.222,.369,.183),growth);
            green*=.76+.36*diffuse;
            vec3 outward=normalize(world*vec3(p.x,.001,p.z));
            float edge=1.-smoothstep(.02,.58,abs(dot(outward,eye)));
            float fireSide=max(0.,outward.x)*smoothstep(340.,985.,-p.y);
            vec3 window=rim*(.035+.64*edge*edge)*(.52+.48*diffuse);
            vec3 hearth=vec3(.129,.063,.014)*fire*fireSide*(.51+.49*abs(n.x));

            // Nearby bulbs light both sides of a thin blade. Keep the broad
            // transmitted lobe at distance and reveal the wax only up close.
            vec3 toLamp=nearestLamp-p.xyz;
            float dist2=dot(toLamp,toLamp);
            vec3 ray=world*toLamp;
            vec3 l=ray*inversesqrt(max(dot(ray,ray),1.e-10));
            float incidence=dot(n,l);
            float through=clamp(-incidence*dot(n,eye),0.,1.);
            float scatter=.39+.34*abs(incidence)+.24*through;
            float glow=light*(1.-smoothstep(2400.,9500.,dist2))/(1.+dist2*.0021);
            vec3 gold=vec3(.58,.358,.084)*glow*mix(.6,scatter,.45+.55*resolved);
            vec3 halfRay=l+eye;
            float glint=abs(dot(n,halfRay))*inversesqrt(max(.001,dot(halfRay,halfRay)));
            float wax=abs(dot(n,vec3(-.356,.751,.556)));
            vec3 specular=vec3(.111,.122,.105)*pow(wax,14.)*openSky
              +vec3(.39,.245,.073)*pow(glint,22.)*glow;

            vec3 offset=p.xyz-shade.xyz;
            float shadow=smoothstep(.34,2.55,length(offset)/max(1.,shade.w));
            float value=mix(.88,tone,.55+.45*resolved);
            vec3 bounce=vec3(.021,.052,.043)*(1.-openSky);
            vec3 ambient=(green*tint+window+hearth)*openSky+bounce;
            albedo=((ambient+gold)*value+specular*(.09+.76*resolved))*mix(.43,1.,shadow);
          #endif
          albedo*=1.+(light-1.)*.44;
          gl_Position=projectionMatrix*modelViewMatrix*p;
          #ifndef BARK
          #endif
        }`,
      fragmentShader:`centroid varying vec3 albedo;
        #ifdef BARK
          varying vec3 bark;
          float grain(vec2 uv){
            vec2 i=floor(uv),f=fract(uv); f=f*f*(3.-2.*f);
            vec4 hash=fract(sin(dot(i,vec2(41.,79.))+vec4(0.,41.,79.,120.))*13758.54);
            return mix(mix(hash.x,hash.y,f.x),mix(hash.z,hash.w,f.x),f.y);
          }
        #endif
        uniform float fade;
        void main(){
          vec3 color=albedo*fade;
          #ifdef BARK
            vec2 uv=vec2(atan(bark.z,bark.x)*9.55,bark.y*.084);
            uv.x+=1.6*grain(uv*.38)+.23*sin(bark.y*.51);
            float plate=grain(uv);
            float fissure=smoothstep(.12,.47,plate+.16*grain(uv*3.7));
            color*=.31+.52*fissure+.37*grain(uv*2.2)+.47*(grain(uv*vec2(5.,12.))-.5);
            color*=.32+.68*smoothstep(-1259.,-1234.,bark.y);
          #endif
          gl_FragColor=vec4(pow(max(color,vec3(0.)),vec3(2.16)),1.);
          #ifndef BARK
            // Coverage mask in the private HDR target, consumed by FilmGate.
            gl_FragColor.a=0.;
          #endif
        }`
    });
    const mesh=new THREE.InstancedMesh(geometry,material,parts.length);
    const warmth=isWood?null:new THREE.InstancedBufferAttribute(new Float32Array(parts.length*3),3);
    if(warmth) {
      geometry.setAttribute('exposure',exposure);
      macro?.setAttribute('exposure',exposure);
      geometry.setAttribute('shade',shade);
      macro?.setAttribute('shade',shade);
      geometry.setAttribute('nearestLamp',warmth);
      macro?.setAttribute('nearestLamp',warmth);
      leaves=mesh;
    } else {
      // A single tapered stem keeps knots and vertical ridges continuous across whorls.
      const trunk=new THREE.CylinderGeometry(1,1,1064,72,224).translate(0,-728,0);
      const pos=trunk.attributes.position;
      for(let j=0;j<pos.count;j++) {
        const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
        const t=(-y-196)/1064,a=Math.atan2(z,x);
        const r=(2+20*t**1.25)*(1+.032*Math.sin(11*a+y*.034)+.037*Math.cos(5*a-y*.06)+.018*Math.sin(29*a+y*.1)+.22*t**58);
        pos.setXYZ(j,x*r+1.45*Math.sin(y*.025),y,z*r+1.35*Math.sin(y*.052));
      }
      trunk.computeVertexNormals();
      const stem=new THREE.InstancedMesh(trunk,material,1);
      stem.setMatrixAt(0,matrix.identity());
      group.add(stem);
    }
    const warmthArr = warmth ? (warmth.array as Float32Array) : null;
    for (let i = 0; i < parts.length; i++) {
      const { start, end, radius } = parts[i];
      direction.subVectors(end,start);
      scale.set(radius,direction.length(),radius);
      direction.normalize();
      if(isWood || Math.abs(direction.y)>.98) {
        rotation.setFromUnitVectors(axis,direction);
        matrix.compose(start,rotation,scale);
      } else {
        lateral.crossVectors(axis,direction).normalize();
        lateral.applyAxisAngle(direction,(random()-.5)*.95);
        up.crossVectors(lateral,direction);
        scale.x*=.81+.33*random();
        scale.z*=.72+.54*random();
        matrix.makeBasis(lateral,direction,up).scale(scale).setPosition(start);
      }
      mesh.setMatrixAt(i,matrix);
      if(warmthArr){
        const mx=(start.x+end.x)*.5, my=(start.y+end.y)*.5, mz=(start.z+end.z)*.5;
        let bestIdx=0, min=Infinity;
        const slabIdx=Math.floor(-my/LAMP_SLAB_H);
        if (slabIdx >= 0 && slabIdx < LAMP_SLAB_COUNT) {
          const bucket = lampSlabs[slabIdx];
          for (let b = 0; b < bucket.length; b++) {
            const li = bucket[b];
            const ly = lampXYZ[li * 3 + 1];
            const dy = ly - my;
            if (Math.abs(dy) > 150) continue;
            const dx = lampXYZ[li * 3] - mx;
            const dz = lampXYZ[li * 3 + 2] - mz;
            const distance = dx * dx + dy * dy + dz * dz;
            if (distance < min) { min = distance; bestIdx = li; }
          }
        } else {
          for (let li = 0; li < lampCount; li++) {
            const dy = lampXYZ[li * 3 + 1] - my;
            if (Math.abs(dy) > 150) continue;
            const dx = lampXYZ[li * 3] - mx;
            const dz = lampXYZ[li * 3 + 2] - mz;
            const distance = dx * dx + dy * dy + dz * dz;
            if (distance < min) { min = distance; bestIdx = li; }
          }
        }
        const i3 = i * 3;
        warmthArr[i3] = lampXYZ[bestIdx * 3];
        warmthArr[i3 + 1] = lampXYZ[bestIdx * 3 + 1];
        warmthArr[i3 + 2] = lampXYZ[bestIdx * 3 + 2];
      }
    }
    group.add(mesh);
  }
  if(macro)leaves.addEventListener('dispose',()=> (leaves.geometry===spray ? macro : spray).dispose());
  if(species==='snow')group.add(rime(shoots,uniforms.light,uniforms.fade,lean,exposure));
  function castShadows(objects:Map<string,{position:THREE.Vector3;size:number}>){
    const objList = Array.from(objects.values());
    const objCount = objList.length;
    const shadeArr = shade.array as Float32Array;
    if (objCount === 0) {
      shadeArr.fill(0);
      shade.needsUpdate = true;
      return;
    }
    const objData = new Float64Array(objCount * 5);
    const slabs: number[][] = Array.from({ length: SHADOW_SLAB_COUNT }, () => []);
    for (let oi = 0; oi < objCount; oi++) {
      const { position, size } = objList[oi];
      const base = oi * 5;
      objData[base] = position.x;
      objData[base + 1] = position.y;
      objData[base + 2] = position.z;
      objData[base + 3] = 1 / (size * size);
      objData[base + 4] = 16 * size;
      const lo = Math.max(0, Math.floor((-position.y - 106) / SHADOW_SLAB_H));
      const hi = Math.min(SHADOW_SLAB_COUNT - 1, Math.floor((-position.y + 106) / SHADOW_SLAB_H));
      for (let s = lo; s <= hi; s++) slabs[s].push(oi);
    }
    for (let index = 0; index < shoots.length; index++) {
      const { start, end } = shoots[index];
      const mx = start.x + (end.x - start.x) * .56;
      const my = start.y + (end.y - start.y) * .56;
      const mz = start.z + (end.z - start.z) * .56;
      let nearest = Infinity;
      const i4 = index * 4;
      shadeArr[i4] = 0; shadeArr[i4 + 1] = 0; shadeArr[i4 + 2] = 0; shadeArr[i4 + 3] = 0;
      const slabIdx = Math.floor(-my / SHADOW_SLAB_H);
      if (slabIdx >= 0 && slabIdx < SHADOW_SLAB_COUNT) {
        const bucket = slabs[slabIdx];
        for (let b = 0; b < bucket.length; b++) {
          const base = bucket[b] * 5;
          const py = objData[base + 1];
          const dy = my - py;
          if (Math.abs(dy) > 106) continue;
          const dx = mx - objData[base];
          const dz = mz - objData[base + 2];
          const distance = (dx * dx + dy * dy + dz * dz) * objData[base + 3];
          if (distance >= nearest) continue;
          nearest = distance;
          shadeArr[i4] = objData[base];
          shadeArr[i4 + 1] = py;
          shadeArr[i4 + 2] = objData[base + 2];
          shadeArr[i4 + 3] = objData[base + 4];
        }
      } else {
        for (let oi = 0; oi < objCount; oi++) {
          const base = oi * 5;
          const py = objData[base + 1];
          const dy = my - py;
          if (Math.abs(dy) > 106) continue;
          const dx = mx - objData[base];
          const dz = mz - objData[base + 2];
          const distance = (dx * dx + dy * dy + dz * dz) * objData[base + 3];
          if (distance >= nearest) continue;
          nearest = distance;
          shadeArr[i4] = objData[base];
          shadeArr[i4 + 1] = py;
          shadeArr[i4 + 2] = objData[base + 2];
          shadeArr[i4 + 3] = objData[base + 4];
        }
      }
    }
    shade.needsUpdate=true;
  }
  // Added transition leaders are visual only. Keep the legacy anchor lattice
  // for old manual positions and auto-seed placement so saved trees do not
  // jump when the silhouette gains connective branches.
  const tips=shoots.slice(0,anchorCount).map(s=>s.end).filter(p=>p.y<=-265 && p.y>=-1072 && Math.hypot(p.x,p.z)>35);
  // Keep the outer shell of each branch tier. An interior bud is a valid
  // legacy attachment, but a poor target for a finger or a new pendant.
  const radial=new Float32Array(32*22);
  const sector=(p:THREE.Vector3)=>Math.floor((Math.atan2(p.x,p.z)+Math.PI)*16/Math.PI)%32;
  const band=(p:THREE.Vector3)=>Math.floor((-p.y-262)/40);
  for(const tip of tips){
    const cell=band(tip)*32+sector(tip);
    radial[cell]=Math.max(radial[cell],Math.hypot(tip.x,tip.z));
  }
  const exposed=tips.filter(tip=>{
    const offset=band(tip)*32, i=sector(tip);
    const edge=Math.max(radial[offset+i],radial[offset+(i+31)%32],radial[offset+(i+1)%32]);
    return Math.hypot(tip.x,tip.z)>=edge-28;
  });
  // The picker chooses the canopy depth. A stored centre is already in tree
  // space, including integer coordinates from older cards.
  function support([x,y,z]:number[],kind:HangingKind){
    return new THREE.Vector3(x,y+hangDistance(kind,1),z);
  }
  return {group,lamps,castShadows,pendants,photoHooks,giftHooks,tips:exposed,support,compact,
    update(theme: TreeThemeId, light: number, galaxy: number, blend: number, sky:THREE.Vector2,time:number,pixel:number) {
    uniforms.pixel.value=pixel;
    if(macro)leaves.geometry=pixel>=2.25 ? macro : spray;
    uniforms.tint.value.lerp(tint[theme],blend);
    uniforms.light.value=light*(1-.88*galaxy);
    uniforms.fade.value=1-.32*galaxy;
    const flash=sky.y*(.91+.19*Math.sin(time*2.4));
    uniforms.rim.value.set(.057+.115*flash,.094+.032*sky.x+.053*flash,.151+.058*sky.x);
    uniforms.fire.value=(1.3-.3*(sky.x+sky.y))*(compact?1:1+.045*Math.sin(time*5.4));
  }};
}
