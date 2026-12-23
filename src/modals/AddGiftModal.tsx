import { lazy, Suspense, useState } from 'react';
import { GlassSlideToConfirm } from '@/components/liquid-glass/glass-slide-to-confirm';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle
} from '@/components/liquid-glass/glass-dialog';
import { toast } from '@/components/liquid-glass/glass-toast';
import { branchLabels, type GiftItem, type GiftKind, type GiftPalette } from '@/state/cabinState';

const DateReelLazy = lazy(() => import('@/components/DateReelLazy'));

const PALETTE_SWATCH: Record<GiftPalette, { label: string; bg: string; ring: string }> = {
  champagne: { label: '香槟金', bg: 'bg-[#e6c280]', ring: 'ring-[#f6e0b3]' },
  burgundy: { label: '勃艮第红', bg: 'bg-[#8d2438]', ring: 'ring-[#d96c7f]' },
  emerald: { label: '松林绿', bg: 'bg-[#1f5c4a]', ring: 'ring-[#68b59b]' },
  rose: { label: '玫瑰金', bg: 'bg-[#dca7a2]', ring: 'ring-[#f5d4d0]' }
};

type LockPreset = 'now' | 'eve' | 'xmas' | 'custom';

interface AddGiftModalProps {
  gifts: GiftItem[];
  onAdd: (item: GiftItem) => void;
  onClose: () => void;
}

export default function AddGiftModal({ gifts, onAdd, onClose }: AddGiftModalProps) {
  const existingCount=gifts.length;
  const occupied=new Set(gifts.map(g=>g.hook));
  const [hook,setHook]=useState(()=>branchLabels.findIndex((_,i)=>!occupied.has(i)));
  const [from, setFrom] = useState('');
  const [msg, setMsg] = useState('');
  const [kind, setKind] = useState<GiftKind>('velvet_box');
  const [palette, setPalette] = useState<GiftPalette>('champagne');
  const [lockPreset, setLockPreset] = useState<LockPreset>('now');
  const [unlockAt, setUnlockAt] = useState('2026-12-25T00:00');

  const handleConfirm = async () => {
    const sender = from.trim() || '冬日旅人';
    const message = msg.trim() || '愿你在北境雪夜里，收到一整年的星光与好运 ✦';
    const angle = existingCount * 1.9;
    const x = Math.max(0.41, Math.min(0.59, 0.5 + Math.cos(angle) * 0.068));
    const y = Math.max(0.32, Math.min(0.67, 0.49 + Math.sin(angle) * 0.13));

    let lockIso: string | undefined;
    if (lockPreset === 'eve') lockIso = '2026-12-24T20:00:00+08:00';
    else if (lockPreset === 'xmas') lockIso = '2026-12-25T00:00:00+08:00';
    else if (lockPreset === 'custom' && unlockAt) lockIso = unlockAt + ':00+08:00';

    onAdd({
      id: 'g_' + Date.now().toString(36),
      x,
      y,
      kind,
      palette,
      hook:hook<0 ? undefined : hook,
      from: sender,
      message,
      unlockAt: lockIso
    });

    try {
      const { default: confetti } = await import('canvas-confetti');
      confetti({ particleCount: 42, spread: 68, origin: { y: 0.6 }, colors: ['#e6c280', '#fff2d6', '#d88c7f'] });
    } catch {
      // ignore
    }
    toast.success(hook<0?'礼物已放在树下':'已挂到'+branchLabels[hook]+'的树枝');
    await new Promise((r) => setTimeout(r, 340));
    onClose();
  };

  return (
    <GlassDialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <GlassDialogContent className="cabin-modal-surface w-[min(94vw,460px)] overflow-x-hidden text-[#f6eedf]" tint={0.78} blur={14}>
        <GlassDialogTitle className="font-serif-luxury tracking-wider text-[#f8eedc]">
          为圣诞树挂上一份心意
        </GlassDialogTitle>
        <GlassDialogDescription className="text-[#cfc0a8]">
          选一根树枝，留一句祝福。朋友点开挂件就能读到。
        </GlassDialogDescription>

        <div className="luxury-scroll mt-3 max-h-[60vh] space-y-3.5 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#cfc0a8]">挂件</span>
            <GlassTabs
              aria-label="选择礼物形态"
              size="sm"
              value={kind}
              onValueChange={setKind}
              options={[
                { value: 'velvet_box', label: '丝绒礼盒' },
                { value: 'snowglobe', label: '雪花球' },
                { value: 'bell', label: '金铃' }
              ]}
            />
          </div>
          <fieldset>
            <legend className="mb-2 text-xs text-[#cfc0a8]">摆放位置</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {[...branchLabels,'放在树下'].map((label,i)=>{
                const index=i===branchLabels.length?-1:i;
                const taken=occupied.has(index);
                return <button type="button" key={label} disabled={taken} aria-pressed={hook===index}
                  onClick={()=>setHook(index)} className="cursor-pointer rounded-xl border border-white/15 px-2 py-2 text-xs last:col-span-2 aria-pressed:border-[#e6c280] aria-pressed:bg-[#e6c280]/20 aria-pressed:text-[#ffdda3] disabled:cursor-default disabled:opacity-40">
                  {label}{taken?' · 已挂':''}
                </button>;
              })}
            </div>
          </fieldset>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#cfc0a8]">高定配色</span>
            <div className="flex items-center gap-2">
              {(Object.keys(PALETTE_SWATCH) as GiftPalette[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPalette(key)}
                  title={PALETTE_SWATCH[key].label}
                  className={`h-7 w-7 cursor-pointer rounded-full ${PALETTE_SWATCH[key].bg} transition-transform ${
                    palette === key ? `scale-110 ring-2 ${PALETTE_SWATCH[key].ring}` : 'opacity-70 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          <label className="block text-xs text-[#cfc0a8]">
            你的署名
            <input
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              placeholder="例如：你的秘密圣诞老人"
              maxLength={16}
              className="mt-1 w-full rounded-xl border border-[#e6c280]/25 bg-black/35 px-3 py-2 text-xs text-[#f7efe0] outline-none focus:border-[#e6c280]"
            />
          </label>

          <label className="block text-xs text-[#cfc0a8]">
            写给 TA 的圣诞信
            <textarea
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              placeholder="写一句只在雪夜才说出口的温柔祝福…"
              rows={3}
              maxLength={140}
              className="mt-1 w-full resize-none rounded-xl border border-[#e6c280]/25 bg-black/35 px-3 py-2 text-xs text-[#f7efe0] outline-none focus:border-[#e6c280]"
            />
          </label>

          <div className="rounded-2xl border border-[#e6c280]/20 bg-black/25 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#d6c4a4]">开启时间锁</span>
              <GlassTabs
                aria-label="选择时间锁预设"
                size="sm"
                value={lockPreset}
                onValueChange={setLockPreset}
                options={[
                  { value: 'now', label: '立即' },
                  { value: 'eve', label: '平安夜' },
                  { value: 'xmas', label: '圣诞' },
                  { value: 'custom', label: '自选' }
                ]}
              />
            </div>
            {lockPreset === 'custom' && (
              <div className="mt-3 flex justify-center">
                <Suspense fallback={<span className="text-xs text-[#bcae96]">加载滚轮中…</span>}>
                  <DateReelLazy
                    aria-label="选择礼物解锁时间"
                    mode="datetime"
                    value={unlockAt}
                    onValueChange={(v) => { if (v) setUnlockAt(v); }}
                    min="2026-12-11T00:00"
                    max="2027-01-31T23:59"
                    minuteStep={15}
                    hourCycle={24}
                  />
                </Suspense>
              </div>
            )}
          </div>

          {existingCount>=32 ? <p className="text-xs text-[#e6c280]">已放满 32 份礼物，可在定制里移除一份再添加。</p> : <div className="pt-1">
            <div className="cabin-slide-confirm"><GlassSlideToConfirm
              pendingLabel="正在系好丝带…"
              successLabel="已放好"
              fillClassName="bg-[#c99b52] text-[#171110]"
              onConfirm={handleConfirm}
            >
              {hook<0?'向右滑动 · 放在树下':'向右滑动 · 挂上圣诞树'}
            </GlassSlideToConfirm></div>
          </div>}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>取消</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
