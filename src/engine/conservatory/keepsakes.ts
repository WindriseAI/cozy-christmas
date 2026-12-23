import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GiftKind, GiftPalette } from '@/state/cabinState';

const cloth = { champagne:0xb3824e, burgundy:0x750f24, emerald:0x103d32, rose:0xc67b70 };
const metal = { champagne:0xeac586, burgundy:0xd49750, emerald:0xcfa760, rose:0xefa980 };
const gold = (color:number) => new T.MeshStandardMaterial({color,metalness:.81,roughness:.265,side:T.DoubleSide});
const cube = (x:number,y:number,z:number,r=.023) => new RoundedBoxGeometry(x,y,z,3,r);
const ring = (r:number,y:number,t=.014) => new T.TorusGeometry(r,t,10,80).rotateX(Math.PI/2).translate(0,y,0);
const join = (parts:T.BufferGeometry[]) => {
  const flat=parts.map(p=>p.index?p.toNonIndexed():p);
  const merged=mergeGeometries(flat,false);
  flat.forEach((p,i)=>{p.dispose();if(p!==parts[i])parts[i].dispose();});
  return merged!;
};

function pin<G extends T.BufferGeometry>(g: G): G {
  g.dispose = () => {};
  return g;
}

let bowTemplate: T.BufferGeometry | null = null;
let bellCastCache: T.BufferGeometry | null = null;

// Sweep a cambered strip along two hand-tied loops and a pair of hanging tails.
export function silkBow() {
  if (!bowTemplate) {
    const pieces:T.BufferGeometry[]=[cube(.21,.19,.24,.07).rotateZ(-.12)];
    const p=new T.Vector3(),tangent=new T.Vector3(),cross=new T.Vector3();
    for(const s of [-1,1]) for(const tail of [false,true]) {
      const path=tail ? [[0,0,0],[.145,-.085,.035],[.28,-.31,.065],[.36,-.54,.115],[.49,-.79,.136]]
        : [[0,0,0],[.24,.224,-.042],[.49,.289,-.086],[.58,.135,.015],[.46,.029,.116],[.21,.024,.069],[0,0,0]];
      const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(s*x*(s>0?.94:1.05),y*(s>0?1:.81),z)));
      const strip=new T.PlaneGeometry(1,1,8,38);
      const pos=strip.attributes.position;
      for(let j=0;j<=38;j++) {
        const t=j/38;
        curve.getPoint(t,p);
        curve.getTangent(t,tangent);
        cross.set(-tangent.y,tangent.x,0).normalize();
        const twist=tail?.73*Math.sin(t*7+s*.45):.98+.55*Math.cos(t*5+s);
        const width=(tail?.104:.151)*(.55+.45*Math.sin(t*2.88));
        for(let i=0;i<=8;i++) {
          const a=i/4-1;
          const w=a*width*Math.cos(twist);
          const fold=.022*(1-a*a)+.009*Math.cos(7*a+t*2)+.005*Math.sin(t*13)*a;
          pos.setXYZ(j*9+i,p.x+cross.x*w,p.y+cross.y*w+(tail&&j===38?.065*(1-Math.abs(a)):0),p.z+a*width*Math.sin(twist)+fold);
        }
      }
      strip.computeVertexNormals();
      pieces.push(strip);
    }
    bowTemplate = join(pieces);
  }
  return bowTemplate.clone();
}

function parcel(group:T.Group,palette:GiftPalette) {
  const fabric=new T.MeshPhysicalMaterial({color:cloth[palette],roughness:.73,sheen:.49,sheenRoughness:.73,sheenColor:new T.Color(cloth[palette]).multiplyScalar(1.25)});
  const satin=new T.MeshPhysicalMaterial({color:metal[palette],side:T.DoubleSide,metalness:.32,roughness:.45,
    sheen:.73,sheenColor:new T.Color(0xffdeb0),sheenRoughness:.38});
  for(const mat of [fabric,satin])mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 weavePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nweavePos=position;');
    s.uniforms.isPaper={value:Number(mat===fabric)};
    s.uniforms.pattern={value:palette==='burgundy'?1:palette==='emerald'?2:0};
    s.fragmentShader='uniform float isPaper,pattern; varying vec3 weavePos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 cloth=vec2(weavePos.x+weavePos.z,weavePos.y+weavePos.z);
      vec2 pitch=cloth*vec2(490.,530.);
      vec2 thread=sin(pitch)*max(vec2(0.),1.-fwidth(pitch)*.22);
      float tooth=fract(52.982*fract(dot(floor(cloth*137.),vec2(.06711,.00584))));
      float pile=1.+.12*(thread.x+thread.y)+.34*(tooth-.5);
      float seam=1.-.53*smoothstep(.42,.55,weavePos.y);
      float base=.38+.62*smoothstep(-.55,-.26,weavePos.y);
      float band=min(abs(weavePos.x),abs(weavePos.z));
      vec2 block=cloth*4.7;
      block.x+=floor(block.y)*.5;
      vec2 motif=abs(fract(block)-.5);
      float printMark=pattern>1.5 ? abs(motif.x+motif.y-.129) : length(motif);
      float foil=(1.-smoothstep(.014,.014+max(.009,fwidth(printMark)),printMark))*step(.5,pattern);
      outgoingLight+=isPaper*foil*vec3(.19,.097,.029);
      float edge=1.-smoothstep(.002,.015,abs(band-.079));
      outgoingLight*=pile*base*seam*mix(.92+.32*edge,.56+.44*smoothstep(.092,.143,band),isPaper);
      #include <opaque_fragment>`);
  };
  const lid=new T.Group();
  lid.position.y=.44;
  group.add(lid);
  // Lid and body ribbons are separate so the knot lifts off with the lid.
  for(const top of [false,true]) {
    const part=top?lid:group, size=top?1.64:1.56,h=top?.26:1.1,y=top?0:-.235;
    const wrap=cube(size,h,size,top?.046:.068);
    const pos=wrap.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),y0=pos.getY(i);
      const crimp=.006*Math.sin(23*x+12*z)*Math.cos(27*y0+5*z);
      pos.setXYZ(i,x*(1+crimp),y0+.005*Math.sin(7*x+9*z),z*(1+crimp));
    }
    wrap.computeVertexNormals();
    const body=new T.Mesh(wrap,fabric);
    body.position.y=y;
    const ribbons:T.BufferGeometry[]=[cube(.184,h+.012,size+.018,.008),cube(size+.018,h+.016,.184,.008)];
    if(top){
      const angle={champagne:.69,burgundy:-.24,emerald:.31,rose:-.47}[palette];
      const width=palette==='emerald'?.82:palette==='burgundy'?1.08:.96;
      const bow=silkBow().scale(width,1,width).rotateX(-1.24).rotateY(angle);
      const p=bow.attributes.position;
      for(let j=0;j<p.count;j++){
        const d=Math.hypot(p.getX(j),p.getZ(j));
        p.setY(j,.275+p.getY(j)*1.26+.31*d*d);
      }
      bow.computeVertexNormals();
      ribbons.push(bow);
      for(const border of [-.094,-.066])ribbons.push(cube(size+.008,.009,size+.008,.004).translate(0,border,0));
    }
    const trim=new T.Mesh(join(ribbons),satin);
    trim.position.y=y;
    part.add(body,trim);
  }
  return lid;
}

export function bell(palette:GiftPalette) {
  const group=new T.Group();
  if (!bellCastCache) {
    const profile=[[.01,.51],[.14,.48],[.28,.4],[.37,.28],[.41,.15],[.46,-.19],[.52,-.34],[.65,-.44],[.66,-.48],[.6,-.5],[.49,-.39],[.38,-.15],[.32,.16],[.23,.34],[.01,.42]];
    const shell=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),80);
    bellCastCache = pin(join([shell,ring(.633,-.452,.035),ring(.495,-.285),ring(.471,-.227,.009),
      new T.SphereGeometry(.128,24,16).translate(0,-.52,0),new T.CylinderGeometry(.025,.02,.83).translate(0,-.08,0),
      new T.TorusGeometry(.112,.021,10,32).translate(0,.61,0)]));
  }
  const ribbon=new T.MeshStandardMaterial({color:cloth[palette],roughness:.45,metalness:.2,side:T.DoubleSide});
  group.add(new T.Mesh(bellCastCache,gold(metal[palette])),new T.Mesh(silkBow().scale(.84,.84,.84).translate(0,.46,.26),ribbon));
  return group;
}

type VillageGeoCache = {
  baseGeo: T.BufferGeometry;
  ringsGeo: T.BufferGeometry;
  driftGeo: T.BufferGeometry;
  cottageGeo: T.BufferGeometry;
  pineGeo: T.BufferGeometry;
  panesGeo: T.BufferGeometry;
  flakeGeo: T.BufferGeometry;
  glassCompact?: T.BufferGeometry;
  glassFull?: T.BufferGeometry;
};

let villageCache: VillageGeoCache | null = null;

function getVillageGeometries(compact: boolean) {
  if (!villageCache) {
    const base=[[0,-1.08],[.81,-1.08],[.86,-1.04],[.86,-.99],[.79,-.95],[.74,-.9],[.74,-.74],[.82,-.7],[.82,-.64],[0,-.64]];
    const baseGeo = pin(new T.LatheGeometry(base.map(([r,y])=>new T.Vector2(r,y)),96));
    const ringsGeo = pin(join([ring(.83,-1.047,.034),ring(.75,-.9),ring(.75,-.75),ring(.816,-.665,.036)]));
    const drift:T.BufferGeometry[]=[new T.SphereGeometry(.705,56,20).scale(1,.21,1).translate(0,-.584,0)];
    const pine:T.BufferGeometry[]=[];
    const unitBough = new T.SphereGeometry(1,9,6);
    for(const [x,z,h] of [[-.32,-.05,1.13],[.38,-.22,.75],[-.49,.23,.49]]) {
      pine.push(new T.CylinderGeometry(.012,.032,h*.88,10).translate(x,-.51+h*.44,z));
      // Sweep staggered, snow-laden boughs around the model village trees.
      for(let j=0;j<68;j++) {
        const t=j/68,a=j*2.4+h,r=(.22-.202*t)*h*(1+.19*Math.sin(j*11.));
        const y=-.378+h*t*.88;
        for(const ice of [false,true]) {
          const branch=unitBough.clone().scale(r*.63,r*(ice?.16:.24)+.007,r*.29+.006);
          branch.rotateZ(-.27+.36*t+.15*Math.sin(j*7)).translate(.46*r,y+(ice?.15*r+.012:0),0);
          (ice?drift:pine).push(branch.rotateY(a).translate(x,0,z));
        }
      }
    }
    unitBough.dispose();
    const cottage=[cube(.48,.37,.41).translate(.153,-.286,.175),cube(.069,.2,.078).translate(.285,.079,.096)];
    const panes:T.BufferGeometry[]=[];
    for(const s of [-1,1]) {
      cottage.push(cube(.424,.052,.51).rotateZ(-s*.711).translate(.15+s*.156,-.015,.17));
      drift.push(cube(.435,.045,.534).rotateZ(-s*.711).translate(.15+s*.156,.027,.17));
      const face=.175+s*.21;
      for(const x of [.018,.278]) for(const y of [-.225,-.303]) for(const dx of [-.026,.026]) {
        panes.push(cube(.042,.061,.016,.003).translate(x+dx,y,face));
      }
      for(let i=0;i<7;i++)cottage.push(cube(.49,.045,.043,.01).translate(.153,-.423+i*.052,.175+s*.183));
      for(const z of [.092,.255])panes.push(cube(.014,.104,.082,.004).translate(.153+s*.242,-.259,z));
      cottage.push(cube(.088,.196,.022,.006).translate(.147,-.335,face));
      panes.push(cube(.055,.063,.012,.004).translate(.147,-.287,face+s*.013));
      drift.push(cube(.49,.023,.081,.011).translate(.151,-.402,face));
    }
    cottage.push(cube(.34,.34,.408,.006).rotateZ(Math.PI/4).translate(.152,-.134,.175));
    villageCache = {
      baseGeo,
      ringsGeo,
      driftGeo: pin(join(drift)),
      cottageGeo: pin(join(cottage)),
      pineGeo: pin(join(pine)),
      panesGeo: pin(join(panes)),
      flakeGeo: pin(new T.IcosahedronGeometry(.011)),
    };
  }
  const glassGeo = compact
    ? (villageCache.glassCompact ??= pin(new T.SphereGeometry(1,40,28)))
    : (villageCache.glassFull ??= pin(new T.SphereGeometry(1,88,56)));
  return { ...villageCache, glassGeo };
}

function snowVillage(group:T.Group,palette:GiftPalette,compact:boolean) {
  const { baseGeo, ringsGeo, driftGeo, cottageGeo, pineGeo, panesGeo, flakeGeo, glassGeo } = getVillageGeometries(compact);
  const lacquer=new T.MeshPhysicalMaterial({color:new T.Color(cloth[palette]).multiplyScalar(.33),clearcoat:.74,roughness:.42});
  lacquer.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 burl;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nburl=position;');
    s.fragmentShader='varying vec3 burl;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      float grain=burl.y*156.+7.*sin(burl.x*4.+burl.z*2.)+1.5*sin(burl.z*11.);
      diffuseColor.rgb*=.79+.13*sin(grain)+.08*sin(3.1*grain);`);
  };
  group.add(new T.Mesh(baseGeo,lacquer),new T.Mesh(ringsGeo,gold(metal[palette])));
  const cottageMaterial=new T.MeshPhysicalMaterial({color:0x71351f,roughness:.38,clearcoat:.48,clearcoatRoughness:.2,envMapIntensity:1.1});
  cottageMaterial.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 enamelPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nenamelPos=position;');
    s.fragmentShader='varying vec3 enamelPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      float glaze=.5+.5*sin(enamelPos.x*14.+enamelPos.y*5.);
      diffuseColor.rgb*=.93+.035*glaze;
    `);
  };
  group.add(new T.Mesh(driftGeo,new T.MeshPhysicalMaterial({color:0xf4ead8,roughness:.74,clearcoat:.12})),
    new T.Mesh(cottageGeo,cottageMaterial),
    new T.Mesh(pineGeo,new T.MeshStandardMaterial({color:0x173d2f,roughness:.87})),
    new T.Mesh(panesGeo,new T.MeshStandardMaterial({color:0xffcf6b,emissive:0xff8f28,emissiveIntensity:2.8,roughness:.25})));
  // Use a thin reflective shell at room scale on mobile. Full transmission
  // redraws every opaque mesh. The dedicated close-up viewer retains it.
  const shell=new T.MeshPhysicalMaterial({
    color:0xffefe2,ior:1.47,roughness:.055,clearcoat:.32,clearcoatRoughness:.07,envMapIntensity:1.32,
    ...(compact ? {transparent:true,depthWrite:false,opacity:.075} : {transmission:.96,thickness:.045})
  });
  if(compact) shell.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
      diffuseColor.a+=.56*rim;
      outgoingLight=outgoingLight*.16+totalSpecular/diffuseColor.a;
      #include <opaque_fragment>`);
  };
  const glass=new T.Mesh(glassGeo,shell);
  glass.position.y=.096;
  glass.renderOrder=9;
  group.add(glass);
  const count=112, flakes=new T.InstancedMesh(flakeGeo,new T.MeshBasicMaterial({color:0xfff8df}),count);
  const matrix=new T.Matrix4();
  // Independent initial phase, orbit and fall rate keep the snow diffuse even
  // when reduced motion freezes the first frame.
  let seed=781;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const particles=Array.from({length:count},()=>({
    phase:random(), angle:random()*2*Math.PI, radius:.9*Math.sqrt(random()),
    rate:.043+.063*random(), drift:.12+.18*random(), size:.42+.68*random()
  }));
  flakes.frustumCulled=false;
  group.add(flakes);
  return (time:number)=>{
    for(let i=0;i<count;i++) {
      const flake=particles[i];
      const y=T.MathUtils.euclideanModulo(flake.phase-time*flake.rate,1)*1.32-.39;
      const r=Math.sqrt(.89-(y-.096)**2)*flake.radius,a=flake.angle+time*flake.drift;
      matrix.makeScale(flake.size,flake.size,flake.size).setPosition(r*Math.cos(a),y,r*Math.sin(a));
      flakes.setMatrixAt(i,matrix);
    }
    flakes.instanceMatrix.needsUpdate=true;
  };
}

export function keepsake(kind:GiftKind,palette:GiftPalette,compact=false) {
  const group=kind==='bell'?bell(palette):new T.Group();
  const lid=kind==='velvet_box'?parcel(group,palette):null;
  const snow=kind==='snowglobe'?snowVillage(group,palette,compact):null;
  snow?.(0);
  return {group,lid,snow};
}
