import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { keepsake } from './conservatory/keepsakes';
import type { GiftKind, GiftPalette, PolaroidMemory } from '../state/cabinState';


export class Hero3DShowcase {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private rootGroup = new THREE.Group();
  private lidGroup: THREE.Group | null = null;
  private burstParticles: THREE.Points | null = null;
  private burstVelocities: Float32Array | null = null;
  private snow: ((time:number)=>void) | null = null;
  private openProgress = 0;
  private isOpening = false;
  private rafId = 0;
  private active = false;
  private clock = new THREE.Clock();
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.2));
    this.renderer.setSize(container.clientWidth || 420, container.clientHeight || 420);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.environmentIntensity = .45;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const studio = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(studio, 0.04).texture;
    studio.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(34, (container.clientWidth || 420) / Math.max(1, container.clientHeight || 420), 0.1, 40);
    this.camera.position.set(0, 0.85, 4.4);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.8;
    this.controls.maxDistance = 6.2;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.25;

    const key = new THREE.DirectionalLight(0xfff0d4, 2.4);
    key.position.set(3.5, 4.8, 4.2);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x9bc4f0, 1.15);
    rim.position.set(-4.0, 2.5, -3.5);
    this.scene.add(rim);

    const warmBounce = new THREE.PointLight(0xffac56, 1.52, 12);
    warmBounce.position.set(1.95, -.72, 1.5);
    this.scene.add(warmBounce);

    this.scene.add(this.rootGroup);
    window.addEventListener('resize', this.onResize);
  }

  private clearStage(): void {
    this.isOpening = false;
    this.openProgress = 0;
    this.lidGroup = null;
    this.burstParticles = null;
    this.burstVelocities = null;
    this.snow = null;
    this.scene.background = null;

    while (this.rootGroup.children.length > 0) {
      const child = this.rootGroup.children[0];
      this.rootGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const disposeMat = (m: THREE.Material) => {
          const pm = m as THREE.MeshPhysicalMaterial;
          pm.map?.dispose();
          pm.normalMap?.dispose();
          m.dispose();
        };
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach(disposeMat);
        else if (mat) disposeMat(mat);
      });
    }
  }

  public showGift(kind: GiftKind, palette: GiftPalette): void {
    this.clearStage();
    this.camera.position.set(0, 1.05, 4.5);
    this.controls.target.set(0, 0.05, 0);
    this.controls.autoRotate = !this.reduced.matches;
    this.controls.autoRotateSpeed = 1.2;
    // Three fills a transparent refraction buffer with white. Give the glass
    // the same dark surround as the display case, including at grazing angles.
    if(kind==='snowglobe') this.scene.background = new THREE.Color(0x17151c);
    const model=keepsake(kind,palette);
    this.rootGroup.add(model.group);
    this.lidGroup=model.lid;
    this.snow=model.snow;
    if(kind==='bell') model.group.scale.setScalar(1.42);
    this.renderer.render(this.scene, this.camera);
    const count = 90;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 0.5; pos[i * 3 + 1] = 0.15; pos[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
      const a = Math.random() * Math.PI * 2; const sp = 0.6 + Math.random() * 1.4;
      vel[i * 3] = Math.cos(a) * sp; vel[i * 3 + 1] = 1.4 + Math.random() * 2.2; vel[i * 3 + 2] = Math.sin(a) * sp;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.burstParticles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: 0xffe6a8, size: 0.085, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.burstVelocities = vel;
    this.rootGroup.add(this.burstParticles);
  }

  public showPolaroid(memory: PolaroidMemory): void {
    this.clearStage();
    this.camera.position.set(0, 0.1, 4.2);
    this.controls.target.set(0, 0, 0);
    this.controls.autoRotate = false;

    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 768; frontCanvas.height = 940;
    const fctx = frontCanvas.getContext('2d')!;
    const drawFront = (photoImg?: HTMLImageElement) => {
      fctx.fillStyle = '#f6efe4';
      fctx.fillRect(0, 0, 768, 940);
      fctx.strokeStyle = 'rgba(202, 165, 98, 0.65)';
      fctx.lineWidth = 3;
      fctx.strokeRect(42, 42, 684, 684);
      if (photoImg) {
        const iw = photoImg.naturalWidth, ih = photoImg.naturalHeight;
        const s = Math.max(676 / iw, 676 / ih);
        const dw = iw * s, dh = ih * s;
        fctx.save(); fctx.beginPath(); fctx.rect(46, 46, 676, 676); fctx.clip();
        fctx.drawImage(photoImg, 46 + (676 - dw) / 2, 46 + (676 - dh) / 2, dw, dh);
        fctx.restore();
      } else {
        const grad = fctx.createLinearGradient(46, 46, 722, 722);
        grad.addColorStop(0, '#243447'); grad.addColorStop(0.55, '#4c3e3a'); grad.addColorStop(1, '#b88952');
        fctx.fillStyle = grad; fctx.fillRect(46, 46, 676, 676);
        fctx.fillStyle = 'rgba(246, 232, 200, 0.92)';
        fctx.font = '30px "Songti SC", "Noto Serif SC", Georgia, serif';
        fctx.textAlign = 'center';
        fctx.fillText('✦  上传你们的冬日合照  ✦', 384, 385);
      }
      fctx.fillStyle = '#3c3028';
      fctx.font = '600 38px "Songti SC", "Noto Serif SC", Georgia, serif';
      fctx.textAlign = 'left'; fctx.fillText(memory.title || '冬日回忆', 54, 818);
      fctx.fillStyle = '#9c7d52';
      fctx.font = '26px Georgia, serif'; fctx.textAlign = 'right'; fctx.fillText(memory.date || '12 · 25', 714, 818);
      fctx.fillStyle = 'rgba(156, 125, 82, 0.65)';
      fctx.font = '20px Georgia, serif'; fctx.textAlign = 'left'; fctx.fillText("L'HIVER · NORDIC MEMORY", 54, 868);
    };
    drawFront();
    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace; frontTex.anisotropy = 8;

    if (memory.imageDataUrl) {
      const img = new Image();
      img.onload = () => { drawFront(img); frontTex.needsUpdate = true; };
      img.src = memory.imageDataUrl;
    }

    const backCanvas = document.createElement('canvas');
    backCanvas.width = 768; backCanvas.height = 940;
    const bctx = backCanvas.getContext('2d')!;
    bctx.fillStyle = '#f3eadb'; bctx.fillRect(0, 0, 768, 940);
    bctx.strokeStyle = 'rgba(202, 165, 98, 0.55)'; bctx.lineWidth = 3; bctx.strokeRect(36, 36, 696, 868);
    bctx.fillStyle = '#a8834b'; bctx.font = '24px Georgia, serif'; bctx.textAlign = 'center';
    bctx.fillText('✦  NORTHERN STARLIGHT POST  ✦', 384, 120);
    bctx.fillStyle = '#382c24'; bctx.font = '34px "Songti SC", "Noto Serif SC", Georgia, serif'; bctx.textAlign = 'left';
    const note = memory.note || '写给你的冬日悄悄话';
    let y = 260, line = '';
    for (const ch of note) {
      if (bctx.measureText(line + ch).width > 580) { bctx.fillText(line, 94, y); line = ch; y += 58; }
      else line += ch;
    }
    if (line) bctx.fillText(line, 94, y);
    bctx.fillStyle = '#a8834b'; bctx.font = '26px "Songti SC", Georgia, serif'; bctx.textAlign = 'right';
    bctx.fillText('— ' + (memory.date || '12 · 25'), 670, 810);

    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace; backTex.anisotropy = 8;

    const goldEdge = new THREE.MeshPhysicalMaterial({ color: 0xe6c280, metalness: 0.9, roughness: 0.22 });
    const frontMat = new THREE.MeshPhysicalMaterial({ map: frontTex, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.08 });
    const backMat = new THREE.MeshPhysicalMaterial({ map: backTex, roughness: 0.55, sheen: 0.4 });
    this.rootGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.95, 2.38, 0.055), [goldEdge, goldEdge, goldEdge, goldEdge, frontMat, backMat]));
    this.start();
  }

  public triggerUnwrap(): void { this.isOpening = true; this.openProgress = 0; }
  public flipCard(): void { this.camera.position.set(0, 0.1, -this.camera.position.z); }

  public start(): void {
    if (this.active) return;
    this.active = true; this.onResize(); this.clock.start(); this.loop();
  }
  public stop(): void { this.active = false; cancelAnimationFrame(this.rafId); }

  private onResize = (): void => {
    const w = this.container.clientWidth || 420; const h = this.container.clientHeight || 420;
    this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); this.renderer.setSize(w, h);
  };

  private loop = (): void => {
    if (!this.active) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.reduced.matches ? 0 : this.clock.elapsedTime;
    this.rootGroup.position.y = Math.sin(t * 1.6) * 0.06;

    if (this.isOpening) {
      this.openProgress = Math.min(1, this.openProgress + dt * 1.35);
      const ease = 1 - Math.pow(1 - this.openProgress, 3);
      if (this.lidGroup) {
        this.lidGroup.position.y = 0.44 + ease * 0.95;
        this.lidGroup.rotation.x = -ease * 0.32;
        this.lidGroup.rotation.z = ease * 0.18;
      } else {
        this.controls.autoRotateSpeed = 1.2 + Math.sin(this.openProgress * Math.PI) * 6.5;
      }
      if (this.burstParticles && this.burstVelocities) {
        (this.burstParticles.material as THREE.PointsMaterial).opacity = Math.max(0, Math.sin(this.openProgress * Math.PI) * 1.15);
        const pos = this.burstParticles.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          pos.setXYZ(i, pos.getX(i) + this.burstVelocities[i * 3] * dt * 0.85, pos.getY(i) + this.burstVelocities[i * 3 + 1] * dt * 0.85, pos.getZ(i) + this.burstVelocities[i * 3 + 2] * dt * 0.85);
        }
        pos.needsUpdate = true;
      }
    }

    this.snow?.(t);

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.stop();
    window.removeEventListener('resize', this.onResize);
    this.controls.dispose();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if(obj instanceof THREE.InstancedMesh) obj.dispose();
      if (mesh.geometry) mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else if (mesh.material) {
        (mesh.material as THREE.Material).dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    try { this.renderer.forceContextLoss(); } catch { /* ignore */ }
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
