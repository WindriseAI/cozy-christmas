import * as T from 'three';
import type { RoomPlan } from '@/state/roomPlan';
import type { SceneId } from '@/state/cabinState';
import { floor, pegWall, wallAngle, lensDistance, metrePerUnit } from './optics';
import { workshop, finish } from './joinery';
import { turned } from './furnishingCraft';
import { armchair, rushMat, wovenRunner } from './upholstery';
import { glasshouse } from './glasshouse';
import { winterNight } from './winterNight';
import { fireside } from './fireside';

export type ConservatoryRoomRig=ReturnType<typeof buildConservatoryRoom>;

export function buildConservatoryRoom(maps:Record<string,T.Texture>,scene:SceneId,glass:boolean,lean:boolean){
  const mesh=new T.Group(),u={time:{value:0},light:{value:1},snow:{value:1},sky:{value:new T.Vector2(+(scene==='aurora'),+(scene==='fireworks'))}};
  for(const map of Object.values(maps)){
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.anisotropy=lean?1:4;
  }
  maps.runner.colorSpace=T.SRGBColorSpace;
  const night=winterNight(maps,u.sky,u.time,u.snow,lean),hearth=fireside(maps,u.time);
  mesh.add(night.group,hearth.group,rushMat(maps.wool));
  const bay=new T.Group();
  if(glass){
    glasshouse(bay,u.light,u.sky,finish(maps.oak,0x674732,.002,.56));
    mesh.add(bay);
  }else mesh.add(armchair(maps),wovenRunner(maps));
  const {board,finish:batch}=workshop(mesh);
  const timbers=[0x875336,0x76492e,0x58331f,0x623720,0x76452b,0x67422a].map(c=>finish(maps.oak,c,.0028,.54));
  for(const beam of timbers)beam.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 timber;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntimber=position;');
    s.fragmentShader='varying vec3 timber;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 grainUV=vMapUv*vec2(1.45,.76);
      float growth=texture2D(map,grainUV).r;
      float pores=texture2D(map,vMapUv*vec2(3.72,1.24)).r;
      float knots=clamp(1.+1.72*(growth-.59)+1.48*(pores-.59),.32,1.59);
      float sill=abs(timber.y+334.);
      float roof=abs(timber.y-252.+abs(timber.x-1360.)*.559);
      float eaves=smoothstep(16.,116.,roof);
      float occlusion=.42+.58*smoothstep(44.,105.,sill);
      occlusion=mix(1.,occlusion,step(44.,sill)*step(timber.z,-370.));
      vec3 sky=vec3(.028,.048,.093)*exp(-abs(timber.z+427.)*.009)*(.28+.72*abs(normal.x));
      float recess=.54+.46*smoothstep(-438.,-345.,timber.z);
      float rake=.55+.45*smoothstep(-38.,-38.+600.,-timber.y);
      outgoingLight=(outgoingLight*1.28*recess*rake+sky+vec3(.054,.019,.004)*(1.-eaves))*knots*occlusion;
      #include <opaque_fragment>`);
  };
  const stud=timbers[2],trim=timbers[0];
  const plaster=finish(maps.plaster,0x957158,.002);
  plaster.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 wall;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwall=position;');
    s.fragmentShader='varying vec3 wall;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float corner=abs(wall.z+145.);
      float joint=min(abs(wall.y+970.),abs(wall.y+205.)*.73);
      float occlusion=(.39+.61*smoothstep(0.,156.,corner))*(.46+.54*smoothstep(0.,83.,joint));
      float lime=texture2D(map,vMapUv*.37).r;
      float pool=.39+.62*exp(-length(vec2(wall.z-306.,wall.y+653.))*.0027);
      if(wall.x<600.){
        vec2 spot=vec2((wall.z-249.)*.0037,(wall.y+553.)*.0024);
        pool+=.86*exp(-dot(spot,spot));
      }
      outgoingLight*=pool*occlusion*clamp(1.+(lime-.69)*1.91,.52,1.32);
      #include <opaque_fragment>`);
  };
  const iron=new T.MeshStandardMaterial({color:0x291e17,roughness:.46,metalness:.52});
  const deck=[0x89634d,0x936744,0x84604b,0x885f44].map(c=>finish(maps.oak,c,.002,.49));
  const floorTint={value:new T.Vector3(1,1,1)};
  const fireGain={value:1};
  for(const mat of deck){
    if(glass){
      mat.color.set(0x805234);
      mat.metalness=.07;
      mat.envMapIntensity=.43;
    }
    mat.onBeforeCompile=s=>{
      s.uniforms.roomPower=u.light;
      s.uniforms.nightSky=u.sky;
      s.uniforms.floorTint=floorTint;
      s.uniforms.fireGain=fireGain;
      s.vertexShader='varying vec3 site;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;');
      s.fragmentShader='uniform float roomPower,fireGain;uniform vec3 floorTint;uniform vec2 nightSky;varying vec3 site;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.37+.65*(texture2D(map,vMapUv).r-.6),.24,.54);
      `).replace('#include <opaque_fragment>',`
        vec2 d=site.xz-vec2(1360.,0.);float r=length(d);
        float occlusion=.085+.915*smoothstep(314.,358.,r);
        ${glass?'':`
        vec2 seat=mat2(.946,-.324,.324,.946)*(site.xz-vec2(1936.,-146.));
        float foot=length(abs(seat)-vec2(124.3,116.9));
        occlusion*=.085+.915*smoothstep(92.,256.,length(seat));
        occlusion*=.022+.978*smoothstep(5.,31.,foot);
        float carpet=max(abs(d.x)-425.,436.-d.y);
        occlusion*=.37+.63*smoothstep(-1.,19.,carpet);
        `}
        occlusion*=.34+.66*smoothstep(-25.,150.,site.x-586.+.308*(site.z+145.));
        occlusion*=.22+.78*smoothstep(304.,457.,length(site.xz-vec2(2410.,183.)));
        occlusion*=.5+.5*smoothstep(-440.,-318.,site.z);
        float warm=exp(-length((d-vec2(0.,210.))*vec2(.004,.003)));
        float cool=exp(-abs(site.z+427.)*.0025);
        // Vary the cut on adjacent boards. Long grain follows the depth
        // axis and catches the hearth reflection across the bevels.
        float plank=floor((site.x+324.5)/81.);
        vec2 cut=site.xz/vec2(139.,574.)+fract(plank*vec2(.743,.618));
        cut.x+=.013*sin(cut.y*5.+plank)+.006*sin(13.*cut.y+cut.x*2.);
        float grain=texture2D(map,cut).r;
        float fibres=texture2D(map,cut*vec2(4.2,1.27)).r;
        float finish=clamp(1.+1.35*(grain-.63)+.68*(texture2D(map,vMapUv).r-.63),.42,1.41);
        float seam=abs(mod(site.x+284.,81.)-40.5);
        finish*=.34+.66*smoothstep(.32,2.6,seam);
        float mullion=min(abs(abs(d.x)-510.-.16*d.y),abs(abs(d.x)-751.-.19*d.y));
        cool*=.24+.76*smoothstep(0.,111.,mullion);
        vec3 viewRay=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz);
        vec3 refl=reflect(viewRay,vec3(0.,1.,0.));
        vec2 spread=(site.xz+refl.xz*(216./max(refl.y,.01))-vec2(2417.,159.))*vec2(.0051,.00167);
        float hearth=exp(-dot(spread,spread))*(.57+.92*(grain-.44))*fireGain;
        vec3 reflected=vec3(.18,.062,.013)*warm*fireGain+vec3(.052,.096,.168)*cool+vec3(.63,.166,.017)*hearth;
        outgoingLight=occlusion*(outgoingLight*.64+reflected)*finish;
        ${glass?`
          float depthFade=exp(-abs(d.y+420.)*.00185);
          float glow=exp(-abs(d.x)*.0056)*smoothstep(110.,456.,d.y);
          vec3 skyLight=vec3(.056,.106,.154)*(.59+.51*nightSky.x+.27*nightSky.y);
          float arch=abs(abs(d.x)-407.+.18*d.y);
          float glazing=.55+.45*smoothstep(13.,84.,arch);
          float contact=.07+.93*smoothstep(315.,373.,r);
          float left=length(d-vec2(-622.,-226.));
          float right=length(d-vec2(611.,-147.));
          float pot=min(left-60.,right-73.);
          contact*=.1+.9*smoothstep(-3.,23.,pot);
          contact*=.41+.59*smoothstep(0.,135.,pot);
          contact*=.16+.84*smoothstep(306.,457.,length(site.xz-vec2(2410.,183.)));
          contact*=.34+.66*smoothstep(-417.,-308.,d.y);
          contact*=.28+.72*smoothstep(-3.,112.,site.x-586.+.308*(site.z+145.));
          vec3 streak=vec3(.31,.128,.042)*roomPower*(glow*(.28+.53*grain)+1.15*hearth);
          vec3 parquet=outgoingLight*vec3(.61,.52,.42)*finish;
          vec3 candlePool=vec3(.29,.12,.032)*warm*roomPower*fireGain;
          outgoingLight=contact*(parquet+skyLight*glazing*depthFade*.58+streak+candlePool)*(.61+.59*grain);
          float stagger=fract(plank*.618)*773.;
          float joint=abs(mod(site.z+stagger,773.)-386.5);
          outgoingLight*=(.53+.47*smoothstep(.2,2.1,joint))*(.84+.24*fract(plank*.743));
        `:''}
        float pores=clamp(1.+(fibres-.59)*.87+(grain-.6)*.72,.54,1.42);
        float penumbra=1.-.51*exp(-dot(d*vec2(.0021,.0016),d*vec2(.0021,.0016)));
        outgoingLight*=floorTint*pores*penumbra;
        #include <opaque_fragment>`);
    };
  }
  const gallery=new T.Group();
  gallery.position.copy(pegWall(-403,-610,0));
  gallery.rotation.y=wallAngle;
  mesh.add(gallery);
  const frame=workshop(gallery);
  const linen=finish(maps.wool,0x644731,.004);
  const walnut=finish(maps.oak,0x754426,.004,.63);
  walnut.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 galleryPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ngalleryPoint=position;');
    shader.fragmentShader='varying vec3 galleryPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 shelf=galleryPoint.xz;
      vec2 corner=max(abs(shelf-vec2(-111.,68.))-vec2(68.,29.),0.);
      float books=smoothstep(0.,19.,length(corner));
      float candles=min(length(shelf-vec2(224.,54.)),min(length(shelf-vec2(267.,63.)),length(shelf-vec2(300.,95.))));
      float light=exp(-candles*.018);
      if(galleryPoint.y < -405.) {
        outgoingLight=outgoingLight*vec3(.8,.55,.35)+vec3(.19,.061,.009)*light;
        outgoingLight*=(.26+.74*books)*(.17+.83*smoothstep(17.,31.,candles));
      }
      #include <opaque_fragment>`);
  };
  const brass=new T.MeshStandardMaterial({color:0xe0b776,metalness:.52,roughness:.3,emissive:0x36200c});
  const ivory=new T.MeshStandardMaterial({color:0xfce1ad,roughness:.73});
  ivory.onBeforeCompile=shader=>{
    shader.vertexShader='varying float waxHeight;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nwaxHeight=uv.y;');
    shader.fragmentShader='varying float waxHeight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float glow=smoothstep(.18,.69,waxHeight);
      outgoingLight=outgoingLight*(.42+.48*glow)+vec3(1.2,.39,.048)*glow;
      #include <opaque_fragment>`);
  };
  const lamplight=new T.MeshBasicMaterial({color:0xffdca0});
  // Wall clearance: linen 4, shadows 9, cords 10–12, photo centres 15.
  frame.board(linen,622,684,4,0,0,2);
  // Small brass sockets along the frame leave the print faces clear.
  for(const side of [-1,1]){
    for(let i=0;i<9;i++){
      const y=-312+78*i;
      frame.place(brass,new T.CylinderGeometry(5,6,8,10),side*315,y,23,0,0,Math.PI/2);
      frame.place(lamplight,new T.SphereGeometry(4,10,8),side*315,y,29);
    }
  }
  for(const s of [-1,1]){
    frame.board(walnut,20,712,25,s*317,0,10);
    frame.board(brass,3,687,4,s*305,0,5);
    frame.board(walnut,650,16,24,0,s*349,9);
    frame.board(brass,620,3,4,0,s*339,5);
    frame.board(brass,8,12,59,s*125,383,37);
  }
  frame.place(brass,new T.CylinderGeometry(13,13,373,28),0,378,66,0,Math.PI/2);
  frame.place(lamplight,new T.CylinderGeometry(8,8,348,20),0,370,66,0,Math.PI/2);

  // A restrained left-side garland gives the photo wall depth without
  // entering any print or caption. All pieces are static and merged by the
  // existing frame batch, keeping the decoration cheap on narrow screens.
  const galleryPine=new T.MeshStandardMaterial({color:0x1c432e,roughness:.86,metalness:.01,emissive:0x07160e});
  const galleryBerry=new T.MeshStandardMaterial({color:0x8b1f26,roughness:.72,metalness:.02,emissive:0x28070a});
  const galleryWire=new T.MeshStandardMaterial({color:0x6b4325,roughness:.64,metalness:.12});
  const pineCurves=[
    [[-260,-292,34],[-277,-206,39],[-274,-104,42],[-264,10,43],[-242,116,42],[-224,236,40]],
    [[-270,286,39],[-210,312,40],[-130,318,40],[-42,314,40],[48,305,40],[136,292,40]]
  ] as const;
  for(const points of pineCurves){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    frame.place(galleryWire,new T.TubeGeometry(path,18,3.1,6),0,0,0);
    for(let i=1;i<points.length-1;i++){
      const [x,y,z]=points[i];
      for(const side of [-1,1]){
        const needle=new T.ConeGeometry(2.1,31,5).rotateZ(side*(.9+.18*i)).rotateY(.32*side);
        frame.place(galleryPine,needle,x+side*13,y+9,z+side*2);
      }
      if(i===2 || i===4){
        frame.place(galleryBerry,new T.SphereGeometry(7.5,8,6),x-7,y-3,z+5);
        frame.place(galleryBerry,new T.SphereGeometry(5.5,8,6),x+8,y+7,z+5);
      }
    }
  }
  const garland=new T.CatmullRomCurve3([
    new T.Vector3(-276,300,45),new T.Vector3(-195,329,45),new T.Vector3(-102,332,45),
    new T.Vector3(-8,327,45),new T.Vector3(84,313,45),new T.Vector3(158,294,45)
  ]);
  frame.place(galleryWire,new T.TubeGeometry(garland,24,1.2,5),0,0,0);
  for(let i=0;i<9;i++){
    const p=garland.getPoint(i/8);
    frame.place(lamplight,new T.SphereGeometry(i%3===0?4.6:3.6,8,6),p.x,p.y-3,p.z+4);
  }
  // Keep the shelf and its props below the bottom row of prints. The lower
  // photo captions end around local y=-335, so the shelf top stays at -419.
  frame.board(walnut,715,21,128,0,-430,64,0,0,4);
  frame.board(brass,710,3,3,0,-428,128);
  const leather=[0x6a1824,0x163729,0x283645,0x733b20].map(color=>finish(maps.wool,color,.002,.64));
  const pages=finish(maps.oak,0xe7c68a,.001,.78);
  const shelfTop=-419.5;
  for(let i=0;i<6;i++){
    const x=-170+i*23, h=[73,86,78,63,74,80][i], depth=[62,58,63,53,58,55][i];
    const cover=leather[i%leather.length], spine=39+depth;
    frame.board(pages,17,h-4,depth-6,x,shelfTop+h/2,39+depth/2,0,0,.7);
    for(const side of [-1,1])frame.board(cover,2.1,h,depth,x+side*9.5,shelfTop+h/2,39+depth/2,0,0,.8);
    frame.board(cover,21,h,8,x,shelfTop+h/2,spine-2,0,0,3.8);
    for(const dy of [8,13,h-12,h-8])frame.board(brass,17,1.15,1.8,x,shelfTop+dy,spine+2,0,0,.55);
    frame.board(brass,6,6,1.4,x,shelfTop+h*.63,spine+2,0,Math.PI/4,.6);
  }
  for(const [x,z,h] of [[224,54,50],[267,63,66],[300,95,30]]) {
    frame.place(brass,turned([[0,0],[21,0],[21,2],[18,3],[20,5],[20,7],[16,6],[0,6]]),x,shelfTop,z);
    const base=shelfTop+6;
    frame.place(ivory,turned([[0,0],[15,0],[14,h-2],[12,h],[8,h-3],[0,h-4]]),x,base,z);
    frame.place(leather[2],new T.CylinderGeometry(.7,1,8,8),x,base+h,z);
    frame.place(lamplight,turned([[0,1],[3,3],[3.4,6],[2.5,10],[0,17]],16),x,base+h,z,0,.09);
  }
  frame.finish();
  if(glass)board(deck[0],3800,32,2850,1360,floor-16,822);
  else for(let i=0;i<43;i++){
    const end=390+(i*431)%1010;
    for(const [z0,z1] of [[-603,end],[end,2260]])board(deck[(i*13+Math.floor(z1/300))%4],79.8,32,z1-z0-1.8,81*i-284,floor-16,(z0+z1)/2,0,0,2.1);
  }
  board(iron,3800,16,2900,1360,floor-42,825);
  if(!glass)for(const x of [690,909,1360,1811,2260]){
    const centre=x===1360,jamb=x===690||x===2260;
    const h=centre?580:1490-Math.abs(x-1360)*.56,w=centre?89:jamb?58:24,y=centre?-48:floor+h/2;
    board(stud,w,h,71,x,y,-440,0,0,4);
    board(trim,w+4,h,13,x,y,-401,0,0,5);
    if(!jamb&&!centre){
      for(const level of [-425,-1112]){
        board(iron,14,42,4,x,level,-393,0,0,1.8);
        for(const dy of [-14,14])board(trim,5,5,2.5,x,level+dy,-390,0,0,1.2);
      }
    }
    for(const side of [-1,1]){
      board(iron,9,h,12,x+side*(w/2+7),y,-442);
      board(trim,8,h,20,x+side*(w/2+4),y,-427);
      board(stud,4,h,9,x+side*(w/2+10),y,-436);
      board(trim,4.6,h,8,x+side*(w/2-3),y,-394);
    }
  }
  if(!glass)for(const [y,h,d] of [[-1241,38,104],[-334,89,94],[-388,13,108],[-284,11,104]])board(stud,1620,h,d,1475,y,-440);
  // Bake only the static room from the reflected eye. Moving tree lights
  // are reflected separately so dragging the tree never freezes its lights.
  const reflection=new T.WebGLRenderTarget(lean?224:896,lean?160:640,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const paneZ=-452*metrePerUnit;
  const mirror=new T.PerspectiveCamera(41,896/640,lensDistance*metrePerUnit-paneZ+.16,18);
  mirror.position.set(0,495*metrePerUnit,2*paneZ-lensDistance*metrePerUnit);
  mirror.rotation.y=Math.PI;
  mirror.updateMatrixWorld();
  const glazing=new T.Mesh(new T.PlaneGeometry(glass?1548:1760,1550),new T.ShaderMaterial({
    uniforms:{room:{value:reflection.texture},grain:{value:maps.wool},light:u.light,project:{value:new T.Matrix4().multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)}},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 surface;
      void main(){surface=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);}`,
    fragmentShader:`varying vec3 surface;uniform sampler2D room,grain;uniform mat4 project;uniform float light;
      void main(){
        vec3 ray=normalize(surface-cameraPosition);ray.z=-ray.z;
        vec3 hit=surface+ray*((.28-surface.z)/ray.z);
        vec4 clip=project*vec4(hit,1.);
        vec2 uv=clip.xy/clip.w*.5+.5;
        float d=min(abs(abs(surface.x)-1.015),min(abs(surface.y-2.08)-.115,abs(surface.y-.063)));
        float ice=texture2D(grain,surface.xy*1.47).r;
        ${glass?`
          vec2 fan=vec2(surface.x,surface.y-1.692);
          if(length(fan/vec2(1.742,1.517))>1. && fan.y>0.)discard;
          float ring=abs(length(fan/vec2(.916,1.044))-1.);
          float frame=min(abs(abs(fan.x)-.916),abs(abs(fan.x)-1.325));
          d=min(fan.y>0.?ring:frame,abs(surface.y-.15));
          float a=atan(fan.y,fan.x);
          ice+=.09*sin(133.*a+17.*ice)+.08*cos(259.*a+12.*ring);
        `:''}
        float rim=1.-smoothstep(.023,.106,d+.086*(ice-.62));
        vec3 interior=texture2D(room,uv,.8).rgb;
        vec3 ghost=texture2D(room,uv+ray.xy*.009,1.5).rgb;
        float fresnel=${glass?'.058':'.145'}+.42*pow(1.-ray.z,2.);
        vec3 edge=vec3(.17,.276,.44)*rim*ice*ice;
        vec3 reflected=(interior+.18*ghost)*light*3.12;
        gl_FragColor=vec4(reflected/(1.+.28*reflected)+vec3(.006,.012,.021)+edge,fresnel+rim*.21);
      }`
  }));
  glazing.position.set(glass?1360:1390,-495,-452);glazing.visible=false;mesh.add(glazing);
  const pane=new T.MeshPhysicalMaterial({color:0x85a9c2,transparent:true,opacity:.08,roughness:.11,metalness:.12,envMapIntensity:.66,depthWrite:false});
  if(!glass)for(const side of [-1,1]){
    const pitch=-side*.51;
    for(let i=0;i<24;i++)board(timbers[(i*7+side+6)%6],1740,45,111.4,1360+side*737,-88,-464+111*i,0,pitch,1.5);
    for(const z of [-439,187,860,1552]){
      const half=z<0?489:side<0?368:358;
      board(stud,half*2/.872,87,83,1360+side*half,252-half*.559,z,0,pitch,4);
    }
    board(trim,1038,21,95,1360+side*451,-15,-389,0,pitch);
    const x=side<0?586:2314;
    board(stud,57,1080,62,x,-720,-145);
    board(trim,15,1060,18,x+side*31,-728,-106);
    board(pane,7,921,365,x-side*41,-769,-293);
    board(stud,78,92,356,x-side*47,-336,-294,side*.285);
    board(stud,78,44,356,x-side*47,-1237,-294,side*.285);
  }
  const wall=pegWall(-1140,-540,-29);
  board(plaster,2280,1690,58,wall.x,wall.y,wall.z,wallAngle);
  for(let i=0;i<5;i++){
    const p=pegWall(-1140,floor+29+i*57,11);
    board(timbers[i],2280,56,22,p.x,p.y,p.z,wallAngle);
  }
  for(const y of glass?[floor+24,-970]:[floor+24,-970,-205]){
    const p=pegWall(-1140,y,18);
    board(stud,2280,y===-205?91:24,39,p.x,p.y,p.z,wallAngle);
  }
  if(glass){
    // End the picture rail against the inner face of the bay post.
    const p=pegWall(-1156,-205,11);
    board(stud,2248,52,22,p.x,p.y,p.z,wallAngle);
    board(stud,38,1290,39,579,-612,-118);
  }
  board(plaster,95,1810,1590,2594,-528,1290);
  batch();
  const windowLight=new T.DirectionalLight(0x85b9ff,.64);windowLight.position.set(-.6,3,-4);
  const treeLight=new T.PointLight(0xffb657,.57,2.09,2);treeLight.position.set(1360,-873,260);
  const pictureLight=new T.PointLight(0xffefdc,1.12,2.12,2);
  pictureLight.position.copy(pegWall(-415,-648,416));
  mesh.add(windowLight,treeLight,pictureLight);
  let warmth=1;
  function setFinishes({mood,wall,flooring}:RoomPlan={}){
    if(flooring==='walnut')floorTint.value.set(.49,.34,.29);
    else if(flooring==='ash')floorTint.value.set(1.42,1.68,1.94);
    else floorTint.value.set(1,1,1);
    plaster.color.setHex(wall==='pine'?0x38645b:wall==='blue'?0x303d61:0x957158);
    linen.color.setHex(wall==='pine'?0x224b43:wall==='blue'?0x1e2f50:0x644731);
    warmth=mood==='moon'?.38:mood==='dusk'?.73:1;
    fireGain.value=warmth;
    pictureLight.color.setHex(mood==='moon'?0xc1d7ff:mood==='dusk'?0xffbdab:0xffe0ac);
    windowLight.color.setHex(mood==='dusk'?0xffb2ab:0x94c9ff);
  }
  return {mesh,uniforms:u,reflection,setView:night.setView,setFinishes,bakeGlass(renderer:T.WebGLRenderer,room:T.Scene){
    const target=renderer.getRenderTarget();
    if(!lean && renderer.extensions.has('EXT_color_buffer_float'))reflection.texture.type=T.HalfFloatType;
    night.group.visible=glazing.visible=bay.visible=false;
    renderer.setRenderTarget(reflection);
    renderer.render(room,mirror);
    renderer.setRenderTarget(target);
    night.group.visible=glazing.visible=bay.visible=true;
  },update(scale:number){
    const c=1-u.sky.value.x-u.sky.value.y;
    windowLight.intensity=(1.23-.5*warmth-.38*c+.08*u.sky.value.y*Math.sin(u.time.value*2.4))*u.light.value;
    treeLight.intensity=(.88+.22*c)*u.light.value*warmth;
    pictureLight.intensity=.86*(.6+.4*u.light.value);
    night.update(scale);hearth.update(scale,u.light.value*(.45+.68*warmth+c*.37));
  }};
}
