import { MathUtils, Vector3 } from 'three';

import type { TreeSpecies } from '@/state/cabinState';

// Local Y runs up the trunk, Z towards the viewer. Knot height, lateral reach,
// rise to the terminal bud and branch count measured against the 1248-unit plate.
const whorls = [
  [331,104,52,6], [384,78,35,5], [451,141,42,8], [516,132,21,7],
  [584,198,38,9], [675,184,37,8], [739,254,43,10], [810,229,16,8],
  [872,309,49,11], [933,289,19,9], [987,351,35,12], [1033,348,-8,10],
  [1055,324,-36,11], [268,23,39,4],
  [635,168,14,7], [492,105,31,5], [1090,189,-43,7], [1102,117,-46,5],
  [711,151,12,5], [778,164,7,5], [921,205,-14,5]
];

// Knot height, horizontal reach, terminal rise and number of leaders.
// Pine fans spread into distinct shelves. Fir leaders overlap under their load.
const crowns:Record<TreeSpecies,number[][]>={
  classic:whorls,
  nordmann:[
    [276,46,38,5],[331,85,45,7],[383,111,34,7],[437,136,40,8],
    [494,169,42,9],[551,189,26,9],[612,218,33,10],[671,250,21,10],
    [734,274,16,11],[794,300,13,11],[855,326,21,12],[918,341,9,12],
    [974,363,0,13],[1028,367,-19,12],[1063,326,-53,11],[1096,237,-44,8]
  ],
  snow:[
    [280,31,34,4],[332,54,29,6],[394,78,22,6],[454,94,19,7],
    [510,126,12,8],[581,145,7,9],[652,164,4,9],[713,181,-4,9],
    [783,208,-11,10],[852,220,-21,11],[914,245,-32,11],
    [987,258,-29,11],[1050,263,-54,12],[1086,187,-54,8]
  ],
  pine:[
    [285,67,39,5],[364,133,55,7],[397,92,41,4],[510,214,57,9],
    [551,139,31,6],[677,265,54,10],[722,199,44,6],[841,348,44,11],
    [883,244,41,8],[1014,398,39,12],[1053,307,29,8],[1080,155,2,4]
  ]
};

export interface Segment { start:Vector3; end:Vector3; radius:number }
export interface Branches {
  wood:Segment[];
  shoots:Segment[];
  anchorCount:number;
  lamps:Vector3[];
  pendants:{hook:Vector3; drop:boolean}[];
  photoHooks:Vector3[];
  giftHooks:Vector3[];
}

// Bake the shelter above each end of a shoot once, in tree space. The field
// rotates with the branches. A cell spans roughly 7 cm of the real crown.
export function canopyExposure(shoots:Segment[],species:TreeSpecies) {
  const width=36, layer=width*width, height=42;
  const density=new Float32Array(layer*height);
  const slope={classic:.375,nordmann:.406,pine:.41,snow:.26}[species];

  // Use the same trilinear footprint for depositing foliage and reading light.
  function field(point:Vector3,deposit=0) {
    const x=MathUtils.clamp(point.x/32+width/2,0,width-2);
    const z=MathUtils.clamp(point.z/32+width/2,0,width-2);
    const y=MathUtils.clamp(-point.y/32,0,height-2);
    const ix=Math.floor(x),iz=Math.floor(z),iy=Math.floor(y);
    const fx=x-ix,fz=z-iz,fy=y-iy;
    const base=ix+iz*width+iy*layer;
    let sum=0;
    for(let k=0;k<8;k++) {
      const index=base+(k&1)+(k&2?width:0)+(k&4?layer:0);
      const weight=(k&1?fx:1-fx)*(k&2?fz:1-fz)*(k&4?fy:1-fy);
      if(deposit) density[index]+=deposit*weight;
      else sum+=density[index]*weight;
    }
    return sum;
  }

  const sample=new Vector3();
  for(const {start,end,radius} of shoots) {
    const mass=radius*start.distanceTo(end)/92;
    field(sample.lerpVectors(start,end,.24),mass);
    field(sample.lerpVectors(start,end,.76),mass);
  }
  // Attenuate distant occluders so light can enter through lateral gaps.
  for(let column=0;column<layer;column++) {
    let above=0;
    for(let i=column;i<density.length;i+=layer) {
      const here=density[i];
      density[i]=above+.22*here;
      above=.61*above+.57*here;
    }
  }
  function exposure(p:Vector3) {
    const reach=MathUtils.clamp((-p.y-120)*slope,48,386);
    const depth=MathUtils.smoothstep(Math.hypot(p.x,p.z)/reach,.14,1.07);
    const open=Math.max(depth,.73*MathUtils.smoothstep(p.y,-426,-215));
    return .23+(.24+.53*open)*Math.exp(-.62*field(p));
  }
  const light=new Float32Array(shoots.length*2);
  shoots.forEach(({start,end},i)=>{
    light[i*2]=exposure(start);
    light[i*2+1]=exposure(end);
  });
  return light;
}

export function growFir(reference:number[][], random:()=>number,species:TreeSpecies):Branches {
  const wood:Segment[]=[],shoots:Segment[]=[];
  const span=(min:number,max:number)=>MathUtils.lerp(min,max,random());
  const move=(p:Vector3,a:number,r:number,h:number)=>new Vector3(p.x+r*Math.sin(a),p.y+h,p.z+r*Math.cos(a));
  function sprig(start:Vector3,end:Vector3,radius:number) {
    shoots.push({start,end,radius});
    wood.push({start,end,radius:1.12*radius});
  }
  for(let y=1260;y>202;y-=46){
    const start=new Vector3(0,-y,0),end=new Vector3(0,-Math.max(196,y-46),0);
    if(y<=340) shoots.push({start,end,radius:.79});
  }
  for (const [y,reach,rise,n] of crowns[species]) {
    const offset=random()*Math.PI*2;
    for(let i=0;i<n;i++) {
      const a=offset+(i+span(-.19,.19))*Math.PI*2/n;
      const radius=reach*(species==='nordmann'?span(.87,1.06):span(.81,1.045));
      const height=rise+span(-.086,.086)*radius;
      const origin=new Vector3(0,-y+span(-.038,.038)*radius,0);
      const bend=span(-.19,.19),sag=span(.035,.115)*radius;
      const pine=species==='pine', snow=species==='snow';
      const sections=Math.ceil(radius/(pine?62:54));
      let prev=origin;
      for(let j=1;j<=sections;j++) {
        const t=j/sections;
        const end=move(origin,a+bend*t,radius*t,height*t-4*sag*t*(1-t));
        if(snow)end.y-=radius*.105*Math.sin(t*Math.PI);
        if(species==='nordmann')end.y+=radius*.066*Math.sin(t*3.8);
        if(t>.61 || radius<115) sprig(prev,end,span(.83,1.1));
        else wood.push({start:prev,end,radius:(1.8+radius*.013)*(1-t*.76)});
        if (y>400 && j<sections) {
          // Side buds branch in staggered fans; the oldest laterals fork again.
          for(const side of [-1,1]) {
            const root=prev.clone().lerp(end,span(.55,.98));
            const dir=a+bend*t+side*span(.58,1.32);
            const len=Math.min(119,radius*(1-t)*.72+24)*span(.7,1.08);
            const lift=len*(snow?span(-.65,.14):pine?span(.04,.34):span(-.24,.57))+height*.22;
            const bud=move(root,dir,len,lift);
            const joint=root.clone().lerp(bud,.49);
            joint.y-=len*.061;
            if(len>68) {
              sprig(root,joint,.88);
              sprig(joint,bud,span(.89,1.12));
              for(const fork of [-1,1]) {
                const base=root.clone().lerp(joint,span(.54,1));
                sprig(base,move(base,dir+fork*span(.46,1.21),len*span(.32,.61),lift*.48+span(-11,20)),span(.72,1));
              }
            } else sprig(root,bud,span(.8,1.06));
          }
          if(random()<(pine?.32:.76)) {
            const base=prev.clone().lerp(end,random());
            sprig(base,move(base,a+span(-.7,.7),span(21,49),span(25,64)+height*.13),span(.86,1.11));
          }
        }
        if(species!=='classic' && j===sections && radius>45) {
          // Stagger the terminal laterals and bend the last pendant back down.
          for(let b=0;b<(pine?5:3);b++){
            const root=prev.clone().lerp(end,.35+b*.12);
            const dir=a+bend+(b%2?1:-1)*span(.36,1.13);
            const length=span(18,pine?43:32);
            const tip=move(root,dir,length,pine?span(11,37):span(-8,23));
            if(snow || (b===2 && y>550))tip.y-=length*1.13;
            sprig(root,tip,span(.83,1.12));
          }
        }
        prev=end;
      }
    }
  }
  // Fork only the original crown shoots, before their daughters are appended.
  const parentCount=shoots.length;
  for(let i=0;i<parentCount;i++) {
    const shoot=shoots[i];
    if(shoot.start.y < -400 || shoot.start.y > -291 || Math.abs(shoot.start.y-shoot.end.y)>42)continue;
    const dir=Math.atan2(shoot.end.x,shoot.end.z);
    for(const side of [-1,1]) {
      const base=shoot.start.clone().lerp(shoot.end,span(.34,.78));
      sprig(base,move(base,dir+side*span(.45,1.03),span(18,34),span(8,25)),.74);
    }
  }
  for(let i=0;i<7;i++){
    const base=new Vector3(0,-256-i*3,0);
    sprig(base,move(base,i*2.4,14+8*Math.cos(i*5),36+6*Math.sin(i*4)),.73);
  }
  const anchorCount=shoots.length;

  // Project the original string and keepsake positions to actual outer shoots.
  // The rear hemisphere uses its own buds, including those hidden in front view.
  const buds=shoots.map(s=>s.end);
  if(species!=='classic'){
    for(const shoot of shoots){
      if(species==='pine')shoot.radius*=1.24;
      if(species==='nordmann')shoot.radius*=1.16;
    }
  }
  const clips=shoots.map(s=>s.start.clone().lerp(s.end,span(.22,.96)));
  function anchor(x:number,y:number,side:number,candidates:Vector3[]) {
    let best=Infinity,nearest=candidates[0];
    for(const p of candidates) {
      if(p.z*side<0) continue;
      const score=(x-p.x)**2+(y+p.y)**2-19*p.z*side;
      if(score<best){ best=score;nearest=p; }
    }
    return nearest;
  }
  const lamps:Vector3[]=[],pendants:Branches['pendants']=[];
  const front=[[-111,454,1],[95,455,0],[-169,590,0],[182,591,0],[-71,615,1],[70,614,1],[-227,728,1],[-174,762,0],[204,746,1],[180,900,0]];
  const rear=[[49,414,1],[-86,508,0],[78,561,0],[-43,636,1],[144,680,1],[-167,797,0],[63,827,1],[155,981,0],[-75,995,1],[-220,1022,0]];
  for(const side of [1,-1]) {
    const used=new Set<Vector3>();
    for(const [x,y] of species==='classic'?reference:[]) {
      const p=anchor((x-1360)*side,y+(side===1?0:span(-27,27)),side,clips);
      if(used.has(p)) continue;
      used.add(p);
      const lamp=move(p,Math.atan2(p.x,p.z)+span(-.7,.7),span(8,15),span(-8,8));
      wood.push({start:p,end:lamp,radius:.56});
      lamps.push(lamp);
    }
    for(const [x,y,drop] of side===1?front:rear) {
      const hook=anchor(x,y,side,buds);
      if(!pendants.some(o=>hook.distanceToSquared(o.hook)<46**2))pendants.push({hook,drop:!!drop});
    }
  }
  // Fill the two tangents that have no depth information in the source.
  for(const sign of [-1,1]) {
    for(let y=394;y<1120;y+=span(14,38)) {
      let best=Infinity,clip=clips[0];
      const z=span(-.2,.2)*y;
      for(const p of clips) {
        const score=(p.z-z)**2+(p.y+y)**2-30*sign*p.x;
        if(score<best){ best=score;clip=p; }
      }
      if(lamps.some(l=>l.distanceToSquared(clip)<33**2))continue;
      const lamp=move(clip,sign*Math.PI*.5,span(8,14),span(-6,5));
      lamps.push(lamp);
      wood.push({start:clip,end:lamp,radius:.56});
    }
  }
  if(species!=='classic'){
    // Place sockets on exposed branchlets following a descending spiral.
    for(let i=0;i<390;i++){
      const angle=i*.238, y=285+i*2.04+Math.sin(angle*2)*18;
      let best=Infinity,clip=clips[0];
      for(const p of clips){
        const along=p.z*Math.cos(angle)+p.x*Math.sin(angle);
        if(along<0 || Math.abs(p.y+y)>82)continue;
        const across=p.x*Math.cos(angle)-p.z*Math.sin(angle);
        const score=across**2+(p.y+y)**2-65*along;
        if(score<best){best=score;clip=p}
      }
      if(!Number.isFinite(best)||lamps.some(l=>l.distanceToSquared(clip)<22**2))continue;
      const bulb=move(clip,angle,14,7);
      lamps.push(bulb);
      wood.push({start:clip,end:bulb,radius:.62});
    }
  }
  const photoHooks=[[-30,317],[81,454],[-132,591],[34,709],[-193,861],[156,918]]
    .map(([x,y])=>anchor(x,y,1,buds));
  const giftHooks=[[-76,432],[111,566],[-60,735],[214,816],[-238,987],[44,978]]
    .map(([x,y])=>anchor(x,y,1,buds));
  // Secondary growth follows a spiral rather than repeating the main whorls.
  // Keep it outside the anchor set and the seeded random stream used by old cards.
  if (species !== 'classic') {
    const pine = species === 'pine';
    const snow = species === 'snow';
    const total = pine ? 94 : snow ? 76 : 30;
    for (let i = 0; i < total; i++) {
      const t = i / total;
      const y = 235 + (pine ? 860 : snow ? 780 : 286) * t ** 1.24;
      const a = i * 2.39996 + .24 * Math.sin(i * 3.7);
      const spread = pine ? .38 : snow ? .25 : .32;
      const shoulder = snow ? 24 * Math.exp(-((y - 287) ** 2) / 3400) : 0;
      const reach = (18 + shoulder + (y - 235) * spread) * (.84 + .19 * Math.cos(i * 1.39));
      const lift = (snow ? 19 : 29) - (snow ? .29 : .105) * reach + 16 * Math.sin(i * .88);
      const steps = Math.ceil(reach / 54) + 1;
      const bend = .17 * Math.cos(i * 2.32);
      const start = new Vector3(0, -y, 0);
      let joint = start;
      for (let j = 1; j <= steps; j++) {
        const f = j / steps;
        const axis = a + bend * f;
        const sag = reach * (snow ? .13 : .085) * Math.sin(f * Math.PI);
        const next = move(start, axis, reach * f, lift * f - sag);
        const radius = 1.21 - .36 * f;
        sprig(joint, next, radius);
        for (const side of [-1, 1]) {
          const root = joint.clone().lerp(next, side > 0 ? .67 : .36);
          const fork = axis + side * (.78 + .26 * Math.sin(i + side * j));
          const size = Math.min(63, reach * .48) * (1.23 - .54 * f);
          const rise = (snow ? 7 : 13) + size * ((snow ? -.31 : .08) + .37 * Math.sin(i + j * side));
          const tip = move(root, fork, size, rise);
          sprig(root, tip, radius * .94);
          if (size > 26) {
            const bud = root.clone().lerp(tip, .52);
            sprig(bud, move(bud, fork - side * .89, size * .58, rise * .28 + 19), .86);
          }
        }
        joint = next;
      }
    }
  }
  if (species !== 'classic') {
    // Trace a second string on the outer silhouette. Find the most exposed
    // real tip in each sector, including the new secondary shoots.
    for (let i = 0; i < 110; i++) {
      const angle = i * .31;
      const level = 254 + i * 7.35 + 18 * Math.sin(angle * 3);
      let end: Vector3 | undefined;
      let score = -Infinity;
      for (const shoot of shoots) {
        const p = shoot.end;
        const dy = Math.abs(p.y + level);
        if (dy > 45) continue;
        const across = Math.abs(p.x * Math.cos(angle) - p.z * Math.sin(angle));
        const depth = p.x * Math.sin(angle) + p.z * Math.cos(angle);
        const rank = depth - .82 * across - .63 * dy;
        if (rank > score) { score = rank; end = p; }
      }
      if (!end) continue;
      const lamp = move(end, angle, 9, 6);
      if (lamps.some(other => other.distanceToSquared(lamp) < 28 ** 2)) continue;
      lamps.push(lamp);
      wood.push({start:end, end:lamp, radius:.6});
    }
  }
  return {wood,shoots,anchorCount,lamps,pendants,photoHooks,giftHooks};
}
