import * as THREE from 'three';
import { makeFurnishing } from './conservatory/furnishings';
import { starterPieces, viewPhotos, type Placement } from '@/state/roomPlan';
import { trimmings } from './conservatory/trimmings';
import { floor, frame, lensDistance, metrePerUnit, wallAngle, pegWall } from './conservatory/optics';
import { Weather } from './conservatory/weather';
import { FilmGate, type CabinGlassBridge } from './conservatory/filmGate';
import { asset, materialMaps } from '@/lib/cabinAssets';
import { giftSlots } from '@/state/cabinState';
import type { TreeDesign, BranchPoint, GiftItem, Ornament, PhotoLayoutMode, PolaroidMemory, SceneId, TreeThemeId } from '@/state/cabinState';
import type { ChristmasShareState, SharedOrnament } from '@/state/shareContract';
import { memoryCharm } from './conservatory/memoryCharms';
import { applySeasonStyle, foxPosition } from './conservatory/seasonStyle';
import { buildStudioEnvironment, type StudioEnvResources } from './conservatory/studioEnv';
import { buildSpruceTree, type SpruceTreeRig } from './conservatory/spruceTreeBuilder';
import { buildOrnamentsAndLights, starTip, type OrnamentsAndLightsRig } from './conservatory/ornamentsAndLights';
import { buildConservatoryRoom, type ConservatoryRoomRig } from './conservatory/conservatoryRoom';
import { crownRadius } from './conservatory/retarget';
import { giftFootprint, photoCard, present, type PhotoCard, type Present } from './conservatory/giftsAndPolaroids';
import { branchPoint, hangDistance, type HangingKind } from './conservatory/hanging';
import { PhotoMotion } from './conservatory/photoMotion';

export type RoomView = 'full' | 'polaroid' | 'hearth';
export type CameraFocus = RoomView | 'tree' | 'gifts' | 'window';
export type Picked = {type:'photo';slot:number} | {type:'gift';id:string} | {type:'ornament';id:string;kind:Ornament['kind'];at:BranchPoint;size:number};
export type DropTarget = {at:BranchPoint} | {pin:[number,number]} | {floor:[number,number]};
export type TreeFormMode = 'tree' | 'galaxy';

export interface StageHoverInfo {
  type: 'polaroid' | 'gift' | 'memory';
  id: string;
  label: string;
  screenX: number;
  screenY: number;
}

export interface StageCallbacks {
  onReady?: () => void;
  onBackdropError?: () => void;
  onMoved?:(moved:boolean)=>void;
  onSelectPolaroid?: (slot: number) => void;
  onSelectGift?: (giftId: string) => void;
  onSelectMemory?: (id: string) => void;
  onHoverChange?: (info: StageHoverInfo | null) => void;
  onToggleMode?: (nextMode: TreeFormMode) => void;
  onNavigate?: (view:RoomView)=>void;
}

const { clamp, lerp } = THREE.MathUtils;

function memoryHook({ at, x, y, z }: SharedOrnament['transform']): BranchPoint | undefined {
  if (at) return at;
  if (x !== undefined && y !== undefined && z !== undefined) return [x, y, z];
}

function sameCharmContent(a: SharedOrnament, b: SharedOrnament) {
  return a === b || (a.kind === b.kind && a.title === b.title && a.note === b.note &&
    a.caption === b.caption && a.media?.id === b.media?.id && a.media?.dataUrl === b.media?.dataUrl &&
    a.transform.scale === b.transform.scale && a.transform.rotation?.join() === b.transform.rotation?.join());
}

function loadTexture(name: string) {
  return new THREE.TextureLoader().loadAsync(asset(`conservatory/${name}.webp`));
}

function release(root: THREE.Object3D) {
  root.traverse(obj => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (!(obj instanceof THREE.Sprite)) obj.geometry.dispose();
      obj.material.dispose();
    }
  });
}

export class LuxuryCabinStage {
  // The canvas only receives the resolved full-screen pass. Keep MSAA on the scene target.
  // Scene-backed glass reads exact-resolution slot snapshots via FilmGate's async PBO bridge,
  // avoiding a 33.18 MB 4K backbuffer copy on every swap.
  private renderer = new THREE.WebGLRenderer({powerPreference:'high-performance',depth:false,stencil:false,antialias:false,preserveDrawingBuffer:false});
  private glassTimer = 0;
  private glassLast = -Infinity;
  private glassFrame = 0;
  private ready = false;
  private canvasRect: DOMRect | null = null;
  private canvasRectAt = 0;
  private scratchVec = new THREE.Vector3();
  private scratchMat = new THREE.Matrix4();
  private scratchRay = new THREE.Ray();
  private scratchPlane = new THREE.Plane();

  private refreshGlass = () => {
    if (this.disposed) return;
    this.glassTimer = 0;
    this.glassLast = performance.now();
    window.dispatchEvent(new Event('cabin-frame'));
  };

  private sceneRendered(still = false) {
    // First resolved frame emits immediately for initial readiness telemetry;
    // subsequent updates are driven directly by FilmGate's zero-stall async PBO bridge.
    const canvas = this.renderer.domElement as HTMLCanvasElement & { __cabinGlassBridge?: CabinGlassBridge };
    if (this.glassLast === -Infinity) {
      this.refreshGlass();
      return;
    }
    if (canvas.__cabinGlassBridge) return;
    if (still) {
      if (this.glassTimer) clearTimeout(this.glassTimer);
      this.glassTimer = window.setTimeout(this.refreshGlass, 0);
      return;
    }
    if (this.glassTimer) return;
    const delay = Math.max(0, this.glassLast + 66 - performance.now());
    this.glassTimer = window.setTimeout(this.refreshGlass, delay);
  }

  private getCanvasBounds(): DOMRect {
    const now = performance.now();
    if (!this.canvasRect || now - this.canvasRectAt > 250) {
      this.canvasRect = this.renderer.domElement.getBoundingClientRect();
      this.canvasRectAt = now;
    }
    return this.canvasRect;
  }

  private nextFrame(): Promise<void> {
    return new Promise(resolve => {
      if (document.hidden) window.setTimeout(resolve, 0);
      else requestAnimationFrame(() => resolve());
    });
  }

  private async compileSceneAsync(camera: THREE.Camera, renderTarget: THREE.WebGLRenderTarget | null) {
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(renderTarget);
    try {
      if (typeof this.renderer.compileAsync === 'function') {
        await this.renderer.compileAsync(this.scene, camera);
      } else {
        this.renderer.compile(this.scene, camera);
      }
    } finally {
      this.renderer.setRenderTarget(prev);
    }
  }

  private scene = new THREE.Scene();
  private world = new THREE.Group();
  private film = new FilmGate(this.renderer);
  private readonly weather: Weather;
  private frosted=false;
  private lastPrint='';
  private camera = new THREE.PerspectiveCamera(38,1,.08,130);
  private crown = new THREE.Group();
  private placed: THREE.Group[] = [];
  private sky = new THREE.Vector2();
  private light = new THREE.DirectionalLight(0xffd494,2);
  private decor!:ReturnType<typeof trimmings>;
  private bulbs:number[][]=[];
  private displaced=false;
  private lateral=0;
  private slide=0;
  private close=false;
  private editorOffset=0;
  private sceneId:SceneId='aurora';
  private maps: Record<string,THREE.Texture> = {};
  private memories: PolaroidMemory[] = [];
  private memoryItems: SharedOrnament[] = [];
  private charms = new Map<string, ReturnType<typeof memoryCharm>>();
  private style: ChristmasShareState['style'];
  private season?: ReturnType<typeof applySeasonStyle>;
  private items: GiftItem[] = [];
  private ornaments:Ornament[]=[];
  private swipe?:THREE.Vector2;
  arranging=false;
  private station:CameraFocus|null='full';
  private studio?: StudioEnvResources;
  private room!: ConservatoryRoomRig;
  private tree!: SpruceTreeRig;
  private lights!: OrnamentsAndLightsRig;
  private layout: PhotoLayoutMode = 'gallery';
  private mode: TreeFormMode = 'tree';
  private targets: THREE.Mesh[] = [];
  private theme: TreeThemeId = 'emerald';
  private cards: PhotoCard[] = [];
  readonly print=new PhotoMotion();
  private facing?:number;
  private gifts: Present[] = [];
  private galaxy = 0;
  private hang = 0;
  private snow = 1;
  private brightness = 1;
  private paused = false;
  private disposed = false;
  private pendingViews = new Set<string>();
  private decorDirty=true;
  private staticDirty=true;
  private photoVersions:number[]=[];
  private raf = 0;
  private elapsed = 0;
  private lastFrame = 0;
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private observer = new ResizeObserver(() => this.resize());
  private events = new AbortController();
  private aspect = 1;
  private topClearance=0;
  // Leave a small overscan on the original 1530px exposure for camera motion.
  private readonly baseHeight = 1518;
  private view = new THREE.Vector3(1360,765,1);
  private goal = this.view.clone();
  private ray = new THREE.Raycaster();
  private cursor = new THREE.Vector2();
  private fingers = new Map<number,THREE.Vector2>();
  private drag = 0;
  private turning = false;
  private yaw = 0;
  front(){return Math.round((this.yaw%(2*Math.PI))*10000)/10000}
  private lastClick = -Infinity;
  private hovered?: string;

  constructor(private container: HTMLElement, private design:TreeDesign, private callbacks: StageCallbacks = {}) {
    this.renderer.debug.checkShaderErrors = false;
    this.yaw=design.front??0;
    this.world.scale.setScalar(metrePerUnit);
    this.world.position.set(-1360,1260,0).multiplyScalar(metrePerUnit);
    this.scene.add(this.world);
    const canvas=this.renderer.domElement;
    canvas.dataset.cabinFrame='0';
    this.film.installGlassBridge(canvas, this.refreshGlass);
    canvas.style.cssText='width:100%;height:100%;touch-action:none;cursor:grab;display:block';
    container.appendChild(canvas);
    // Keep the full-quality scene render for the first frame, then hand the
    // ambient snow, lamp and fire motion to compositor layers on every device.
    // This prevents a desktop GPU from re-rendering the entire tree just to
    // animate three ambient effects.
    this.weather=new Weather(container);
    this.resize();
    this.observer.observe(container);
    const options={signal:this.events.signal};
    window.addEventListener('scroll',()=>{this.canvasRect=null},{...options,passive:true});
    canvas.addEventListener('wheel', e=>{
      e.preventDefault();
      if (!this.paused) this.zoom(Math.exp(-e.deltaY*(e.deltaMode===1 ? .02 : .00083)),e.clientX,e.clientY);
    },{...options,passive:false});
    canvas.addEventListener('pointerdown',e=>{
      if (this.paused) return;
      this.facing=undefined;
      canvas.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId,new THREE.Vector2(e.clientX,e.clientY));
      this.drag=this.fingers.size>1 ? Infinity : 0;
      const bounds=this.getCanvasBounds();
      const k=this.baseHeight/this.view.z/bounds.height;
      const x=this.view.x+(e.clientX-bounds.left-bounds.width/2)*k-1360;
      const y=this.view.y+(e.clientY-bounds.top-bounds.height/2)*k;
      const scale=this.crown.scale.x;
      const row=1260-(1260-y)/this.crown.scale.y;
      this.turning=!this.close && this.fingers.size===1 && this.mode==='tree' && row>125 && row<1190 &&
        Math.abs(x)<scale*clamp((row-90)*.45,65,380);
      this.swipe=!this.arranging && this.aspect<1.18 && this.fingers.size===1 && !this.turning && this.mode==='tree' && this.station!==null ? new THREE.Vector2(e.clientX,e.clientY) : undefined;
      this.clearHover();
    },options);
    canvas.addEventListener('pointermove',this.move,options);
    canvas.addEventListener('pointerup',this.up,options);
    canvas.addEventListener('pointercancel',e=>{this.fingers.delete(e.pointerId);this.swipe=undefined},options);
    canvas.addEventListener('pointerleave',()=>this.clearHover(),options);
  }

  async init(scene:SceneId) {
    this.setScene(scene);
    const layers = [...materialMaps, viewPhotos[this.backdropView()]];
    const [textures,bulbs]=await Promise.all([
      Promise.all(layers.map(loadTexture)),
      fetch(asset('conservatory/lights.json')).then(r=>r.json() as Promise<number[][]>)
    ]);
    if (this.disposed) {
      textures.forEach(t=>t.dispose());
      return;
    }
    layers.forEach((name,i)=>{
      const texture=textures[i];
      this.maps[name]=texture;
    });
    this.bulbs=bulbs;
    await this.nextFrame();
    if (this.disposed) return;

    this.light.position.set(4,5,7);
    this.scene.add(this.light,new THREE.HemisphereLight(0xd4eaff,0x713a26,.41));
    const initialRoom = this.design.room;
    const initialStyle = this.style;
    await this.buildRoomAsync();
    if (this.disposed) return;

    let sliceAt = performance.now();
    const yieldIfBusy = async () => {
      if (performance.now() - sliceAt > 10) {
        await this.nextFrame();
        sliceAt = performance.now();
      }
    };

    const initialTree = this.design;
    const initialCharms = this.memoryItems;
    this.buildCrown();
    this.world.add(this.crown);
    await yieldIfBusy();
    if (this.disposed) return;

    const initialPhotos = this.memories;
    this.syncPolaroids(initialPhotos);
    await yieldIfBusy();
    if (this.disposed) return;

    const initialGifts = this.items;
    this.syncGifts(initialGifts);
    await yieldIfBusy();
    if (this.disposed) return;

    this.syncPieces();
    await yieldIfBusy();
    if (this.disposed) return;

    this.arrangeProps();
    this.applyStyle();
    await yieldIfBusy();
    if (this.disposed) return;

    await this.film.prepareAsync(this.scene,this.camera);
    if (this.disposed) return;

    // Reconcile edits against the state each phase actually used.
    this.ready = true;
    if (initialRoom !== this.design.room) this.buildRoom();
    if (initialTree.species !== this.design.species) this.buildCrown();
    else if (initialTree.seed !== this.design.seed) this.decorate();
    if (this.memories !== initialPhotos) this.syncPolaroids(initialPhotos);
    if (this.items !== initialGifts) this.syncGifts(initialGifts);
    if (this.memoryItems !== initialCharms) this.syncMemories(this.memoryItems);
    if (this.style !== initialStyle || initialRoom !== this.design.room) {
      this.clearStyle();
      this.setBackdrop();
      this.syncPieces();
    }
    this.draw(0,1);
    const now = performance.now();
    if (this.reduced.matches || this.frosted || this.print.slot !== null) {
      this.weather.hide();
    } else {
      this.weather.paint(now,this.sceneId,this.snow,this.brightness,this.mode==='galaxy',this.style?.bulbs==='ice');
    }
    this.callbacks.onReady?.();
    this.reduced.addEventListener('change',()=>{this.staticDirty=true},{signal:this.events.signal});
    this.lastFrame = performance.now();
    this.raf=requestAnimationFrame(this.loop);
  }

  private async buildRoomAsync(){
    if(this.room){
      this.clearStyle();
      this.world.remove(this.room.mesh,this.decor.group);
      release(this.room.mesh);
      release(this.decor.group);
      this.room.reflection.dispose();
    }
    const props=this.world.children.slice();
    for(const child of props)this.world.remove(child);
    const glass=this.design.room==='glass';
    const t0=performance.now();
    this.room=buildConservatoryRoom(this.maps,this.sceneId,glass,this.film.lean);
    if(performance.now()-t0>10){
      await this.nextFrame();
      if(this.disposed)return;
    }
    this.decor=trimmings(glass);
    this.world.add(this.room.mesh,this.decor.group);
    this.setBackdrop();
    this.room.update(.2);
    this.decor.update(.2,1,0);
    this.scene.environment=null;
    this.world.position.y-=1.25;
    this.staticDirty=true;
    // Compile room materials asynchronously via KHR_parallel_shader_compile before PMREM
    // and planar glazing bake so neither pass blocks the main thread on synchronous HLSL linking.
    if(!this.film.lean){
      await this.compileSceneAsync(this.camera,null);
      if(this.disposed){
        this.world.position.y+=1.25;
        return;
      }
    }
    if(this.studio)this.studio.refresh();
    else this.studio=buildStudioEnvironment(this.renderer,this.scene,this.film.lean);
    this.world.position.y+=1.25;
    this.scene.environment=this.studio.envMap;
    this.scene.environmentIntensity=.65;
    if(!this.film.lean && this.renderer.extensions.has('EXT_color_buffer_float')){
      this.room.reflection.texture.type=THREE.HalfFloatType;
    }
    await this.compileSceneAsync(this.camera,this.room.reflection);
    if(this.disposed)return;
    this.room.bakeGlass(this.renderer,this.scene);
    for(const child of props)this.world.add(child);
  }

  private buildRoom(){
    if(this.room){
      this.clearStyle();
      this.world.remove(this.room.mesh,this.decor.group);
      release(this.room.mesh);
      release(this.decor.group);
      this.room.reflection.dispose();
    }
    // Keep animated props out of the PMREM and planar glass captures.
    const props=this.world.children.slice();
    for(const child of props)this.world.remove(child);
    const glass=this.design.room==='glass';
    this.room=buildConservatoryRoom(this.maps,this.sceneId,glass,this.film.lean);
    this.decor=trimmings(glass);
    this.world.add(this.room.mesh,this.decor.group);
    this.setBackdrop();
    this.room.update(.2);
    this.decor.update(.2,1,0);
    this.scene.environment=null;
    this.world.position.y-=1.25;
    this.staticDirty=true;
    if(this.studio)this.studio.refresh();
    else this.studio=buildStudioEnvironment(this.renderer,this.scene,this.film.lean);
    this.world.position.y+=1.25;
    this.scene.environment=this.studio.envMap;
    this.scene.environmentIntensity=.65;
    this.room.bakeGlass(this.renderer,this.scene);
    for(const child of props)this.world.add(child);
  }

  private buildCrown(){
    if(this.tree){
      this.clearStyle();
      this.clearCharms();
      // Keep parcels and their interactive state. Reattach after replacing the skeleton.
      for(const gift of this.gifts)if(!gift.shade)gift.group.removeFromParent();
      release(this.crown);
      this.crown.clear();
    }
    this.tree=buildSpruceTree(this.bulbs,this.film.mobile||this.film.lean,this.design.species,this.film.lean);
    this.tree.group.rotation.y = this.yaw;
    this.lights=buildOrnamentsAndLights(this.tree);
    this.crown.add(this.tree.group,this.lights.group);
    this.cards.forEach((card,i)=>card.setHook(this.photoHook(this.memories[i])));
    for(const gift of this.gifts){
      if(gift.shade)continue;
      const item=this.items.find(g=>g.id===gift.target.userData.id)!;
      const hook=this.giftHook(item);
      if(!hook)continue;
      gift.group.position.copy(hook);
      gift.group.rotation.y=Math.atan2(hook.x,hook.z);
      this.tree.group.add(gift.group);
    }
    this.syncMemories(this.memoryItems);
    this.decorate();
  }

  private giftHook(item:GiftItem){
    if(item.at)return this.tree.support(item.at,item.kind);
    if(item.hook!==undefined)return this.tree.giftHooks[item.hook];
  }

  private photoHook(photo:PolaroidMemory){
    return photo.at?this.tree.support(photo.at,'photo'):this.tree.photoHooks[photo.slot];
  }

  private decorate(){
    this.decorDirty=true;
  }

  private arrangeProps(){
    this.decorDirty=false;
    this.lights.ornaments.arrange(this.ornaments,this.design.seed);
  }

  setDesign(design:TreeDesign){
    const prev=this.design;
    this.design=design;
    if(prev.front!==design.front)this.yaw=design.front??0;
    if(!this.ready)return;
    if(prev.room!==design.room)this.buildRoom();
    if(prev.species!==design.species)this.buildCrown();
    else if(prev.seed!==design.seed)this.decorate();
  }

  setEditor(active:boolean){
    this.staticDirty=true;
    this.arranging=active;
    this.close=false;
    this.fit();
    if(this.station==='full')this.goal.y=765+this.editorOffset;
  }

  inspect(active:boolean){
    this.staticDirty=true;
    this.close=active;
    this.station=active?null:'full';
    this.slide=0;
    this.goal.set(1360,active?724:765+this.editorOffset,active?1.94:1);
    this.constrain(this.goal);
    this.clearHover();
  }

  private fit(){
    const h=this.container.clientHeight;
    if(!h)return;
    const invitation=document.querySelector('.invitation')?.getBoundingClientRect().bottom??0;
    const navBottom=document.querySelector('.room-nav')?.getBoundingClientRect().bottom??0;
    const top=this.arranging?document.querySelector('.arrange-top')?.getBoundingClientRect().bottom??108:Math.max(navBottom,invitation);
    const dock=this.arranging?document.querySelector('.arrange-dock')?.getBoundingClientRect().top??h-120:h;
    this.editorOffset=this.arranging?clamp(1350-(dock-12)*this.baseHeight/h,0,335):0;
    this.topClearance=(top+14)/h;
    const height=clamp((1260-this.editorOffset-this.topClearance*this.baseHeight)/(1260-starTip),.44,.915);
    const width=clamp(this.aspect*this.baseHeight/936,.39,1)*height/.915;
    this.crown.scale.set(width,height,width);
    this.crown.position.set(1360,-(1-height)*1260,0);
  }

  private resize() {
    const w=this.container.clientWidth,h=this.container.clientHeight;
    if (!w || !h) return;
    this.canvasRect=null;
    this.aspect=w/h;
    if(this.placed.length)this.placePieces(this.style?.plan?.pieces ?? starterPieces);
    this.fit();
    const budget=this.film.mobile ? 1_400_000 : 3840*2160;
    const ratio=Math.min(window.devicePixelRatio,this.film.mobile?2:Infinity,Math.sqrt(budget/(w*h)),this.renderer.capabilities.maxTextureSize/Math.max(w,h));
    this.renderer.setDrawingBufferSize(w,h,ratio);
    this.film.resize();
    if(this.station)this.setFocus(this.station);
    this.constrain(this.goal);
    this.constrain(this.view);
    this.staticDirty=true;
  }

  private constrain(v:THREE.Vector3) {
    v.z=clamp(v.z,this.station==='hearth' ? .89 : 1,3.3);
    const halfH=this.baseHeight/v.z/2, halfW=halfH*this.aspect;
    const panX=this.close ? Math.max(55,510*this.crown.scale.x-halfW) :
      Math.max(0,1360-halfW, this.aspect<1.18 ? 1150 : 0);
    const panY=Math.max(0,765-halfH);
    v.x=clamp(v.x,1360-panX,1360+panX);
    v.y=clamp(v.y,765-panY,765+Math.max(panY,this.editorOffset));
  }

  private zoom(factor:number,x:number,y:number) {
    const next=clamp(this.goal.z*factor,1,3.3);
    this.station=next===1?'full':null;
    if(next===1){this.goal.set(1360,765+this.editorOffset,1);this.slide=0;return}
    const change=this.baseHeight*(1/this.goal.z-1/next)/this.container.clientHeight;
    this.goal.x+=(x-this.container.clientWidth/2)*change;
    this.goal.y+=(y-this.container.clientHeight/2)*change;
    this.goal.z=next;
    this.constrain(this.goal);
    this.clearHover();
  }

  private aim(e:{clientX:number;clientY:number}) {
    const rect=this.getCanvasBounds();
    this.cursor.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
    this.ray.setFromCamera(this.cursor,this.camera);
  }

  private hit(e:{clientX:number;clientY:number}, includeMemories = !this.arranging) {
    if (!this.ready) return;
    this.aim(e);
    const v = this.scratchVec;
    return this.ray.intersectObjects(this.targets,false).find(({object})=>{
      if (object.userData.type === 'memory' &&
          (!includeMemories || object.getWorldPosition(v).z < 0)) return false;
      if(object.userData.type==='gift' && object.parent?.parent?.parent===this.tree.group && object.getWorldPosition(v).z<0)return false;
      for(let p:THREE.Object3D|null=object;p;p=p.parent) if(!p.visible)return false;
      return true;
    })?.object.userData;
  }

  private screen(p:THREE.Vector3){
    p.project(this.camera);
    return {x:(p.x+1)*this.container.clientWidth/2,y:(1-p.y)*this.container.clientHeight/2};
  }

  beginCarry(){
    this.fingers.clear();this.swipe=undefined;this.clearHover();
    this.facing=undefined;
  }

  facePhoto(slot:number){
    const m=this.memories[slot];
    if(!this.ready || !this.tree || !m || !(m.mounted??this.layout==='tree') || this.mode==='galaxy')return;
    const hook=m.at?this.tree.support(m.at,'photo'):this.tree.photoHooks[slot];
    const turn=-Math.atan2(hook.x,hook.z)-this.yaw;
    this.facing=this.yaw+Math.atan2(Math.sin(turn),Math.cos(turn));
  }

  locate(item:Picked){
    if(!this.ready || !this.lights)return;
    if(item.type==='ornament'){
      const p=this.lights.ornaments.centres.get(item.id)?.position;
      if(!p)return;
      const world=this.tree.group.localToWorld(this.scratchVec.copy(p));
      if(world.z>=0)return this.screen(world);
      return;
    }
    const obj=item.type==='photo'?this.cards[item.slot]:this.gifts.find(g=>g.target.userData.id===item.id);
    if(obj?.group.visible){
      const p=obj.target.getWorldPosition(this.scratchVec);
      if(obj.group.parent!==this.tree.group||p.z>=0)return this.screen(p);
    }
  }

  pick(x:number,y:number):Picked|undefined{
    if(!this.ready || !this.lights || this.fingers.size)return;
    const data=this.hit({clientX:x,clientY:y}, false);
    if(data?.type==='polaroid')return {type:'photo',slot:data.slot};
    if(data?.type==='gift')return {type:'gift',id:data.id};
    let distance=Math.max(23,this.view.z*this.container.clientHeight*.016),nearest:Picked|undefined;
    const consider=(item:Picked)=>{
      const p=this.locate(item);
      if(!p)return;
      const d=Math.hypot(x-p.x,y-p.y);
      if(d<distance){distance=d;nearest=item}
    };
    for(const [id,o] of this.lights.ornaments.centres)consider({type:'ornament',id,kind:o.kind,at:branchPoint(o.hook,o.kind),size:o.size});
    for(const g of this.gifts)consider({type:'gift',id:g.target.userData.id});
    return nearest;
  }

  private giftLayout = giftSlots([]);
  private giftIndex(id?:string) {
    return this.giftLayout.slots.get(id ?? '') ?? this.giftLayout.next;
  }

  private groundTarget(kind:GiftItem['kind'], size:number, id?:string) {
    const width = this.aspect*this.baseHeight;
    const { fit, height, radius } = giftFootprint(kind,this.giftIndex(id),size,width);
    const centreY = floor+11+height;
    const ray = this.scratchRay.copy(this.ray.ray).applyMatrix4(this.scratchMat.copy(this.world.matrixWorld).invert());
    this.scratchPlane.normal.set(0,1,0);
    this.scratchPlane.constant = -centreY;
    const hit = ray.intersectPlane(this.scratchPlane,this.scratchVec);
    if (!hit || hit.z < -95 || hit.z > 620 || Math.abs(hit.x-1360)>550*fit) return;
    const withFox = this.style?.plan?.fox !== false;
    const fox = foxPosition(width);
    const occupied = this.gifts.flatMap(g => g.floorSlot && g.target.userData.id!==id ? [g.floorSlot(width,withFox)] : []);
    const x = clamp(hit.x-1360,-520*fit,520*fit);
    const z = clamp(hit.z,0,500);
    const available = (dx:number,dz:number) => {
      if (Math.abs(dx)>520*fit || dz<0 || dz>500 || Math.hypot(dx,dz)<radius+42) return false;
      if (withFox && Math.abs(dx-fox.x*(lensDistance-dz)/(lensDistance-fox.z)) < radius + 96*fox.size) return false;
      if (occupied.some(other=>Math.hypot(dx-other.x,dz-other.z)<radius+other.radius+2)) return false;
      return this.placed.every(piece=>Math.hypot(dx+1360-piece.position.x,dz-piece.position.z)>=radius+piece.userData.radius);
    };
    // Search only around the dragged gift. Never displace an existing parcel.
    for (let ring=0;ring<=20;ring++) {
      const samples = Math.max(1,ring*6);
      for (let i=0;i<samples;i++) {
        const angle = i*2*Math.PI/samples;
        const dx = x + ring*8*fit*Math.cos(angle), dz = z + ring*8*fit*Math.sin(angle);
        if (!available(dx,dz)) continue;
        const point:[number,number] = [dx/fit,dz];
        const centre = new THREE.Vector3(1360+dx,centreY,dz);
        return {target:{floor:point},preview:this.screen(this.world.localToWorld(centre))};
      }
    }
  }

  drop(x:number,y:number,kind:HangingKind,size:number,id?:string):{target:DropTarget;preview:{x:number;y:number}}|undefined{
    if(!this.ready || !this.tree)return;
    if(kind==='photo'){
      this.aim({clientX:x,clientY:y});
      const ray=this.ray.ray.clone().applyMatrix4(this.world.matrixWorld.clone().invert());
      const normal=new THREE.Vector3(Math.sin(wallAngle),0,Math.cos(wallAngle));
      const wall=pegWall(0,0,15);
      const hit=ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal,wall),new THREE.Vector3());
      if(hit){
        const u=hit.sub(wall).applyAxisAngle(new THREE.Vector3(0,1,0),-wallAngle).x;
        if(u>=-685 && u<=-60 && -hit.y>265 && -hit.y<952){
          const pin:[number,number]=[Math.round(clamp(u,-610,-125)),Math.round(clamp(-hit.y,345,865))];
          return {target:{pin},preview:this.screen(this.world.localToWorld(pegWall(pin[0],-pin[1],15)))};
        }
      }
    }
    this.aim({clientX:x,clientY:y});
    // Test the parcel's own horizontal plane first. A perspective ray aimed
    // at the back of the rug also crosses the lower branches closer to us.
    const gift = kind==='velvet_box' || kind==='bell' || kind==='snowglobe';
    if (gift) {
      const ground = this.groundTarget(kind,size,id);
      if (ground) return ground;
    }
    const group = this.tree.group;
    const ray = this.ray.ray.clone().applyMatrix4(group.matrixWorld.clone().invert());
    const rise = hangDistance(kind,size);
    const normal = group.worldToLocal(this.camera.getWorldPosition(new THREE.Vector3()));
    normal.y = 0;
    normal.normalize();
    const centre = new THREE.Vector3();
    let depth = 0;
    // Trace the front of the crown in local space. Every iteration remains on
    // the pointer ray, even with a rotated tree or non-uniform portrait scale.
    for (let step=0;step<6;step++) {
      if (!ray.intersectPlane(new THREE.Plane(normal,-depth),centre)) return;
      const level = clamp(-centre.y-rise,265,1072);
      const radius = crownRadius(this.design.species,level) + Math.min(22,12*size);
      const across = centre.x*normal.z-centre.z*normal.x;
      depth = Math.sqrt(Math.max(0,radius*radius-across*across));
    }
    const hook = centre.clone();
    hook.y += rise;
    if (hook.y < -1110 || hook.y > -230) return;
    hook.y = clamp(hook.y,-1072,-265);
    const radius = crownRadius(this.design.species,-hook.y);
    const length = Math.hypot(hook.x,hook.z);
    if (length > radius+60) return;
    if (length > radius+22) {
      hook.x *= (radius+22)/length;
      hook.z *= (radius+22)/length;
    }
    centre.copy(hook);
    centre.y -= rise;
    return {target:{at:branchPoint(hook,kind)},preview:this.screen(group.localToWorld(centre))};
  }

  private clearHover() {
    if (this.hovered) this.callbacks.onHoverChange?.(null);
    this.hovered=undefined;
    this.renderer.domElement.style.cursor='grab';
  }

  private move=(e:PointerEvent)=>{
    if (this.paused) return;
    const finger=this.fingers.get(e.pointerId);
    if (finger) {
      const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
      // Keep the initial contact until movement exceeds tap tolerance.
      if(e.pointerType==='touch' && this.drag===0 && Math.hypot(dx,dy)<7)return;
      this.drag+=Math.hypot(dx,dy);
      if (this.fingers.size===2) {
        const other=Array.from(this.fingers.values()).find(p=>p!==finger)!;
        const d=Math.hypot(other.x-e.clientX,other.y-e.clientY);
        this.zoom(d/Math.max(1,finger.distanceTo(other)),(e.clientX+other.x)/2,(e.clientY+other.y)/2);
      } else {
        const k=this.baseHeight/this.goal.z/this.container.clientHeight;
        if(this.turning) {
          this.yaw+=dx*2*Math.PI/(this.container.clientHeight*this.goal.z);
          this.slide=clamp(this.slide-dx*k*.51,-196,196);
        } else if(!this.arranging||this.close)this.goal.x-=dx*k;
        if(!this.arranging||this.close)this.goal.y-=dy*k;
        this.constrain(this.goal);
      }
      finger.set(e.clientX,e.clientY);
      return;
    }
    const data=this.hit(e);
    if (!data) return this.clearHover();
    this.renderer.domElement.style.cursor='pointer';
    if (this.hovered===data.id) return;
    this.hovered=data.id;
    this.callbacks.onHoverChange?.({type:data.type,id:data.id,label:data.label,screenX:e.clientX,screenY:e.clientY});
  };

  private up=(e:PointerEvent)=>{
    if (!this.fingers.delete(e.pointerId) || this.paused) return;
    const start=this.swipe;
    this.swipe=undefined;
    if(start && this.station){
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(Math.abs(dx)>Math.max(42,Math.abs(dy)*1.4)){
        const views:RoomView[]=['polaroid','full','hearth'];
        const i=this.station==='polaroid'?0:this.station==='hearth'?2:1;
        const next=views[clamp(i-Math.sign(dx),0,2)];
        this.setFocus(next);
        this.callbacks.onNavigate?.(next);
        return;
      }
    }
    if(this.arranging || this.drag>7)return;
    const data=this.hit(e);
    if (data?.type==='polaroid') return this.callbacks.onSelectPolaroid?.(data.slot);
    if (data?.type==='gift') return this.callbacks.onSelectGift?.(data.id);
    if (data?.type === 'memory') return this.callbacks.onSelectMemory?.(data.id);
    // Touch has an explicit galaxy button. Keep the mouse double-click shortcut.
    if(e.pointerType!=='mouse')return;
    if (e.timeStamp-this.lastClick<340) {
      this.setMode(this.mode==='tree'?'galaxy':'tree');
      this.callbacks.onToggleMode?.(this.mode);
      this.lastClick=-Infinity;
    } else this.lastClick=e.timeStamp;
  };

  private refreshTargets() {
    this.decorate();
    this.targets = [
      ...this.cards.map(c => c.target),
      ...this.gifts.map(g => g.target),
      ...Array.from(this.charms.values(), charm => charm.target)
    ];
  }

  private clearCharms() {
    if (!this.charms.size) return;
    for (const charm of this.charms.values()) charm.dispose();
    this.charms.clear();
    this.refreshTargets();
  }

  setMemories(items: SharedOrnament[] = []) {
    this.memoryItems = items;
    if (!this.ready) return;
    this.syncMemories(items);
  }

  private syncMemories(items: SharedOrnament[] = []) {
    if (!this.tree || this.disposed) return;
    const visible = new Map<string, SharedOrnament>();
    for (const item of items) {
      if (item.kind === 'gift' || item.kind === 'ornament' || !item.transform || item.transform.visible === false) continue;
      visible.set(item.id, item);
    }
    let changed = false;
    for (const [id, charm] of this.charms) {
      const next = visible.get(id);
      if (next && sameCharmContent(charm.item, next)) {
        const hook = memoryHook(next.transform);
        const { position, rotation } = charm.group;
        if (hook && (position.x !== hook[0] || position.y !== hook[1] || position.z !== hook[2])) {
          // Preserve a reversed print and any in-flight decode when only the hook moves.
          rotation.y += Math.atan2(hook[0], hook[2]) - Math.atan2(position.x, position.z);
          position.fromArray(hook);
          this.decorate();
        }
        continue;
      }
      if (this.hovered === id) this.clearHover();
      charm.dispose();
      this.charms.delete(id);
      changed = true;
    }
    for (const item of visible.values()) {
      if (this.charms.has(item.id)) continue;
      const hook = memoryHook(item.transform) ?? this.memoryAnchor(this.charms.size);
      if (!hook) continue;
      const charm = memoryCharm(item, () => { this.staticDirty = true; });
      this.charms.set(item.id, charm);
      charm.group.position.fromArray(hook);
      charm.group.rotation.y = Math.atan2(hook[0], hook[2]);
      this.tree.group.add(charm.group);
      changed = true;

      // A media-free share or a failed decode can still show the printed reverse.
      const showReverse = () => {
        if (this.charms.get(item.id) !== charm) return;
        charm.showReverse();
        this.staticDirty = true;
      };
      if (!item.media && (item.kind === 'photo-memory' || item.kind === 'crystal-photo')) showReverse();
      charm.ready.catch(showReverse);
    }
    if (changed) this.refreshTargets();
  }

  memoryAnchor(index: number): BranchPoint | undefined {
    if (!this.ready || !this.tree || this.disposed || !Number.isFinite(index)) return;
    if (this.decorDirty) {
      this.arrangeProps();
      this.staticDirty = true;
    }
    const yaw = this.tree.group.rotation.y;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const across = (p: THREE.Vector3) => p.x * cos + p.z * sin;
    const depth = (p: THREE.Vector3) => p.z * cos - p.x * sin;
    const occupied: { x: number; y: number; clearance: number }[] = [];
    const reserve = (p: THREE.Vector3, rise: number, radius: number) => {
      if (depth(p) >= 0) occupied.push({ x: across(p), y: p.y - rise, clearance: 60 + radius });
    };
    for (const { group, item } of this.charms.values()) {
      const size = item.transform.scale ?? 1;
      reserve(group.position, hangDistance('photo', size), 60 * size);
    }
    for (const photo of this.memories) {
      if (photo.hidden || !(photo.mounted ?? this.layout === 'tree')) continue;
      const size = photo.size ?? 1;
      reserve(this.photoHook(photo), hangDistance('photo', size), 60 * size);
    }
    for (const gift of this.items) {
      const hook = this.giftHook(gift);
      const size = gift.size ?? 1;
      if (hook && !gift.hidden) reserve(hook, hangDistance(gift.kind, size), 32 * size);
    }
    for (const ornament of this.lights.ornaments.centres.values()) {
      reserve(ornament.position, 0, (ornament.kind === 'bow' ? 34 : 18) * ornament.size);
    }

    // Only the search centres are synthetic. Return an exposed twig, in the
    // unrotated tree's own coordinates, without the legacy centre offset.
    const slots = [[-42,-390], [92,-521], [-128,-635], [18,-758], [180,-877], [-161,-972]];
    const n = Math.abs(Math.trunc(index));
    const side = Math.floor(n / slots.length) % 2 ? -1 : 1;
    const candidates = [];
    for (const end of this.tree.tips) {
      const z = depth(end);
      if (z < .62 * Math.hypot(end.x, end.z)) continue;
      const x = across(end), y = end.y - hangDistance('photo', 1);
      let penalty = -72 * z;
      for (const other of occupied) {
        const overlap = other.clearance - Math.hypot(x - other.x, y - other.y);
        if (overlap > 0) penalty += 8 * overlap ** 2;
      }
      candidates.push({ end, x, penalty });
    }
    // Reserve earlier choices even when callers request a batch before React
    // commits the new items. A lookup never mutates the tree or the saved hooks.
    for (let i = 0; i <= n % slots.length && candidates.length; i++) {
      const [offset, height] = slots[i];
      let best = Infinity, choice = 0;
      for (const [j, { end, x, penalty }] of candidates.entries()) {
        const score = (x - side * offset) ** 2 + (end.y - height) ** 2 + penalty;
        if (score < best) {
          best = score;
          choice = j;
        }
      }
      const [selected] = candidates.splice(choice, 1);
      const tip = selected.end;
      if (i === n % slots.length) return [tip.x, tip.y, tip.z];
      for (const candidate of candidates) {
        const distance = Math.hypot(candidate.x - selected.x, candidate.end.y - tip.y);
        if (distance < 128) candidate.penalty += 8 * (128 - distance) ** 2;
      }
    }
  }

  setOrnaments(items:Ornament[]){
    this.ornaments=items;
    this.decorate();
  }
  setPolaroids(memories:PolaroidMemory[]) {
    const previous=this.memories;
    this.memories=memories;
    if (!this.ready) return;
    this.syncPolaroids(previous);
  }

  private syncPolaroids(previous: PolaroidMemory[]) {
    const memories = this.memories;
    if (!this.studio) return;
    const old=this.cards;
    this.cards=memories.map((m,i)=>{
      if(old[i] && previous[i]===m)return old[i];
      const c=old[i];
      if(c && (previous[i].at!==m.at || previous[i].mounted!==m.mounted) && (m.mounted??this.layout==='tree')){
        this.print.swing(i);
      }
      if(c){
        c.group.removeFromParent();
        this.print.snow.update(undefined,-1,0,0,true);
        c.sheet.removeFromParent();release(c.sheet);c.disposeNote();
        c.map.dispose();
        release(c.group);
      }
      const hook=this.photoHook(m);
      const card=photoCard(m,this.studio!.shadowTex,hook,!!m.imageDataUrl);
      this.world.add(card.group,card.sheet);
      return card;
    });
    this.refreshTargets();
  }

  setGifts(items:GiftItem[]) {
    const previous=this.items;
    this.items=items;
    this.giftLayout=giftSlots(items);
    if (!this.ready) return;
    this.syncGifts(previous);
  }

  private syncGifts(previous: GiftItem[]) {
    const items = this.items;
    if (!this.studio) return;
    const old=new Map(this.gifts.map(g=>[g.target.userData.id,g]));
    this.gifts=items.map(item=>{
      const existing=old.get(item.id);
      const i=this.giftIndex(item.id);
      if(existing && previous.includes(item) && existing.group.userData.slot===i){
        old.delete(item.id);
        return existing;
      }
      const hook=this.giftHook(item);
      const g=present(item,i,this.studio!.shadowTex,hook,this.film.mobile || this.film.lean);
      g.group.userData.slot=i;
      if(g.shade)this.world.add(g.shade,g.group);
      else this.tree.group.add(g.group);
      return g;
    });
    for(const g of old.values()){
      g.group.removeFromParent();release(g.group);
      if(g.shade){g.shade.removeFromParent();release(g.shade)}
    }
    this.refreshTargets();
  }

  private clearStyle() {
    this.season?.dispose();
    this.season = undefined;
    this.staticDirty = true;
  }

  private applyStyle() {
    // A preset can replace the room, species, theme and style in one render.
    // Install it once, after all setters have run and before drawing.
    this.season ??= applySeasonStyle(this.tree.group, this.crown, this.style);
  }

  private backdropView(): keyof typeof viewPhotos {
    const room = this.style?.room;
    const natural = room === 'city' ? 'city' : room === 'forest' ? 'woodland'
      : this.design.room === 'glass' ? 'fjord' : 'forest';
    return this.style?.plan?.view ?? natural;
  }

  private setBackdrop() {
    const plan = this.style?.plan;
    this.room.setFinishes(plan);
    const view = this.backdropView();
    const name = viewPhotos[view];
    if (this.maps[name]) {
      this.room.setView(view, plan?.zoom, plan?.offset);
    } else if (!this.pendingViews.has(name)) {
      void this.loadBackdrop(name);
    }
  }

  // Keep the visible view until its replacement is ready. A late result may
  // populate the cache but must never overwrite a more recent selection.
  private async loadBackdrop(name: string) {
    this.pendingViews.add(name);
    try {
      const texture = await loadTexture(name);
      if (this.disposed) {
        texture.dispose();
        return;
      }
      texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
      texture.anisotropy = this.film.lean ? 1 : 4;
      this.maps[name] = texture;
      if (viewPhotos[this.backdropView()] === name) {
        this.setBackdrop();
        this.staticDirty = true;
      }
    } catch {
      if (!this.disposed && viewPhotos[this.backdropView()] === name) {
        this.callbacks.onBackdropError?.();
      }
    } finally {
      this.pendingViews.delete(name);
    }
  }

  // On portrait screens the furniture sits in front of the gift row.
  // Use the same floor bounds for projection and inverse pointer mapping.
  private floorBounds() {
    const width=this.aspect*this.baseHeight;
    const rear=lerp(257,-35,THREE.MathUtils.smoothstep(width,880,1670));
    return {span:Math.min(786,width*.348),rear,range:435-rear};
  }

  private placePieces(pieces:Placement[]) {
    const {span,rear,range}=this.floorBounds();
    const width = this.aspect * this.baseHeight;
    const fox = foxPosition(width);
    const withFox = this.style?.plan?.fox !== false;
    type Obstacle = { x: number; z: number; radius: number; protect?: boolean };
    const occupied: Obstacle[] = [];
    if (withFox) occupied.push({x: fox.x, z: fox.z, radius: 105*fox.size, protect:true});
    for (const gift of this.gifts) {
      if (gift.floorSlot) occupied.push(gift.floorSlot(width, withFox));
    }

    // Test the footprint and the projected silhouette. Saved coordinates stay
    // in room space, so returning to a wider viewport restores the composition.
    const radii = {parcels:143,stool:151,sled:156,bear:85,lantern:76,pines:109};
    for (const [i,piece] of pieces.entries()) {
      const group = this.placed[i];
      const size = piece.size*Math.min(1,span/657);
      const radius = radii[piece.kind]*size;
      const desiredX = span*piece.x;
      const desiredZ = rear+piece.depth*range;
      let bestX = desiredX, bestZ = desiredZ, best = Infinity;
      function consider(x: number, z: number) {
        let score = (x-desiredX)**2 + (z-desiredZ)**2;
        if (score >= best) return;
        for (const other of occupied) {
          const dx = x-other.x, dz = z-other.z;
          const gap = radius+other.radius+6;
          const overlap = Math.max(0, gap-Math.hypot(dx,dz));
          score += 800*overlap**2;
          const perspective = (lensDistance-z)/(lensDistance-other.z);
          const separation = Math.abs(x-other.x*perspective);
          const cover = Math.max(0, .87*radius+other.radius*perspective+6-separation);
          if (other.protect) score += 1800*cover**2;
          else if (dz > -gap && dz < gap+45) score += 35*cover**2;
          if (score >= best) return;
        }
        best = score;
        bestX = x;
        bestZ = z;
      }
      consider(desiredX,desiredZ);
      if (best > 0) {
        for (let column=-28;column<=28;column++) {
          const x = span*column/28;
          consider(x,desiredZ);
          for (let row=0;row<=12;row++) consider(x,rear+range*row/12);
        }
      }
      occupied.push({x:bestX,z:bestZ,radius});
      group.userData.radius=radius;
      group.position.set(1360+bestX,-1260,bestZ);
      group.rotation.y=piece.rotation;
      group.scale.setScalar(size);
    }
  }

  private syncPieces(){
    const pieces=this.style?.plan?.pieces ?? starterPieces;
    for(let i=this.placed.length-1;i>=0;i--){
      const group=this.placed[i];
      if(group.userData.kind===pieces[i]?.kind)continue;
      group.removeFromParent();
      release(group);
      this.placed.splice(i,1);
    }
    for(const [i,piece] of pieces.entries()){
      if(this.placed[i]?.userData.kind===piece.kind)continue;
      const group=makeFurnishing(piece.kind);
      group.userData.kind=piece.kind;
      this.world.add(group);
      this.placed.splice(i,0,group);
    }
    for(const extra of this.placed.splice(pieces.length)){
      extra.removeFromParent();
      release(extra);
    }
    this.placePieces(pieces);
  }

  pickPiece(x:number,y:number) {
    if (!this.ready) return -1;
    this.aim({clientX:x,clientY:y});
    const hit=this.ray.intersectObjects(this.placed,true)[0];
    if (!hit) return -1;
    let node:THREE.Object3D|null=hit.object;
    while (node && node.parent) {
      const index=this.placed.indexOf(node as THREE.Group);
      if (index>=0) return index;
      node=node.parent;
    }
    return -1;
  }

  // Preserve the grab offset even when the user grabs the top of a prop.
  floorPoint(x:number,y:number) {
    if (!this.ready) return;
    this.aim({clientX:x,clientY:y});
    this.scratchPlane.normal.set(0,1,0);
    this.scratchPlane.constant=0;
    const p=this.ray.ray.intersectPlane(this.scratchPlane,this.scratchVec);
    if(!p)return;
    const {span,rear,range}=this.floorBounds();
    return {x:p.x/(metrePerUnit*span),depth:(p.z/metrePerUnit-rear)/range};
  }

  setStyle(style: ChristmasShareState['style']) {
    const previous=this.style;
    if(previous===style)return;
    if(this.ready && (!style || !previous || previous.topper!==style.topper || previous.bulbs!==style.bulbs ||
       previous.room!==style.room || previous.plan?.view!==style.plan?.view || previous.finish!==style.finish || previous.plan?.fox!==style.plan?.fox)) {
      this.clearStyle();
    }
    this.style=style;
    if(this.ready && this.room){
      this.setBackdrop();
      this.syncPieces();
    }
    this.staticDirty=true;
  }

  setScene(scene:SceneId) {
    if (scene !== this.sceneId) this.clearStyle();
    this.staticDirty=true;
    this.sceneId=scene;
    this.sky.set(+(scene==='aurora'),+(scene==='fireworks'));
  }
  setTreeTheme(theme:TreeThemeId) {
    if (theme !== this.theme) this.clearStyle();
    this.staticDirty=true;
    this.theme=theme;
  }
  setPhotoLayout(layout:PhotoLayoutMode) { this.layout=layout;this.decorate(); }
  setSnowIntensity(value:number) { this.staticDirty=true;this.snow=clamp(value,0,1.5); }
  setLightingIntensity(value:number) { this.staticDirty=true;this.brightness=clamp(value,.2,1.6); }
  setPaused(paused:boolean) {
    this.paused=paused;
    if (paused) {
      this.fingers.clear();
      this.clearHover();
    }
  }
  setMode(mode:TreeFormMode) {
    this.staticDirty=true;
    this.mode=mode;
    if (mode==='galaxy') this.setFocus('full');
  }
  setFocus(focus:CameraFocus) {
    this.staticDirty=true;
    this.station=focus;
    this.slide=0;
    this.close=false;
    switch (focus) {
      case 'tree': this.goal.set(1360,770,1.063); break;
      case 'gifts': this.goal.set(1360,1170,Math.min(2.7,this.aspect*2.32)); break;
      case 'hearth': {
        // Fit the top of the bow (row 306) above the fire without clipping the hearth.
        const reach=(.5-this.topClearance)*this.baseHeight;
        const zoom=clamp(Math.min(this.aspect*2.12,reach/(765-306)),.89,1.36);
        this.goal.set(2464,clamp(306+reach/zoom,765,809),zoom);
        break;
      }
      case 'polaroid': {
        // The nearest clip and lower print span rows 218–978 in the wall view.
        const bottom=1-64/this.container.clientHeight;
        const zoom=clamp(Math.min(this.aspect*3.03,(bottom-this.topClearance)*this.baseHeight/760),1,1.59);
        this.goal.set(325,Math.min(613,218+(.5-this.topClearance)*this.baseHeight/zoom),zoom);
        break;
      }
      case 'window': this.goal.set(1770,523,1.7); break;
      case 'full': this.facing=undefined;this.yaw=this.design.front??0;this.goal.set(1360,765+this.editorOffset,1); break;
    }
    this.constrain(this.goal);
  }

  setFrost(mask:HTMLCanvasElement|null){
    this.frosted=!!mask;
    this.film.setFrost(mask);
    this.frostDirty=true;
  }
  private frostDirty=false;

  captureSnapshotDataUrl(wholeTree=false) {
    if (!this.ready || !this.room) return '';
    if (!this.maps[viewPhotos[this.backdropView()]]) {
      this.setBackdrop();
      return '';
    }
    this.applyStyle();
    if(wholeTree){
      this.galaxy=0;
      this.mode='tree';
      this.setFocus('full');
      this.view.copy(this.goal);
      this.draw(0,1);
    }
    this.film.render(this.scene,this.camera,this.view,this.galaxy,this.tree.group.rotation.y,true);
    return this.renderer.domElement.toDataURL('image/jpeg',.95);
  }

  private printState(){
    const p=this.print;
    if(p.slot===null)return '';
    return [p.slot,p.back,p.carrying,p.dx,p.dy,p.tiltX,p.tiltY,p.destination.x,p.destination.y,p.destination.width].join('/');
  }

  private needsFrame(){
    if(this.staticDirty || this.decorDirty || this.facing!==undefined || this.print.inMotion)return true;
    if(this.galaxy!==Number(this.mode==='galaxy'))return true;
    if(this.printState()!==this.lastPrint)return true;
    if(this.lateral!==this.slide || !this.goal.equals(this.view) || this.yaw!==this.tree.group.rotation.y)return true;
    return this.cards.some((card,i)=>this.photoVersions[i]!==card.map.version);
  }

  private loop=(now:number)=>{
    const dt=Math.min(.1,(now-this.lastFrame)/1000);
    this.lastFrame=now;
    if (!this.paused && !document.hidden) {
      if(this.needsFrame()){
        const instant=this.reduced.matches || this.film.lean || this.film.mobile;
        this.draw(dt,instant ? 1 : 1-Math.exp(-dt*14));
      }else if(this.frostDirty){
        this.film.resolve();
        const seq = ++this.glassFrame;
        this.renderer.domElement.dataset.cabinFrame = String(seq);
        this.film.requestSlotRefresh(seq);
        this.sceneRendered(true);
        this.frostDirty=false;
      }else{
        this.film.serviceGlassBridge();
      }
      if(this.reduced.matches || this.frosted || this.print.slot!==null){
        this.weather.hide();
      }else{
        this.weather.paint(now,this.sceneId,this.snow,this.brightness,this.mode==='galaxy',this.style?.bulbs==='ice');
      }
    } else if (!document.hidden) {
      this.film.serviceGlassBridge();
    }
    this.raf=requestAnimationFrame(this.loop);
  };

  private draw(dt:number,blend:number) {
    this.applyStyle();
    if(this.decorDirty)this.arrangeProps();
    const reduced=blend===1;
    this.staticDirty=false;
    this.frostDirty=false;
    this.lastPrint=this.printState();
    this.cards.forEach((card,i)=>{this.photoVersions[i]=card.map.version});
    if (!this.reduced.matches) this.elapsed+=dt;
    const t=this.elapsed;
    // Stop on the exact target. An asymptotic lerp leaves the render loop alive.
    this.constrain(this.goal);
    if(reduced || (Math.abs(this.view.x-this.goal.x)<.005 && Math.abs(this.view.y-this.goal.y)<.005 && Math.abs(this.view.z-this.goal.z)<1e-5))this.view.copy(this.goal);
    else this.view.lerp(this.goal,blend);
    this.constrain(this.view);
    const {z}=this.view;
    const h=this.baseHeight/z,w=Math.min(h*this.aspect,5440);
    const cam=this.camera;
    this.lateral=reduced || Math.abs(this.slide-this.lateral)<.01 ? this.slide : lerp(this.lateral,this.slide,blend);
    frame(cam,this.view,w/h,this.lateral);
    const sign=this.mode==='galaxy'?1:-1;
    this.galaxy=clamp(this.galaxy+sign*(reduced?1:dt*.9),0,1);
    const galaxy=THREE.MathUtils.smoothstep(this.galaxy,0,1);
    this.hang=Number(this.layout==='tree');
    const u=this.room.uniforms;
    u.time.value=t;
    u.snow.value=this.snow;
    u.sky.value.copy(this.sky);
    u.light.value=this.brightness;
    if(this.facing!==undefined){
      this.yaw=lerp(this.yaw,this.facing,blend);
      if(Math.abs(this.yaw-this.facing)<.001){
        this.yaw=this.facing;
        this.facing=undefined;
      }
    }
    const displaced=this.station===null || (this.station==='full' &&
      (Math.abs(this.yaw-(this.design.front??0))>.01 || Math.abs(this.goal.x-1360)>15));
    if(this.displaced!==displaced){
      this.displaced=displaced;
      this.callbacks.onMoved?.(displaced);
    }
    const fullWidth=this.aspect*this.baseHeight;
    const yaw=this.yaw;
    this.tree.group.rotation.y=yaw;
    const mood=this.style?.plan?.mood ?? 'hearth';
    this.light.color.setHex(mood==='moon'?0xc1deff:mood==='dusk'?0xffc1af:0xffd6a4);
    this.light.intensity=u.light.value*(mood==='moon'?.46:mood==='dusk'?.6:.76);
    for(const group of this.placed)group.visible=galaxy<.65;
    const density=this.film.height/h;
    this.room.update(density);
    const candle=1-u.sky.value.x-u.sky.value.y;
    this.decor.update(density,u.light.value,galaxy);
    this.tree.update(this.theme,u.light.value*(1-.14*candle),galaxy,1,u.sky.value,t,this.renderer.domElement.height/h);
    this.lights.update(t,galaxy,u.light.value*(1+.36*candle),density,fullWidth,yaw,this.theme,1);
    for (const c of this.cards) c.update(fullWidth,this.hang,galaxy,yaw,t,1-this.crown.scale.y,this.crown.scale.x);
    this.print.update(this.cards,this.view,cam.position.z/metrePerUnit,this.container.clientWidth,this.container.clientHeight,dt,reduced,this.lateral);
    const held=this.print.slot;
    this.print.snow.update(held===null||this.print.carrying?undefined:this.cards[held].sheet,held??-1,dt,this.snow,reduced);
    this.season?.update(fullWidth,galaxy,t,this.charms.size,this.station==='hearth',reduced);
    const withFox=this.style?.plan?.fox!==false;
    for (const g of this.gifts) g.update(fullWidth,galaxy,u.light.value,t,yaw,withFox);
    const seq = ++this.glassFrame;
    this.renderer.domElement.dataset.cabinFrame = String(seq);
    const settled = !this.needsFrame();
    this.film.render(this.scene,cam,this.view,galaxy,yaw,reduced || settled,this.print,seq);
    this.sceneRendered(settled);
    this.weather.align(cam,this.world,this.tree.group,this.tree.lamps,this.design.room==='glass',galaxy>0,this.renderer.domElement);
  }

  dispose() {
    this.disposed=true;
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.events.abort();
    this.weather.dispose();
    this.clearStyle();
    this.clearCharms();
    this.print.snow.dispose();
    this.cards.forEach(c=>{c.map.dispose();c.disposeNote()});
    Object.values(this.maps).forEach(t=>t.dispose());
    release(this.world);
    this.room?.reflection.dispose();
    this.studio?.dispose();
    this.film.dispose();
    this.renderer.dispose();
    clearTimeout(this.glassTimer);
    this.renderer.domElement.remove();
  }
}
