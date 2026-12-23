import { useEffect, useState } from 'react';
import { Flame, Send } from 'lucide-react';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle
} from '@/components/liquid-glass/glass-dialog';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import type { CabinState } from '@/state/cabinState';

interface HearthLetterModalProps {
  state: CabinState;
  onUpdateSecret: (from: string, letter: string) => void;
  onShare: () => void;
  onClose: () => void;
}

export default function HearthLetterModal({ state, onUpdateSecret, onShare, onClose }: HearthLetterModalProps) {
  const [revealed, setRevealed] = useState(false);
  const [replyMode, setReplyMode] = useState(false);
  const [replyFrom, setReplyFrom] = useState('');
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    const t = window.setTimeout(() => setRevealed(true), 60);
    return () => window.clearTimeout(t);
  }, []);

  const handleReply = () => {
    const sender = replyFrom.trim() || '壁炉回信人';
    const text = replyText.trim() || '我也收到了你的雪夜炉火，愿我们岁岁年年都在一起 ✦';
    onUpdateSecret(sender, text);
    onShare();
  };

  return (
    <GlassDialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <GlassDialogContent className="cabin-modal-surface w-[min(92vw,420px)] overflow-x-hidden text-[#f6eedf]" tint={0.8} blur={14}>
        <GlassDialogTitle className="flex items-center gap-2 font-serif-luxury tracking-wider text-[#f5d599]">
          <Flame className="h-4 w-4 text-[#e89f4e]" />
          <span>{replyMode ? '回寄一封壁炉密信' : '壁炉暗火 · 显影密信'}</span>
        </GlassDialogTitle>
        <GlassDialogDescription className="text-[#cbb99b]">
          {replyMode ? '写下回信，连同这棵树一起送回去。' : '借着石炉余温，藏在纸背的字迹正在缓缓浮现…'}
        </GlassDialogDescription>

        {!replyMode ? (
          <div className="mt-3 space-y-3">
            <div
              data-testid="hearth-secret-card"
              className="relative overflow-hidden rounded-2xl border border-[#e6b36a]/45 bg-[#261a13]/95 p-5 shadow-inner"
            >
              <div
                className={`transition-all duration-500 ease-out ${
                  revealed ? 'opacity-100 blur-0' : 'opacity-0 blur-sm'
                }`}
              >
                <p className="font-serif-luxury text-[15px] leading-7 tracking-wide text-[#f6dfba]">
                  “{state.secretLetter}”
                </p>
                <p className="mt-3 text-right font-serif-luxury text-xs text-[#cfa974]">
                  —— {state.secretFrom}
                </p>
              </div>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setReplyMode(true)}
                className="cursor-pointer text-xs tracking-wider text-[#e6c280] underline decoration-[#e6c280]/40 underline-offset-4 hover:text-[#fff0ce]"
              >
                回寄一封给 TA →
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <label className="block text-xs text-[#cfc0a8]">
              你的称呼
              <input
                value={replyFrom}
                onChange={(e) => setReplyFrom(e.target.value)}
                placeholder="例如：正在想你的人"
                maxLength={16}
                className="mt-1 w-full rounded-xl border border-[#e6c280]/25 bg-black/35 px-3 py-2 text-xs text-[#f7efe0] outline-none focus:border-[#e6c280]"
              />
            </label>
            <label className="block text-xs text-[#cfc0a8]">
              烤火可见的真心话（≤60字）
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="写一句只有烤火才能看见的悄悄话…"
                rows={3}
                maxLength={60}
                className="mt-1 w-full resize-none rounded-xl border border-[#e6c280]/25 bg-black/35 px-3 py-2 text-xs text-[#f7efe0] outline-none focus:border-[#e6c280]"
              />
            </label>
            <div className="flex justify-center pt-1">
              <GlassButton
                material="tinted"
                size="sm"
                className="bg-[#c99b52] !text-[#171110] font-medium"
                icon={<Send className="h-3.5 w-3.5" />}
                onClick={handleReply}
              >
                分享回信
              </GlassButton>
            </div>
          </div>
        )}

        <GlassDialogFooter>
          <button type="button" onClick={() => { window.history.replaceState(null, '', window.location.pathname); window.location.reload(); }} className="mr-auto cursor-pointer text-[11px] text-[#cbb99b] underline-offset-4 hover:text-[#f6dfba] hover:underline">布一间我的圣诞屋</button>
          <GlassDialogClose>收起</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
