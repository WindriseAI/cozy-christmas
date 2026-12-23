import * as T from 'three';
import { workshop } from './joinery';
import { floor } from './optics';

// Branching ice crystals grow inward from the lead seams. A single batch
// keeps this detail local to the glass, separate from the drawing surface.
function frostFilaments(mid:number,z:number){
  const vertices:number[]=[];
  function spear(x:number,y:number,angle:number,len:number,r:number){
    const dx=Math.cos(angle),dy=Math.sin(angle);
    vertices.push(x-dy*r,y+dx*r,z,x+dy*r,y-dx*r,z,x+dx*len,y+dy*len,z+.5);
  }
  function fern(x:number,y:number,a:number,len:number){
    spear(x,y,a,len,1.8);
    for(let j=1;j<17;j++){
      const t=j/17, stem=len*t;
      for(const sign of [-1,1]){
        const angle=a+sign*(.69+.12*Math.sin(j*1.4+y));
        const bx=x+Math.cos(a)*stem, by=y+Math.sin(a)*stem;
        const branch=len*(1-t)*(.29+.06*Math.cos(11*j+x));
        spear(bx,by,angle,branch,1.1);
        for(let k=1;k<=4;k++){
          const section=branch*k/5;
          spear(bx+Math.cos(angle)*section,by+Math.sin(angle)*section,angle+sign*.61,
            branch*(.31-.047*k),.56);
        }
      }
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<17;i++){
      const x=mid+side*(86+i*42);
      const h=57+29*Math.cos(x*.09)+18*Math.sin(x*.031);
      fern(x,-1193,1.57+.65*Math.sin(i*2.6),h);
    }
    for(let j=0;j<12;j++){
      const a=side*(.47+j*.084);
      fern(mid+407*Math.sin(a),-508+464*Math.cos(a),-1.57-a*.76,26+30*Math.sin(j*2.51)**2);
    }
  }
  const crystals=new T.BufferGeometry();
  crystals.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  return new T.Mesh(crystals,new T.MeshBasicMaterial({
    color:0xb7daf1,side:T.DoubleSide,transparent:true,opacity:.28,depthWrite:false
  }));
}

// A barrel vault springing from the two side galleries. The fanlight is
// a second, recessed arch so that its ribs stand clear of the curved roof.
export function glasshouse(parent:T.Group,light:T.IUniform<number>,sky:T.IUniform<T.Vector2>,panel:T.Material){
  const {board,place,finish}=workshop(parent);
  const iron=new T.MeshStandardMaterial({color:0x34454a,roughness:.36,metalness:.69,envMapIntensity:1.1});
  const brass=new T.MeshStandardMaterial({color:0xdba665,roughness:.26,metalness:.83,envMapIntensity:1.63});
  const roof=new T.MeshBasicMaterial({color:0x6091b6,transparent:true,opacity:.088,side:T.DoubleSide,depthWrite:false});
  for(const surface of [iron,brass]){
    surface.onBeforeCompile=shader=>{
      shader.uniforms.glassLight=light;
      shader.uniforms.nightSky=sky;
      shader.vertexShader='varying vec3 joint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\njoint=position;');
      shader.fragmentShader='uniform float glassLight;uniform vec2 nightSky;varying vec3 joint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 local=(joint-vec3(1360.,-748.,-40.))*.0019;
        float glint=pow(max(0.,dot(normal,normalize(vec3(-local.x,.27,1.)))),8.);
        float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=glassLight*vec3(.32,.12,.028)*glint/(1.+dot(local,local));
        outgoingLight+=vec3(.027,.065,.114)*(.31+nightSky.x*.7+nightSky.y*.35)*(.21+edge);
        outgoingLight=outgoingLight/(1.+outgoingLight*.64);
        #include <opaque_fragment>`);
    };
  }
  const mid=1360, spring=-508, back=-441, front=-145;
  const span=774, rise=674;
  const point=(rx:number,ry:number,a:number,z:number)=>new T.Vector3(mid+rx*Math.sin(a),spring+ry*Math.cos(a),z);
  const arc=(rx:number,ry:number,z:number,gauge:number,mat:T.Material)=>{
    const points=Array.from({length:49},(_,i)=>point(rx,ry,Math.PI*(i/48-.5),z));
    place(mat,new T.TubeGeometry(new T.CatmullRomCurve3(points),72,gauge,10),0,0,0);
  };
  const rod=(p:T.Vector3,q:T.Vector3,r:number,mat:T.Material)=>{
    place(mat,new T.TubeGeometry(new T.LineCurve3(p,q),1,r,8),0,0,0);
  };

  // The gallery ends at the photo-wall corner. A fitted spandrel closes
  // the space above the arch, including both reveals to the chimney breast.
  const apron=new T.Shape();
  apron.moveTo(-span-220,spring);
  for(let i=0;i<=96;i++){
    const a=Math.PI*(i/96-.5);
    apron.lineTo(span*Math.sin(a),spring+rise*Math.cos(a));
  }
  apron.lineTo(span+400,spring);
  apron.lineTo(span+400,420);
  apron.lineTo(-span-220,420);
  apron.closePath();
  const surround=new T.ExtrudeGeometry(apron,{depth:28,bevelEnabled:false});
  const uv=surround.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/430,uv.getY(i)/275);
  place(panel,surround,mid,0,front-28);
  for(const z of [back,front]){
    arc(span,rise,z,18,iron);
    arc(span-17,rise-17,z+7,3.8,brass);
    arc(span+13,rise+13,z+13,2.4,brass);
    for(const side of [-1,1]){
      const x=mid+side*span;
      board(iron,39,spring-floor,44,x,(spring+floor)/2,z);
      board(brass,4,749,5,x-side*16,-884,z+21);
      for(const y of [spring,spring-24,floor+78,floor+36]){
        board(brass,49,7,53,x,y,z);
      }
    }
  }
  const depth=front-back;
  const vault=new T.CylinderGeometry(1,1,depth,72,1,true,-Math.PI/2,Math.PI)
    .rotateX(-Math.PI/2).scale(span+4,rise+4,1);
  place(roof,vault,mid,spring,(back+front)/2);
  for(let j=-6;j<=6;j++){
    const a=j*Math.PI/12, p=point(span,rise,a,back);
    rod(p,point(span,rise,a,front),6,iron);
    const q=point(407,464,a,back);
    rod(q,p,5,iron);
    place(brass,new T.SphereGeometry(8,12,9),q.x,q.y,q.z+6);
  }
  for(const [rx,ry,r,mat] of [[407,464,10,iron],[392,449,3,brass],[589,539,5,iron],[596,546,2,brass]] as const){
    arc(rx,ry,back+6,r,mat);
  }
  for(const side of [-1,1]){
    for(const dx of [407,589]){
      const x=mid+dx*side;
      board(iron,18,754,31,x,-883,back);
      board(brass,3,754,4,x-side*6,-883,back+16);
      for(const y of [floor+91,spring-7,spring+7]){
        board(brass,27,7,38,x,y,back);
      }
    }
    const railX=mid+side*(span+407)/2;
    board(iron,span-407,14,30,railX,spring,back);
    board(brass,span-407,3,8,railX,spring+8,back+14);
    const x=mid+side*span;
    board(roof,6,752,depth,x,-884,(front+back)/2);
    board(iron,42,73,depth,x,floor+36,(front+back)/2);
    board(brass,46,4,depth,x,floor+74,(front+back)/2);
    board(iron,24,16,depth,x,spring,(front+back)/2);
  }
  board(panel,320,876,32,mid+span+160,-876,front-16);
  board(iron,span*2,70,82,mid,floor+35,back);
  board(brass,span*2,5,87,mid,floor+70,back);
  board(brass,span*2,2,85,mid,floor+49,back);

  const ceramic=new T.MeshStandardMaterial({color:0x344441,metalness:.25,roughness:.35,envMapIntensity:.68});
  const crimson=new T.MeshStandardMaterial({color:0x9d2026,roughness:.34,emissive:0x270905});
  const compost=new T.MeshStandardMaterial({color:0x221710,roughness:1});
  const leaves=[0x153c27,0x375835,0x305337,0x193726].map(color=>new T.MeshStandardMaterial({
    color,side:T.DoubleSide,roughness:.4,metalness:.03
  }));
  for(const mat of leaves)mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 bladeUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbladeUV=uv;');
    shader.fragmentShader='varying vec2 bladeUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float x=abs(bladeUV.x-.5);
      float y=bladeUV.y;
      float midrib=1.-smoothstep(.006,.035+fwidth(x),x);
      float veins=abs(fract(7.*y-2.4*x-.75*x*x)-.5);
      float detail=1.-smoothstep(.02,.12,fwidth(y));
      float vein=midrib+.47*(1.-smoothstep(.01,.09,veins))*detail;
      float wax=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
      outgoingLight*=.42+.62*smoothstep(.08,.9,y);
      outgoingLight+=vec3(.056,.083,.019)*vein+vec3(.02,.036,.029)*wax;
      #include <opaque_fragment>`);
  };
  // A standing urn and a low bowl. Floor contacts are keyed to these feet.
  for(const [dx,z,height,radius,twigs] of [[-622,-226,188,85,17],[611,-147,99,104,12]]){
    const x=mid+dx;
    const profile=[[.69,0],[.72,.046],[.69,.085],[.46,.12],[.4,.2],[.58,.29],
      [.79,.38],[.92,.53],[.99,.74],[.97,.88],[1,.925],[1,.98],[.94,1],[.86,.97],[.86,.84]];
    const urn=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(radius*r,h*height)),96);
    const vertices=urn.attributes.position;
    for(let i=0;i<vertices.count;i++){
      const u=vertices.getX(i),v=vertices.getZ(i),t=vertices.getY(i)/height;
      const ridge=1+.032*Math.cos(24*Math.atan2(u,v))*Math.max(0,Math.sin((t-.23)*4.6));
      vertices.setXYZ(i,u*ridge,t*height,v*ridge);
    }
    urn.computeVertexNormals();
    place(ceramic,urn,x,floor,z);
    place(compost,new T.CylinderGeometry(.89*radius,.88*radius,6,48),x,floor+.91*height,z);
    for(const [level,r] of [[.07,.71],[.22,.45],[.9,.99],[.978,1]]){
      place(brass,new T.TorusGeometry(radius*r,level===.978?3.1:1.8,7,48),x,floor+level*height,z,0,0,Math.PI/2);
    }
    for(let j=0;j<twigs;j++){
      const a=j*2.399+dx;
      const fan=j/twigs,reach=radius*(.54+fan*1.03+.17*Math.cos(j*4.1));
      const lift=height*(1.43-fan*1.85+.23*Math.cos(a*1.7));
      const root=new T.Vector3(x,floor+height*.86,z);
      function stem(t:number){
        const d=reach*(.32+.68*t);
        return new T.Vector3(root.x+Math.sin(a)*d,root.y+t*lift+height*.6*Math.sin(t*2.66),root.z+Math.cos(a)*d);
      }
      const path=new T.CatmullRomCurve3([stem(0),stem(.35),stem(.73),stem(1)]);
      place(leaves[3],new T.TubeGeometry(path,9,1.5,5),0,0,0);
      for(let k=0;k<13;k++){
        const t=.1+k*.071,origin=stem(t);
        const angle=a+(k%2?1:-1)*(.67+.38*Math.sin(k*1.12+j));
        const blade=new T.PlaneGeometry(1,1,6,14);
        const p=blade.attributes.position;
        const size=(1-.42*t)*(.88+.25*Math.cos(j*3+k));
        for(let v=0;v<p.count;v++){
          const f=p.getY(v)+.5;
          const across=p.getX(v);
          const w=across*size*37*Math.sin(Math.PI*f)**.76*(1+.09*Math.cos(12*Math.PI*f));
          const radial=62*f*size;
          const h=f*(32-54*fan)+15*Math.sin(Math.PI*f)-Math.abs(w)*.38
            +w*.28*Math.sin(a+k+f*4)+Math.exp(-Math.abs(across)*18)*1.15;
          p.setXYZ(v,Math.sin(angle)*radial+Math.cos(angle)*w,h,Math.cos(angle)*radial-Math.sin(angle)*w);
        }
        blade.computeVertexNormals();
        place(leaves[(j+k)%4],blade,origin.x,origin.y,origin.z);
      }
      if(j%3===1){
        const p=stem(.94);
        for(let k=0;k<7;k++){
          place(crimson,new T.SphereGeometry(4.6,9,6),p.x+8*Math.cos(k*2.4),p.y+3*k,p.z+9*Math.sin(k*2.4));
        }
      }
    }
  }
  finish();
  parent.add(frostFilaments(mid,back+2));

}
