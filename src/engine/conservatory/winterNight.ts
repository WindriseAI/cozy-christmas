import * as T from 'three';
import { viewPhotos, type RoomPlan } from '@/state/roomPlan';

export function winterNight(maps:Record<string,T.Texture>,sky:T.IUniform<T.Vector2>,time:T.IUniform<number>,snow:T.IUniform<number>,lean:boolean){
  const group=new T.Group();
  const views = Object.keys(viewPhotos) as (keyof typeof viewPhotos)[];
  const initial = views.find(view => maps[viewPhotos[view]]);
  if (!initial) throw new Error('未能加载窗景');
  const photo = {value: maps[viewPhotos[initial]]}, forestSky = {value: 1};
  const framing={value:new T.Vector4()};
  const tint={value:new T.Vector3()};
  // The projection is fixed in world space so zooming the camera also
  // magnifies the view outside the glass. Only the snowfall has parallax.
  function setView(view:NonNullable<RoomPlan['view']>, zoom=1, offset=0){
    photo.value=maps[viewPhotos[view]];
    photo.value.colorSpace = T.SRGBColorSpace;
    forestSky.value=+(view==='forest');
    // Match the horizon to the seated camera and keep each photograph's aspect.
    const {width,height}=photo.value.image;
    const scale=(view==='city'?1.19:1.02)/zoom;
    const horizon=view==='fjord'?.345:view==='city'?.429:view==='woodland'?.565:.48;
    framing.value.set(scale,scale*width/height,.5+offset*(.49-.36*scale),horizon);
    if(view==='city')tint.value.set(.78,.87,1.15);
    else if(view==='woodland')tint.value.set(1.22,1.05,.89);
    else if(view==='fjord')tint.value.set(.82,.86,1.05);
    else tint.value.set(1.24,1.15,1.02);
  }
  setView(initial);
  const dome=new T.Mesh(new T.SphereGeometry(25400,80,40),new T.ShaderMaterial({
    side:T.BackSide,uniforms:{forest:photo,forestSky,sky,time,framing,tint},
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;uniform sampler2D forest;uniform float forestSky;uniform vec2 sky;uniform float time;
    uniform vec4 framing;
    uniform vec3 tint;
    float hash(float x){return fract(sin(x*36.76)*13245.46);}
    float noise(float x){float i=floor(x);return mix(hash(i),hash(i+1.),smoothstep(0.,1.,fract(x)));}
    void main(){
      vec3 ray=normalize(dir);
      vec2 uv=framing.zw+framing.xy*ray.xy/max(.25,-ray.z);
      float outside=max(abs(uv.x-.5),abs(uv.y-.5));
      vec3 photo=texture2D(forest,uv).rgb;
      float mask=smoothstep(.016,.077,photo.b-photo.r)*smoothstep(.53,.68,uv.y);
      float x=uv.x*11.+time*.032;
      vec3 glow=vec3(0.);
      for(int i=0;i<3;i++){
        float j=float(i);float v=x+2.*j+uv.y*(uv.x-.52)*1.8;
        float edge=.59+j*.128+.109*sin(v*1.6+j+.14*time)+.037*sin(4.*v)+.022*noise(11.*v);
        float dist=uv.y-edge;
        float curtain=exp(-abs(dist)*(dist<0.?40.:8.))*(.18+.75*noise(3.*v)+.12*noise(113.*v)+.19*noise(18.*v));
        glow+=mix(vec3(.018,.68,.5),vec3(.19,.097,.48),smoothstep(.0,.26,dist))*curtain;
      }
      // Sampling an sRGB texture has already converted its pixels to linear light.
      vec3 c=photo*tint*(.66+.22*sky.x+.25*sky.y);
      c+=glow*mask*sky.x*.32*forestSky;
      c=mix(c,vec3(.008,.017,.035),smoothstep(.495,.55,outside));
      gl_FragColor=vec4(c,1.);
    }`
  }));
  dome.position.set(1360,-765,2220);group.add(dome);
  const rng=()=>T.MathUtils.seededRandom();T.MathUtils.seededRandom(535);
  const fall=new T.BufferGeometry(),flakes=[];
  for(let i=0;i<(lean?980:3650);i++)flakes.push(rng()*6100-1650,rng()*3900,-600-rng()*4530);
  fall.setAttribute('position',new T.Float32BufferAttribute(flakes,3));
  const pixel={value:1};
  const field=new T.Points(fall,new T.ShaderMaterial({uniforms:{snow,time,pixel},transparent:true,depthWrite:false,
    vertexShader:`uniform float time,pixel,snow; varying float opacity;
      void main(){vec3 p=position;float s=fract(p.x*.123);p.y=mod(p.y-time*(52.+s*55.),3900.)-2200.;p.x+=31.*sin(time*.62+s*300.)+time*5.;
        p.x=mod(p.x+1650.,6100.)-1650.;vec4 pt=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*pt;
        gl_PointSize=max(1.,pixel*(14.+44.*s)/-pt.z);opacity=.57*smoothstep(s-.06,s+.06,snow*.7);}`,
    fragmentShader:`varying float opacity;void main(){gl_FragColor=vec4(.77,.87,1.,opacity*(1.-smoothstep(.02,.5,length(gl_PointCoord-.5))));}`
  }));field.frustumCulled=false;group.add(field);
  const stars=[],seeds=[];
  for(let j=0;j<3;j++)for(let i=0;i<112;i++){
    const angle=rng()*Math.PI*2,y=rng()*2-1,r=Math.sqrt(1-y*y)*(460+290*rng());
    for(let n=0;n<18;n++){
      stars.push(r*Math.cos(angle),y*639,r*Math.sin(angle));seeds.push(j,n/18,rng());
    }
  }
  const embers=new T.BufferGeometry();embers.setAttribute('position',new T.Float32BufferAttribute(stars,3));embers.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  const bursts=new T.Points(embers,new T.ShaderMaterial({uniforms:{time,sky,pixel},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 seed;uniform float time,pixel;uniform vec2 sky;varying vec3 color;
      void main(){float j=seed.x;float age=fract(time*.234+j*.321+.137)-seed.y*.071;
        vec3 p=j<.5?vec3(120.,675.,-5090.):j<1.5?vec3(2860.,372.,-4380.):vec3(410.,161.,-6320.);
        p+=position*(1.-exp(-5.*age));p.y-=924.*age*age;
        color=mix(vec3(1.,.55,.16),vec3(1.,.19,.146),step(.5,j))*(1.-seed.y)*sky.y*step(0.,age)*(1.-smoothstep(.18,.69,age));
        gl_PointSize=pixel*(4.+seed.z*12.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 color;void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(color,exp(-dot(q,q)*44.));}`
  }));bursts.frustumCulled=false;group.add(bursts);
  return {group,setView,update(scale:number){pixel.value=scale;bursts.visible=sky.value.y>.002;field.visible=snow.value>0}};
}
