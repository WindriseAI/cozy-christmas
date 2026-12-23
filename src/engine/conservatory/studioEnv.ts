import * as THREE from 'three';

export interface StudioEnvResources {
  envMap: THREE.Texture|null;
  refresh: () => THREE.Texture|null;
  shadowTex: THREE.Texture;
  dispose: () => void;
}

/** Soft grounded contact-shadow disc. */
function createShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
  g.addColorStop(0.5, 'rgba(0, 0, 0, 0.34)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// Bake the glazing, rafters, sconces and hearth once at ornament height.
export function buildStudioEnvironment(renderer: THREE.WebGLRenderer,room:THREE.Scene,lean=false): StudioEnvResources {
  function bake(){
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target=pmrem.fromScene(room,.012,.055,110);
    pmrem.dispose();
    return target;
  }
  // Software rendering can prefilter a small HDR studio probe without
  // rendering six full copies of the cabin. One texel cannot form cube UVs.
  function lightProbe(){
    if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
    const width=256, height=128;
    const pixels=new Float32Array(width*height*4);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const u=x/width,v=y/height;
      const pane=Math.abs(u-.24)<.14 && v>.39 && v<.78 && x%12>1 ? 1.4 : 0;
      const fire=3.6*Math.exp(-((u-.53)**2*128+(v-.39)**2*105));
      const glint= Math.abs(u-.81)<.02 && v>.46 && v<.68 ? 6 : 0;
      const base=.038+.13*v;
      pixels.set([base+pane*.48+fire+glint,base+pane*.74+fire*.4+glint*.8,
        base+pane+fire*.11+glint*.5,1],4*(x+y*width));
    }
    const probe=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat,THREE.FloatType);
    probe.mapping=THREE.EquirectangularReflectionMapping;
    probe.needsUpdate=true;
    const generator=new THREE.PMREMGenerator(renderer);
    try{return generator.fromEquirectangular(probe)}
    finally{probe.dispose();generator.dispose()}
  }
  let rt=lean?lightProbe():bake();

  const shadowTex = createShadowTexture();

  return {
    get envMap(){return rt?.texture??null},
    refresh(){
      if(lean)return rt?.texture??null;
      const next=bake();
      rt!.dispose();
      rt=next;
      return next.texture;
    },
    shadowTex,
    dispose: () => {
      rt?.dispose();
      shadowTex.dispose();
    }
  };
}

