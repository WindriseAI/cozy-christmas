import * as T from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { metrePerUnit } from './optics';
import type { PhotoMotion } from './photoMotion';

export interface CabinGlassSlotSpec {
  id: string;
  bw: number;
  bh: number;
  crop: [number, number, number, number];
  fill: [number, number, number];
}

export interface CabinGlassSlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
  key: string;
}

export interface CabinGlassSnapshot {
  seq: number;
  atlasW: number;
  atlasH: number;
  pixels: Uint8Array;
  slots: ReadonlyMap<string, CabinGlassSlotRect>;
}

export interface CabinGlassBridge {
  upsertSlot: (spec: CabinGlassSlotSpec) => void;
  removeSlot: (id: string) => void;
  getSnapshot: () => CabinGlassSnapshot | null;
  isPending: () => boolean;
}

type BridgeHostCanvas = HTMLCanvasElement & {
  __cabinGlassBridge?: CabinGlassBridge;
};

type PboEntry = {
  pbo: WebGLBuffer | null;
  capacity: number;
  byteLen: number;
  atlasW: number;
  atlasH: number;
  seq: number;
  slots: Map<string, CabinGlassSlotRect>;
  sync: WebGLSync | null;
  inFlight: boolean;
};

function formatSlotKey(
  seq: number,
  bw: number,
  bh: number,
  crop: readonly [number, number, number, number],
  fill: readonly [number, number, number]
) {
  return `${seq}|${bw}x${bh}|${crop[0].toFixed(5)},${crop[1].toFixed(5)},${crop[2].toFixed(5)},${crop[3].toFixed(5)}|${fill[0].toFixed(3)},${fill[1].toFixed(3)},${fill[2].toFixed(3)}`;
}

const FILM_GATE_COMMON = `
      uniform sampler2D plate,depth;uniform vec2 inverseSize;
      uniform vec4 travel,lens;uniform float baseLod,dark,focus,shift,reading;
      uniform sampler2D frost;
      uniform bool frosted;
      float metres(vec2 uv){return lens.x*lens.y/(lens.y+(lens.x-lens.y)*texture2D(depth,uv).r);}
      // Opposing depth samples cancel the slope of a flat floor or wall.
      float contact(vec2 uv,float d){
        vec2 ray=vec2(.97,.24);
        float shade=0.;
        for(int i=0;i<CONTACT_PAIRS;i++){
          float reach=.009+float(i)*.036/float(CONTACT_PAIRS-1);
          vec2 offset=inverseSize*ray*reach/(d*lens.w*inverseSize.y);
          float a=d-metres(uv+offset),b=d-metres(uv-offset);
          float bias=reach*.17;
          float slope=clamp((a-b)*.5,-reach*3.,reach*3.);
          float bend=max(0.,max(a-slope,b+slope)-bias);
          float local=1.-smoothstep(.064,.28,max(abs(a),abs(b)));
          shade+=local*bend/(reach+bend);
          ray=mat2(.362,.932,-.932,.362)*ray;
        }
        return exp(-1.55*shade/float(CONTACT_PAIRS));
      }
      vec3 developFilm(vec2 uv, vec2 fragPx){
        float d=metres(uv);
        vec2 delta=travel.xy+travel.z*(uv-.5);
        delta.x+=travel.w*(5.-d)*step(3.9,d)*step(d,5.85);
        // Thin lens circle of confusion, bounded to retain the distant forest.
        float radius=min(mix(2.1,.85,step(12.,d)),abs(1.-focus/d)*lens.z);
        // Bound blur in pixels, even on a slow frame or a 4K camera move.
        vec2 shutter=clamp(delta,-2.5*inverseSize,2.5*inverseSize);
        float lod=baseLod;
        vec4 exposure=textureLod(plate,uv,lod);
        float needles=clamp(1.-exposure.a,0.,1.);
        vec3 col=exposure.rgb;
        // Filter only unresolved needle coverage, not bulbs, paper or the whole frame.
        float fine=1.-smoothstep(900.,2350.,1./inverseSize.y);
        if(fine>0.){
          // Use coverage from the surrounding footprint so snow, sky and wood
          // at the silhouette are filtered symmetrically with subpixel needles.
          vec4 bundle=textureLod(plate,uv,1.);
          float coverage=max(needles,1.-bundle.a);
          if(coverage>.02){
            vec2 stepUV=inverseSize*.62;
            vec3 neighbours=textureLod(plate,uv+stepUV,0.).rgb+textureLod(plate,uv-stepUV,0.).rgb
              +textureLod(plate,uv+vec2(stepUV.x,-stepUV.y),0.).rgb
              +textureLod(plate,uv+vec2(-stepUV.x,stepUV.y),0.).rgb;
            float weight=smoothstep(.02,.52,coverage)*fine;
            col=mix(col,.25*neighbours,weight*.76);
          }
        }
        if(radius>.42||length(shutter/inverseSize)>.55){
          float sum=1.; vec2 ray=vec2(.707,.707);
          for(int i=0;i<LENS_SAMPLES;i++){
            float t=(float(i)+.5)/float(LENS_SAMPLES);
            ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
            vec2 p=uv+inverseSize*ray*sqrt(t)*radius+shutter*(t-.5);
            float weight=smoothstep(-.65,-.03,metres(p)-d);
            col+=textureLod(plate,p,lod).rgb*weight;sum+=weight;
          }
          col/=sum;
        }
        if(d<6.3)col*=mix(contact(uv,d),1.,needles*.68);
        // Low-frequency spill from the same HDR exposure, before the shoulder.
        float octave=log2(max(1.,1./(1080.*inverseSize.y)));
        float nearLod=2.65+octave;
        float broadLod=5.2+octave;
        vec2 nearStep=inverseSize*exp2(nearLod)*.62;
        vec2 broadStep=inverseSize*exp2(broadLod)*.62;
        vec3 nearby=(textureLod(plate,uv,nearLod).rgb
          +textureLod(plate,uv+nearStep,nearLod).rgb
          +textureLod(plate,uv-nearStep,nearLod).rgb
          +textureLod(plate,uv+nearStep*vec2(-1.,1.),nearLod).rgb
          +textureLod(plate,uv+nearStep*vec2(1.,-1.),nearLod).rgb)*.2;
        vec3 broad=(textureLod(plate,uv,broadLod).rgb
          +textureLod(plate,uv+broadStep,broadLod).rgb
          +textureLod(plate,uv-broadStep,broadLod).rgb
          +textureLod(plate,uv+broadStep*vec2(-1.,1.),broadLod).rgb
          +textureLod(plate,uv+broadStep*vec2(1.,-1.),broadLod).rgb)*.2;
        col+=.205*max(nearby-.22,vec3(0.))+.105*max(broad-.18,vec3(0.));
        float air=1.-exp(-.0015*min(18.,max(0.,d-4.)));
        // Integrate a fog bank between the glazing and distant forest.
        if(d>6.1){
          float tau=0.;
          for(int i=0;i<6;i++){
            float z=6.+float(i)*2.;
            float y=1.11+z*((uv.y-.5)*lens.w+shift);
            tau+=exp(-max(0.,y)*1.72)*.003;
          }
          air+=1.-exp(-tau);
        }
        col=mix(col,vec3(.053,.113,.215),air);
        col*=1.-.42*dot(uv-.5,uv-.5);
        col=mix(col,col*vec3(.21,.26,.39)+vec3(.002,.003,.012),dark*.85*(1.-smoothstep(.08,.62,max(col.r,col.b))));
        col*=1.-reading*.62*smoothstep(focus+.22,focus+.8,d);
        vec3 shoulder=max(col-.56,vec3(0.));
        col=min(col,vec3(.56))+.44*shoulder/(.44+shoulder);
        if(frosted){
          float density=texture2D(frost,uv).a;
          float grain=fract(52.982*fract(dot(floor(fragPx),vec2(.06711,.00584))))-.5;
          float mist=smoothstep(.0,.9,density+grain*.09*density);
          vec3 scatter=mix(nearby,broad,.18+.42*mist);
          scatter=scatter/(1.+scatter);
          col=mix(col,scatter,.91*mist);
          vec3 skylight=vec3(.19,.27,.39)+.32*scatter;
          float reflectance=.048+.028*pow(2.*length(uv-.5),2.);
          col=mix(col,skylight,reflectance+density*(.042+.235*density+grain*.055));
          col+=vec3(.26,.33,.44)*smoothstep(.79,1.,density)*.32;
          vec2 slope=vec2(dFdx(density),dFdy(density));
          float wet=smoothstep(.025,.18,density)*(1.-smoothstep(.35,.55,density));
          float glint=max(0.,dot(slope,vec2(-.65,.76)));
          vec2 cell=fragPx*.39;
          float seed=fract(52.982*fract(dot(floor(cell),vec2(.06711,.00584))));
          float bead=(1.-smoothstep(.12,.48,length(fract(cell)-.5)))*smoothstep(.6,.96,seed);
          col+=wet*(vec3(.55,.74,.91)+scatter)*(.024+min(.25,glint)*(.29+bead*2.4));
        }
        return col;
      }
`;

// Depth in metres drives both defocus and atmospheric extinction. Keep the
// focus plane on the near needles, pulling to the wall at the edges of a pan.
export class FilmGate {
  private target = new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),samples:2,type:T.HalfFloatType,
    stencilBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  });
  private size=new T.Vector2();
  readonly mobile=matchMedia('(pointer: coarse)').matches;
  private last=new T.Vector3(1360,765,1);
  private angle=0;
  readonly lean:boolean;
  private u={plate:{value:this.target.texture},depth:{value:this.target.depthTexture},
    frost:{value:null as T.CanvasTexture|null},frosted:{value:false},
    inverseSize:{value:new T.Vector2()},travel:{value:new T.Vector4()},lens:{value:new T.Vector4()},
    baseLod:{value:0},focus:{value:5},dark:{value:0},shift:{value:0},reading:{value:0}};
  private quad=new FullScreenQuad(new T.ShaderMaterial({uniforms:this.u,depthWrite:false,depthTest:false,
    defines:{CONTACT_PAIRS:this.mobile?3:5, LENS_SAMPLES:this.mobile?5:10},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;${FILM_GATE_COMMON}
      void main(){
        vec3 col=developFilm(v,gl_FragCoord.xy);
        // Preserve the current exposure at uncovered pixels and moving highlights.
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));

  // Async non-blocking WebGL2 PBO bridge for scene-backed liquid-glass slots.
  private readonly gl2: WebGL2RenderingContext | null;
  private slotTarget: T.WebGLRenderTarget | null = null;
  private slotScene = new T.Scene();
  private slotCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private slotGeo = new T.BufferGeometry();
  private slotCapacity = 32;
  private slotPos = new Float32Array(32 * 6 * 3);
  private slotUv = new Float32Array(32 * 6 * 2);
  private slotFill = new Float32Array(32 * 6 * 3);
  private slotMaterial: T.ShaderMaterial;
  private slotMesh: T.Mesh;
  private slots = new Map<string, CabinGlassSlotSpec>();
  private slotsDirty = false;
  private stillCaptureDue = false;
  private hasScene = false;
  private lastFrameSeq = 0;
  private lastCaptureAt = -Infinity;
  private pboRing: PboEntry[] = [
    { pbo: null, capacity: 0, byteLen: 0, atlasW: 0, atlasH: 0, seq: 0, slots: new Map(), sync: null, inFlight: false },
    { pbo: null, capacity: 0, byteLen: 0, atlasW: 0, atlasH: 0, seq: 0, slots: new Map(), sync: null, inFlight: false },
  ];
  private publishBuffers: [Uint8Array, Uint8Array] = [new Uint8Array(0), new Uint8Array(0)];
  private publishIdx = 0;
  private latestSnapshot: CabinGlassSnapshot | null = null;
  private onGlassSnapshot?: () => void;
  private bridgeCanvas: BridgeHostCanvas | null = null;

  constructor(private renderer:T.WebGLRenderer){
    const gl=renderer.getContext() as WebGLRenderingContext;
    this.gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext ? gl : null;
    const debug=gl.getExtension('WEBGL_debug_renderer_info') as {UNMASKED_RENDERER_WEBGL:number}|null;
    const rendererName=String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER)||'');
    this.lean=/SwiftShader|llvmpipe|softpipe|software rasterizer|Microsoft Basic Render/i.test(rendererName)
      || renderer.capabilities.maxTextureSize<=2048;
    if(this.lean){
      this.target.dispose();
      this.target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:0,type:T.UnsignedByteType,
        stencilBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      this.target.texture.colorSpace=T.SRGBColorSpace;
      this.u.plate.value=this.target.texture;
      this.u.depth.value=this.target.depthTexture;
      this.quad.material.defines={CONTACT_PAIRS:2,LENS_SAMPLES:4};
      this.quad.material.needsUpdate=true;
    }
    if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float')){
      this.target.texture.type=T.UnsignedByteType;
      this.target.texture.colorSpace=T.SRGBColorSpace;
    }

    const posAttr = new T.BufferAttribute(this.slotPos, 3);
    const uvAttr = new T.BufferAttribute(this.slotUv, 2);
    const fillAttr = new T.BufferAttribute(this.slotFill, 3);
    posAttr.setUsage(T.DynamicDrawUsage);
    uvAttr.setUsage(T.DynamicDrawUsage);
    fillAttr.setUsage(T.DynamicDrawUsage);
    this.slotGeo.setAttribute('position', posAttr);
    this.slotGeo.setAttribute('uv', uvAttr);
    this.slotGeo.setAttribute('slotFill', fillAttr);
    this.slotGeo.setDrawRange(0, 0);

    this.slotMaterial = new T.ShaderMaterial({
      uniforms: this.u,
      depthWrite: false,
      depthTest: false,
      defines: { ...(this.quad.material as T.ShaderMaterial).defines },
      vertexShader: `attribute vec3 slotFill;varying vec2 v;varying vec3 vFill;
        void main(){v=uv;vFill=slotFill;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 v;varying vec3 vFill;${FILM_GATE_COMMON}
        vec3 encodeSrgb(vec3 c){
          c=clamp(c,0.,1.);
          return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
        }
        void main(){
          if(v.x<0.||v.x>1.||v.y<0.||v.y>1.){
            gl_FragColor=vec4(vFill,1.);
            return;
          }
          vec2 screenPx=vec2(v.x*float(${1}),v.y)/max(inverseSize,vec2(1e-6));
          vec3 col=developFilm(v,screenPx);
          gl_FragColor=vec4(encodeSrgb(col),1.);
        }`
    });
    this.slotMesh = new T.Mesh(this.slotGeo, this.slotMaterial);
    this.slotMesh.frustumCulled = false;
    this.slotScene.add(this.slotMesh);
  }

  installGlassBridge(canvas: HTMLCanvasElement, onSnapshot: () => void) {
    if (!this.gl2) return;
    this.onGlassSnapshot = onSnapshot;
    const host = canvas as BridgeHostCanvas;
    this.bridgeCanvas = host;
    host.__cabinGlassBridge = {
      upsertSlot: (spec) => {
        if (!(spec.bw > 0 && spec.bh > 0)) return;
        const prev = this.slots.get(spec.id);
        if (
          prev &&
          prev.bw === spec.bw &&
          prev.bh === spec.bh &&
          Math.abs(prev.crop[0] - spec.crop[0]) < 1e-5 &&
          Math.abs(prev.crop[1] - spec.crop[1]) < 1e-5 &&
          Math.abs(prev.crop[2] - spec.crop[2]) < 1e-5 &&
          Math.abs(prev.crop[3] - spec.crop[3]) < 1e-5 &&
          Math.abs(prev.fill[0] - spec.fill[0]) < 1e-3 &&
          Math.abs(prev.fill[1] - spec.fill[1]) < 1e-3 &&
          Math.abs(prev.fill[2] - spec.fill[2]) < 1e-3
        ) {
          return;
        }
        this.slots.set(spec.id, {
          id: spec.id,
          bw: spec.bw,
          bh: spec.bh,
          crop: [spec.crop[0], spec.crop[1], spec.crop[2], spec.crop[3]],
          fill: [spec.fill[0], spec.fill[1], spec.fill[2]],
        });
        this.slotsDirty = true;
      },
      removeSlot: (id) => {
        this.slots.delete(id);
      },
      getSnapshot: () => this.latestSnapshot,
      isPending: () => this.hasInFlightPbo() || this.slotsDirty || this.stillCaptureDue || !this.hasScene,
    };
  }

  private hasInFlightPbo() {
    return this.pboRing[0].inFlight || this.pboRing[1].inFlight;
  }

  private ensureSlotCapacity(needed: number) {
    if (needed <= this.slotCapacity) return;
    let next = this.slotCapacity;
    while (next < needed) next *= 2;
    this.slotCapacity = next;
    this.slotPos = new Float32Array(next * 6 * 3);
    this.slotUv = new Float32Array(next * 6 * 2);
    this.slotFill = new Float32Array(next * 6 * 3);
    const posAttr = new T.BufferAttribute(this.slotPos, 3);
    const uvAttr = new T.BufferAttribute(this.slotUv, 2);
    const fillAttr = new T.BufferAttribute(this.slotFill, 3);
    posAttr.setUsage(T.DynamicDrawUsage);
    uvAttr.setUsage(T.DynamicDrawUsage);
    fillAttr.setUsage(T.DynamicDrawUsage);
    this.slotGeo.setAttribute('position', posAttr);
    this.slotGeo.setAttribute('uv', uvAttr);
    this.slotGeo.setAttribute('slotFill', fillAttr);
  }

  private pollPendingPbo() {
    const gl = this.gl2;
    if (!gl || (!this.pboRing[0].inFlight && !this.pboRing[1].inFlight)) return;
    if (gl.isContextLost()) {
      for (const entry of this.pboRing) {
        entry.inFlight = false;
        entry.sync = null;
      }
      return;
    }
    const order =
      this.pboRing[0].inFlight && this.pboRing[1].inFlight && this.pboRing[1].seq < this.pboRing[0].seq
        ? [this.pboRing[1], this.pboRing[0]]
        : [this.pboRing[0], this.pboRing[1]];
    let published = false;
    for (const entry of order) {
      if (!entry.inFlight || !entry.sync || !entry.pbo) continue;
      const status = gl.clientWaitSync(entry.sync, 0, 0);
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
        gl.deleteSync(entry.sync);
        entry.sync = null;
        entry.inFlight = false;
        if (entry.seq >= (this.latestSnapshot?.seq ?? 0) && entry.byteLen > 0) {
          this.publishIdx ^= 1;
          let dst = this.publishBuffers[this.publishIdx];
          if (dst.byteLength < entry.byteLen) {
            dst = new Uint8Array(Math.max(entry.byteLen, 1024 * 256 * 4));
            this.publishBuffers[this.publishIdx] = dst;
          }
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, entry.pbo);
          gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, dst, 0, entry.byteLen);
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
          this.latestSnapshot = {
            seq: entry.seq,
            atlasW: entry.atlasW,
            atlasH: entry.atlasH,
            pixels: dst.subarray(0, entry.byteLen),
            slots: entry.slots,
          };
          published = true;
        }
      } else if (status === gl.WAIT_FAILED) {
        gl.deleteSync(entry.sync);
        entry.sync = null;
        entry.inFlight = false;
      }
    }
    if (published) this.onGlassSnapshot?.();
  }

  private enqueueSlotCapture(seq: number): boolean {
    const gl = this.gl2;
    if (!gl || !this.hasScene || this.slots.size === 0 || seq <= 0 || gl.isContextLost()) return false;
    const entry = !this.pboRing[0].inFlight ? this.pboRing[0] : !this.pboRing[1].inFlight ? this.pboRing[1] : null;
    if (!entry) return false;

    const maxTex = this.renderer.capabilities.maxTextureSize;
    let maxSlotW = 0;
    for (const s of this.slots.values()) {
      if (s.bw <= maxTex && s.bh <= maxTex && s.bw > maxSlotW) maxSlotW = s.bw;
    }
    if (maxSlotW === 0) return false;

    const atlasW = Math.min(maxTex, Math.max(1024, (maxSlotW + 255) & ~255));
    let curX = 0;
    let curY = 0;
    let rowH = 0;
    const packed: { spec: CabinGlassSlotSpec; x: number; y: number }[] = [];
    for (const spec of this.slots.values()) {
      if (spec.bw > atlasW || spec.bh > maxTex) continue;
      if (curX > 0 && curX + spec.bw > atlasW) {
        curX = 0;
        curY += rowH + 2;
        rowH = 0;
      }
      if (curY + spec.bh > maxTex) continue;
      packed.push({ spec, x: curX, y: curY });
      curX += spec.bw + 2;
      if (spec.bh > rowH) rowH = spec.bh;
    }
    if (packed.length === 0) return false;

    const usedH = Math.min(maxTex, (curY + rowH + 3) & ~3);
    const allocH = Math.min(maxTex, Math.max(256, (usedH + 127) & ~127));
    if (!this.slotTarget) {
      this.slotTarget = new T.WebGLRenderTarget(atlasW, allocH, {
        depthBuffer: false,
        stencilBuffer: false,
        type: T.UnsignedByteType,
        generateMipmaps: false,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
      });
    } else if (this.slotTarget.width < atlasW || this.slotTarget.height < allocH) {
      this.slotTarget.setSize(Math.max(this.slotTarget.width, atlasW), Math.max(this.slotTarget.height, allocH));
    }

    const targetW = this.slotTarget.width;
    const targetH = this.slotTarget.height;
    this.ensureSlotCapacity(packed.length);
    const pos = this.slotPos;
    const uv = this.slotUv;
    const fill = this.slotFill;
    const slotMap = new Map<string, CabinGlassSlotRect>();

    for (let i = 0; i < packed.length; i++) {
      const { spec, x, y } = packed[i];
      const w = spec.bw;
      const h = spec.bh;
      const x0 = (x / targetW) * 2 - 1;
      const x1 = ((x + w) / targetW) * 2 - 1;
      const y0 = (y / targetH) * 2 - 1;
      const y1 = ((y + h) / targetH) * 2 - 1;
      const u0 = spec.crop[0];
      const u1 = spec.crop[2];
      const v0 = 1 - spec.crop[3];
      const v1 = 1 - spec.crop[1];
      const fr = spec.fill[0];
      const fg = spec.fill[1];
      const fb = spec.fill[2];

      const pBase = i * 18;
      pos[pBase] = x0; pos[pBase + 1] = y0; pos[pBase + 2] = 0;
      pos[pBase + 3] = x1; pos[pBase + 4] = y0; pos[pBase + 5] = 0;
      pos[pBase + 6] = x1; pos[pBase + 7] = y1; pos[pBase + 8] = 0;
      pos[pBase + 9] = x0; pos[pBase + 10] = y0; pos[pBase + 11] = 0;
      pos[pBase + 12] = x1; pos[pBase + 13] = y1; pos[pBase + 14] = 0;
      pos[pBase + 15] = x0; pos[pBase + 16] = y1; pos[pBase + 17] = 0;

      const uBase = i * 12;
      uv[uBase] = u0; uv[uBase + 1] = v0;
      uv[uBase + 2] = u1; uv[uBase + 3] = v0;
      uv[uBase + 4] = u1; uv[uBase + 5] = v1;
      uv[uBase + 6] = u0; uv[uBase + 7] = v0;
      uv[uBase + 8] = u1; uv[uBase + 9] = v1;
      uv[uBase + 10] = u0; uv[uBase + 11] = v1;

      for (let vIdx = 0; vIdx < 6; vIdx++) {
        const fBase = pBase + vIdx * 3;
        fill[fBase] = fr;
        fill[fBase + 1] = fg;
        fill[fBase + 2] = fb;
      }

      slotMap.set(spec.id, {
        x,
        y,
        w,
        h,
        key: formatSlotKey(seq, w, h, spec.crop, spec.fill),
      });
    }

    (this.slotGeo.getAttribute('position') as T.BufferAttribute).needsUpdate = true;
    (this.slotGeo.getAttribute('uv') as T.BufferAttribute).needsUpdate = true;
    (this.slotGeo.getAttribute('slotFill') as T.BufferAttribute).needsUpdate = true;
    this.slotGeo.setDrawRange(0, packed.length * 6);

    const r = this.renderer;
    const prevTarget = r.getRenderTarget();
    r.setRenderTarget(this.slotTarget);
    r.render(this.slotScene, this.slotCam);

    const byteLen = targetW * usedH * 4;
    if (!entry.pbo) entry.pbo = gl.createBuffer();
    if (!entry.pbo) {
      r.setRenderTarget(prevTarget);
      return false;
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, entry.pbo);
    if (entry.capacity < byteLen) {
      const allocBytes = Math.max(byteLen, 1024 * 256 * 4);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, allocBytes, gl.STREAM_READ);
      entry.capacity = allocBytes;
    }
    gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
    gl.readPixels(0, 0, targetW, usedH, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    r.setRenderTarget(prevTarget);

    if (!sync) return false;
    entry.sync = sync;
    entry.byteLen = byteLen;
    entry.atlasW = targetW;
    entry.atlasH = usedH;
    entry.seq = seq;
    entry.slots = slotMap;
    entry.inFlight = true;
    this.slotsDirty = false;
    this.lastCaptureAt = performance.now();
    return true;
  }

  requestSlotRefresh(seq: number) {
    if (seq > 0) this.lastFrameSeq = seq;
    this.stillCaptureDue = true;
    this.serviceGlassBridge();
  }

  serviceGlassBridge() {
    if (!this.gl2) return;
    if (!this.pboRing[0].inFlight && !this.pboRing[1].inFlight && !this.slotsDirty && !this.stillCaptureDue) {
      return;
    }
    this.pollPendingPbo();
    if ((this.stillCaptureDue || this.slotsDirty) && this.hasScene && this.slots.size > 0 && this.lastFrameSeq > 0) {
      if (this.enqueueSlotCapture(this.lastFrameSeq)) {
        this.stillCaptureDue = false;
      }
    }
  }

  setFrost(mask:HTMLCanvasElement|null){
    const u=this.u,texture=u.frost.value;
    if(texture && (!mask || texture.image!==mask || texture.userData.width!==mask.width || texture.userData.height!==mask.height)){
      texture.dispose();u.frost.value=null;
    }
    u.frosted.value=!!mask;
    if(!mask)return;
    if(u.frost.value){u.frost.value.needsUpdate=true;return}
    const map=new T.CanvasTexture(mask);
    map.generateMipmaps=false;map.minFilter=T.LinearFilter;
    map.userData.width=mask.width;map.userData.height=mask.height;
    u.frost.value=map;
  }
  prepare(scene:T.Scene,camera:T.PerspectiveCamera){
    this.renderer.setRenderTarget(this.target);
    this.renderer.compile(scene,camera);
    this.renderer.setRenderTarget(null);
  }
  async prepareAsync(scene:T.Scene,camera:T.PerspectiveCamera){
    const compilePass = async (root: T.Object3D, cam: T.Camera, rt: T.WebGLRenderTarget | null) => {
      this.renderer.setRenderTarget(rt);
      if (typeof this.renderer.compileAsync === 'function') {
        await this.renderer.compileAsync(root, cam);
      } else {
        this.renderer.compile(root, cam);
      }
    };
    const quadGeo = new T.BufferGeometry();
    quadGeo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    quadGeo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const quadScene = new T.Scene();
    quadScene.add(new T.Mesh(quadGeo, this.quad.material));
    try {
      await compilePass(scene, camera, this.target);
      await compilePass(quadScene, this.slotCam, null);
      if (this.gl2) {
        if (!this.slotTarget) {
          this.slotTarget = new T.WebGLRenderTarget(1024, 256, {
            depthBuffer: false,
            stencilBuffer: false,
            type: T.UnsignedByteType,
            generateMipmaps: false,
            minFilter: T.LinearFilter,
            magFilter: T.LinearFilter,
          });
        }
        await compilePass(this.slotScene, this.slotCam, this.slotTarget);
      }
    } finally {
      this.renderer.setRenderTarget(null);
      quadGeo.dispose();
    }
  }
  get height(){return this.target.height}
  resize(){
    const {x,y}=this.renderer.getDrawingBufferSize(this.size);
    // A retained frame must be sharp on its first exposure. Supersample it
    // spatially, with the same pixel budget as the high quality moving scene.
    const limit=4_665_600;
    const scale=this.lean || this.mobile || x*y>=3_800_000 ? 1 :
      Math.min(2,Math.sqrt(limit/(x*y)),this.renderer.capabilities.maxTextureSize/Math.max(x,y));
    this.target.setSize(Math.round(x*scale),Math.round(y*scale));
    this.u.inverseSize.value.set(1/this.target.width,1/this.target.height);
    this.u.baseLod.value=Math.max(0,Math.log2(this.target.height/Math.max(1,y)));
    this.hasScene = false;
  }
  render(scene:T.Scene,camera:T.PerspectiveCamera,view:T.Vector3,galaxy:number,yaw:number,still:boolean,print?:PhotoMotion,frameSeq?:number){
    this.pollPendingPbo();
    const r=this.renderer,u=this.u,h=1518/view.z;
    const f=.02025*camera.position.z/(metrePerUnit*h);
    u.shift.value=(765-view.y)*metrePerUnit/camera.position.z;
    // Racking down to the presents brings the front of the glass and ribbons
    // into focus. Stop down on close inspection to cover both rows of objects.
    const close=T.MathUtils.smoothstep(view.z,1.25,3.15);
    const lateral=T.MathUtils.smoothstep(Math.abs(view.x-1360),350,850);
    const bottom=T.MathUtils.smoothstep(view.y,985,1230);
    const subject=T.MathUtils.lerp(155,291,bottom);
    const plane=T.MathUtils.lerp(subject,view.x<1360 ? 244 : 131,lateral);
    u.focus.value=camera.position.z-metrePerUnit*T.MathUtils.lerp(plane,516,galaxy);
    u.reading.value=print?.strength??0;
    if(print)u.focus.value=T.MathUtils.lerp(u.focus.value,print.focus,print.strength);
    const aperture=1.6+close*2.4;
    u.lens.value.set(camera.near,camera.far,this.height*f*f/(.02025*aperture*(u.focus.value-f)),.02025/f);
    u.travel.value.set((view.x-this.last.x)/(h*camera.aspect),(this.last.y-view.y)/h,1-this.last.z/view.z,this.angle-yaw).multiplyScalar(still?0:.36);
    this.last.copy(view);this.angle=yaw;
    u.dark.value=galaxy;
    r.setRenderTarget(this.target);r.render(scene,camera);r.setRenderTarget(null);this.resolve();
    this.hasScene = true;
    if (frameSeq !== undefined && frameSeq > 0) this.lastFrameSeq = frameSeq;
    if (this.gl2 && this.slots.size > 0 && this.lastFrameSeq > 0) {
      if (still) this.stillCaptureDue = true;
      const now = performance.now();
      if (this.stillCaptureDue || this.slotsDirty || now - this.lastCaptureAt >= 36) {
        if (this.enqueueSlotCapture(this.lastFrameSeq) && still) {
          this.stillCaptureDue = false;
        }
      }
    }
  }
  // A frost stroke changes the lens, never the scene underneath it.
  resolve(){this.quad.render(this.renderer)}
  dispose(){
    if (this.bridgeCanvas) {
      delete this.bridgeCanvas.__cabinGlassBridge;
      this.bridgeCanvas = null;
    }
    const gl = this.gl2;
    if (gl && !gl.isContextLost()) {
      for (const entry of this.pboRing) {
        if (entry.sync) gl.deleteSync(entry.sync);
        if (entry.pbo) gl.deleteBuffer(entry.pbo);
        entry.sync = null;
        entry.pbo = null;
        entry.inFlight = false;
      }
    }
    this.slotTarget?.dispose();
    this.slotTarget = null;
    this.slotGeo.dispose();
    this.slotMaterial.dispose();
    this.setFrost(null);
    this.target.dispose();
    this.quad.material.dispose();
    this.quad.dispose();
  }
}
