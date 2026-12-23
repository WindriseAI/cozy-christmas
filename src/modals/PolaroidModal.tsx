import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FlipHorizontal2, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { asset } from '@/lib/cabinAssets';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle
} from '@/components/liquid-glass/glass-dialog';
import { toast } from '@/components/liquid-glass/glass-toast';
import { polaroidizeImageFile, saveLocalPolaroidPhoto, type PhotoLayoutMode, type PolaroidMemory } from '@/state/cabinState';
import {
  bakeHatsOntoPolaroid,
  createHatId,
  detectSuggestedHats,
  getSantaHatPreviewUrl,
  SANTA_HAT_STYLES,
  type SantaHatPlacement,
  type SantaHatStyle
} from '@/lib/santaHat';

// Session-level non-destructive cache: keeps clean unbaked photo + hat placements per slot
// so reopening a saved Polaroid lets you readjust or remove hats without re-uploading.
const sessionRawPhotoBySlot = new Map<number, string>();
const sessionHatsBySlot = new Map<number, SantaHatPlacement[]>();
const sessionPrint = new Map<number,string>();

interface PolaroidModalProps {
  polaroids: PolaroidMemory[];
  slot: number;
  photoLayout?: PhotoLayoutMode;
  onTogglePhotoLayout?: () => void;
  onSelectSlot: (slot: number) => void;
  onUpdateSlot: (slot: number, patch: Partial<PolaroidMemory>) => void;
  onClearSlot?: (slot: number) => void;
  onArrange: () => void;
  onClose: () => void;
}

export default function PolaroidModal({
  polaroids,
  slot,
  photoLayout = 'gallery',
  onTogglePhotoLayout,
  onSelectSlot,
  onUpdateSlot,
  onClearSlot,
  onArrange,
  onClose
}: PolaroidModalProps) {
  const current = polaroids.find((p) => p.slot === slot) || polaroids[0];
  const [title, setTitle] = useState(current.title);
  const [note, setNote] = useState(current.note);
  const [date, setDate] = useState(current.date);
  const [busy, setBusy] = useState(false);

  const [basePhotoUrl, setBasePhotoUrl] = useState<string>(
    () => sessionRawPhotoBySlot.get(current.slot) || current.imageDataUrl || ''
  );
  const [hats, setHats] = useState<SantaHatPlacement[]>(
    () => (sessionHatsBySlot.get(current.slot) || []).map((h) => ({ ...h }))
  );
  const [selectedHatId, setSelectedHatId] = useState<string | null>(
    () => sessionHatsBySlot.get(current.slot)?.[0]?.id || null
  );
  const [hatStyle, setHatStyle] = useState<SantaHatStyle>('classic');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoFrameRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const hatPreviewUrls = useMemo(
    () => ({
      classic: getSantaHatPreviewUrl('classic'),
      champagne: getSantaHatPreviewUrl('champagne'),
      antler: getSantaHatPreviewUrl('antler')
    }),
    []
  );

  useEffect(() => {
    setTitle(current.title);
    setNote(current.note);
    setDate(current.date);
    if(sessionPrint.get(current.slot)!==current.imageDataUrl){
      sessionRawPhotoBySlot.delete(current.slot);
      sessionHatsBySlot.delete(current.slot);
    }
    if (!current.imageDataUrl) {
      sessionRawPhotoBySlot.delete(current.slot);
      sessionHatsBySlot.delete(current.slot);
      setBasePhotoUrl('');
      setHats([]);
      setSelectedHatId(null);
      return;
    }
    const cachedRaw = sessionRawPhotoBySlot.get(current.slot);
    const cachedHats = sessionHatsBySlot.get(current.slot);
    setBasePhotoUrl(cachedRaw || current.imageDataUrl);
    if (cachedHats && cachedHats.length > 0) {
      setHats(cachedHats.map((h) => ({ ...h })));
      setSelectedHatId(cachedHats[0].id);
    } else {
      setHats([]);
      setSelectedHatId(null);
    }
  }, [current.slot, current.title, current.note, current.date, current.imageDataUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') onSelectSlot((slot + 5) % 6);
      else if (e.key === 'ArrowRight') onSelectSlot((slot + 1) % 6);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slot, onSelectSlot]);

  const selectedHat = hats.find((h) => h.id === selectedHatId) || null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const { dataUrl, bytes } = await polaroidizeImageFile(file, title, date);
      const saved = saveLocalPolaroidPhoto(slot, dataUrl);
      sessionPrint.set(slot,dataUrl);
      sessionRawPhotoBySlot.set(slot, dataUrl);
      sessionHatsBySlot.delete(slot);
      setBasePhotoUrl(dataUrl);
      setHats([]);
      setSelectedHatId(null);
      onUpdateSlot(slot, {
        title: title.trim() || current.title,
        note: note.trim() || current.note,
        date: date.trim() || current.date,
        hidden:undefined,
        imageDataUrl: dataUrl
      });
      const kb = Math.round(bytes / 1024);
      toast.success(saved ? `已冲印高清拍立得（${kb} KB），可点「戴圣诞帽」装饰人物` : `已冲印高清拍立得（${kb} KB，临时内存态）`);
    } catch {
      toast.error('照片读取失败，请换一张清晰图片重试');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAutoAddHat = async () => {
    if (!basePhotoUrl) {
      toast.error('请先上传一张照片，再给人物戴圣诞帽');
      return;
    }
    if (!sessionRawPhotoBySlot.has(slot)) {
      sessionRawPhotoBySlot.set(slot, basePhotoUrl);
    }
    if (hats.length === 0 && imgRef.current && imgRef.current.complete) {
      const detected = await detectSuggestedHats(imgRef.current, hatStyle);
      setHats(detected);
      setSelectedHatId(detected[0]?.id || null);
      toast.success(detected.length > 1 ? `已为 ${detected.length} 位人物戴上圣诞帽，可直接拖动微调` : '已自动戴上圣诞帽，可直接拖动位置或调大小');
      return;
    }
    const offset = ((hats.length % 3) - 1) * 0.16;
    const nextHat: SantaHatPlacement = {
      id: createHatId(),
      x: Math.max(0.18, Math.min(0.82, 0.5 + offset)),
      y: 0.24 + (hats.length % 2) * 0.05,
      scale: 0.36,
      rotation: hats.length % 2 === 0 ? -8 : 8,
      flipX: hats.length % 2 === 1,
      style: hatStyle
    };
    setHats((prev) => [...prev, nextHat]);
    setSelectedHatId(nextHat.id);
    toast.success('已新增一顶圣诞帽，拖动即可对齐人物头顶');
  };

  const updateSelectedHat = (patch: Partial<SantaHatPlacement>) => {
    if (!selectedHatId) return;
    setHats((prev) => prev.map((h) => (h.id === selectedHatId ? { ...h, ...patch } : h)));
  };

  const removeSelectedHat = () => {
    if (!selectedHatId) return;
    setHats((prev) => {
      const next = prev.filter((h) => h.id !== selectedHatId);
      setSelectedHatId(next[next.length - 1]?.id || null);
      return next;
    });
  };

  const onHatPointerDown = (e: React.PointerEvent, hat: SantaHatPlacement) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedHatId(hat.id);
    setHatStyle(hat.style);
    dragStateRef.current = {
      id: hat.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: hat.x,
      origY: hat.y
    };
  };

  const onHatPointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const frame = photoFrameRef.current;
    if (!drag || !frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    const nx = Math.max(0.04, Math.min(0.96, drag.origX + dx));
    const ny = Math.max(0.04, Math.min(0.94, drag.origY + dy));
    setHats((prev) => prev.map((h) => (h.id === drag.id ? { ...h, x: nx, y: ny } : h)));
  };

  const onHatPointerUp = () => {
    dragStateRef.current = null;
  };

  const handleDownloadPolaroid = async () => {
    const sourceUrl = basePhotoUrl || current.imageDataUrl;
    if (!sourceUrl) return;
    setBusy(true);
    try {
      let downloadUrl = sourceUrl;
      if (hats.length > 0) {
        const baked = await bakeHatsOntoPolaroid(sourceUrl, hats);
        downloadUrl = baked.dataUrl;
      }
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `拍立得-${slot + 1}-${title.trim() || '冬日记忆'}.webp`;
      a.click();
      toast.success('高清拍立得已下载');
    } catch {
      toast.error('拍立得下载失败，请重试');
    } finally {
      setBusy(false);
    }
  };

  const handleClearCurrent = () => {
    sessionRawPhotoBySlot.delete(slot);
    sessionHatsBySlot.delete(slot);
    setBasePhotoUrl('');
    setHats([]);
    setSelectedHatId(null);
    onClearSlot?.(slot);
  };

  const handleSave = async (arrange=false) => {
    let finalUrl = basePhotoUrl || current.imageDataUrl;
    if (basePhotoUrl) {
      sessionRawPhotoBySlot.set(slot, basePhotoUrl);
      sessionHatsBySlot.set(slot, hats.map((h) => ({ ...h })));
      if (hats.length > 0) {
        setBusy(true);
        try {
          const baked = await bakeHatsOntoPolaroid(basePhotoUrl, hats);
          finalUrl = baked.dataUrl;
          saveLocalPolaroidPhoto(slot, finalUrl);
          toast.success(`圣诞帽已无损冲印进拍立得（${Math.round(baked.bytes / 1024)} KB）`);
        } catch {
          toast.error('圣诞帽合成失败，已保留原图');
        } finally {
          setBusy(false);
        }
      } else {
        saveLocalPolaroidPhoto(slot, basePhotoUrl);
      }
    }
    if(finalUrl)sessionPrint.set(slot,finalUrl);
    onUpdateSlot(slot, {
      title: title.trim() || current.title,
      note: note.trim() || current.note,
      date: date.trim() || current.date,
      ...(finalUrl ? { imageDataUrl: finalUrl } : {})
    });
    if(arrange)onArrange();else onClose();
  };

  const activePhotoUrl = basePhotoUrl || current.imageDataUrl;

  return (
    <GlassDialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <GlassDialogContent className="cabin-modal-surface overflow-x-hidden w-[min(94vw,460px)] text-[#f6eedf]" tint={0.78} blur={14}>
        <div className="flex items-center justify-between gap-2">
          <GlassDialogTitle className="font-serif-luxury tracking-wider text-[#f8eedc]">
            拍立得照片墙 · {slot + 1} / 6
          </GlassDialogTitle>
          <div className="flex items-center gap-1">
            {onTogglePhotoLayout && (
              <button
                type="button"
                data-testid="polaroid-hang-toggle-btn"
                onClick={onTogglePhotoLayout}
                className="mr-1 cursor-pointer rounded-full border border-[#e6c280]/40 bg-[#e6c280]/15 px-2.5 py-1 text-[11px] text-[#f6e3ba] hover:border-[#e6c280]"
              >
                {(current.mounted ?? photoLayout==='tree') ? '挂回墙上' : '挂这张上树'}
              </button>
            )}
            <button
              type="button"
              aria-label="上一张拍立得"
              onClick={() => onSelectSlot((slot + 5) % 6)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e6c280]/25 bg-black/25 text-[#f0dec0] hover:border-[#e6c280]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="下一张拍立得"
              onClick={() => onSelectSlot((slot + 1) % 6)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e6c280]/25 bg-black/25 text-[#f0dec0] hover:border-[#e6c280]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <GlassDialogDescription className="text-[#cfc0a8]">
          {current.hidden?'已收起，换照片后重新展示':(current.mounted ?? photoLayout==='tree')?'这张照片在树上':'这张照片在左墙上'} · 可换照片、写寄语或调整位置
        </GlassDialogDescription>

        <div className="mt-2.5 grid grid-cols-6 gap-1.5">
          {polaroids.map((p) => {
            const selected = p.slot === slot;
            return (
              <button
                key={p.slot}
                type="button"
                onClick={() => onSelectSlot(p.slot)}
                className={`relative flex h-11 cursor-pointer items-center justify-center overflow-hidden rounded-lg border text-[11px] transition-all ${
                  selected
                    ? 'border-[#e6c280] bg-[#e6c280]/20 text-[#fff3da] ring-1 ring-[#e6c280]'
                    : 'border-white/15 bg-black/25 text-[#c8b99f] hover:border-[#e6c280]/50'
                }`}
              >
                <img src={p.imageDataUrl || asset(`polaroids/polaroid_${p.slot+1}.webp`)} alt={p.title} className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>

        <div className="luxury-scroll mt-3 max-h-[58vh] space-y-3 overflow-y-auto pr-1">
          <div className="relative mx-auto w-[224px] select-none rounded-[4px] bg-[#f7f0e3] p-2 pb-3 shadow-2xl ring-1 ring-[#e6c280]/40">
            {activePhotoUrl ? (
              <div className="relative w-full">
                <img
                  ref={imgRef}
                  data-testid="polaroid-preview-img"
                  src={activePhotoUrl}
                  alt={title}
                  draggable={false}
                  className="block w-full rounded-[2px] object-contain"
                />
                <div
                  ref={photoFrameRef}
                  data-testid="santa-hat-stage"
                  className="absolute overflow-hidden"
                  style={{
                    left: '5.55%',
                    top: '4.55%',
                    width: '88.89%',
                    height: '75.76%'
                  }}
                >
                  {hats.map((hat) => {
                    const isSelected = hat.id === selectedHatId;
                    return (
                      <div
                        key={hat.id}
                        data-testid="santa-hat-item"
                        onPointerDown={(e) => onHatPointerDown(e, hat)}
                        onPointerMove={onHatPointerMove}
                        onPointerUp={onHatPointerUp}
                        onPointerCancel={onHatPointerUp}
                        className={`absolute touch-none cursor-grab active:cursor-grabbing ${
                          isSelected ? 'drop-shadow-[0_0_8px_rgba(230,194,128,0.88)]' : ''
                        }`}
                        style={{
                          left: `${hat.x * 100}%`,
                          top: `${hat.y * 100}%`,
                          width: `${hat.scale * 100 * (240 / 190)}%`,
                          transform: `translate(-50%, -60.8%) rotate(${hat.rotation}deg) scaleX(${hat.flipX ? -1 : 1})`
                        }}
                      >
                        <img
                          src={hatPreviewUrls[hat.style]}
                          alt="圣诞帽"
                          draggable={false}
                          className="pointer-events-none block w-full select-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <button type="button" className="block w-full cursor-pointer" onClick={()=>fileInputRef.current?.click()} aria-label="替换这张照片">
                <img src={asset(`polaroids/polaroid_${slot+1}.webp`)} alt={title} className="aspect-square w-full object-cover" />
              </button>
            )}
            {!activePhotoUrl && (
              <div className="mt-2 text-center font-serif-luxury text-sm text-[#3b2e26]">
                {title || '冬日限定记忆'}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <input
              ref={fileInputRef}
              data-testid="photo-upload-input"
              type="file"
              accept="image/*"
              onChange={handleUpload}
              className="hidden"
            />
            <GlassButton
              material="tinted"
              size="sm"
              className="bg-[#c99b52] !text-[#171110]"
              icon={<Upload className="h-3.5 w-3.5" />}
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              {busy ? '正在冲印…' : '换照片'}
            </GlassButton>
            <GlassButton
              data-testid="add-santa-hat-btn"
              material="tinted"
              size="sm"
              className="bg-[#a8262b] !text-[#fff6ea]"
              icon={hats.length > 0 ? <Plus className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
              onClick={handleAutoAddHat}
              disabled={busy || !activePhotoUrl}
            >
              {hats.length > 0 ? '再加一顶帽' : '戴圣诞帽'}
            </GlassButton>
            {activePhotoUrl && (
              <GlassButton
                data-testid="download-polaroid-btn"
                material="tinted"
                size="sm"
                className="bg-[#1b1412]/80 !text-[#f7efe0]"
                icon={<Download className="h-3.5 w-3.5 text-[#e6c280]" />}
                onClick={handleDownloadPolaroid}
                disabled={busy}
              >
                下载
              </GlassButton>
            )}
          </div>

          {selectedHat && (
            <div
              data-testid="santa-hat-controls"
              className="space-y-2 rounded-xl border border-[#e6c280]/25 bg-black/35 p-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex flex-wrap gap-1">
                  {SANTA_HAT_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setHatStyle(st.id);
                        updateSelectedHat({ style: st.id });
                      }}
                      className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] transition-colors ${
                        selectedHat.style === st.id
                          ? 'bg-[#e6c280] text-[#1a1210] font-medium'
                          : 'bg-white/10 text-[#dfd2be] hover:bg-white/20'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="镜像翻转圣诞帽"
                    onClick={() => updateSelectedHat({ flipX: !selectedHat.flipX })}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/10 text-[#f2e5cf] hover:bg-white/20"
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="删除当前圣诞帽"
                    onClick={removeSelectedHat}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-red-500/20 text-red-200 hover:bg-red-500/35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block text-[11px] text-[#cfc0a8]">
                  大小 ({Math.round(selectedHat.scale * 100)}%)
                  <input
                    type="range"
                    min={0.16}
                    max={0.75}
                    step={0.01}
                    value={selectedHat.scale}
                    onChange={(e) => updateSelectedHat({ scale: Number(e.target.value) })}
                    className="mt-1 w-full accent-[#e6c280]"
                  />
                </label>
                <label className="block text-[11px] text-[#cfc0a8]">
                  倾角 ({selectedHat.rotation}°)
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={1}
                    value={selectedHat.rotation}
                    onChange={(e) => updateSelectedHat({ rotation: Number(e.target.value) })}
                    className="mt-1 w-full accent-[#e6c280]"
                  />
                </label>
              </div>
              <p className="text-[10px] text-[#b4a38a]">提示：直接在照片上拖动帽子对齐头顶，多人合照可点「再加一顶帽」。</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block text-xs text-[#cfc0a8]">
              手写标题
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={16}
                className="mt-1 w-full rounded-xl border border-[#e6c280]/25 bg-black/35 px-3 py-2 text-xs text-[#f7efe0] outline-none focus:border-[#e6c280]"
              />
            </label>
            <label className="block text-xs text-[#cfc0a8]">
              日期印章
              <input
                value={date}
                onChange={(e) => setDate(e.target.value)}
                maxLength={12}
                className="mt-1 w-full rounded-xl border border-[#e6c280]/25 bg-black/35 px-3 py-2 text-xs text-[#f7efe0] outline-none focus:border-[#e6c280]"
              />
            </label>
          </div>

          <label className="block text-xs text-[#cfc0a8]">
            背面寄语
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={100}
              className="mt-1 w-full resize-none rounded-xl border border-[#e6c280]/25 bg-black/35 px-3 py-2 text-xs text-[#f7efe0] outline-none focus:border-[#e6c280]"
            />
          </label>
        </div>

        <GlassDialogFooter>
          {activePhotoUrl && onClearSlot && (
            <button
              type="button"
              onClick={handleClearCurrent}
              className="mr-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-300/25 bg-red-500/15 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>清空此格</span>
            </button>
          )}
          <button disabled={busy} className="cursor-pointer rounded-full border border-white/25 px-3 py-2 text-xs" onClick={()=>handleSave(true)}>调整位置</button>
          <GlassButton
            data-testid="polaroid-save-btn"
            material="tinted"
            size="sm"
            className="bg-[#e6c280] !text-[#171110]"
            onClick={()=>handleSave()}
            disabled={busy}
          >
            {busy ? '合成中…' : '保存'}
          </GlassButton>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
