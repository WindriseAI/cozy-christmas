import { lazy, Suspense, useEffect, useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import { GlassSlideToConfirm } from '@/components/liquid-glass/glass-slide-to-confirm';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle
} from '@/components/liquid-glass/glass-dialog';
import { formatTimeRemaining, isGiftLocked, type GiftItem } from '@/state/cabinState';

const Gift3DStage = lazy(() => import('@/components/Gift3DStage'));

interface Gift3DModalProps {
  gift: GiftItem;
  onMarkOpened: (id: string) => void;
  onRemoveGift?: (id: string) => void;
  onClose: () => void;
}

export default function Gift3DModal({ gift, onMarkOpened, onRemoveGift, onClose }: Gift3DModalProps) {
  const [opened, setOpened] = useState(Boolean(gift.opened));
  useEffect(() => {
    setOpened(Boolean(gift.opened));
    setUnwrapSignal(0);
  }, [gift.id, gift.opened]);
  const [unwrapSignal, setUnwrapSignal] = useState(0);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    if (!gift.unlockAt) return;
    setNowTs(Date.now());
    const id = window.setInterval(() => setNowTs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [gift.unlockAt]);

  const locked = isGiftLocked(gift, nowTs);

  const handleSlideOpen = async () => {
    setUnwrapSignal((n) => n + 1);
    setOpened(true);
    onMarkOpened(gift.id);
    try {
      const { default: confetti } = await import('canvas-confetti');
      confetti({ particleCount: 65, spread: 75, origin: { y: 0.55 }, colors: ['#e6c280', '#f9e7c2', '#e8a598'] });
    } catch {
      // ignore
    }
  };

  return (
    <GlassDialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <GlassDialogContent className="cabin-modal-surface w-[min(94vw,460px)] overflow-x-hidden text-[#f6eedf]" tint={0.78} blur={14}>
        <GlassDialogTitle className="font-serif-luxury tracking-wider text-[#f8eedc]">
          来自「{gift.from}」的{gift.kind==='bell'?'金铃':gift.kind==='snowglobe'?'雪花球':'礼盒'}
        </GlassDialogTitle>
        <GlassDialogDescription className="text-[#cfc0a8]">
          拖动旋转，滚轮或双指缩放查看细节。
        </GlassDialogDescription>

        <div className="mt-2 space-y-3">
          <Suspense
            fallback={
              <div className="flex h-[230px] items-center justify-center rounded-2xl border border-[#e6c280]/20 bg-black/30 text-xs text-[#cbb99b]">
                正在唤醒 3D 礼盒…
              </div>
            }
          >
            <Gift3DStage key={gift.id} kind={gift.kind} palette={gift.palette} unwrapSignal={unwrapSignal} />
          </Suspense>

          {locked ? (
            <div data-testid="gift-lock-countdown" className="rounded-2xl border border-[#e6c280]/30 bg-[#e6c280]/10 p-4 text-center">
              <Lock className="mx-auto mb-1.5 h-5 w-5 text-[#e6c280]" />
              <p className="font-serif-luxury text-sm text-[#f7ebd4]">这颗礼盒被施了圣诞时间锁</p>
              <p className="mt-1 font-mono text-xs text-[#e6c280]">
                {formatTimeRemaining(gift.unlockAt!, nowTs)}
              </p>
              <p className="mt-1 text-[10px] text-[#bda98a]">北京时间（UTC+8）到点自动解锁</p>
            </div>
          ) : opened ? (
            <div data-testid="gift-unwrapped-card" className="rounded-2xl border border-[#e6c280]/30 bg-black/35 p-4 text-center">
              <p className="font-serif-luxury text-sm leading-relaxed text-[#f8efe0]">“{gift.message}”</p>
              <p className="mt-2 text-xs text-[#c7b494]">—— {gift.from}</p>
            </div>
          ) : (
            <div className="cabin-slide-confirm"><GlassSlideToConfirm
              pendingLabel="正在解开丝带…"
              successLabel="已拆开 ✓"
              fillClassName="bg-[#c99b52] text-[#171110]"
              onConfirm={handleSlideOpen}
            >
              向右滑动 · 拆开这份圣诞礼物
            </GlassSlideToConfirm></div>
          )}
        </div>

        <GlassDialogFooter>
          {onRemoveGift && (
            <button
              type="button"
              data-testid="remove-single-gift-btn"
              onClick={() => {
                onRemoveGift(gift.id);
                onClose();
              }}
              className="mr-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-300/25 bg-red-500/15 px-3 py-1.5 text-xs text-red-200 transition-colors hover:bg-red-500/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>移除此礼</span>
            </button>
          )}
          <GlassDialogClose>收起</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
