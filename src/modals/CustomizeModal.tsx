import { useRef, useState } from 'react';
import { Camera, Download, Flame, Gift, Link2, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { asset } from '@/lib/cabinAssets';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle
} from '@/components/liquid-glass/glass-dialog';
import { toast } from '@/components/liquid-glass/glass-toast';
import '@/styles/personalize.css';
import {
  buildCabinConfigJs,
  branchLabels,
  isGiftLocked,
  polaroidizeImageFile,
  saveLocalMeta,
  saveLocalPolaroidPhoto,
  type CabinState,
  type PhotoLayoutMode,
  type PolaroidMemory,
  type SceneId,
  type TreeThemeId
} from '@/state/cabinState';

type CustomizeTab = 'basic' | 'photos' | 'gifts' | 'secret';

interface CustomizeModalProps {
  state: CabinState;
  lightingIntensity: number;
  snowIntensity: number;
  onUpdateMeta: (hostName: string, greeting: string) => void;
  onChangeScene: (scene: SceneId) => void;
  onChangeTreeTheme: (theme: TreeThemeId) => void;
  onChangePhotoLayout: (layout: PhotoLayoutMode) => void;
  onLightingChange: (v: number) => void;
  onSnowChange: (v: number) => void;
  onOpenPolaroidSlot: (slot: number) => void;
  onArrange: () => void;
  onUpdatePolaroidSlot: (slot: number, patch: Partial<PolaroidMemory>) => void;
  onClearPolaroidSlot: (slot: number) => void;
  onOpenAddGift: () => void;
  onRemoveGift: (id: string) => void;
  onClearDefaultGifts: () => void;
  onUpdateSecret: (from: string, letter: string) => void;
  onShare: () => void;
  onClose: () => void;
}

export default function CustomizeModal({
  state,
  lightingIntensity,
  snowIntensity,
  onUpdateMeta,
  onChangeScene,
  onChangeTreeTheme,
  onChangePhotoLayout,
  onLightingChange,
  onSnowChange,
  onOpenPolaroidSlot,
  onArrange,
  onUpdatePolaroidSlot,
  onClearPolaroidSlot,
  onOpenAddGift,
  onRemoveGift,
  onClearDefaultGifts,
  onUpdateSecret,
  onShare,
  onClose
}: CustomizeModalProps) {
  const [tab, setTab] = useState<CustomizeTab>('basic');
  const [batchBusy, setBatchBusy] = useState(false);
  const batchInputRef = useRef<HTMLInputElement | null>(null);

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    if (files.length === 0) return;
    setBatchBusy(true);
    let okCount = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        const slotMem = state.polaroids[i];
        const { dataUrl } = await polaroidizeImageFile(files[i], slotMem?.title || `记忆 #${i + 1}`, slotMem?.date || '12 · 25');
        saveLocalPolaroidPhoto(i, dataUrl);
        onUpdatePolaroidSlot(i, { imageDataUrl: dataUrl, hidden:undefined });
        okCount++;
      }
      toast.success(`已批量冲印并挂上 ${okCount} 张专属拍立得 ✦`);
    } catch {
      toast.error('部分图片读取失败，请检查图片格式');
    } finally {
      setBatchBusy(false);
      if (batchInputRef.current) batchInputRef.current.value = '';
    }
  };

  const handleExportConfig = () => {
    const content = buildCabinConfigJs(state, lightingIntensity, snowIntensity);
    const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'config.js';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast.success('已导出完整 config.js（含照片、圣诞帽、礼物与密信）');
  };

  const uploadedCount = state.polaroids.filter((p) => Boolean(p.imageDataUrl)).length;

  return (
    <GlassDialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <GlassDialogContent className="cabin-modal-surface customize-modal overflow-x-hidden w-[min(95vw,520px)] text-[#f6eedf]" tint={0.82} blur={14}>
        <div className="flex shrink-0 items-center justify-between gap-2">
          <GlassDialogTitle className="customize-title flex items-center gap-2 font-serif-luxury text-[#f8eedc]">
            <Sparkles className="h-4 w-4 text-[#e6c280]" />
            <span>我的圣诞屋</span>
          </GlassDialogTitle>
          <button type="button" onClick={onArrange} className="customize-arrange cursor-pointer rounded-full border px-3">
            自由布置
          </button>
        </div>
        <GlassDialogDescription className="sr-only">编辑屋名、灯光、照片、礼物和密信。</GlassDialogDescription>
        <div className="flex shrink-0 justify-center">
          <GlassTabs
            aria-label="自定义分区"
            size="sm"
            className="customize-tabs"
            highlightClassName="bg-[#f6d8a6]/80"
            value={tab}
            onValueChange={setTab}
            options={[
              { value: 'basic', label: '基础灯光' },
              { value: 'photos', label: '照片墙' },
              { value: 'gifts', label: '树上礼物' },
              { value: 'secret', label: '密信导出' }
            ]}
          />
        </div>

        <div className="luxury-scroll customize-scroll space-y-3.5 overflow-y-auto pr-1">
          {tab === 'basic' && (
            <div className="space-y-3.5">
              <label className="block text-xs text-[#dfd0b8]">
                圣诞屋名
                <input
                  data-testid="custom-hostname-input"
                  value={state.hostName}
                  onChange={(e) => {
                    const v = e.target.value.slice(0, 16);
                    onUpdateMeta(v, state.greeting);
                    saveLocalMeta(v, state.greeting);
                  }}
                  maxLength={16}
                  className="mt-1 w-full rounded-xl border border-[#e6c280]/30 bg-black/40 px-3 py-2 text-xs text-[#f8efe0] outline-none focus:border-[#e6c280]"
                />
              </label>

              <label className="block text-xs text-[#dfd0b8]">
                门口寄语
                <textarea
                  data-testid="custom-greeting-input"
                  value={state.greeting}
                  onChange={(e) => {
                    const v = e.target.value.slice(0, 80);
                    onUpdateMeta(state.hostName, v);
                    saveLocalMeta(state.hostName, v);
                  }}
                  rows={2}
                  maxLength={80}
                  className="mt-1 w-full resize-none rounded-xl border border-[#e6c280]/30 bg-black/40 px-3 py-2 text-xs text-[#f8efe0] outline-none focus:border-[#e6c280]"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6c280]/20 bg-black/25 px-3 py-2.5">
                <span className="text-xs text-[#dfd0b8]">窗外的夜色</span>
                <GlassTabs
                  aria-label="选择默认夜景"
                  size="sm"
                  value={state.scene}
                  onValueChange={onChangeScene}
                  options={[
                    { value: 'aurora', label: '极光' },
                    { value: 'fireworks', label: '烟花' },
                    { value: 'candlelight', label: '烛光' }
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-[#e6c280]">圣诞树配色</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {([
                    { id: 'emerald', label: '翡翠星光' },
                    { id: 'champagne', label: '香槟流金' },
                    { id: 'frost', label: '冰晶雪国' },
                    { id: 'rose', label: '玫瑰星云' }
                  ] as const).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`custom-theme-${t.id}`}
                      aria-pressed={state.treeTheme === t.id}
                      onClick={() => onChangeTreeTheme(t.id)}
                      className={`cursor-pointer rounded-xl border px-2 py-1.5 text-[11px] transition-all ${
                        state.treeTheme === t.id
                          ? 'border-[#e6c280] bg-[#e6c280]/22 text-[#fff5df]'
                          : 'border-white/15 bg-black/25 text-[#cfc0a8] hover:border-[#e6c280]/50'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="customize-sliders space-y-3 rounded-xl border p-3">
                <RangeSlider
                  value={lightingIntensity}
                  onChange={onLightingChange}
                  min={20}
                  max={160}
                  step={5}
                  label="灯光亮度"
                  theme="dark"
                  color="#d8b16a"
                  size="sm"
                  showValue
                />
                <RangeSlider
                  value={snowIntensity}
                  onChange={onSnowChange}
                  min={0}
                  max={150}
                  step={5}
                  label="飘雪密度"
                  theme="dark"
                  color="#d8b16a"
                  size="sm"
                  showValue
                />
              </div>
            </div>
          )}

          {tab === 'photos' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#cfc0a8]">
                  已上传 <span className="font-semibold text-[#f3d9a4]">{uploadedCount} / 6</span> 张拍立得
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="custom-photo-layout-toggle"
                    onClick={() => onChangePhotoLayout(state.photoLayout === 'gallery' ? 'tree' : 'gallery')}
                    className="cursor-pointer rounded-full border border-[#e6c280]/40 bg-black/30 px-2.5 py-1 text-[11px] text-[#f3d9a4] hover:border-[#e6c280]"
                  >
                    {state.photoLayout === 'tree' ? '全部挂回墙' : '全部挂上树'}
                  </button>
                  <button
                    type="button"
                    disabled={batchBusy}
                    data-testid="batch-upload-photos-btn"
                    onClick={() => batchInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#e6c280] px-2.5 py-1 text-[11px] font-medium text-[#181110] hover:brightness-105 disabled:opacity-50"
                  >
                    <Upload className="h-3 w-3" />
                    <span>{batchBusy ? '冲印中…' : '批量上传'}</span>
                  </button>
                  <input
                    ref={batchInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={handleBatchUpload}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {state.polaroids.map((p) => (
                  <div
                    key={p.slot}
                    className="group relative flex flex-col items-center rounded-xl border border-[#e6c280]/25 bg-black/30 p-2 text-center"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPolaroidSlot(p.slot);
                      }}
                      className="w-full cursor-pointer"
                    >
                      <img src={p.imageDataUrl || asset(`polaroids/polaroid_${p.slot+1}.webp`)} alt={p.title} className="aspect-[108/132] w-full rounded-md object-cover shadow" />
                      <div className="mt-1.5 truncate text-[11px] text-[#f4e8d2]">{p.title}</div>
                    </button>
                    {p.imageDataUrl && (
                      <button
                        type="button"
                        aria-label="清空此格照片"
                        onClick={() => onClearPolaroidSlot(p.slot)}
                        className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/70 text-red-200 hover:bg-red-600/80"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'gifts' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#cfc0a8]">
                  共 <span className="font-semibold text-[#f3d9a4]">{state.gifts.length}</span> 份心意
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="clear-default-gifts-btn"
                    onClick={onClearDefaultGifts}
                    className="cursor-pointer rounded-full border border-red-400/30 bg-red-500/15 px-2.5 py-1 text-[11px] text-red-200 hover:bg-red-500/25"
                  >
                    清空示例
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAddGift();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#e6c280] px-2.5 py-1 text-[11px] font-medium text-[#181110] hover:brightness-105"
                  >
                    <Plus className="h-3 w-3" />
                    添加礼物
                  </button>
                </div>
              </div>

              {state.gifts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#e6c280]/25 bg-black/25 p-5 text-center text-xs text-[#cbb99b]">
                  树上还没有礼物，添加一份只属于你的祝福吧 ✦
                </div>
              ) : (
                <div className="space-y-2">
                  {state.gifts.map((g) => (
                    <div
                      key={g.id}
                      data-testid="custom-gift-row"
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#e6c280]/20 bg-black/30 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#f8eedc]">
                          <Gift className="h-3.5 w-3.5 shrink-0 text-[#e6c280]" />
                          <span className="truncate">{g.from}</span>
                          <span className="shrink-0 text-[10px] text-[#e6c280]">{g.at?'自由摆放':g.hook===undefined?'树下':branchLabels[g.hook]}</span>
                          {g.unlockAt && (
                            <span className="rounded bg-[#e6c280]/20 px-1.5 py-0.5 text-[10px] text-[#f3d9a4]">
                              时间锁
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[#cbbba2]">{isGiftLocked(g)?'到时揭晓':g.message}</p>
                      </div>
                      <button
                        type="button"
                        aria-label="删除这颗礼物"
                        onClick={() => onRemoveGift(g.id)}
                        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-red-500/15 text-red-200 hover:bg-red-500/35"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'secret' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#e6b36a]/25 bg-black/30 p-3 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#f5d599]">
                  <Flame className="h-3.5 w-3.5 text-[#e89f4e]" />
                  <span>壁炉密信</span>
                </div>
                <label className="block text-xs text-[#dfd0b8]">
                  密信署名
                  <input
                    data-testid="custom-secret-from"
                    value={state.secretFrom}
                    onChange={(e) => onUpdateSecret(e.target.value.slice(0, 16), state.secretLetter)}
                    maxLength={16}
                    className="mt-1 w-full rounded-xl border border-[#e6c280]/25 bg-black/40 px-3 py-1.5 text-xs text-[#f8efe0] outline-none focus:border-[#e6c280]"
                  />
                </label>
                <label className="block text-xs text-[#dfd0b8]">
                  真心话
                  <textarea
                    data-testid="custom-secret-letter"
                    value={state.secretLetter}
                    onChange={(e) => onUpdateSecret(state.secretFrom, e.target.value.slice(0, 120))}
                    rows={3}
                    maxLength={120}
                    className="mt-1 w-full resize-none rounded-xl border border-[#e6c280]/25 bg-black/40 px-3 py-2 text-xs text-[#f8efe0] outline-none focus:border-[#e6c280]"
                  />
                </label>
              </div>

              <p className="text-sm leading-relaxed text-[#dfd0b8]">
                密信会随圣诞屋一起送出。想和对方一起布置，请在分享时选「邀请一起装饰」。
              </p>

              <div className="customize-share-actions">
                <GlassButton
                  data-testid="export-config-btn"
                  material="tinted"
                  size="sm"
                  className="bg-[#c99b52] !text-[#171110]"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={handleExportConfig}
                >
                  导出配置
                </GlassButton>
                <GlassButton
                  material="tinted"
                  size="sm"
                  className="bg-[#1b1412]/80 !text-[#f7efe0]"
                  icon={<Link2 className="h-3.5 w-3.5 text-[#e6c280]" />}
                  onClick={onShare}
                >
                  分享圣诞屋
                </GlassButton>
              </div>
            </div>
          )}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>完成</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
