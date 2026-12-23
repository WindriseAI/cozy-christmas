import * as T from 'three';
import type { Segment } from './firBranches';

// A windward lip settles against the upper rank of needles. +Y is the
// shoulder normal, +Z follows the twig, and the underside stays in shade.
export function rime(
  shoots:Segment[], light:T.IUniform<number>, fade:T.IUniform<number>, lean=false,
  exposure?:T.InstancedBufferAttribute
) {
  const shape=new T.SphereGeometry(1,lean?10:16,lean?7:10);
  const p=shape.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const drift=.12*Math.sin(8*z+3*x)+.075*Math.cos(7*x-13*z);
    const lip=.24*x*x+.19*z*z;
    const height=y*(y<0?.54:1)+drift-lip;
    p.setXYZ(i,x*(1+drift-.17*z)+.13*z,height,z);
  }
  shape.computeVertexNormals();
  const shelter=new T.InstancedBufferAttribute(new Float32Array(shoots.length),1);
  shape.setAttribute('shelter',shelter);
  const material=new T.ShaderMaterial({
    uniforms:{light,fade},
    vertexShader:`
      attribute float shelter;
      varying vec3 tint;
      void main(){
        vec4 local=instanceMatrix*vec4(position,1.);
        mat3 basis=mat3(instanceMatrix);
        vec3 sq=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        vec3 n=normalize(mat3(modelMatrix)*(basis*(normal/sq)));
        float sky=max(0.,dot(n,vec3(-.38,.89,-.25)));
        float fire=max(0.,n.x+.19*n.z);
        vec3 snow=mix(vec3(.077,.109,.148),vec3(.72,.792,.85),sky);
        snow+=vec3(.245,.119,.041)*fire;
        tint=snow*(.12+.88*shelter*shelter);
        gl_Position=projectionMatrix*modelViewMatrix*local;
      }`,
    fragmentShader:`
      varying vec3 tint;
      uniform float light,fade;
      void main(){gl_FragColor=vec4(tint*(.54+.46*light)*fade,1.);}`
  });
  const caps=new T.InstancedMesh(shape,material,shoots.length);
  const right=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3();
  const centre=new T.Vector3(),scale=new T.Vector3(),matrix=new T.Matrix4();
  let count=0;
  shoots.forEach(({start,end,radius},i)=>{
    forward.subVectors(end,start);
    const length=forward.length();
    if(length<19 || Math.abs(forward.normalize().y)>.72)return;
    const open=exposure ? .44*exposure.getX(i)+.56*exposure.getY(i) : 1;
    const drift=.5+.5*Math.sin(i*2.6+start.x*.061);
    const load=open*(.73+.38*drift)*(1-.74*Math.abs(forward.y));
    if(load<(lean?.32:.25))return;
    right.set(forward.z,0,-forward.x).normalize();
    up.crossVectors(forward,right);
    centre.lerpVectors(start,end,.43+.22*drift);
    centre.addScaledVector(up,(3.7+1.9*load)*radius);
    centre.addScaledVector(right,1.7*Math.sin(i*.73));
    scale.set(radius*(6.2+5.1*load),1.55+3.2*load,Math.min(32,length*(.29+.17*load)));
    shelter.setX(count,open);
    caps.setMatrixAt(count++,matrix.makeBasis(right,up,forward).scale(scale).setPosition(centre));
  });
  caps.count=count;
  return caps;
}
