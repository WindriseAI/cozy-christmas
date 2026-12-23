import * as T from 'three';

type Sky = T.IUniform<T.Vector2>;
const lakeY=-1340;

// Stable lattice noise in survey units, shared by the crest and the gullies.
function hash(i:number){
  let value=Math.imul(i^(i>>>16),0x45d9f3b);
  value=Math.imul(value^(value>>>16),0x45d9f3b);
  return ((value^(value>>>16))>>>0)/2147483648-1;
}
function noise(x:number){
  const i=Math.floor(x), f=x-i;
  return T.MathUtils.lerp(hash(i),hash(i+1),f*f*(3-2*f));
}

function mountains(sky:Sky,lean:boolean){
  const group=new T.Group();
  const material=new T.ShaderMaterial({
    uniforms:{sky},
    vertexShader:`
      varying vec3 site, slope;
      void main(){
        site=position;
        slope=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec2 sky;
      varying vec3 site, slope;
      float grain(vec2 p){
        vec3 f=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        f+=dot(f,f.yzx+33.33);
        return fract((f.x+f.y)*f.z);
      }
      float value(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
                   mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y);
      }
      void main(){
        vec3 n=normalize(slope);
        vec2 uv=vec2(site.x+.25*site.y,site.z*.66-site.y*.3)*.012;
        float detail=value(uv)*.56+value(uv*2.71)*.3+value(uv*6.4)*.14;
        float crest=smoothstep(-740.,680.,site.y+560.*(detail-.5));
        float cover=smoothstep(.36,.84,n.y+.63*(detail-.5))*crest;
        float sun=smoothstep(-.25,.95,dot(n,normalize(vec3(-.82,.42,.16))));
        vec3 rock=mix(vec3(.012,.022,.052),vec3(.064,.098,.16),sun);
        vec3 snow=mix(vec3(.067,.115,.204),vec3(.32,.41,.54),sun);
        vec3 color=mix(rock,snow,cover)*(.64+.72*detail);
        float low=1.-smoothstep(-1300.,410.,site.y+detail*185.);
        float haze=.06+.21*smoothstep(4700.,10600.,-site.z)+.43*low;
        vec3 mist=mix(vec3(.092,.146,.237),vec3(.158,.154,.213),low*.46);
        color=mix(color,mist,haze)*(.48+.43*sky.x+.32*sky.y);
        gl_FragColor=vec4(color,1.);
      }`
  });
  for(let row=0;row<2;row++){
    const across=lean?154:392, down=lean?14:38;
    const grid=new T.PlaneGeometry(row?11900:17800,1,across,down);
    const p=grid.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),t=.5-p.getY(i);
      const ridge=x+row*8147;
      const fold=ridge+t*(405+noise(ridge*.00086)*291)+49*noise(t*6+ridge*.003);
      const broad=840*noise(ridge*.00056+17)+337*noise(ridge*.00143+48);
      const crag=225*noise(fold*.0046)+108*noise(fold*.0093)+54*noise(fold*.019);
      const flutes=165*Math.abs(noise(fold*.0067+t*.24))+58*noise(fold*.021+t*3);
      const height=(row?861:2005)+broad*(row?.53:1)+crag-flutes;
      const z=(row?-6480:-10880)+t*(row?2300:3770)+357*noise(ridge*.0011);
      p.setXYZ(i,1360+x,lakeY-62+height*(1-t)**1.35,z);
    }
    grid.computeVertexNormals();
    group.add(new T.Mesh(grid,material));
  }
  return group;
}

// One asymmetric crown with staggered branch pads, rotated and stretched
// independently along the shore. The understory stays dark under the snow.
export function forest(lean:boolean,sky:Sky,rand:()=>number,nearGrove=false){
  const positions:number[]=[],tones:number[]=[];
  function face(a:T.Vector3,b:T.Vector3,c:T.Vector3,light:number){
    positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    tones.push(light*.43,light,light*.72);
  }
  const foot=new T.Vector3(0,-.1,0),leader=new T.Vector3(0,.98,0);
  for(let i=0;i<7;i++){
    const limb=new T.Vector3(.057*Math.sin(i*.9),.18,.057*Math.cos(i*.9));
    face(leader,limb,foot,.08);
    face(leader,limb,new T.Vector3(.057*Math.sin(i*.9+.9),.18,.057*Math.cos(i*.9+.9)),.15);
  }
  const count=lean?49:99;
  for(let i=0;i<count;i++){
    const t=(i+.4)/count,angle=i*2.4+rand()*.43;
    const y=1-t*.91,r=(.009+.163*t**.82)*(.67+.52*rand());
    const base=new T.Vector3(0,y,0);
    const direction=new T.Vector3(Math.sin(angle),-.28-.52*rand(),Math.cos(angle));
    const side=new T.Vector3(direction.z,0,-direction.x);
    const tip=base.clone().addScaledVector(direction,r);
    const mid=base.clone().lerp(tip,.58);
    const shade=.24+rand()*.71;
    for(const sign of [-1,1]){
      const wing=mid.clone().addScaledVector(side,sign*r*.39);
      wing.y-=.017+r*.17;
      face(base,wing,tip,shade);
      if(lean)continue;
      for(let j=1;j<4;j++){
        const root=base.clone().lerp(tip,j*.218);
        const fork=root.clone().addScaledVector(side,sign*r*(.51-.071*j));
        fork.addScaledVector(direction,.28*r);
        fork.y-=rand()*.028;
        face(root,fork,wing,.39*shade);
        face(root,root.clone().lerp(fork,.76),tip,shade*(.69+.44*rand()));
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('powder',new T.Float32BufferAttribute(tones,1));
  const material=new T.ShaderMaterial({
    uniforms:{sky},side:T.DoubleSide,
    vertexShader:`
      attribute float powder;
      varying vec3 tone;
      uniform vec2 sky;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float fog=smoothstep(1400.,5600.,-p.z)*.58+.16*(1.-position.y);
        float cover=smoothstep(.16,.84,powder)*(.49+.51*position.y);
        vec3 fir=mix(vec3(.006,.014,.024),vec3(.153,.238,.341),cover);
        tone=mix(fir,vec3(.076,.109,.178),fog)*(.53+.47*sky.x+.34*sky.y);
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`varying vec3 tone;void main(){gl_FragColor=vec4(tone,1.);}`
  });
  const trees=new T.InstancedMesh(geo,material,nearGrove?53:lean?110:259);
  const pose=new T.Object3D();
  for(let i=0;i<trees.count;i++){
    const near=i<trees.count*.14;
    const side=i%2===0?1:-1;
    const x=side*(near?920+rand()*1480:rand()*4380);
    const z=near?-1490-rand()*1400:-3750-rand()*1750;
    const height=near?425+rand()**1.5*921:217+rand()*429+231*noise(x*.0024);
    const width=height*(.86+rand()*.58);
    pose.position.set(1360+x,lakeY-16,z);
    pose.scale.set(width,height,width);
    if (nearGrove) {
      const offset=(i-26)*78+rand()*62;
      const rise=485+rand()*505+Math.min(420,Math.abs(offset)*.49);
      const breadth=rise*(.86+rand()*.51);
      pose.position.set(offset,-1310,-810-rand()*1180);
      pose.scale.set(breadth,rise,breadth);
    }
    pose.rotation.set(0,rand()*Math.PI*2,(rand()-.5)*.115);
    pose.updateMatrix();
    trees.setMatrixAt(i,pose.matrix);
  }
  return trees;
}

export function alpineLake(sky:Sky,time:T.IUniform<number>,lean:boolean){
  const group=new T.Group();
  let seed=6283;
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  group.add(mountains(sky,lean),forest(lean,sky,rand));
  const lights:T.Vector3[]=[],warmth:number[]=[];
  const buildings=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffffff}),128);
  const pose=new T.Object3D();
  let parts=0;
  function block(x:number,y:number,z:number,w:number,h:number,depth:number,color:number,pitch=0){
    pose.position.set(x,y,z);
    pose.scale.set(w,h,depth);
    pose.rotation.set(0,0,pitch);
    pose.updateMatrix();
    buildings.setMatrixAt(parts,pose.matrix);
    buildings.setColorAt(parts++,new T.Color(color));
  }
  for(const [centre,distance,count] of [[-2570,3930,4],[-1680,3140,2],[-1005,3780,3],
      [620,3530,1],[1370,2980,4],[2450,3910,2],[3140,3590,3]]){
    let x=1360+centre;
    for(let i=0;i<count;i++){
      const z=-distance+rand()*385, span=45+rand()*59, height=span*(.54+rand()*.58);
      const eaves=lakeY+height;
      block(x,lakeY+height*.5,z,span,height,span*.91,0x353542);
      block(x,eaves,z,.675*span,.675*span,span*.9,0x393746,Math.PI/4);
      for(const sign of [-1,1]){
        block(x+sign*span*.265,eaves+span*.215,z,span*.79,span*.108,span*1.08,
          sign<0?0x8ca1b8:0x526582,-sign*Math.PI/4);
      }
      block(x-.24*span,eaves+span*.38,z-.11*span,span*.114,span*.47,span*.12,0x473938);
      for(const dx of rand()<.49?[-.26,.21]:[.17]){
        const bulb=new T.Vector3(x+dx*span,lakeY+height*.56,z+span*.47);
        const watt=.39+rand()*.59;
        const ghost=new T.Vector3(1360,-765,2220).lerp(
          new T.Vector3(bulb.x,2*lakeY-bulb.y,bulb.z),575/(575+bulb.y-lakeY));
        ghost.y+=2;
        lights.push(bulb,ghost);
        warmth.push(watt,watt*.48);
      }
      x+=span+57+rand()**2*245;
    }
  }
  buildings.count=parts;
  group.add(buildings);
  const lake=new T.Mesh(new T.PlaneGeometry(19800,8630),new T.ShaderMaterial({
    uniforms:{sky,time},
    vertexShader:`varying vec2 shore;
      void main(){shore=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 shore;uniform vec2 sky;uniform float time;
      void main(){
        float d=shore.x*.004+.34*sin(shore.y*.099)+.25*cos(shore.y*.23+time*.41);
        float light=.5+.5*cos(d+.36*sin(d*3.));
        float ice=.5+.5*cos(shore.y*.083+sin(shore.x*.003));
        vec3 lake=vec3(.041,.074,.134)+vec3(.022,.052,.057)*sky.x*light;
        gl_FragColor=vec4(lake*(.72+.28*ice),1.);
      }`
  }));
  lake.rotation.x=-Math.PI/2;
  lake.position.set(1360,-1340,-4780);
  group.add(lake);
  const lamps=new T.BufferGeometry().setFromPoints(lights);
  lamps.setAttribute('watt',new T.Float32BufferAttribute(warmth,1));
  const points=new T.Points(lamps,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float watt; varying float reflection, glow;
      void main(){
        glow=watt; reflection=step(position.y,-1334.);
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(projectionMatrix[1][1]*(32.+watt*16.)/-view.z,5.,46.);
      }`,
    fragmentShader:`varying float reflection, glow;
      void main(){
        vec2 d=gl_PointCoord-.5;
        d.x*=1.+reflection*2.6;
        float r=dot(d,d);
        gl_FragColor=vec4(1.,.48,.14,glow*(.31*exp(-22.*r)+2.4*exp(-261.*r)));
      }`
  }));
  group.add(points);
  return group;
}
