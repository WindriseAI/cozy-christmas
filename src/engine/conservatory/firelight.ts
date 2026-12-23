import * as T from 'three';

// Integrate turbulent emission along the camera ray inside the firebox. The
// boundary is cold on all six faces, including at grazing angles.
export function firelight(time:T.IUniform<number>){
  const volume=new T.Mesh(new T.BoxGeometry(298,293,119),new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,premultipliedAlpha:true,
    vertexShader:`varying vec3 entry,ray;
      void main(){entry=position;ray=position-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float time;varying vec3 entry,ray;
      float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      float noise(vec3 p){vec3 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec3 e=vec3(1.,0.,0.);
        return mix(mix(mix(hash(a),hash(a+e),f.x),mix(hash(a+e.yxz),hash(a+e.xxy),f.x),f.y),
                   mix(mix(hash(a+e.yyx),hash(a+e.xyx),f.x),mix(hash(a+e.yxx),hash(a+1.),f.x),f.y),f.z);}
      void main(){
        vec3 dir=normalize(ray),b=vec3(149.,146.5,59.5);
        vec3 exitDist=(b-sign(dir)*entry)/max(abs(dir),vec3(.00001));
        float stepSize=min(exitDist.x,min(exitDist.y,exitDist.z))/40.;
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec3 p=entry+dir*stepSize*(.25+.5*jitter);
        vec3 sum=vec3(0.);float trans=1.;
        for(int i=0;i<40;i++){
          vec3 q=p/b;
          float h=q.y*.5+.5;
          float edge=1.-smoothstep(.74,.995,max(abs(q.z),abs(q.x)));
          // Hot gas rises from gaps between the logs. Emission peaks along
          // thin folded fronts, leaving the spaces between tongues clear.
          vec3 flow=vec3(q.x*3.1,h*3.6-time*2.2,q.z*2.2);
          flow.x+=.38*h*sin(4.*q.x+time*2.3)-.35*q.x*h;
          float curl=noise(flow)-.5;
          flow.x+=curl*(.72+2.8*h);
          flow.z+=curl*.73;
          float eddy=noise(flow*2.31+vec3(0.,time*.74,0.))-.5;
          vec3 filament=flow*vec3(8.4,4.3,5.1)+vec3(eddy*2.1,-time*1.3,0.);
          float fine=noise(filament)-.5;
          float source=sin(6.2*flow.x+eddy*3.+q.z*3.1)+.37*sin(13.*flow.x+fine*2.);
          float fuel=.5+.5*cos(q.x*10.2+q.z*.92+curl*2.1);
          float gas=.235+.21*fuel-h*.95-.59*q.z*q.z-.32*q.x*q.x+.57*curl+.31*eddy+.24*fine+.121*source;
          float shell=1.-smoothstep(.0,.092,abs(gas-.038));
          float core=smoothstep(.02,.4,gas);
          float body=smoothstep(-.12,.16,gas)*smoothstep(.06,.36,h)*(1.-smoothstep(.26,.62,h));
          float envelope=1.-smoothstep(.34+.13*fuel,.74+.16*curl,h);
          float density=edge*smoothstep(.0,.13,h)*envelope*(shell*.44+core*.71+body*.21);
          float alpha=1.-exp(-density*stepSize*.122);
          float heat=clamp((1.-h)*.74+core*.61+.19*body+.36*eddy+.21*fine-.19*abs(q.x),0.,1.);
          vec3 colour=vec3(.56,.029,.001)+vec3(1.45,.28,.007)*heat+vec3(3.24,2.26,.83)*pow(heat,5.);
          sum+=trans*alpha*colour;trans*=1.-alpha;p+=dir*stepSize;
        }
        gl_FragColor=vec4(sum,1.-trans);}`
  }));
  volume.position.set(0,258,-87);
  const sparks=new T.BufferGeometry();
  const seed=new Float32Array(69*3);
  for(let i=0;i<seed.length;i++)seed[i]=(i*.61803399+i*i*.37213)%1;
  sparks.setAttribute('position',new T.BufferAttribute(seed,3));
  const points=new T.Points(sparks,new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time;varying float heat;
      void main(){
        float t=fract(time*(.48+position.z*.31)+position.y);
        vec3 p=vec3((position.x-.5)*214.+sin(t*7.+position.y*21.)*13.,135.+t*(135.+position.z*161.),-12.+position.y*43.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(11.*projectionMatrix[1][1]/gl_Position.w,3.,14.);
        heat=smoothstep(.04,.29,t)*(1.-smoothstep(.52,.95,t))*position.z;}`,
    fragmentShader:`varying float heat;void main(){vec2 p=(gl_PointCoord-.5)*vec2(2.8,1.);
      gl_FragColor=vec4(3.,1.24,.17,heat*exp(-dot(p,p)*15.));}`
  }));
  points.frustumCulled=false;
  const fire=new T.Group();fire.add(volume,points);return fire;
}
