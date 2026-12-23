import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import type { PhotoLayoutMode, TreeThemeId } from '@/state/cabinState';

interface AtmospherePopoverProps {
  audioOn: boolean;
  snowIntensity: number;
  lightingIntensity: number;
  treeTheme: TreeThemeId;
  photoLayout: PhotoLayoutMode;
  onToggleAudio: () => void;
  onSnowChange: (v: number) => void;
  onLightingChange: (v: number) => void;
  onTreeThemeChange: (t: TreeThemeId) => void;
  onPhotoLayoutChange: (l: PhotoLayoutMode) => void;
  onReset: () => void;
  onClose: () => void;
  onFocusCamera?: (focus: 'full' | 'polaroid' | 'gifts' | 'hearth') => void;
}

export default function AtmospherePopover({
  audioOn,
  snowIntensity,
  lightingIntensity,
  treeTheme,
  photoLayout,
  onToggleAudio,
  onSnowChange,
  onLightingChange,
  onTreeThemeChange,
  onPhotoLayoutChange,
  onReset,
  onClose,
  onFocusCamera
}: AtmospherePopoverProps) {
  const [activeFocus, setActiveFocus] = useState<'full' | 'polaroid' | 'gifts' | 'hearth'>('full');
  return (
    <div className="pointer-events-auto fixed bottom-20 left-1/2 z-30 w-[min(92vw,340px)] -translate-x-1/2">
      <GlassCard tint={0.82} blur={14} className="max-h-[76vh] overflow-y-auto rounded-[24px] cabin-modal-surface p-4 text-[#f6eedf]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="font-serif-luxury text-sm tracking-widest text-[#e6c280]">冬夜氛围与灯光</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="atmosphere-reset-btn"
              onClick={onReset}
              className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full border border-[#e6c280]/25 bg-black/25 px-2.5 text-[11px] text-[#e6c280] hover:border-[#e6c280]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>默认</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[28px] cursor-pointer rounded-full px-2 text-xs text-[#e0d3bc] hover:text-white"
            >
              收起
            </button>
          </div>
        </div>
        <div className="space-y-3 [&_.text-neutral-500]:!text-[#e6c280] [&_.text-neutral-400]:!text-[#e6c280]">
          <Switch
            checked={audioOn}
            onChange={() => onToggleAudio()}
            label="壁炉柴火与八音盒"
            theme="dark"
            color="#d8b16a"
            size="sm"
          />
          <RangeSlider
            value={lightingIntensity}
            onChange={onLightingChange}
            min={20}
            max={160}
            step={5}
            label={`圣诞灯光与壁炉暖光（${lightingIntensity}%）`}
            theme="dark"
            color="#d8b16a"
            size="sm"
            showValue={false}
          />
          <RangeSlider
            value={snowIntensity}
            onChange={onSnowChange}
            min={0}
            max={150}
            step={5}
            label={`窗外飘雪密度（${snowIntensity}%）`}
            theme="dark"
            color="#d8b16a"
            size="sm"
            showValue={false}
          />
          <div className="space-y-2 border-t border-[#e6c280]/15 pt-3">
            <div className="text-[11px] tracking-wider text-[#e6c280]">圣诞树高定配色</div>
            <div className="grid grid-cols-4 gap-1.5">
              {([
                { id: 'emerald', label: '翡翠', dot: 'bg-emerald-400' },
                { id: 'champagne', label: '流金', dot: 'bg-amber-300' },
                { id: 'frost', label: '冰晶', dot: 'bg-sky-300' },
                { id: 'rose', label: '玫瑰', dot: 'bg-rose-300' }
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`theme-btn-${item.id}`}
                  onClick={() => onTreeThemeChange(item.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1 rounded-full border px-2 py-1 text-[11px] transition-all ${
                    treeTheme === item.id
                      ? 'border-[#e6c280] bg-[#e6c280]/22 text-[#fff5df]'
                      : 'border-white/15 bg-black/25 text-[#cfc0a8] hover:border-[#e6c280]/50'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] tracking-wider text-[#e6c280]">拍立得陈列</span>
            <div className="flex gap-1.5">
              {([
                { id: 'gallery', label: '全部挂回墙' },
                { id: 'tree', label: '挂上圣诞树' }
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`photo-layout-${opt.id}`}
                  onClick={() => onPhotoLayoutChange(opt.id)}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] transition-all ${
                    photoLayout === opt.id
                      ? 'border-[#e6c280] bg-[#e6c280]/22 text-[#fff5df]'
                      : 'border-white/15 bg-black/25 text-[#cfc0a8] hover:border-[#e6c280]/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      
        {onFocusCamera && (
          <div className="mt-2.5 border-t border-white/10 pt-2.5">
            <div className="mb-1.5 text-[11px] font-medium text-[#f2e4c7]/80">镜头视角</div>
            <div className="grid grid-cols-4 gap-1.5">
              {([
                ['full', '全景'],
                ['polaroid', '照片墙'],
                ['hearth', '壁炉'],
                ['gifts', '树底礼盒']
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`cam-focus-${id}`}
                  onClick={() => { setActiveFocus(id); onFocusCamera(id); }}
                  className={`cursor-pointer rounded-full border px-2 py-1 text-[11px] transition-all ${activeFocus === id ? 'border-[#e6c280] bg-[#e6c280]/22 text-[#fff5df]' : 'border-white/15 bg-black/25 text-[#cfc0a8] hover:border-[#e6c280]/50'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
