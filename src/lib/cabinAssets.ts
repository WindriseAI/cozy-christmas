import { houseGift } from './houseMusic';
import { carols, glassChime } from './recordings';
import type { CabinState } from '@/state/cabinState';
import type { ChristmasShareState } from '@/state/shareContract';
import { viewPhotos } from '@/state/roomPlan';

declare global {
  interface Window { __CABIN_ASSETS__?: Record<string,string> }
}

export const portable = Boolean(window.__CABIN_ASSETS__);
export const asset = (path:string) => window.__CABIN_ASSETS__?.[path] ?? `./assets/${path}`;
export const localOnly = ['localhost','127.0.0.1','[::1]',''].includes(location.hostname);
export const materialMaps = ['oak', 'wool', 'plaster', 'runner', 'stone'];
// Offline exports must include every view, even ones never opened on this device.
const roomMaps = [...materialMaps, ...Object.values(viewPhotos)];

async function load(url:string) {
  const response=await fetch(url);
  if(!response.ok) throw new Error('读取圣诞屋资源失败');
  return response;
}

async function dataUrl(path:string) {
  const blob=await (await load(asset(path))).blob();
  const extension=path.split(/[?#]/,1)[0].split('.').pop()?.toLowerCase();
  const mime=extension==='mp3' ? 'audio/mpeg'
    : extension==='webp' ? 'image/webp'
    : extension==='json' ? 'application/json'
    : blob.type || 'application/octet-stream';
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=reject;
    reader.readAsDataURL(blob.slice(0,blob.size,mime));
  });
}

// A production build has one module and one stylesheet. Keep the packaged
// program separate from user text, so even a closing script tag is just data.
export async function makeCard(state:CabinState, lightingIntensity:number,snowIntensity:number,share?:ChristmasShareState, template=false) {
  const personal = template ? undefined : houseGift();
  const entry=document.querySelector<HTMLScriptElement>('script[type="module"]')!;
  const css=document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]');
  const names=roomMaps.map(name=>`conservatory/${name}.webp`);
  names.push(...carols.map(song => song.file), glassChime);
  names.push('conservatory/lights.json',...Array.from({length:6},(_,i)=>`polaroids/polaroid_${i+1}.webp`));
  const [code,style,assets]=await Promise.all([
    portable ? entry.textContent! : load(entry.src).then(r=>r.text()),
    portable ? document.querySelector('#card-css')!.textContent! : load(css!.href).then(r=>r.text()),
    window.__CABIN_ASSETS__ ?? Promise.all(names.map(async name=>[name,await dataUrl(name)])).then(entries=>Object.fromEntries(entries))
  ]);
  const config = share ? { share, design: state.design, scene: state.scene, treeTheme: state.treeTheme, lightingIntensity, snowIntensity }
    : { ...state, lightingIntensity, snowIntensity, gifts: state.gifts.map(({opened,...g})=>g) };
  const json=JSON.stringify({ ...config, houseGift: personal }).replaceAll('<','\\u003c');
  const html=['<!doctype html><html lang="zh-CN" data-theme="dark" class="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>北境星光 · 圣诞来信</title><style id="card-css">',style,'</style><body class="bg-[#120e10] text-[#f4ecdf] antialiased"><div id="root"></div><script>window.__CABIN_ASSETS__=',JSON.stringify(assets),';window.__CABIN_CONFIG__=',json,';</script><script type="module">',code.replace(/<\/script/gi,'<\\/script'),'</script></body></html>'];
  return new File(html,'北境星光-互动圣诞树.html',{type:'text/html;charset=utf-8'});
}
