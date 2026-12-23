import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Bake static joinery into batches by surface. UVs follow the grain along
// the longest axis, including the end grain exposed on the bevels.
export function workshop(parent:T.Group){
  const batches=new Map<T.Material,T.BufferGeometry[]>();
  const place=(mat:T.Material,geo:T.BufferGeometry,x:number,y:number,z:number,ry=0,rz=0,rx=0)=>{
    geo.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat)!.push(geo.index?geo.toNonIndexed():geo);
  };
  const board=(mat:T.Material,w:number,h:number,d:number,x:number,y:number,z:number,ry=0,rz=0,r=2,irregular=0)=>{
    // A rounded box leaves a single flat quad between its bevels. Subdivide
    // quarried faces evenly so chips affect the silhouette as well as the UVs.
    const geo=irregular ? new T.BoxGeometry(w,h,d,Math.ceil(w/7),Math.ceil(h/7),Math.ceil(d/7)) : new RoundedBoxGeometry(w,h,d,2,r);
    const {position:p,uv,normal}=geo.attributes;
    const a=Math.sin(x+y*2+z)*.47,b=Math.cos(z*3-x);
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),t=p.getZ(i);
      const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i));
      const side=nx>ny&&nx>nz, top=!side&&ny>nz;
      const s=side?t:u, q=top?t:v;
      const along=(side?d:w)>(top?d:h);
      // Project each face in its own plane. End grain cannot share the long axis UV.
      if(irregular)uv.setXY(i,a+s/162,b+q/324);
      else uv.setXY(i,a+(along?q:s)/187,b+(along?s:q)/521);
      if(irregular){
        const dx=u-T.MathUtils.clamp(u,r-w/2,w/2-r),dy=v-T.MathUtils.clamp(v,r-h/2,h/2-r),dz=t-T.MathUtils.clamp(t,r-d/2,d/2-r);
        const len=Math.hypot(dx,dy,dz);
        const chip=Math.max(0,Math.sin(u*.31+v*.27+t*.43+b)*Math.cos(v*.13-t*.14+a));
        const cut=(.48*Math.sin(.11*u+a)*Math.sin(.124*v+b)*Math.cos(t*.063)-chip*chip*(.31+1.64*(len/r-1)))*irregular;
        const offset=(r+cut)/len-1;
        p.setXYZ(i,u+dx*offset,v+dy*offset,t+dz*offset);
      }
    }
    if(irregular)geo.computeVertexNormals();
    place(mat,geo,x,y,z,ry,rz);
  };
  return {place,board,finish(){
    for(const [mat,parts] of batches)parent.add(new T.Mesh(mergeGeometries(parts),mat));
    batches.clear();
  }};
}

export function finish(map:T.Texture,color:number,bumpScale:number,roughness=.76){
  return new T.MeshStandardMaterial({map,color,bumpMap:map,bumpScale,roughness,envMapIntensity:.18});
}
