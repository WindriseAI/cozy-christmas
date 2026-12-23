import * as T from 'three';
import { finish, workshop } from './joinery';
import { hearthAngle, hearthCentre } from './optics';
import { firelight } from './firelight';

export function fireside(maps:Record<string,T.Texture>,time:T.IUniform<number>){
  const group=new T.Group();group.position.copy(hearthCentre);group.rotation.y=hearthAngle;
  const {board,place,finish:batch}=workshop(group);
  const lime=finish(maps.plaster,0x88664a,.003),coal=finish(maps.stone,0x35221b,.005,.95);
  coal.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 brick;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbrick=position;');
    s.fragmentShader='varying vec3 brick;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float stain=texture2D(map,vMapUv*.68).r;
      float plume=abs(brick.x+10.+67.*(stain-.6))-(brick.y-109.)*.51;
      float soot=(1.-smoothstep(-31.,82.,plume))*smoothstep(129.,340.,brick.y);
      float glow=exp(-length((brick.xy-vec2(-4.,157.))*vec2(.009,.013)));
      outgoingLight=(outgoingLight*.46+vec3(.47,.071,.005)*glow)*(1.-soot*.96)*clamp(.97+2.6*(stain-.61),.32,1.43);
      #include <opaque_fragment>`);
  };
  lime.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 chimney;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchimney=position;');
    s.fragmentShader='varying vec3 chimney;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 delta=chimney.xy-vec2(-51.,745.);
      float d=length(delta);
      float wreath=exp(-pow(abs(d-97.)*.026,2.));
      float bounce=exp(-abs(chimney.y-474.)*.008)*exp(-abs(chimney.x)*.002);
      float lime=texture2D(map,vMapUv*.4).r;
      float corner=smoothstep(-324.,-243.,chimney.x);
      float lightPool=.34+.46*exp(-d*.003)+.31*exp(-abs(chimney.y-529.)*.005);
      outgoingLight=(outgoingLight*lightPool*(1.-wreath*.78)+vec3(.22,.065,.009)*(bounce+.17*exp(-abs(d-97.)*.014)))*clamp(1.+(lime-.69)*2.5,.52,1.24)*(.62+.38*corner);
      #include <opaque_fragment>`);
  };
  const stones=[0x75675b,0x887666,0x6c5e56,0x8f7a67,0x937e6e].map(c=>finish(maps.stone,c,.006,.89));
  const mortar=finish(maps.plaster,0x58483a,.003,.98);
  const firePower={value:1};
  for(const stone of stones)stone.onBeforeCompile=s=>{
    s.uniforms.firePower=firePower;
    s.vertexShader='varying vec3 rock, toFire;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      rock=position;toFire=mat3(modelViewMatrix)*(vec3(0.,179.,-9.)-position);`);
    s.fragmentShader='uniform float firePower; varying vec3 rock, toFire;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float soot=(1.-smoothstep(122.,238.,abs(rock.x)))*smoothstep(118.,445.,rock.y);
      float ao=.45+.55*smoothstep(0.,23.,abs(rock.y-81.));
      float grit=texture2D(map,vMapUv*3.18).r;
      float veins=texture2D(map,vMapUv*.43).r;
      float chisel=texture2D(map,rock.xy*vec2(.013,.021)+rock.z*.009).r;
      float patina=clamp(1.+1.84*(grit-.6)+1.06*(veins-.59)+1.15*(chisel-.59),.24,1.69);
      vec3 ray=vec3(0.,179.,-9.)-rock;
      float falloff=1./(1.+dot(ray,ray)*.000036);
      float facing=max(0.,dot(normal,normalize(toFire)));
      float wash=firePower*falloff*(.09+facing)*smoothstep(300.,460.,460.-max(0.,rock.z-140.));
      float pools=0.,shadow=1.;
      for(int i=0;i<6;i++){
        vec3 foot=i==0?vec3(-276.,149.,16.):i==1?vec3(-228.,133.,20.):i==2?vec3(-142.,118.,24.):
                  i==3?vec3(155.,232.,19.):i==4?vec3(211.,213.,10.):vec3(247.,249.,18.);
        float d=length(rock.xz-foot.xy);
        pools+=exp(-d*.022);
        shadow*=.17+.83*smoothstep(foot.z-1.,foot.z+14.,d);
      }
      float cap=smoothstep(86.,105.,rock.y)*(1.-smoothstep(106.,114.,rock.y));
      outgoingLight=(outgoingLight*(1.-soot*.72)+vec3(1.,.292,.043)*wash+vec3(.47,.155,.028)*cap*pools)*patina*ao*(.36+.64*smoothstep(0.,49.,rock.y))*mix(1.,shadow,cap);
      #include <opaque_fragment>`);
  };
  const brass=new T.MeshStandardMaterial({color:0xc69a66,metalness:.86,roughness:.21});
  const wax=new T.MeshPhysicalMaterial({color:0xf3d4a7,roughness:.68,clearcoat:.12,vertexColors:true});
  wax.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 waxPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwaxPos=position;');
    s.fragmentShader='varying vec3 waxPos;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      float tooth=fract(52.982*fract(dot(floor(waxPos.xy*2.4+waxPos.z*.67),vec2(.06711,.00584))));
      float heat=vColor.r*(.91+.12*tooth+.04*sin(waxPos.y*1.63+waxPos.z*.24));
      float base=smoothstep(105.,121.,waxPos.y);
      diffuseColor.rgb=vec3(.71,.51,.31)*(.41+.46*heat+.2*tooth)*(.3+.7*base);
      totalEmissiveRadiance+=vec3(.077,.029,.008)*base+heat*vec3(1.02,.237,.017)+heat*heat*vec3(.48,.32,.088);`);
  };
  // Chimney breast above a recessed, firebrick-lined opening.
  board(lime,1250,854,260,302,913,-131,0,0,21);
  board(lime,610,463,225,609,243,-97);
  board(coal,660,440,42,4,233,-169);
  for(let j=0;j<7;j++)for(let i=0;i<4;i++)board(coal,111,47.5,19,-181+111*i+55*(j%2),130+j*48,-155,0,0,1.25,.83);
  board(stones[2],639,99,414,36,49,7,0,0,5);
  for(const s of [-1,1]){
    const beds=s<0?[104,168,215,276,351,396,454]:[104,159,232,281,326,392,454];
    // Keep the recessed joints inside even the most chipped inner stone face.
    board(mortar,115,348,185,s*231,279,-84);
    for(let j=0;j<beds.length-1;j++){
      const w=146+12*Math.sin(7*j+s),h=beds[j+1]-beds[j];
      board(stones[(j+2+s)%5],w,h-2.7,230,s*(153+w/2)+3*Math.cos(j*5),beds[j]+h/2,-87+4*Math.sin(j+s),.023*Math.sin(4*j+s),.011*Math.sin(j),4+j*7%6,4.1);
    }
  }
  const blocks=[-305,-147,-34,159,254,367];
  for(let i=1;i<blocks.length;i++){
    const a=blocks[i-1],b=blocks[i];
    board(stones[(i*3)%5],b-a-1,82,151,(a+b)/2,41,201+1.5*Math.sin(i*4),0,0,3+i%3,4);
  }
  for(const [a,b,index] of [[-305,-94,1],[-94,202,3],[202,367,0]]){
    board(stones[index],b-a-.7,24,381,(a+b)/2,94,91,0,0,2.8,1.1);
  }
  board(stones[4],658,35,277,2,469,-67,0,0,5,2);
  group.add(firelight(time));
  const flames=new T.ShaderMaterial({uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time;varying float h,face;
      void main(){h=uv.y;vec3 p=position;float phase=p.z*.027+p.x*.019+time*4.1;
        p.x+=h*h*(1.43*sin(phase+h*2.)+.57*sin(time*8.+phase)+.87);
        p.y+=h*(sin(phase*1.67)+sin(phase*.8));
        face=abs(normalize(normalMatrix*normal).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying float h,face;void main(){
      float base=smoothstep(.22,.43,h);
      float rim=smoothstep(.0,.66,face);
      vec3 c=mix(vec3(.045,.24,1.62),vec3(3.68,1.86,.52),base);
      c*=mix(vec3(.68,.2,.018),vec3(1.),rim*base+1.-base);
      float core=mix(1.-.56*rim,1.,base);
      gl_FragColor=vec4(c,smoothstep(.03,.16,h)*core*(1.-smoothstep(.47,1.,h)));}`
  });
  const bark=finish(maps.stone,0x261e19,.008,.99);
  bark.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
      float ash=texture2D(map,vMapUv*vec2(.72,1.31)).r;
      float flake=texture2D(map,vMapUv*3.47).r;
      vec2 p=vMapUv*vec2(13.,21.)+vec2(ash,flake)*.57;
      vec2 f=fract(p),cell=floor(p);
      float near1=4.,near2=4.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 b=vec2(float(i),float(j));
        vec2 offset=fract(sin(mat2(41.3,76.9,13.2,5.73)*(cell+b))*7919.);
        vec2 delta=b+.18+.64*offset-f;
        float d=dot(delta,delta);
        near2=min(near2,max(near1,d));near1=min(near1,d);
      }
      float split=1.-smoothstep(.019,.19,near2-near1);
      float heat=smoothstep(.51,.78,texture2D(map,vMapUv*.62).r+.21*(flake-.59));
      float dust=smoothstep(.625,.86,ash+.09*near1+.27*(flake-.57));
      diffuseColor.rgb=mix(vec3(.006,.004,.003),vec3(.26,.235,.21),dust)*(.67+.47*flake)*(1.-.87*split);
      totalEmissiveRadiance+=vec3(1.74,.106,.005)*split*heat*heat+vec3(.083,.005,.001)*heat;`);
  };
  // Keep whole logs in front of the hot gas volume, resting on coals or on each other.
  const stack=[[-44,125,5,163,-.05,.03],[48,128,41,167,.09,-.04],[-25,128,73,155,.04,.07],
    [27,151,19,194,-.13,.1],[-49,153,50,145,.28,-.1],[32,171,48,168,-.29,-.29],[-47,175,26,136,-.24,.27]];
  stack.forEach(([x,y,z,length,yaw,pitch],i)=>{
    const log=new T.CylinderGeometry(12+i%5,17,length,37,24);const {position:p,uv}=log.attributes;
    for(let k=0;k<p.count;k++){
      const a=Math.atan2(p.getX(k),p.getZ(k)),y=p.getY(k);
      const r=1+.082*Math.sin(11*a+y*.033)+.061*Math.cos(4*a+i)+.047*Math.sin(21*a+y*.13);
      p.setXYZ(k,p.getX(k)*r,y+3*Math.sin(a*5+i),p.getZ(k)*r);
      uv.setXY(k,uv.getX(k)*.42+i*.19,uv.getY(k)*.37+i*.23);
    }
    log.computeVertexNormals();
    place(bark,log,x,y,z,yaw,Math.PI*.5+pitch);
  });
  const bed=finish(maps.stone,0x302724,.0015,.94);
  bed.onBeforeCompile=s=>{
    s.uniforms.time=time;
    s.vertexShader='varying vec3 coalPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoalPos=position;');
    s.fragmentShader='uniform float time; varying vec3 coalPos;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      vec2 q=vec2(coalPos.x+.39*coalPos.z,coalPos.z+coalPos.y*.77);
      float dust=texture2D(map,q*vec2(.014,.007)).r;
      float hot=.69+.17*sin(q.x*.19+q.y*.07+time*1.43)+.13*sin(q.y*.37-time*.92);
      hot+=1.83*(dust-.59)-.027*(coalPos.y-108.)-.0031*length(q);
      float heat=smoothstep(.04,.8,hot);
      totalEmissiveRadiance+=vec3(1.95,.073,.001)*heat*heat+vec3(2.1,.85,.076)*pow(heat,8.);
      diffuseColor.rgb*=1.+5.*smoothstep(.61,.79,dust);`);
  };
  for(let i=0;i<420;i++){
    const r=2.4+7.3*((i*.41421356)%1)**2;
    const ember=new T.IcosahedronGeometry(r,1).scale(1.38,.8,1);
    const p=ember.attributes.position;
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k),f=.94+.24*Math.sin(x*2.2+y*3.5+z+i);
      p.setXYZ(k,x*f,y*f,z*f);
    }
    ember.computeVertexNormals();
    place(bed,ember,276*((i*.618034)%1-.5),106+r*.42+2*Math.sin(i*7),165*((i*.35731)%1)-67,i);
  }
  const glow=new T.PointLight(0xff7a23,2.1,2.96,1.8);glow.position.set(0,248,54);group.add(glow);
  const wick=new T.MeshStandardMaterial({color:0x28180c});
  const glints=[];
  for(const [x,z,r,h,stand] of [[-276,149,16,71,0],[-288,70,7,116,38],[-249,68,17,88,99],[-228,133,20,52,0],[-190,63,9,156,64],[-142,118,12,73,8],[155,232,19,58,0],[211,213,10,111,0],[247,249,18,69,0]]){
    const base=107+stand;
    if(stand){
      const pts=[[0,0],[24,0],[25,3],[16,7],[7,10],[4,13],[4,stand*.6],[9,stand*.7],[6,stand*.81],[r+4,stand-4],[r+4,stand],[0,stand]];
      place(brass,new T.LatheGeometry(pts.map(([a,b])=>new T.Vector2(a,b)),36),x,107,z);
    }
    if(!stand&&r>=15){
      const puddle=new T.SphereGeometry(r,40,12).scale(1.28,.12,1.18);
      const v=puddle.attributes.position;
      for(let j=0;j<v.count;j++){
        const a=Math.atan2(v.getZ(j),v.getX(j));
        const f=1+.12*Math.sin(a*3+x)+.08*Math.cos(a*6+z);
        v.setXYZ(j,v.getX(j)*f,v.getY(j),v.getZ(j)*f);
      }
      puddle.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(v.count*3).fill(.073),3));
      place(wax,puddle,x,106,z);
    }
    const profile=[[0,0],[r,0],[r,h*.24],[r,h*.41],[r,h*.55],[r,h*.66],[r,h*.74],[r,h*.81],[r,h*.88],[r,h-5],[r-.6,h-1],[r*.8,h],[r*.59,h-2],[0,h-5]];
    const pillar=new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),88);
    const p=pillar.attributes.position,tones=[];
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getX(i),p.getZ(i)),t=p.getY(i)/h;
      const drip=Math.sin(3*a+x)+.36*Math.sin(6*a-z);
      const rivulet=Math.max(0,Math.cos(a*5+x)+.23*Math.sin(a*8-z))**4;
      const swell=1+.043*rivulet*Math.exp(-((t-.83)**2)*57)+.009*Math.cos(a*9+z+t*3);
      p.setXYZ(i,p.getX(i)*swell,p.getY(i)+drip*t**9*r*.13,p.getZ(i)*swell);
      const heat=Math.exp((t-1)*h/(13+r*.39));
      tones.push(heat,.71+.29*heat,.64+.36*heat);
    }
    pillar.computeVertexNormals();pillar.setAttribute('color',new T.Float32BufferAttribute(tones,3));
    place(wax,pillar,x,base,z);
    // An asymmetric frozen run starts at the lip and beads up at its foot.
    for(let j=0;j<(r>13?4:2);j++){
      const a=j*1.67+.47*Math.sin(x+j),len=h*(.15+.38*(.5+.5*Math.cos(z*7+j*5)));
      const width=.72+.044*r+.25*Math.sin(x+j);
      const trail=[[0,0],[.89,.02],[1,.045],[.62,.092],[.47,.21],[.63,.56],[.85,.85],[1.17,.96],[.87,1],[0,1.02]];
      const drip=new T.LatheGeometry(trail.map(([w,t])=>new T.Vector2(w*width,t*len)),14);
      const pos=drip.attributes.position,colour=[];
      for(let k=0;k<pos.count;k++){
        const y=pos.getY(k)-len-1.6;
        pos.setXYZ(k,pos.getX(k)+.53*Math.sin(y*.24+j),y,pos.getZ(k)+r-.21);
        colour.push(.76*Math.exp(y/(13+.39*r)),1,1);
      }
      drip.computeVertexNormals();drip.setAttribute('color',new T.Float32BufferAttribute(colour,3));
      place(wax,drip,x,base+h,z,a);
    }
    place(wick,new T.CylinderGeometry(.75,1.1,14,10),x,base+h+1,z,0,.17);
    const flame=[[0,0],[.72,.11],[1,.29],[.65,.54],[.23,.84],[.01,1]].map(([a,b])=>new T.Vector2((2.85+r*.071)*a,(16+r*.34+3*Math.sin(x))*b));
    place(flames,new T.LatheGeometry(new T.SplineCurve(flame).getPoints(18),32),x-1,base+h+3,z);
    glints.push(new T.Vector3(x-1,base+h+12,z+4));
  }
  const size={value:72};
  group.add(new T.Points(new T.BufferGeometry().setFromPoints(glints),new T.ShaderMaterial({uniforms:{size},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float size;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size;}`,
    fragmentShader:`void main(){vec2 p=gl_PointCoord-.5;gl_FragColor=vec4(1.,.41,.077,.21*exp(-dot(p,p)*22.));}`
  })));
  const bounce=new T.PointLight(0xffac51,.67,1.96,1.75);bounce.position.set(-260,321,134);group.add(bounce);
  batch();
  return {group,update(scale:number,light:number){
    size.value=scale*78;
    firePower.value=light*(.88+.097*Math.sin(time.value*6.2)+.071*Math.sin(time.value*14));
    glow.intensity=firePower.value*1.18;
    bounce.intensity=.61*light;
  }};
}
