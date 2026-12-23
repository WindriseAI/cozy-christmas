import { toastBus } from '@/lib/toastBus';
import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import {
  LuxuryCabinStage,
  type CameraFocus,
  type RoomView,
  type StageHoverInfo,
  type TreeFormMode
} from '@/engine/LuxuryCabinStage';
import type { TreeDesign, GiftItem, Ornament, PhotoLayoutMode, PolaroidMemory, SceneId, TreeThemeId } from '@/state/cabinState';
import type { ChristmasShareState, SharedOrnament } from '@/state/shareContract';

export interface CabinStageHandle {
  captureSnapshot: (wholeTree?:boolean) => string;
  inspect:(active:boolean)=>void;
  front:()=>number;
  memoryAnchor: (index: number) => [number, number, number] | undefined;
  setFrost:LuxuryCabinStage['setFrost'];
  setMode: (mode: TreeFormMode) => void;
  setFocus: (focus: CameraFocus) => void;
  pickPiece: LuxuryCabinStage['pickPiece'];
  floorPoint: LuxuryCabinStage['floorPoint'];
  pick: LuxuryCabinStage['pick'];
  locate: LuxuryCabinStage['locate'];
  drop: LuxuryCabinStage['drop'];
  print:()=>LuxuryCabinStage['print']|undefined;
  beginCarry:()=>void;
  facePhoto:(slot:number)=>void;
}

interface CabinStageViewProps {
  scene: SceneId;
  design: TreeDesign;
  treeTheme: TreeThemeId;
  photoLayout: PhotoLayoutMode;
  focus: CameraFocus;
  treeMode: TreeFormMode;
  arranging: boolean;
  polaroids: PolaroidMemory[];
  gifts: GiftItem[];
  ornaments: Ornament[];
  memories?: SharedOrnament[];
  style?: ChristmasShareState['style'];
  onNavigate: (view:RoomView)=>void;
  onMoved: (moved:boolean)=>void;
  snowIntensity: number;
  lightingIntensity?: number;
  paused?: boolean;
  onReady: () => void;
  onSelectPolaroid: (slot: number) => void;
  onSelectGift: (giftId: string) => void;
  onSelectMemory?: (id: string) => void;
  onHoverChange?: (info: StageHoverInfo | null) => void;
  onToggleMode?: (nextMode: TreeFormMode) => void;
}

export const CabinStageView = forwardRef<CabinStageHandle, CabinStageViewProps>(
  function CabinStageView(
    {
      scene,
      design,
      treeTheme,
      photoLayout,
      focus,
      treeMode,
      arranging,
      polaroids,
      gifts,
      ornaments,
      memories,
      style,
      onNavigate,
      onMoved,
      snowIntensity,
      lightingIntensity = 100,
      paused = false,
      onReady,
      onSelectPolaroid,
      onSelectGift,
      onSelectMemory,
      onHoverChange,
      onToggleMode
    },
    ref
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const stageRef = useRef<LuxuryCabinStage | null>(null);
    const initialSceneRef = useRef(scene);
    const cbRef = useRef({ onReady, onSelectPolaroid, onSelectGift, onSelectMemory, onHoverChange, onToggleMode });
    cbRef.current = { onReady, onSelectPolaroid, onSelectGift, onSelectMemory, onHoverChange, onToggleMode };

    useImperativeHandle(ref, () => ({
      inspect:active=>stageRef.current?.inspect(active),
      pickPiece:(x,y)=>stageRef.current?.pickPiece(x,y)??-1,
      floorPoint:(x,y)=>stageRef.current?.floorPoint(x,y),
      front:()=>stageRef.current?.front()??0,
      memoryAnchor: index => stageRef.current?.memoryAnchor(index),
      pick: (x,y)=>stageRef.current?.pick(x,y),
      setFrost:mask=>stageRef.current?.setFrost(mask),
      locate: item=>stageRef.current?.locate(item),
      drop: (x,y,kind,size,id)=>stageRef.current?.drop(x,y,kind,size,id),
      print:()=>stageRef.current?.print,
      beginCarry:()=>stageRef.current?.beginCarry(),
      facePhoto:slot=>stageRef.current?.facePhoto(slot),
      captureSnapshot: wholeTree => stageRef.current?.captureSnapshotDataUrl(wholeTree) || '',
      setMode: (m: TreeFormMode) => stageRef.current?.setMode(m),
      setFocus: (f: CameraFocus) => stageRef.current?.setFocus(f)
    }));

    useEffect(() => {
      const el = hostRef.current;
      if (!el) return;
      const stage = new LuxuryCabinStage(el, design, {
        onNavigate,
        onMoved,
        onBackdropError: () => toastBus.error('窗景加载失败，请重新选择窗景'),
        onReady: () => cbRef.current.onReady(),
        onSelectPolaroid: (slot) => cbRef.current.onSelectPolaroid(slot),
        onSelectGift: (id) => cbRef.current.onSelectGift(id),
        onSelectMemory: (id) => cbRef.current.onSelectMemory?.(id),
        onHoverChange: (info) => cbRef.current.onHoverChange?.(info),
        onToggleMode: (next) => cbRef.current.onToggleMode?.(next)
      });
      stageRef.current = stage;
      stage.setStyle(style);
      stage
        .init(initialSceneRef.current)
        .catch((error) => {
          document.getElementById('opening')?.remove();
          console.error('圣诞屋场景加载失败', error);
        });

      return () => {
        stage.dispose();
        stageRef.current = null;
      };
    }, []);
    useEffect(()=>{
      stageRef.current?.setEditor(arranging);
    },[arranging]);
    useEffect(()=>stageRef.current?.setDesign(design),[design]);

    useEffect(() => {
      stageRef.current?.setScene(scene);
    }, [scene]);

    useEffect(() => {
      stageRef.current?.setTreeTheme(treeTheme);
    }, [treeTheme]);

    useEffect(() => {
      stageRef.current?.setPhotoLayout(photoLayout);
    }, [photoLayout]);

    useEffect(() => {
      stageRef.current?.setFocus(focus);
    }, [focus]);

    useEffect(() => {
      stageRef.current?.setMode(treeMode);
    }, [treeMode]);

    useEffect(() => {
      stageRef.current?.setPolaroids(polaroids);
    }, [polaroids]);

    useEffect(() => {
      stageRef.current?.setGifts(gifts);
    }, [gifts]);
    useEffect(()=>stageRef.current?.setOrnaments(ornaments),[ornaments]);
    useEffect(() => stageRef.current?.setMemories(memories), [memories]);
    useEffect(() => stageRef.current?.setStyle(style), [style]);

    useEffect(() => {
      stageRef.current?.setSnowIntensity(snowIntensity / 100);
    }, [snowIntensity]);

    useEffect(() => {
      stageRef.current?.setLightingIntensity(lightingIntensity / 100);
    }, [lightingIntensity]);

    useEffect(() => {
      stageRef.current?.setPaused(paused);
    }, [paused]);

    return <div ref={hostRef} className="cabin-stage h-full w-full" />;
  }
);

export default CabinStageView;
