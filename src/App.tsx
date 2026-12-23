import { RoomStudio } from '@/components/RoomStudio';
import { adaptHanging, adaptMemories } from '@/state/adaptHanging';
import { migrateWindow, validPlan, type RoomPlan } from '@/state/roomPlan';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Images,
  Disc3,
  TreePine,
  House,
  Eye,
  Flame,
  Gift,
  Settings2,
  Music,
  Pause,
  Play,
  Check,
  Palette,
  PenLine,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { CabinGlass } from '@/components/CabinGlass';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog';
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator
} from '@/components/liquid-glass/glass-button-group';
import { onFirstToast, toastBus as toast } from '@/lib/toastBus';
import CabinStageView, { type CabinStageHandle } from '@/components/CabinStageView';
import type { CameraFocus, Picked, RoomView, StageHoverInfo, TreeFormMode } from '@/engine/LuxuryCabinStage';
import ArrangeCabin, {speciesNames, type Arrangement} from '@/components/ArrangeCabin';
import PhotoReader from '@/components/PhotoReader';
import {asset, portable} from '@/lib/cabinAssets';
import { prepareShare } from '@/lib/mediaStore';
import { MAX_REPLY_STROKES, renderCompletedFrostMask } from '@/lib/frostMask';
import { carols } from '@/lib/recordings';
import { chooseTrack, customIndex, readDedication, readSong, selectedTrack, setUpload, uploadedSong } from '@/lib/houseMusic';
import { CozySoundscape } from '@/engine/CozySoundscape';
import '@/styles/noel.css';
import {
  decodeStateFromHash,
  loadLocalDraft,
  removeLocalPolaroidPhoto,
  saveLocalPolaroidPhoto,
  saveLocalDraft,
  type CabinState,
  type FrostStroke,
  removeParcel,
  type GiftItem,
  type PhotoLayoutMode,
  type TreeThemeId,
  type PolaroidMemory,
  type SceneId
} from '@/state/cabinState';
import {
  decodeShare,
  readEmbeddedShare,
  saveAsNewTree,
  shareCodec
} from '@/state/shareCodec';
import { newId, ShareError, validateShare, type ChristmasShareState, type SharedOrnament } from '@/state/shareContract';
import {
  loadMemoryDrafts,
  memoryToShareItem,
  saveMemoryDrafts,
  shareStateFromCabin,
  treeStylePresets,
  type TreeStylePreset,
  type MemoryOrnamentDraft
} from '@/ui/treeExperience';


const FrostWindowCanvas = lazy(() => import('@/components/FrostWindowCanvas'));
const ToasterHost = lazy(() => import('@/components/ToasterHost'));
const AtmospherePopover = lazy(() => import('@/modals/AtmospherePopover'));
const PolaroidModal = lazy(() => import('@/modals/PolaroidModal'));
const AddGiftModal = lazy(() => import('@/modals/AddGiftModal'));
const Gift3DModal = lazy(() => import('@/modals/Gift3DModal'));
const ShareModal = lazy(() => import('@/modals/ShareModal'));
const MemoryModal = lazy(() => import('@/modals/MemoryModal'));
const HearthLetterModal = lazy(() => import('@/modals/HearthLetterModal'));
const CustomizeModal = lazy(() => import('@/modals/CustomizeModal'));

interface EmberSpark {
  id: number;
  left: number;
  delay: number;
  size: number;
  drift: number;
}

function photoMeta(cards:PolaroidMemory[]){
  return Object.fromEntries(cards.map(({slot,imageDataUrl,x,y,tilt,...meta})=>[slot,meta]));
}

function readTree(): ReturnType<typeof decodeStateFromHash> & { share?: ChristmasShareState } {
  let share = readEmbeddedShare();
  if (!share && (location.hash.startsWith('#c=v2.') || location.hash.startsWith('#c=v3.'))) {
    try {
      share = decodeShare(location.hash.slice(3));
    } catch {
      return { ...decodeStateFromHash(), invalid: true };
    }
  }
  if (!share) return decodeStateFromHash();
  return {
    share, state: share.legacy, isSharedLink: true,
    hasSecretLetter: Boolean(share.legacy.secretLetter.trim()),
    light: share.lightingIntensity, snow: share.snowIntensity
  };
}

// The six legacy wall prints also have kind "photo-memory". Only memory-* belongs on a branch.
function memoryDrafts(items: SharedOrnament[]): MemoryOrnamentDraft[] {
  const drafts: MemoryOrnamentDraft[] = [];
  for (const item of items) {
    if (!item.id.startsWith('memory-') || item.kind === 'gift' || item.kind === 'ornament' || !item.transform) continue;
    drafts.push({ ...item, kind: item.kind, title: item.title ?? '', note: item.note ?? '' });
  }
  return drafts;
}

const styleKey = 'cozy-christmas-style-v2';
const finishes = [
  { key: 'topper', title: '树顶', values: [['star', '星芒'], ['bow', '丝带'], ['moon', '弯月']] },
  { key: 'bulbs', title: '灯串', values: [['gold', '暖金'], ['ice', '冰蓝'], ['candy', '彩糖']] },
  { key: 'finish', title: '挂球', values: [['glass', '玻璃'], ['satin', '缎面'], ['brass', '黄铜']] }
] as const;

function loadLocalStyle(): ChristmasShareState['style'] {
  try {
    const id = localStorage.getItem(styleKey);
    if (id?.startsWith('{')) {
      const value = JSON.parse(id);
      const style: TreeStylePreset['style'] = {};
      if (value.room === 'city' || value.room === 'forest') style.room = value.room;
      migrateWindow(value.plan);
      if (validPlan(value.plan)) style.plan = value.plan;
      for (const {key, values} of finishes) {
        if (values.some(([option]) => value[key] === option)) Object.assign(style, { [key]: value[key] });
      }
      return style;
    }
    return treeStylePresets.find(preset => preset.id === id)?.style;
  } catch {
    return undefined;
  }
}

export default function App() {
  const [initial] = useState(readTree);
  const [state, setState] = useState<CabinState>(initial.state);
  const [source, setSource] = useState(initial.share);
  const localDraft = !initial.isSharedLink && !initial.invalid && !portable;
  const [identity] = useState(() => ({ shareId: newId('share'), hostId: newId('host') }));
  const [style, setStyle] = useState(() => localDraft ? loadLocalStyle() : initial.share?.style);
  const [roomDraft, setRoomDraft] = useState<RoomPlan|null>(null);
  const liveStyle = useMemo(()=>roomDraft ? {...style,plan:roomDraft} : style,[roomDraft,style]);
  useEffect(()=>{
    if(!roomDraft)return;
    function cancel(event:KeyboardEvent){
      if(event.key==='Escape')setRoomDraft(null);
    }
    window.addEventListener('keydown',cancel);
    return ()=>window.removeEventListener('keydown',cancel);
  },[!!roomDraft]);
  const [memories, setMemories] = useState(() => memoryDrafts(initial.share?.items ?? []));
  const [loadingDraft, setLoadingDraft] = useState(localDraft);
  useEffect(() => {
    if (!localDraft) return;
    let active = true;
    loadMemoryDrafts().then(items => {
      if (active) setMemories(memoryDrafts(items));
    }).catch(() => {
      if (active) toast.error('无法读取本机回忆，请检查浏览器存储权限');
    }).finally(() => {
      if (active) setLoadingDraft(false);
    });
    return () => { active = false; };
  }, [localDraft]);
  const stageMemories = useMemo(() => memories.map(memoryToShareItem), [memories]);
  const [memoryOpen, setMemoryOpen] = useState<{ item?: SharedOrnament } | null>(null);
  const [picker, setPicker] = useState<'species' | 'room' | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const mode = source?.mode ?? 'solo';
  const locked = mode !== 'solo';
  const readOnlyMemory = mode === 'joined' || Boolean(memoryOpen?.item && (locked || memoryOpen.item.protected));
  const [invited, setInvited] = useState(initial.isSharedLink && !locked);
  const [toasterMounted, setToasterMounted] = useState(false);
  const [moved,setMoved]=useState(false);
  const [focus,setFocus] = useState<CameraFocus>('full');
  const [arranging,setArranging]=useState<{initial:Picked|null}|null>(null);
  const [treeMode, setTreeMode] = useState<TreeFormMode>('tree');
  const [hoverInfo, setHoverInfo] = useState<StageHoverInfo | null>(null);
  const [immersive, setImmersive] = useState(false);

  const [frostMode, setFrostMode] = useState<'off' | 'draw' | 'reply'>('off');
  const initialHasFrost = initial.isSharedLink && initial.state.frostStrokes.length > 0;
  const initialIsCoDrawn =
    initialHasFrost &&
    typeof initial.state.frostReplySplit === 'number' &&
    initial.state.frostReplySplit > 0 &&
    initial.state.frostReplySplit < initial.state.frostStrokes.length;
  const [showSharedFrost, setShowSharedFrost] = useState(initialHasFrost && !locked);
  const [frostReplayKey, setFrostReplayKey] = useState(initialHasFrost ? 1 : 0);
  const [sealedCoDrawn, setSealedCoDrawn] = useState(initialIsCoDrawn);
  const [localReplyDone, setLocalReplyDone] = useState(false);
  const [frostNotice, setFrostNotice] = useState<string | null>(null);
  const [frostSrStatus, setFrostSrStatus] = useState('');
  const frostNoticeTimerRef = useRef<number | null>(null);
  const frostSessionRef = useRef<{
    incoming: FrostStroke[];
    cancelStrokes: FrostStroke[];
    cancelSplit?: number;
  }>({ incoming: [], cancelStrokes: [], cancelSplit: undefined });
  const liveFrostCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frostActive = frostMode !== 'off';
  const hasFrost = state.frostStrokes.length > 0;
  const isCoDrawn =
    typeof state.frostReplySplit === 'number' &&
    state.frostReplySplit > 0 &&
    state.frostReplySplit < state.frostStrokes.length;
  const canReplyFrost = initial.isSharedLink && !locked && hasFrost && !isCoDrawn && !sealedCoDrawn;
  const lockedCount = frostMode === 'reply' ? frostSessionRef.current.incoming.length : 0;
  const replyDraftCount = frostMode === 'reply' ? Math.max(0, state.frostStrokes.length - lockedCount) : 0;
  const reserveForReply = frostMode === 'reply' || canReplyFrost;

  const [audioOn, setAudioOn] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [track, setTrack] = useState(selectedTrack);
  const [upload, setSong] = useState(uploadedSong);
  const [readingSong, setReadingSong] = useState(false);
  const songInput = useRef<HTMLInputElement>(null);
  const songRequest = useRef(0);
  const currentSongButton = useRef<HTMLButtonElement>(null);
  const tracks = upload ? [...carols, { title: upload.name, artist: '自选音乐' }] : carols;
  useEffect(() => {
    if (musicOpen) currentSongButton.current?.scrollIntoView({ block: 'nearest' });
  }, [musicOpen, track]);

  const dedication = readDedication();
  const greeting = [dedication.to && '送给' + dedication.to, state.greeting, dedication.from && '来自' + dedication.from].filter(Boolean).join(' · ');
  const initialLighting = useMemo(() => {
    const draft = loadLocalDraft();
    const ext = (typeof window !== 'undefined'
      ? (window as unknown as { __CABIN_CONFIG__?: { lightingIntensity?: number; snowIntensity?: number } }).__CABIN_CONFIG__
      : undefined);
    return {
      lighting: initial.light ?? draft.lightingIntensity ?? ext?.lightingIntensity ?? 100,
      snow: initial.snow ?? draft.snowIntensity ?? ext?.snowIntensity ?? 100
    };
  }, []);
  const [snowIntensity, setSnowIntensity] = useState(initialLighting.snow);
  const [lightingIntensity, setLightingIntensity] = useState(initialLighting.lighting);
  const [atmosphereOpen, setAtmosphereOpen] = useState(false);

  const [activePolaroidSlot, setActivePolaroidSlot] = useState<number | null>(null);
  const [reading,setReading]=useState<number|null>(null);
  const [activeGiftId, setActiveGiftId] = useState<string | null>(null);
  const [addGiftOpen, setAddGiftOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState<{ relay?: ChristmasShareState; invite: boolean } | null>(null);
  const [shareSnapshot, setShareSnapshot] = useState('');
  const shareState=useMemo(()=>locked || showSharedFrost || frostActive || !state.frostStrokes.length
    ? state : {...state,frostStrokes:[],frostReplySplit:undefined},[state,locked,showSharedFrost,frostActive]);
  const relay = useMemo(() => {
    const base = shareOpen?.relay;
    if (!base || base.mode !== 'solo') return base;
    return { ...base, legacy: shareState, greeting: state.greeting, host: { ...base.host, name: state.hostName } };
  }, [shareOpen, shareState, state.greeting, state.hostName]);
  const [hearthOpen, setHearthOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [embers, setEmbers] = useState<EmberSpark[]>([]);
  const [hearthPressing, setHearthPressing] = useState(false);
  const emberIdRef = useRef(0);
  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);

  const stageRef = useRef<CabinStageHandle | null>(null);
  const soundRef = useRef<CozySoundscape | null>(null);
  const navigate=useCallback((view:CameraFocus)=>{
    setFocus(view);
    stageRef.current?.setFocus(view);
    setAtmosphereOpen(false);
    setTreeMode('tree');
  },[]);
  function startArranging(view:RoomView,initial:Picked|null=null){
    if (locked) return;
    setActivePolaroidSlot(null);setCustomizeOpen(false);setShareOpen(null);
    setInvited(false);setShowSharedFrost(false);setHoverInfo(null);
    setArranging({initial});
    navigate(view);
  }

  function applyFinish(next: TreeStylePreset['style']) {
    if (locked) return;
    setStyle(next);
    if (localDraft) {
      try {
        localStorage.setItem(styleKey, JSON.stringify(next));
      } catch {
        toast.error('本机空间不足，请导出互动网页保留这套风格');
      }
    }
  }

  function showPicker(kind: 'species' | 'room') {
    if (locked) return;
    setInvited(false);
    setShowSharedFrost(false);
    setReading(null);
    navigate('full');
    setPicker(kind);
  }

  function moveMemories(design: CabinState['design']) {
    if (state.design.species !== design.species && memories.length) {
      persistMemories(adaptMemories(memories, state.design.species, design.species));
    }
  }

  function switchTree(design: CabinState['design'], palette: Partial<Pick<CabinState,'treeTheme'|'scene'>> = {}) {
    const next = adaptHanging(state, design);
    moveMemories(design);
    setState(prev => ({ ...prev, ...next, ...palette }));
    if (localDraft) saveLocalDraft({
      ...palette, design, ornaments: next.ornaments, gifts: next.gifts, polaroidMeta: photoMeta(next.polaroids)
    });
  }

  function changeTree(species: TreeStylePreset['species']) {
    if (locked || state.design.species === species) return;
    if (loadingDraft) return toast.info('正在读取本机回忆');
    switchTree({ ...state.design, species });
  }

  // A window override belongs to the previous room. Preserve the user's
  // furniture, finishes, framing and lighting across every room picker.
  function applyEnvironment(next: TreeStylePreset['style']) {
    const plan = style?.plan;
    applyFinish({ ...next, plan: plan && { ...plan, view: undefined } });
  }

  function changeRoom(preset: TreeStylePreset) {
    if (locked) return;
    const { room, scene } = preset;
    const design = { ...state.design, room };
    setState(prev => ({ ...prev, design, scene }));
    applyEnvironment({ ...style, room: preset.style.room });
    if (localDraft) saveLocalDraft({ design, scene });
  }

  function selectStyle(preset: TreeStylePreset) {
    if (locked) return;
    const { room, treeTheme, scene } = preset;
    if (loadingDraft) return toast.info('正在读取本机回忆');
    switchTree({ ...state.design, room }, { treeTheme, scene });
    applyEnvironment(preset.style);
    setInvited(false);
    setToolsOpen(false);
    navigate('full');
  }

  function openMemory(item?: SharedOrnament) {
    if (loadingDraft) return toast.info('正在读取本机回忆');
    if (!item && mode === 'joined') return;
    setHoverInfo(null);
    setAtmosphereOpen(false);
    if (!item) {
      setInvited(false);
      navigate('full');
    }
    setMemoryOpen({ item });
  }

  function updateMemories(next: MemoryOrnamentDraft[]) {
    persistMemories(next);
    setMemoryOpen(null);
    navigate('full');
  }

  function persistMemories(next: MemoryOrnamentDraft[]) {
    setMemories(next);
    if (localDraft) {
      void saveMemoryDrafts(next).catch(() => {
        toast.error('本机空间不足，请导出互动网页保留回忆');
      });
    }
  }

  function saveMemory(item: SharedOrnament, guestName: string) {
    if (!memoryOpen || readOnlyMemory) return;
    const previous = memoryOpen.item;
    const [draft] = memoryDrafts([item]);
    if (!draft || (previous ? previous.id !== item.id : memories.some(m => m.id === item.id))) {
      throw new ShareError('SHARE_MISMATCH', '挂件编号重复，请重新挂一份');
    }
    const at = previous?.transform.at ?? stageRef.current?.memoryAnchor(memories.length);
    if (!at) throw new ShareError('INVALID_PAYLOAD', '树枝还没准备好，请稍后再试');
    draft.transform = { ...draft.transform, at };
    draft.protected = false;
    if (source?.mode === 'invite') {
      if (source.items.some(existing => existing.id === draft.id)) {
        throw new ShareError('SHARE_MISMATCH', '请重新挂一份，原挂件已保留');
      }
      draft.owner = 'guest';
      const joined = shareCodec.mergeReply(source, {
        ...source,
        guest: { id: newId('guest'), name: guestName || '朋友' },
        items: [...source.items, memoryToShareItem(draft)]
      });
      // Reject an oversized combined attachment set while the guest can still change it.
      const sealed = prepareShare(joined, true);
      setSource(sealed);
      setShowSharedFrost(false);
      updateMemories(memoryDrafts(sealed.items));
      return;
    }
    draft.owner = 'host';
    updateMemories(previous ? memories.map(m => m.id === draft.id ? draft : m) : [...memories, draft]);
  }

  function moveMemory() {
    const item = memoryOpen?.item;
    if (!item || readOnlyMemory) return;
    const at = stageRef.current?.memoryAnchor(memories.length);
    if (!at) return toast.error('暂时找不到空树枝，请稍后再试');
    updateMemories(memories.map(m => m.id === item.id ? { ...m, transform: { ...m.transform, at } } : m));
  }

  async function saveOwnTree() {
    if (source?.mode !== 'joined') return;
    try {
      const copy = saveAsNewTree(source);
      const title = '我的圣诞树.html';
      const file = await shareCodec.exportStandalone(copy, { includeMedia: true, title });
      const download = document.createElement('a');
      download.href = URL.createObjectURL(file);
      download.download = title;
      download.click();
      window.setTimeout(() => URL.revokeObjectURL(download.href), 60000);
      // The downloaded solo tree is editable. Keep the sealed return available here.
      toast.success('已开始下载，可打开「我的圣诞树」继续装饰');
    } catch (error) {
      toast.error(error instanceof ShareError ? error.message : '另存失败，请重试');
    }
  }
  // Chrome can suppress the compatibility click after a drag or pinch.
  // Accept a short touch release on the same button, never a toolbar swipe.
  const editorTouch=useRef<{id:number;x:number;y:number}|null>(null);
  function editorButton(activate:()=>void){
    return {
      onPointerDown(e:React.PointerEvent<HTMLButtonElement>){
        editorTouch.current=e.pointerType==='touch' && e.isPrimary ? {id:e.pointerId,x:e.clientX,y:e.clientY} : null;
      },
      onPointerMove(e:React.PointerEvent<HTMLButtonElement>){
        const p=editorTouch.current;
        if(p && Math.hypot(e.clientX-p.x,e.clientY-p.y)>8)editorTouch.current=null;
      },
      onPointerCancel(){editorTouch.current=null},
      onPointerUp(e:React.PointerEvent<HTMLButtonElement>){
        const p=editorTouch.current;
        editorTouch.current=null;
        if(p?.id===e.pointerId && Math.hypot(e.clientX-p.x,e.clientY-p.y)<=8)activate();
      },
      onClick(e:React.MouseEvent<HTMLButtonElement>){
        if((e.nativeEvent as PointerEvent).pointerType!=='touch' || !e.detail)activate();
      }
    };
  }
  function applyArrangement(next:Arrangement){
    if (locked) return;
    if (loadingDraft && next.design.species !== state.design.species) return toast.info('正在读取本机回忆');
    if (next.ornaments.length > state.ornaments.length || next.gifts.length > state.gifts.length) {
      soundRef.current?.touchGlass();
    }
    moveMemories(next.design);
    if (style && next.design.room !== state.design.room) applyEnvironment({ ...style, room: undefined });
    for(const p of next.polaroids){
      if(p.imageDataUrl===state.polaroids[p.slot].imageDataUrl)continue;
      if(!p.imageDataUrl)removeLocalPolaroidPhoto(p.slot);
      else if(!saveLocalPolaroidPhoto(p.slot,p.imageDataUrl) && !portable && !initial.isSharedLink)toast.error('本机空间不足，请保存互动网页以保留照片');
    }
    if (localDraft) saveLocalDraft({treeTheme:next.treeTheme,design:next.design,gifts:next.gifts,ornaments:next.ornaments,polaroidMeta:photoMeta(next.polaroids)});
    setState(prev=>({...prev,...next}));
  }

  const activeGift: GiftItem | null = useMemo(
    () => (activeGiftId === null ? null : state.gifts.find((g) => g.id === activeGiftId) ?? null),
    [activeGiftId, state.gifts]
  );

  const anyModalOpen = Boolean(
    activePolaroidSlot !== null || activeGiftId !== null || addGiftOpen || shareOpen || hearthOpen || customizeOpen ||
    memoryOpen || toolsOpen || musicOpen
  );

  useEffect(() => {
    if (!picker) return;
    if (arranging || immersive || frostActive || showSharedFrost || anyModalOpen || atmosphereOpen || reading !== null) {
      setPicker(null);
      return;
    }
    function dismiss(event: KeyboardEvent) {
      if (event.key === 'Escape') setPicker(null);
    }
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [picker, arranging, immersive, frostActive, showSharedFrost, anyModalOpen, atmosphereOpen, reading]);

  useEffect(() => onFirstToast(() => setToasterMounted(true)), []);

  useEffect(() => {
    if(!initial.invalid && !initial.isSharedLink && !loadLocalDraft().design){
      saveLocalDraft({design:initial.state.design});
    }
    if(initial.invalid) toast.error('分享链接不完整，请让朋友重新发送互动网页');
  }, [initial]);

  useEffect(() => {
    const sound = new CozySoundscape(setAudioOn);
    soundRef.current = sound;
    sound.resume();
    return () => {
      songRequest.current++;
      if (frostNoticeTimerRef.current) window.clearTimeout(frostNoticeTimerRef.current);
      sound.stop();
      soundRef.current = null;
    };
  }, []);

  const handleStageReady = useCallback(() => {
    document.getElementById('opening')?.remove();
    performance.mark('cabin-ready');
  }, []);
  const handleSceneChange = useCallback((next: SceneId) => {
    setState((prev) => ({ ...prev, scene: next }));
    saveLocalDraft({ scene: next });
  }, []);

  const handleTreeThemeChange = useCallback((next: TreeThemeId) => {
    setState((prev) => ({ ...prev, treeTheme: next }));
    saveLocalDraft({ treeTheme: next });
  }, []);

  const handlePhotoLayoutChange = useCallback((next: PhotoLayoutMode) => {
    setState(prev=>{
      const polaroids=prev.polaroids.map(p=>({...p,mounted:undefined,hidden:undefined}));
      saveLocalDraft({photoLayout:next,polaroidMeta:photoMeta(polaroids)});
      return {...prev,photoLayout:next,polaroids};
    });
    toast.success(next==='tree'?'已将全部照片挂上树':'已将全部照片挂回墙面');
  }, []);


  const handleToggleTreeMode = useCallback(() => {
    setFocus('full');
    setTreeMode((prev) => (prev === 'tree' ? 'galaxy' : 'tree'));
  }, []);

  const handleStageToggleMode = useCallback((next: TreeFormMode) => {
    setFocus('full');
    setTreeMode(next);
  }, []);

  const handleLightingChange = useCallback((v: number) => {
    setLightingIntensity(v);
    saveLocalDraft({ lightingIntensity: v });
  }, []);

  const handleSnowChange = useCallback((v: number) => {
    setSnowIntensity(v);
    saveLocalDraft({ snowIntensity: v });
  }, []);

  const handleResetAtmosphere = useCallback(() => {
    setLightingIntensity(100);
    setSnowIntensity(100);
    saveLocalDraft({ lightingIntensity: 100, snowIntensity: 100 });
    toast.success('已恢复默认圣诞灯光与飘雪');
  }, []);

  async function playMusic(index:number, toggle=false) {
    try {
      const sound = soundRef.current ??= new CozySoundscape(setAudioOn);
      chooseTrack(index);
      setTrack(index);
      await sound.play(index, toggle);
    } catch {
      toast.error('音乐暂时无法播放，请再点一次');
    }
  }
  async function importSong(file: File) {
    const request = ++songRequest.current;
    setReadingSong(true);
    try {
      const next = await readSong(file);
      if (request !== songRequest.current) return;
      setUpload(next);
      setSong(next);
      void playMusic(customIndex);
    } catch (error) {
      if (request === songRequest.current) toast.error(error instanceof Error ? error.message : '音乐读取失败');
    } finally {
      if (request === songRequest.current) setReadingSong(false);
    }
  }

  function removeSong() {
    setUpload();
    setSong(undefined);
    if (track !== customIndex) return;
    setTrack(0);
    if (audioOn) void playMusic(0);
    else soundRef.current?.pause();
  }

  function handleToggleAudio(){void playMusic(track,true)}
  function openMusic(){
    setAtmosphereOpen(false);
    setToolsOpen(false);
    setMusicOpen(true);
    const sound = soundRef.current ??= new CozySoundscape(setAudioOn);
    sound.resume();
  }

  const handleUpdatePolaroidSlot = useCallback((slot: number, patch: Partial<PolaroidMemory>) => {
    setState((prev) => {
      const nextPolaroids = prev.polaroids.map((p) => (p.slot === slot ? { ...p, ...patch } : p));
      saveLocalDraft({polaroidMeta:photoMeta(nextPolaroids)});
      return { ...prev, polaroids: nextPolaroids };
    });
  }, []);

  const handleClearPolaroidSlot = useCallback((slot: number) => {
    removeLocalPolaroidPhoto(slot);
    setState((prev) => ({
      ...prev,
      polaroids: prev.polaroids.map((p) => (p.slot === slot ? { ...p, imageDataUrl: undefined } : p))
    }));
    toast.success('已清空第 ' + (slot + 1) + ' 格照片');
  }, []);

  const handleAddGift = useCallback((item: GiftItem) => {
    setInvited(false);
    setTreeMode('tree');
    navigate('full');
    setState((prev) => {
      const nextGifts = [...prev.gifts, item];
      saveLocalDraft({ gifts: nextGifts });
      return { ...prev, gifts: nextGifts };
    });
  }, [navigate]);

  const handleRemoveGift = useCallback((id: string) => {
    setState((prev) => {
      const nextGifts = removeParcel(prev.gifts,id);
      saveLocalDraft({ gifts: nextGifts });
      return { ...prev, gifts: nextGifts };
    });
    setActiveGiftId((cur) => (cur === id ? null : cur));
    toast.success('已从圣诞树移除该礼盒');
  }, []);

  const handleClearDefaultGifts = useCallback(() => {
    setState((prev) => {
      const defaultIds = new Set(['g1', 'g2', 'g3', 'g4', 'g5']);
      const nextGifts = prev.gifts.filter((g) => !defaultIds.has(g.id));
      saveLocalDraft({ gifts: nextGifts });
      return { ...prev, gifts: nextGifts };
    });
    setActiveGiftId(null);
    toast.success('已清空默认占位礼盒，现在可以挂上你的专属礼物');
  }, []);

  const handleMarkGiftOpened = useCallback((id: string) => {
    setState((prev) => {
      const nextGifts = prev.gifts.map((g) => (g.id === id ? { ...g, opened: true } : g));
      saveLocalDraft({ gifts: nextGifts });
      return { ...prev, gifts: nextGifts };
    });
  }, []);

  function savePhoto() {
    const image = stageRef.current?.captureSnapshot();
    if (!image) return toast.info('等圣诞树亮起后再拍一张');
    const link = document.createElement('a');
    link.href = image;
    link.download = '我的圣诞树.jpg';
    link.click();
  }

  function handleOpenShare(invite = false) {
    if (loadingDraft) return toast.info('正在读取本机回忆');
    let outgoing: ChristmasShareState | undefined;
    try {
      if (source && locked) {
        outgoing = source;
      } else if (invite || source || memories.length || style || !shareState.frostStrokes.length) {
        const tree = shareStateFromCabin(shareState, memories, 'solo', source?.shareId ?? identity.shareId);
        tree.host.id = source?.host.id ?? identity.hostId;
        tree.style = style;
        tree.lightingIntensity = lightingIntensity;
        tree.snowIntensity = snowIntensity;
        validateShare(tree);
        outgoing = tree;
      }
    } catch (error) {
      toast.error(error instanceof ShareError ? error.message : '暂时无法分享，请检查照片和挂件');
      return;
    }
    const stage = stageRef.current;
    let snap = '';
    if (stage) {
      if (shareState.frostStrokes.length > 0) {
        const completedMask = renderCompletedFrostMask(
          shareState.frostStrokes,
          window.innerWidth,
          window.innerHeight,
          reserveForReply
        );
        stage.setFrost(completedMask);
        snap = stage.captureSnapshot();
        stage.setFrost(frostActive || showSharedFrost ? liveFrostCanvasRef.current : null);
      } else {
        navigate('full');
        snap = stage.captureSnapshot(true);
      }
    }
    if (!snap) return toast.info('窗景正在加载，稍后再分享');
    setShareSnapshot(snap);
    setShareOpen({ relay: outgoing, invite });
  }

  const handleUpdateMeta = useCallback((hostName: string, greeting: string) => {
    setState((prev) => ({ ...prev, hostName, greeting }));
  }, []);

  const handleUpdateSecret = useCallback((secretFrom: string, secretLetter: string) => {
    setState((prev) => ({ ...prev, secretFrom, secretLetter }));
    saveLocalDraft({ secretFrom, secretLetter });
  }, []);

  const clearFrostNotice = useCallback(() => {
    if (frostNoticeTimerRef.current) {
      window.clearTimeout(frostNoticeTimerRef.current);
      frostNoticeTimerRef.current = null;
    }
    setFrostNotice(null);
  }, []);

  const announceFrost = useCallback((message: string, inline = true) => {
    setFrostSrStatus('');
    window.requestAnimationFrame(() => setFrostSrStatus(message));
    if (!inline) return;
    if (frostNoticeTimerRef.current) window.clearTimeout(frostNoticeTimerRef.current);
    setFrostNotice(message);
    frostNoticeTimerRef.current = window.setTimeout(() => {
      frostNoticeTimerRef.current = null;
      setFrostNotice(null);
    }, 2400);
  }, []);

  const handleFrostStrokesChange = useCallback((next: FrostStroke[]) => {
    clearFrostNotice();
    setState((prev) => ({ ...prev, frostStrokes: next }));
  }, [clearFrostNotice]);

  const handleFrostLimitReached = useCallback(() => {
    announceFrost(`已补满 ${MAX_REPLY_STROKES} 笔，可点重画回笔或完成合画`, true);
  }, [announceFrost]);

  const handleReplayFrost = useCallback(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      announceFrost('已开启减少动态效果，当前直接显示完整笔迹', true);
      return;
    }
    clearFrostNotice();
    setFrostReplayKey((k) => k + 1);
    announceFrost('正在重播霜窗笔迹', false);
  }, [announceFrost, clearFrostNotice]);

  const handleStartFrostDraw = useCallback((fresh = false) => {
    if (locked) return;
    clearFrostNotice();
    setAtmosphereOpen(false);
    setHoverInfo(null);
    frostSessionRef.current = {
      incoming: [],
      cancelStrokes: state.frostStrokes,
      cancelSplit: state.frostReplySplit
    };
    if (fresh) {
      setState((prev) => ({ ...prev, frostStrokes: [], frostReplySplit: undefined }));
    }
    setFrostReplayKey(0);
    setFrostMode('draw');
  }, [locked, clearFrostNotice, state.frostStrokes, state.frostReplySplit]);

  const handleStartFrostReply = useCallback(() => {
    if (locked) return;
    clearFrostNotice();
    setAtmosphereOpen(false);
    setHoverInfo(null);
    const incoming = isCoDrawn && state.frostReplySplit
      ? state.frostStrokes.slice(0, state.frostReplySplit)
      : state.frostStrokes;
    frostSessionRef.current = {
      incoming,
      cancelStrokes: state.frostStrokes,
      cancelSplit: state.frostReplySplit
    };
    setFrostReplayKey(0);
    setFrostMode('reply');
  }, [locked, clearFrostNotice, isCoDrawn, state.frostStrokes, state.frostReplySplit]);

  const handleCancelFrostEdit = useCallback(() => {
    clearFrostNotice();
    const { cancelStrokes, cancelSplit } = frostSessionRef.current;
    setState((prev) => ({
      ...prev,
      frostStrokes: cancelStrokes,
      frostReplySplit: cancelSplit
    }));
    setFrostMode('off');
    setFrostReplayKey(0);
    setShowSharedFrost(cancelStrokes.length > 0);
  }, [clearFrostNotice]);

  const handleResetReplyDraft = useCallback(() => {
    const incoming = frostSessionRef.current.incoming;
    setState((prev) => ({
      ...prev,
      frostStrokes: incoming,
      frostReplySplit: undefined
    }));
    announceFrost('已清空回笔，来信原笔迹已保留', true);
  }, [announceFrost]);

  const handleFinishFrostEdit = useCallback(() => {
    if (frostMode === 'reply') {
      const incomingCount = frostSessionRef.current.incoming.length;
      if (state.frostStrokes.length <= incomingCount) {
        announceFrost('先在霜窗上补一笔，再完成合画', true);
        return;
      }
      clearFrostNotice();
      setState((prev) => ({ ...prev, frostReplySplit: incomingCount }));
      setLocalReplyDone(true);
      setSealedCoDrawn(false);
      setFrostMode('off');
      setFrostReplayKey(0);
      setShowSharedFrost(true);
      announceFrost('双人霜窗合画已成，可点带走合画保存图片或分享', false);
      return;
    }
    clearFrostNotice();
    setSealedCoDrawn(false);
    setLocalReplyDone(false);
    setState((prev) => ({ ...prev, frostReplySplit: undefined }));
    setFrostMode('off');
    setFrostReplayKey(0);
    setShowSharedFrost(state.frostStrokes.length > 0);
  }, [announceFrost, clearFrostNotice, frostMode, state.frostStrokes.length]);

  const spawnHearthEmbers = useCallback(() => {
    const batch: EmberSpark[] = Array.from({ length: 10 }, () => ({
      id: ++emberIdRef.current,
      left: 18 + Math.random() * 64,
      delay: Math.random() * 180,
      size: 3 + Math.random() * 4,
      drift: (Math.random() - 0.5) * 44
    }));
    setEmbers((prev) => [...prev.slice(-16), ...batch]);
    window.setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id));
      setEmbers((prev) => prev.filter((e) => !ids.has(e.id)));
    }, 1500);
  }, []);

  const cancelHearthPress = useCallback(() => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
    setHearthPressing(false);
  }, []);

  const handleHearthPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!e.isPrimary) {
        cancelHearthPress();
        return;
      }
      if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
      pressStartRef.current = { x: e.clientX, y: e.clientY };
      setHearthPressing(true);
      pressTimerRef.current = window.setTimeout(() => {
        pressTimerRef.current = null;
        pressStartRef.current = null;
        setHearthPressing(false);
        spawnHearthEmbers();
        setHearthOpen(true);
      }, 850);
    },
    [cancelHearthPress, spawnHearthEmbers]
  );

  const handleHearthPointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!pressStartRef.current) return;
      const dist = Math.hypot(e.clientX - pressStartRef.current.x, e.clientY - pressStartRef.current.y);
      if (dist > 10) cancelHearthPress();
    },
    [cancelHearthPress]
  );

  return (
    <div data-reading={reading!==null} data-tree-mode={mode} className="relative h-[100dvh] w-full overflow-hidden overscroll-none bg-[#040710] select-none">
      <div className="absolute inset-0 h-full w-full">
        <CabinStageView
          ref={stageRef}
          scene={state.scene}
          design={state.design}
          treeTheme={state.treeTheme}
          photoLayout={state.photoLayout}
          focus={focus}
          treeMode={treeMode}
          arranging={!!arranging}
          polaroids={state.polaroids}
          gifts={state.gifts}
          ornaments={state.ornaments}
          memories={stageMemories}
          style={liveStyle}
          onNavigate={setFocus}
          onMoved={setMoved}
          snowIntensity={snowIntensity}
          lightingIntensity={lightingIntensity}
          paused={anyModalOpen}
          onReady={handleStageReady}
          onSelectPolaroid={slot=>{setHoverInfo(null);setAtmosphereOpen(false);setReading(slot)}}
          onSelectGift={setActiveGiftId}
          onSelectMemory={id => {
            const item = stageMemories.find(memory => memory.id === id);
            if (item) openMemory(item);
          }}
          onHoverChange={setHoverInfo}
          onToggleMode={handleStageToggleMode}
        />
      </div>
      {!roomDraft && !arranging && !anyModalOpen && !frostActive && (!locked || reading !== null) && <PhotoReader readOnly={locked} stage={stageRef} photos={state.polaroids}
        galaxy={treeMode==='galaxy'} layout={state.photoLayout} slot={reading} select={setReading}
        edit={slot => { if (!locked) setActivePolaroidSlot(slot); }}
        update={(slot, patch) => { if (!locked) handleUpdatePolaroidSlot(slot, patch); }} navigate={navigate}/>}

      {roomDraft && !locked && <RoomStudio stage={stageRef} plan={roomDraft}
        defaultView={style?.room==='city'?'city':style?.room==='forest'?'woodland':state.design.room==='glass'?'fjord':'forest'}
        preview={setRoomDraft} done={save=>{
          if(save)applyFinish({...style,plan:roomDraft});
          setRoomDraft(null);
        }}/>}
      {arranging && <ArrangeCabin state={state} stage={stageRef} view={focus==='polaroid'?'polaroid':'full'} initial={arranging.initial}
        paused={anyModalOpen} apply={applyArrangement} navigate={navigate} onPhoto={setActivePolaroidSlot}
        onRead={slot=>{setArranging(null);setReading(slot)}}
        onSavePhoto={savePhoto} onGift={()=>setAddGiftOpen(true)} onDone={()=>{setArranging(null);navigate('full')}} />}

      {!roomDraft && !arranging && !immersive && !frostActive && !anyModalOpen && hoverInfo && (
        <div
          style={{
            left: Math.min(window.innerWidth - 180, Math.max(16, hoverInfo.screenX + 14)),
            top: Math.max(68, hoverInfo.screenY - 36)
          }}
          className="pointer-events-none fixed z-30 rounded-full border border-[#e6c280]/40 bg-[#080d18]/40 px-3 py-1 text-[13px] tracking-wide text-[#f9ebd2] shadow-[0_6px_22px_rgba(0,0,0,0.65)] backdrop-blur-md"
        >
          <span className="mr-1.5 text-[#e6c280]">✦</span>
          {hoverInfo.label}
        </div>
      )}

      {(frostActive || showSharedFrost) && (
        <Suspense fallback={null}>
          <FrostWindowCanvas
            stage={stageRef}
            active={frostActive}
            strokes={state.frostStrokes}
            lockedCount={lockedCount}
            replySplit={state.frostReplySplit}
            reserveForReply={reserveForReply}
            replayKey={frostReplayKey}
            onChange={handleFrostStrokesChange}
            onLimitReached={handleFrostLimitReached}
            onCanvasReady={(el) => { liveFrostCanvasRef.current = el; }}
          />
        </Suspense>
      )}

      {!roomDraft && !arranging && !immersive && !frostActive && (!locked || initial.hasSecretLetter) && (
        <button
          type="button"
          data-glass-host="" data-cabin-glass="bar" data-testid="hearth-hotspot"
          data-pressing={hearthPressing ? 'true' : 'false'}
          aria-label="壁炉火星互动（双击或长按烤显壁炉密信）"
          title="暖灯密信（双击或长按烤显）"
          onContextMenu={(e) => e.preventDefault()}
          onClick={spawnHearthEmbers}
          onDoubleClick={() => {
            cancelHearthPress();
            spawnHearthEmbers();
            setHearthOpen(true);
          }}
          onPointerDown={handleHearthPointerDown}
          onPointerMove={handleHearthPointerMove}
          onPointerUp={cancelHearthPress}
          onPointerLeave={cancelHearthPress}
          onPointerCancel={cancelHearthPress}
          style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
          className="pointer-events-auto absolute right-4 bottom-[calc(4.5rem+max(1rem,env(safe-area-inset-bottom)))] z-20 flex h-11 w-11 cursor-pointer touch-none items-center justify-center rounded-full border border-[#e6c280]/40 bg-[radial-gradient(circle_at_35%_30%,rgba(255,198,108,0.28),rgba(20,13,12,0.86))] text-[#f5d38d] shadow-[0_0_24px_rgba(255,168,76,0.34)] backdrop-blur-md transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c280] sm:right-6"
        >
          <CabinGlass/>
          <Flame className={`h-4 w-4 transition-transform ${hearthPressing ? 'scale-125 text-[#fff2c2]' : 'text-[#f2be6b]'}`} />
          {(invited || locked) && initial.hasSecretLetter && !anyModalOpen && !showSharedFrost && !moved && (
            <span className="hearth-hint pointer-events-none absolute right-full mr-2 whitespace-nowrap rounded-full bg-[#120d0b]/85 px-3 py-1.5 text-xs text-[#f5d38d]">长按<span>暖灯</span>读信</span>
          )}
          {hearthPressing && (
            <span
              data-testid="hearth-charge-glow"
              className="pointer-events-none absolute -inset-3 rounded-full bg-[radial-gradient(circle,rgba(255,180,84,0.45)_0%,rgba(255,130,45,0)_72%)]"
            />
          )}
          {embers.map((e) => (
            <span
              key={e.id}
              style={{
                left: `${e.left}%`,
                width: `${e.size}px`,
                height: `${e.size}px`,
                animationDelay: `${e.delay}ms`,
                ['--ember-dx' as string]: `${e.drift}px`
              }}
              className="hearth-ember pointer-events-none absolute bottom-3 rounded-full bg-gradient-to-t from-[#ff9843] to-[#fff0c2] shadow-[0_0_8px_#ffb454]"
            />
          ))}
        </button>
      )}

      {!roomDraft && !arranging && !immersive && !frostActive && (
        <header className="noel-header pointer-events-none absolute inset-x-0 top-0 z-20 flex min-h-[56px] items-center justify-between gap-2 p-3.5 sm:p-5 min-[2560px]:[zoom:1.35] min-[3500px]:[zoom:1.6]">
          {locked ? (
            <div data-glass-host="" data-cabin-glass="bar" className="min-w-0 rounded-3xl px-4 py-2 text-[#f8efe0]">
              <CabinGlass/>
              <h1 className="truncate font-serif-luxury text-base">{state.hostName}</h1>
              <p className="line-clamp-2 break-all text-sm" role="status">
                {mode === 'joined' ? '合成版已封存' : greeting}
              </p>
            </div>
          ) : (
            <div className="pointer-events-auto min-w-0">
              <button data-glass-host="" data-cabin-glass="bar" className="noel-name" data-testid="header-customize-btn" onClick={() => setCustomizeOpen(true)} title="定制圣诞树">
                <CabinGlass/>
                <Sparkles aria-hidden size={18}/>
                <h1 className="font-serif-luxury">{state.hostName}</h1>
                <PenLine size={14} aria-hidden/>
              </button>
            </div>
          )}

          {invited && !anyModalOpen && !showSharedFrost && (
            <aside data-glass-host="" data-cabin-glass="bar" className="invitation pointer-events-auto flex min-w-0 items-center gap-1 rounded-3xl pl-3 text-xs text-[#f6eedf]">
              <CabinGlass/>
              <p className="line-clamp-2 break-all" title={greeting}>{greeting}</p>
              {!portable ? (
                <a className="flex min-h-11 shrink-0 items-center px-2 font-medium text-[#ffdb9b] whitespace-nowrap hover:underline" data-testid="make-my-own-tree" href={location.href.split('#')[0]}>我也做一座</a>
              ) : !source && (
                <button className="min-h-11 shrink-0 px-2 font-medium text-[#ffdb9b] whitespace-nowrap" onClick={()=>{setInvited(false);setAddGiftOpen(true)}}>我也挂一份</button>
              )}
              <button className="flex min-h-11 min-w-11 items-center justify-center" onClick={()=>setInvited(false)} aria-label="收起寄语"><X size={16}/></button>
            </aside>
          )}
          <div className="noel-controls pointer-events-auto flex shrink-0 items-center gap-1">
            <button data-glass-host="" data-cabin-glass="bar" className="music-trigger" onClick={openMusic} aria-label="切换背景音乐"
              aria-haspopup="dialog" data-playing={audioOn}>
              <CabinGlass/>
              <Disc3 aria-hidden size={23}/><span>{audioOn ? tracks[track].title : '音乐'}</span>
            </button>
            {mode === 'joined' && initial.share?.mode === 'invite' && !showSharedFrost && (
              <button data-glass-host="" data-cabin-glass="bar" type="button" aria-label="撤回我的挂件" className="min-h-11 rounded-full bg-[#0b101d]/35 px-3 text-sm text-[#f7efe0]"
                onClick={() => {
                  const invitation = initial.share;
                  if (invitation?.mode !== 'invite') return;
                  setSource(invitation);
                  updateMemories(memoryDrafts(invitation.items));
                }}><CabinGlass/>重新挂</button>
            )}
            {locked && hasFrost && !showSharedFrost && (
              <button data-glass-host="" data-cabin-glass="bar" className="noel-clean"
                aria-label="查看霜窗" onClick={() => setShowSharedFrost(true)}>
                <CabinGlass/><Snowflake size={18}/>
              </button>
            )}
            <button data-glass-host="" data-cabin-glass="bar" className="noel-clean"
              aria-label="纯净录屏模式" onClick={() => setImmersive(true)}>
              <CabinGlass/>
              <Eye size={18} aria-hidden/>
              <span className="hidden sm:inline">纯净</span>
            </button>
          </div>
        </header>
      )}
      {!locked && !roomDraft && !arranging && !immersive && !frostActive && !anyModalOpen && !showSharedFrost && reading === null && (
        <nav data-glass-host="" data-cabin-glass="bar" className="room-nav studio-nav noel-nav" data-picker={picker??'home'} aria-label={picker==='species'?'选择树形':picker==='room'?'选择环境':'布置圣诞树'}>
          <CabinGlass/>
          {picker === 'species' ? (
            (['classic','nordmann','snow','pine'] as const).map(species =>
              <button key={species} aria-pressed={state.design.species===species}
                onClick={()=>changeTree(species)}>{speciesNames[species]}</button>)
          ) : picker === 'room' ? (
            treeStylePresets.map(preset =>
              <button key={preset.id} aria-pressed={style?.room===preset.style.room && state.design.room===preset.room}
                onClick={()=>changeRoom(preset)}>{preset.name}</button>)
          ) : (
            <>
              <button data-testid="change-tree" onClick={()=>showPicker('species')}><TreePine/>换树</button>
              <button data-testid="change-room" onClick={()=>showPicker('room')}><House/>换环境</button>
              <button data-testid="arrange-tree" className="studio-primary" {...editorButton(()=>startArranging('full'))}><Palette/>自由装饰</button>
              <button data-testid="arrange-room" onClick={()=>{
                setInvited(false);
                setHoverInfo(null);
                navigate('full');
                setRoomDraft(style?.plan??{});
              }}><SlidersHorizontal/>布置房间</button>
              <button data-testid="photo-wall" {...editorButton(()=>startArranging('polaroid'))}><Images/>照片墙</button>
            </>
          )}
          {picker && <button className="studio-close" aria-label="完成选择" onClick={()=>setPicker(null)}><Check/></button>}
        </nav>
      )}

      {moved && !roomDraft && !arranging && !anyModalOpen && !immersive && !frostActive && !showSharedFrost && (
        <button data-glass-host="" data-cabin-glass="bar" className="absolute bottom-[calc(4.5rem+max(1rem,env(safe-area-inset-bottom)))] left-4 z-20 flex min-h-11 items-center gap-1 rounded-full border border-white/20 bg-[#101722]/35 px-3 text-[13px] text-[#ffeac8] backdrop-blur-md"
          onClick={()=>navigate('full')}><CabinGlass/><RotateCcw size={15}/>回到正面</button>
      )}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {frostSrStatus}
      </div>

      {frostActive && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-center px-2.5 sm:top-5">
          <div className="frost-bar-enter pointer-events-auto flex max-w-full flex-col items-center gap-1.5">
            <div
              role="status"
              aria-live="polite"
              data-glass-host="" data-cabin-glass="bar"
              className={`max-w-full rounded-full border bg-[#0b101d]/35 px-3.5 py-1 text-[13px] tracking-wide shadow-lg transition-colors duration-200 ${
                frostNotice ? 'border-[#e6c280]/60 text-[#ffebb8]' : 'border-[#e6c280]/30 text-[#f6e8cc]'
              }`}
            >
              <CabinGlass/>
              {frostNotice
                ? frostNotice
                : frostMode === 'reply'
                  ? replyDraftCount === 0
                    ? '在朋友的画上添一笔'
                    : `已补 ${replyDraftCount}/${MAX_REPLY_STROKES} 笔 · 满意就点完成合画`
                  : '在霜窗上写祝福，留一半给朋友'}
            </div>
            <GlassButtonGroup
              aria-label={frostMode === 'reply' ? '霜窗回一笔操作' : '霜窗指绘操作'}
              cabin
              size="sm"
              tempo="quick"
              className="bg-[#0b101d]/35 !text-[#f7efe0] max-sm:[&_button]:!px-2 max-sm:[&_button]:!min-w-0 max-sm:[&_button]:text-[13px] max-sm:[&_svg]:h-3.5 max-sm:[&_svg]:w-3.5"
            >
              {frostMode === 'reply' ? (
                <GlassButtonGroupItem
                  data-testid="reset-reply-btn"
                  disabled={replyDraftCount === 0}
                  {...editorButton(handleResetReplyDraft)}
                >
                  <Trash2 className="mr-1 inline h-3.5 w-3.5 text-[#e6c280]" />
                  <span>重画回笔</span>
                </GlassButtonGroupItem>
              ) : (
                <GlassButtonGroupItem
                  data-testid="clear-frost-btn"
                  disabled={!hasFrost}
                  {...editorButton(() => setState((prev) => ({ ...prev, frostStrokes: [], frostReplySplit: undefined })))}
                >
                  <Trash2 className="mr-1 inline h-3.5 w-3.5 text-[#e6c280]" />
                  <span>重画</span>
                </GlassButtonGroupItem>
              )}
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem
                data-testid="cancel-frost-btn"
                {...editorButton(handleCancelFrostEdit)}
              >
                <X className="mr-1 inline h-3.5 w-3.5 text-[#cbb99b]" />
                <span>取消</span>
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem
                data-testid={frostMode === 'reply' ? 'finish-reply-btn' : 'finish-frost-btn'}
                className="font-semibold text-[#ffdb9b]"
                {...editorButton(handleFinishFrostEdit)}
              >
                <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[#ffdb9b]" />
                <span>{frostMode === 'reply' ? '完成合画' : '完成'}</span>
              </GlassButtonGroupItem>
            </GlassButtonGroup>
          </div>
        </div>
      )}

      {showSharedFrost && !frostActive && !immersive && !anyModalOpen && !roomDraft && !arranging && (
        <div className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center px-2.5 ${locked ? 'top-[108px]' : 'top-[68px] sm:top-20'}`}>
          <div className="frost-bar-enter pointer-events-auto flex max-w-full flex-col items-center gap-1.5">
            {(frostNotice || canReplyFrost || isCoDrawn) && (
              <div
                role="status"
                aria-live="polite"
                data-glass-host="" data-cabin-glass="bar" data-testid="frost-status-pill"
                className="max-w-full rounded-full border border-[#e6c280]/28 bg-[#0b101d]/35 px-3 py-0.5 text-[13px] tracking-wide text-[#e8d9be] shadow-md backdrop-blur-md"
              >
                <CabinGlass/>
                {frostNotice
                  ? frostNotice
                  : isCoDrawn
                    ? '双人霜窗合画已成'
                    : '朋友在霜窗留了一笔，补上另一半吧'}
              </div>
            )}
            <GlassButtonGroup
              aria-label="霜窗贺卡操作"
              cabin
              size="sm"
              tempo="quick"
              className="bg-[#0b101d]/35 !text-[#f7efe0] max-sm:[&_button]:!px-2 max-sm:[&_button]:!min-w-0 max-sm:[&_button]:text-[13px] max-sm:[&_svg]:h-3.5 max-sm:[&_svg]:w-3.5"
            >
              <GlassButtonGroupItem
                data-testid="replay-frost-btn"
                {...editorButton(handleReplayFrost)}
                aria-label="重播霜窗笔迹"
              >
                <RotateCcw className="mr-1 inline h-3.5 w-3.5 text-sky-200" />
                <span>重播</span>
              </GlassButtonGroupItem>

              {!locked && <GlassButtonGroupSeparator />}

              {locked ? null : canReplyFrost ? (
                <GlassButtonGroupItem
                  data-testid="reply-frost-btn"
                  className="font-semibold text-[#ffdb9b]"
                  {...editorButton(handleStartFrostReply)}
                  aria-label="在原霜窗上回一笔"
                >
                  <PenLine className="mr-1 inline h-3.5 w-3.5 text-[#ffdb9b]" />
                  <span>回一笔</span>
                </GlassButtonGroupItem>
              ) : isCoDrawn && localReplyDone && !sealedCoDrawn ? (
                <GlassButtonGroupItem
                  data-testid="edit-reply-btn"
                  {...editorButton(handleStartFrostReply)}
                  aria-label="重新调整我的回笔"
                >
                  <PenLine className="mr-1 inline h-3.5 w-3.5 text-[#e6c280]" />
                  <span>改回笔</span>
                </GlassButtonGroupItem>
              ) : sealedCoDrawn ? (
                <GlassButtonGroupItem
                  data-testid="new-frost-btn"
                  {...editorButton(() => handleStartFrostDraw(true))}
                  aria-label="重新画一张新的霜窗"
                >
                  <PenLine className="mr-1 inline h-3.5 w-3.5 text-[#e6c280]" />
                  <span>画新的</span>
                </GlassButtonGroupItem>
              ) : (
                <GlassButtonGroupItem
                  data-testid="continue-frost-btn"
                  {...editorButton(() => handleStartFrostDraw(false))}
                  aria-label="继续绘制霜窗"
                >
                  <PenLine className="mr-1 inline h-3.5 w-3.5 text-[#e6c280]" />
                  <span>继续画</span>
                </GlassButtonGroupItem>
              )}

              {!locked && <GlassButtonGroupSeparator />}

              {!locked && <GlassButtonGroupItem
                data-testid="share-frost-btn"
                className={isCoDrawn || !canReplyFrost ? 'font-semibold text-[#ffdb9b]' : undefined}
                {...editorButton(handleOpenShare)}
                aria-label={isCoDrawn ? '带走霜窗合画' : '带走霜窗贺卡'}
              >
                <Share2 className="mr-1 inline h-3.5 w-3.5 text-[#e6c280]" />
                <span>{isCoDrawn ? '带走合画' : '带走贺卡'}</span>
              </GlassButtonGroupItem>}

              <GlassButtonGroupSeparator />

              <GlassButtonGroupItem
                data-testid="dismiss-frost-btn"
                {...editorButton(() => setShowSharedFrost(false))}
                aria-label="收起霜窗"
              >
                <X className="h-3.5 w-3.5 text-[#cbb99b]" />
                <span className="hidden sm:inline sm:ml-1">收起</span>
              </GlassButtonGroupItem>
            </GlassButtonGroup>
          </div>
        </div>
      )}

      <footer style={{display:roomDraft || arranging || frostActive ? 'none':undefined}} className="safe-bottom pointer-events-none absolute inset-x-0 bottom-0 z-20 flex min-h-[60px] justify-center px-2 pt-2 min-[2560px]:[zoom:1.35] min-[3500px]:[zoom:1.6]">
        {immersive ? (
          <div className="pointer-events-auto opacity-60 transition-opacity hover:opacity-100">
            <button data-glass-host="" data-cabin-glass="bar" className="noel-clean noel-exit"
              onClick={() => setImmersive(false)}>
              <CabinGlass/><Eye size={17}/>退出纯净
            </button>
          </div>
        ) : mode === 'invite' ? (
          <GlassButton data-testid="join-tree" size="lg" material="tinted" className="pointer-events-auto bg-[#efd19a] !text-[#2b1d12]"
            onClick={() => openMemory()}>
            我也挂一份
          </GlassButton>
        ) : mode === 'joined' ? (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
            <button data-glass-host="" data-cabin-glass="bar" className="noel-clean noel-exit"
              data-testid="save-own-tree" onClick={saveOwnTree}>
              <CabinGlass/>另存为我的树
            </button>
            <GlassButton size="md" material="tinted" className="min-h-11 bg-[#efd19a] !text-[#2b1d12] max-sm:!px-3"
              data-testid="return-tree" onClick={() => handleOpenShare()}>
              发回合成版
            </GlassButton>
          </div>
        ) : (
          <nav data-glass-host="" data-cabin-glass="bar" className="noel-dock pointer-events-auto" aria-label="圣诞树主控制栏">
            <CabinGlass/>
            <button data-testid="tree-style" aria-haspopup="dialog"
              onClick={() => {setAtmosphereOpen(false); setToolsOpen(true);}}>
              <Sparkles/>风格
            </button>
            <button data-testid="open-frost-btn" aria-label="霜窗手绘"
              {...editorButton(()=>{
                setAtmosphereOpen(false);
                if (hasFrost && (canReplyFrost || sealedCoDrawn || isCoDrawn)) setShowSharedFrost(true);
                else handleStartFrostDraw(false);
              })}><Snowflake/>霜窗</button>
            <button data-testid="add-memory" onClick={() => openMemory()}><Images/>挂回忆</button>
            <button data-testid="capture-photo" onClick={savePhoto} aria-label="保存当前画面"><Camera/>拍照</button>
            <button className="noel-send" onClick={() => handleOpenShare()} aria-label="分享圣诞树，送给朋友">
              <Share2/>分享
            </button>
          </nav>
        )}
      </footer>

      {toolsOpen && !locked && (
        <GlassDialog open onOpenChange={open => setToolsOpen(open)}>
          <GlassDialogContent className="cabin-modal-surface tree-tools text-[#f6eedf]">
            <GlassDialogTitle className="font-serif-luxury">圣诞树风格</GlassDialogTitle>
            <div className="luxury-scroll min-h-0 overflow-y-auto">
              <GlassTabs aria-label="切换圣诞夜景氛围" size="lg" className="night-light"
                highlightClassName="bg-[#ffd58c]/20 shadow-[inset_0_0_0_1px_#ffe0a65c]" value={state.scene} onValueChange={handleSceneChange}
                options={[{value:'aurora',label:'极光'}, {value:'fireworks',label:'烟花'}, {value:'candlelight',label:'烛光'}]}/>
              <p className="tree-tools-section-label">一键换装</p>
              <div className="tree-presets">
                {treeStylePresets.map((preset,index) => (
                  <button key={preset.id}
                    style={{backgroundImage: "linear-gradient(0deg, #08090dce, #08090d51 48%, transparent 85%),url(" + asset('conservatory/'+['tromso','forest','manhattan','ruka'][index]+'.webp') + ")"}} aria-label={preset.name} onClick={() => selectStyle(preset)}
                    aria-pressed={style?.room === preset.style.room && style?.finish === preset.style.finish &&
                      style?.topper === preset.style.topper && style?.bulbs === preset.style.bulbs &&
                      state.design.room === preset.room &&
                      state.scene === preset.scene && state.treeTheme === preset.treeTheme}>
                    <strong>{preset.name}</strong><small>{preset.detail}</small>
                  </button>
                ))}
              </div>
              <p className="tree-tools-section-label">搭配细节</p>
              {finishes.map(({ key, title, values }) => (
                <div key={key} className="tree-finish" role="group" aria-label={title}>
                  <span>{title}</span>
                  {values.map(([value, label]) => (
                    <button key={value} aria-pressed={(style?.[key] ?? values[0][0]) === value}
                      onClick={() => applyFinish({ ...style, [key]: value })}>{label}</button>
                  ))}
                </div>
              ))}
              <div className="tree-more">
                <button data-testid="toggle-galaxy-btn" onClick={() => { setToolsOpen(false); handleToggleTreeMode(); }}><Sparkles/>
                  {treeMode === 'tree' ? '星河' : '聚树'}
                </button>
                <button onClick={() => { setToolsOpen(false); navigate('hearth'); }}><Flame/>看壁炉</button>
                <button onClick={() => { setToolsOpen(false); setAddGiftOpen(true); }}><Gift/>送礼</button>
                <button data-testid="open-atmosphere-btn" onClick={() => { setToolsOpen(false); setAtmosphereOpen(true); }}><SlidersHorizontal/>灯光</button>
                <button data-testid="open-customize-btn" onClick={() => { setToolsOpen(false); setCustomizeOpen(true); }}><Settings2/>定制</button>
                <button onClick={openMusic} aria-haspopup="dialog"><Music/>音乐</button>
              </div>
            </div>
            <GlassDialogClose>收起</GlassDialogClose>
          </GlassDialogContent>
        </GlassDialog>
      )}

      {musicOpen && (
        <GlassDialog open onOpenChange={setMusicOpen}>
          <GlassDialogContent className="cabin-modal-surface noel-music">
            <GlassDialogTitle className="font-serif-luxury">圣诞唱片</GlassDialogTitle>
            <div className="record-player" data-playing={audioOn}>
              <span className="record" aria-hidden="true" />
              <div><strong>{tracks[track].title}</strong><p>{tracks[track].artist}</p></div>
              <button aria-label={audioOn?'暂停音乐':'播放音乐'} onClick={handleToggleAudio}>
                {audioOn ? <Pause/> : <Play/>}
              </button>
            </div>
            <div className="carols" role="group" aria-label="选择曲目">
              {tracks.map(({title, artist},index) => (
                <button key={index} ref={index === track ? currentSongButton : undefined}
                  aria-pressed={index===track} onClick={()=>playMusic(index,track===index)}>
                  {index===track && audioOn ? <Pause size={17}/> : <Play size={17}/>}
                  <span className="track-title" title={title}>{title}<small title={artist}>{artist}</small></span>
                  {index===track && <span>{audioOn?'播放中':'已选'}</span>}
                </button>
              ))}
            </div>
            {!locked && <div className="house-song">
              <input hidden ref={songInput} type="file" aria-label="上传音乐" accept="audio/*,.m4a,.flac" onChange={event => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void importSong(file);
              }}/>
              <button disabled={readingSong} onClick={() => songInput.current?.click()}>
                <Music size={17}/>{readingSong ? '正在读取…' : upload ? '换一首歌' : '上传音乐'}
              </button>
              {upload && <button aria-label="移除上传的音乐" disabled={readingSong} onClick={removeSong}><Trash2 size={17}/></button>}
              <p>{track === customIndex ? '保存互动网页时，这首歌会一起送出。' : '可选一首 24 MB 以内的歌，随互动网页送出。'}</p>
            </div>}
            <GlassDialogClose>收起</GlassDialogClose>
          </GlassDialogContent>
        </GlassDialog>
      )}

      <Suspense fallback={null}>
        {memoryOpen && (
          <MemoryModal
            item={memoryOpen.item}
            readOnly={readOnlyMemory}
            guest={mode === 'invite'}
            onSave={saveMemory}
            onMove={moveMemory}
            onRemove={() => {
              if (!locked && !readOnlyMemory && memoryOpen.item) {
                updateMemories(memories.filter(m => m.id !== memoryOpen.item?.id));
              }
            }}
            onClose={() => setMemoryOpen(null)}
          />
        )}
        {atmosphereOpen && !immersive && (
          <AtmospherePopover
            audioOn={audioOn}
            snowIntensity={snowIntensity}
            lightingIntensity={lightingIntensity}
            treeTheme={state.treeTheme}
            photoLayout={state.photoLayout}
            onToggleAudio={handleToggleAudio}
            onSnowChange={handleSnowChange}
            onLightingChange={handleLightingChange}
            onTreeThemeChange={handleTreeThemeChange}
            onPhotoLayoutChange={handlePhotoLayoutChange}
            onReset={handleResetAtmosphere}
            onClose={() => setAtmosphereOpen(false)}
            onFocusCamera={navigate}
          />
        )}

        {activePolaroidSlot !== null && (
          <PolaroidModal
            polaroids={state.polaroids}
            slot={activePolaroidSlot}
            photoLayout={state.photoLayout}
            onTogglePhotoLayout={()=>{
              const slot=activePolaroidSlot;
              const mounted=!(state.polaroids[slot].mounted ?? state.photoLayout==='tree');
              handleUpdatePolaroidSlot(slot,{mounted,hidden:undefined});
              navigate(mounted?'full':'polaroid');
            }}
            onSelectSlot={setActivePolaroidSlot}
            onUpdateSlot={handleUpdatePolaroidSlot}
            onClearSlot={handleClearPolaroidSlot}
            onArrange={()=>{
              const p=state.polaroids[activePolaroidSlot];
              startArranging((p.mounted??state.photoLayout==='tree')?'full':'polaroid',{type:'photo',slot:p.slot});
            }}
            onClose={() => setActivePolaroidSlot(null)}
          />
        )}

        {addGiftOpen && (
          <AddGiftModal
            gifts={state.gifts}
            onAdd={handleAddGift}
            onClose={() => setAddGiftOpen(false)}
          />
        )}

        {activeGift && (
          <Gift3DModal
            gift={activeGift}
            onMarkOpened={handleMarkGiftOpened}
            onRemoveGift={locked ? undefined : handleRemoveGift}
            onClose={() => setActiveGiftId(null)}
          />
        )}

        {shareOpen && (
          <ShareModal
            state={shareState}
            relay={relay}
            defaultInvite={shareOpen.invite}
            lightingIntensity={lightingIntensity}
            snowIntensity={snowIntensity}
            snapshotDataUrl={shareSnapshot}
            onUpdateMeta={handleUpdateMeta}
            onOpenCustomize={() => { if (!locked) setCustomizeOpen(true); }}
            onClose={() => setShareOpen(null)}
          />
        )}

        {customizeOpen && (
          <CustomizeModal
            state={state}
            onArrange={()=>startArranging('full')}
            lightingIntensity={lightingIntensity}
            snowIntensity={snowIntensity}
            onUpdateMeta={handleUpdateMeta}
            onChangeScene={handleSceneChange}
            onChangeTreeTheme={handleTreeThemeChange}
            onChangePhotoLayout={handlePhotoLayoutChange}
            onLightingChange={handleLightingChange}
            onSnowChange={handleSnowChange}
            onOpenPolaroidSlot={(slot) => {
              setCustomizeOpen(false);
              setActivePolaroidSlot(slot);
            }}
            onUpdatePolaroidSlot={handleUpdatePolaroidSlot}
            onClearPolaroidSlot={handleClearPolaroidSlot}
            onOpenAddGift={() => {
              setCustomizeOpen(false);
              setAddGiftOpen(true);
            }}
            onRemoveGift={handleRemoveGift}
            onClearDefaultGifts={handleClearDefaultGifts}
            onUpdateSecret={handleUpdateSecret}
            onShare={()=>{setCustomizeOpen(false);handleOpenShare()}}
            onClose={() => setCustomizeOpen(false)}
          />
        )}

        {hearthOpen && locked && (
          <GlassDialog open onOpenChange={open => setHearthOpen(open)}>
            <GlassDialogContent className="cabin-modal-surface text-[#f6eedf]">
              <GlassDialogTitle className="font-serif-luxury">壁炉密信</GlassDialogTitle>
              <p className="max-h-[52dvh] overflow-y-auto whitespace-pre-wrap break-all">{state.secretLetter}</p>
              <p className="text-right break-all">{state.secretFrom}</p>
              <GlassDialogClose>收起</GlassDialogClose>
            </GlassDialogContent>
          </GlassDialog>
        )}
        {hearthOpen && !locked && (
          <HearthLetterModal
            state={state}
            onShare={()=>{setHearthOpen(false);handleOpenShare()}}
            onUpdateSecret={handleUpdateSecret}
            onClose={() => setHearthOpen(false)}
          />
        )}

        {toasterMounted && <ToasterHost />}
      </Suspense>
    </div>
  );
}
