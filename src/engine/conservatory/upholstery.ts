import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { seatCentre } from './optics';
import { finish,workshop } from './joinery';

export function armchair(maps:Record<string,T.Texture>){
  const chair=new T.Group();chair.position.copy(seatCentre);chair.rotation.y=-.33;chair.scale.setScalar(.92);
  const {place,finish:batch}=workshop(chair);
  const wood=finish(maps.oak,0x613720,.002);
  const boucle=new T.MeshPhysicalMaterial({color:0xd4af84,map:maps.wool,bumpMap:maps.wool,bumpScale:.008,sheen:.37,sheenColor:new T.Color(0x886450),roughness:.93,envMapIntensity:.11});
  boucle.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 seat;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nseat=position;');
    s.fragmentShader='varying vec3 seat;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float tufts=texture2D(map,vMapUv*1.94).r;
      float hollow=(1.-smoothstep(171.,239.,seat.y))*smoothstep(134.,162.,seat.y);
      float corner=1.-smoothstep(85.,137.,abs(seat.x));
      float shadow=1.-hollow*(.52-.33*corner);
      float throwShade=(1.-smoothstep(61.,96.,abs(seat.x-22.)))*smoothstep(150.,201.,seat.y);
      float fibre=texture2D(map,vMapUv*4.3).r;
      float edge=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=vec3(.092,.16,.24)*edge*edge*smoothstep(45.,156.,-seat.x);
      outgoingLight+=vec3(.254,.064,.009)*smoothstep(86.,184.,seat.x)*(.65+.35*normal.x);
      outgoingLight*=shadow*(1.-throwShade*.68)*clamp(1.+2.35*(tufts-.68)+1.47*(fibre-.68),.29,1.66);
      #include <opaque_fragment>`);
  };
  const plaid=finish(maps.wool,0xe0bf96,.003);plaid.side=T.DoubleSide;
  plaid.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 grid=abs(fract(vMapUv*vec2(3.7,2.53))-.5);
      vec2 warp=1.-smoothstep(vec2(.072),vec2(.102),grid);
      float stripe=min(grid.x,grid.y);
      float yarn=texture2D(map,vMapUv*2.25).r;
      float chevron=sin(185.*vMapUv.x+abs(fract(vMapUv.y*11.)-.5)*9.);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.58,.39,.23),.19*(warp.x+warp.y));
      diffuseColor.rgb*=.32+yarn*.93+chevron*.043;
      diffuseColor.rgb+=vec3(.092,.064,.042)*(1.-smoothstep(.009,.024,abs(stripe-.144)));`);
  };
  for(const s of [-1,1])for(const t of [-1,1])place(wood,new T.CylinderGeometry(12,6,108,24),s*128,53,t*120,0,s*.135,-t*.134);
  const welt=finish(maps.wool,0xb9997d,.0015,.95);
  for(const side of [-1,1]){
    const seam=[[112,151],[175,162],[238,146],[256,83],[259,1],[253,-68],[237,-103]];
    const curve=new T.CatmullRomCurve3(seam.map(([y,z])=>new T.Vector3(side*(148+(y-177)*.044),y,z)));
    place(welt,new T.TubeGeometry(curve,66,1.6,7),0,0,0);
  }
  for(const [w,h,d,x,y,z,r,angle] of [[320,74,300,0,120,0,34,0],[278,82,280,0,157,17,38,-.07],[321,275,95,0,245,-119,43,-.17],[72,162,301,-148,176,6,35,0],[72,167,301,148,178,6,35,0]]){
    const shell=new RoundedBoxGeometry(w,h,d,9,r);
    const {position:p,uv}=shell.attributes;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
      const loft=Math.cos(a*2.9/w)*Math.cos(c*2.95/d);
      p.setXYZ(i,a*(1+.048*b/h),b+loft*12+Math.sin(c*.09)*.78,c+Math.cos(a*3/w)*Math.cos(b*3/h)*8);
      uv.setXY(i,(a+c*.47)/198,(b+c*.71)/192);
    }
    shell.computeVertexNormals();place(boucle,shell,x,y,z,0,0,angle);
  }
  const drape=new T.CatmullRomCurve3([[372,-163],[397,-126],[384,-81],[320,-50],[233,-35],[204,14],[211,86],[206,135],[175,168],[103,183],[43,186]].map(([y,z])=>new T.Vector3(0,y,z)));
  const shawl=new T.PlaneGeometry(1,1,88,152);const {position,uv}=shawl.attributes;
  for(let j=0;j<=152;j++)for(let i=0;i<=88;i++){
    const t=j/152,u=i/88,a=u*19+t*2.4+1.29*Math.sin(t*8+u*5)+.82*Math.cos(u*10+t*6);
    const p=drape.getPointAt(t),n=drape.getTangentAt(t);
    const tuck=Math.exp(-((t-.52)**2)*98);
    const bunch=Math.exp(-((u-.31)**2)*16-((t-.71)**2)*34);
    const fold=11+4.9*Math.cos(a)+1.8*Math.cos(a*2.07)+1.15*Math.sin(a*3.55)+1.1*Math.sin(u*31+t*21)
      +tuck*(4.8*Math.cos(t*79+u*8)+5*Math.sin(t*49-u*7))+2.8*Math.sin(a*.68+17*t)
      +bunch*(7+6*Math.sin(t*39+u*14));
    const x=12+(164-29*Math.sin(4*t))*(u-.5)+35*Math.sin(3.2*t+1.5)+t*7+7*Math.sin(12*t+u*3)-17*bunch;
    const y=p.y+fold*n.z+45*u*t*t+Math.sin(u*13)*t*8+5*Math.cos(9*u+3*t)-14*(1-u)**4;
    const z=p.z-fold*n.y+7*Math.sin(u*5)+t*t*6;
    position.setXYZ(j*89+i,x,y,z);uv.setXY(j*89+i,u*1.38,t*6.02);
    if(j===152&&i%2===0)place(plaid,new T.CylinderGeometry(.95,.48,19+6*Math.sin(i*4),5),x,y-7,z,0,.095*Math.cos(i));
  }
  shawl.computeVertexNormals();place(plaid,shawl,0,0,0);batch();return chair;
}

export function rushMat(map:T.Texture){
  const mat=new T.Group();mat.position.set(1360,-1256,0);
  const {place,finish:batch}=workshop(mat);
  const fibre=finish(map,0x926039,.003,.92),reed=finish(map,0xaf7844,.003,.89);
  for(const mat of [fibre,reed])mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 straw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstraw=position;');
    s.fragmentShader='varying vec3 straw;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float r=length(straw.xz);
      float taper=smoothstep(11.,68.,r)*.86+.14;
      float plait=cos(atan(straw.z,straw.x)*floor(r*.91)+straw.y*1.6);
      outgoingLight*=taper*(.72+.19*plait)*(.36+.64*smoothstep(2.,7.,straw.y));
      #include <opaque_fragment>`);
  };
  place(fibre,new T.CylinderGeometry(312,309,7,156),0,0,0);
  for(let j=0;j<46;j++){
    const r=21+j*6.55,rope=new T.TorusGeometry(r,3.55,7,Math.ceil(1.5*r));
    const {position:p,uv}=rope.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),a=Math.atan2(y,x);
      const twist=Math.sin(a*Math.round(.71*r)+p.getZ(i)*.5);
      const wave=1+.011*Math.sin(7*a)+.007*Math.cos(11*a)+.002*twist;
      p.setXYZ(i,x*wave,y*wave,p.getZ(i)+twist*.48+.82*Math.cos(7*a));uv.setX(i,uv.getX(i)*r*.038);
    }
    rope.computeVertexNormals();place(j%5?fibre:reed,rope,0,3.3,0,0,0,-Math.PI/2);
  }
  batch();return mat;
}

export function wovenRunner(maps:Record<string,T.Texture>){
  const rug=new T.Group();rug.position.set(1360,-1254,906);
  const cloth=new T.MeshStandardMaterial({map:maps.runner,bumpMap:maps.wool,bumpScale:.006,roughness:.96,envMapIntensity:.14});
  cloth.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float nap=texture2D(bumpMap,vMapUv*vec2(4.5,6.)).r;
      diffuseColor.rgb*=clamp(.79+2.4*(nap-.67),.26,1.42);`);
  };
  const pile=new RoundedBoxGeometry(850,12,940,4,5);
  const {position:p,uv}=pile.attributes;
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/850,.5-p.getZ(i)/940);
  rug.add(new T.Mesh(pile,cloth));
  const {place,finish:batch}=workshop(rug);
  const wool=finish(maps.wool,0xab8760,.002,.94);
  for(let j=0;j<486;j++){
    const x=j*1.74-422,angle=Math.sin(1.93*j)*.16+.17*Math.sin(j*.28);
    const length=22+4.9*Math.cos(j*.37)+3.6*Math.sin(j*11.4);
    place(wool,new T.CylinderGeometry(.74,1.08,length,5),x,-3,-469-length*.48,angle,0,1.49+.05*Math.cos(j));
  }
  for(let i=0;i<3;i++){
    const cord=new T.CylinderGeometry(1.52,1.52,842,9,275);
    const p=cord.attributes.position;
    for(let k=0;k<p.count;k++){
      const a=p.getY(k)*.94+i*2.094;
      p.setXYZ(k,p.getX(k)+1.65*Math.cos(a),p.getY(k),p.getZ(k)+1.65*Math.sin(a));
    }
    cord.computeVertexNormals();place(wool,cord,0,2.2,-470,0,Math.PI/2);
  }
  batch();return rug;
}
