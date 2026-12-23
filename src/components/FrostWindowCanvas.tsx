import { useEffect, useRef, type RefObject } from 'react';
import type { CabinStageHandle } from './CabinStageView';
import {
  MAX_REPLY_STROKES,
  MAX_SENDER_STROKES,
  compact,
  cover,
  fitGreeting,
  freeze,
  rebaseStrokesToCover,
  strokeUnionFalloff,
  traceStroke
} from '@/lib/frostMask';
import type { FrostStroke } from '@/state/cabinState';

interface FrostWindowCanvasProps {
  stage: RefObject<CabinStageHandle | null>;
  active: boolean;
  strokes: FrostStroke[];
  lockedCount?: number;
  replySplit?: number;
  reserveForReply?: boolean;
  replayKey?: number;
  onChange: (next: FrostStroke[]) => void;
  onLimitReached?: () => void;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

export default function FrostWindowCanvas({
  stage,
  active,
  strokes,
  lockedCount = 0,
  replySplit,
  reserveForReply = false,
  replayKey = 0,
  onChange,
  onLimitReached,
  onCanvasReady
}: FrostWindowCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef({
    active,
    strokes,
    lockedCount,
    replySplit,
    reserveForReply,
    onChange,
    onLimitReached,
    onCanvasReady
  });
  latest.current = {
    active,
    strokes,
    lockedCount,
    replySplit,
    reserveForReply,
    onChange,
    onLimitReached,
    onCanvasReady
  };

  const replayStartRef = useRef<number | null>(replayKey > 0 && !active ? performance.now() : null);
  const prevReplayKeyRef = useRef(replayKey);
  const refresh = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const ice = document.createElement('canvas');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let pointer: number | undefined;
    let stroke: FrostStroke = [];
    let frame = 0;
    let heat: { x: number; y: number; start: number } | undefined;

    latest.current.onCanvasReady?.(canvas);

    const queue = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    function paint(now: number) {
      frame = 0;
      const { width: w, height: h } = ice;
      const cur = latest.current;
      const saved = cur.strokes;

      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(ice, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';

      if (heat && stroke.length < 2) {
        const t = Math.max(0, (now - heat.start - 170) / 1240);
        if (t >= 1) {
          heat = undefined;
        } else {
          const radius = Math.min(w, h) * 0.105;
          ctx.globalAlpha = 1 - t * t * (3 - 2 * t);
          const { x, y } = heat;
          const melt = ctx.createRadialGradient(x, y, 0, x, y, radius);
          melt.addColorStop(0, '#000');
          melt.addColorStop(0.43, '#000c');
          melt.addColorStop(1, '#0000');
          ctx.fillStyle = melt;
          ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
          ctx.globalAlpha = 1;
          queue();
        }
      }

      let animating = false;
      if (saved.length || stroke.length > 1) {
        let budget = Infinity;
        const startAt = replayStartRef.current;
        if (!cur.active && startAt !== null && saved.length > 0) {
          if (reduced.matches) {
            replayStartRef.current = null;
          } else {
            const elapsed = Math.max(0, now - startAt);
            const split = cur.replySplit;
            const hasSplit = typeof split === 'number' && split > 0 && split < saved.length;
            if (hasSplit) {
              const firstPts = saved.slice(0, split).reduce((sum, s) => sum + s.length, 0);
              const secondPts = saved.slice(split).reduce((sum, s) => sum + s.length, 0);
              const p1Dur = 1150;
              const pauseDur = 230;
              const p2Dur = 970;
              if (elapsed < p1Dur) {
                budget = Math.ceil((elapsed / p1Dur) * firstPts);
                animating = true;
              } else if (elapsed < p1Dur + pauseDur) {
                budget = firstPts;
                animating = true;
              } else if (elapsed < p1Dur + pauseDur + p2Dur) {
                const p2 = (elapsed - p1Dur - pauseDur) / p2Dur;
                budget = firstPts + Math.ceil(p2 * secondPts);
                animating = true;
              } else {
                replayStartRef.current = null;
              }
            } else {
              const totalPts = saved.reduce((sum, s) => sum + s.length, 0);
              const dur = 1900;
              if (elapsed < dur) {
                budget = Math.ceil((elapsed / dur) * totalPts);
                animating = true;
              } else {
                replayStartRef.current = null;
              }
            }
          }
        }

        ctx.beginPath();
        const fitted = fitGreeting(saved, w, h, cur.reserveForReply);
        let remaining = budget;
        for (const s of saved) {
          if (remaining <= 0) break;
          remaining = traceStroke(ctx, s, fitted, remaining);
        }
        if (stroke.length > 1) {
          traceStroke(ctx, stroke, cover(w, h), Infinity);
        }
        strokeUnionFalloff(ctx, w, h, canvas!.clientWidth || w);
      }

      stage.current?.setFrost(ctx.canvas);
      if (animating) queue();
    }

    function resize() {
      const w = canvas!.clientWidth;
      const h = canvas!.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(2073600 / (w * h)));
      heat = undefined;
      ice.width = canvas!.width = Math.round(w * ratio);
      ice.height = canvas!.height = Math.round(h * ratio);
      freeze(ice.getContext('2d')!, ice.width, ice.height);
      queue();
    }

    function input(e: PointerEvent) {
      if (!latest.current.active) return;
      if (pointer !== undefined && pointer !== e.pointerId) return;
      const r = canvas!.getBoundingClientRect();
      const c = cover(r.width, r.height);
      if (pointer !== e.pointerId && (reduced.matches || e.pointerType !== 'mouse')) return;
      queue();
      if (stroke.length < 2) {
        heat = {
          x: ((e.clientX - r.left) * ice.width) / Math.max(1, r.width),
          y: ((e.clientY - r.top) * ice.height) / Math.max(1, r.height),
          start: performance.now()
        };
      }
      if (pointer !== e.pointerId) return;
      const u = (e.clientX - r.left - c.left) / c.width;
      const v = (e.clientY - r.top - c.top) / c.height;
      const prev = stroke[stroke.length - 1];
      if (prev && Math.hypot((prev[0] - u) * c.width, (prev[1] - v) * c.height) < (stroke.length === 1 ? 4 : 2)) {
        return;
      }
      if (prev) heat = undefined;
      stroke.push([Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v))]);
    }

    const events = new AbortController();
    const opt = { signal: events.signal };

    canvas.addEventListener(
      'pointerdown',
      (e) => {
        const cur = latest.current;
        if (!cur.active || !e.isPrimary || e.button !== 0) return;
        if (cur.lockedCount > 0 && cur.strokes.length - cur.lockedCount >= MAX_REPLY_STROKES) {
          cur.onLimitReached?.();
          return;
        }
        replayStartRef.current = null;
        pointer = e.pointerId;
        canvas.setPointerCapture(pointer);
        input(e);
      },
      opt
    );

    canvas.addEventListener('pointermove', input, opt);

    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerId !== pointer) return;
        input(e);
        pointer = undefined;
        if (stroke.length > 1) {
          const cur = latest.current;
          const { width: w, height: h } = ice;
          const base = cover(w, h);
          const saved = cur.strokes;
          const fit = fitGreeting(saved, w, h, cur.reserveForReply);
          const baseList =
            cur.lockedCount > 0
              ? saved.slice()
              : saved.slice(-(MAX_SENDER_STROKES - 1));
          const aligned = rebaseStrokesToCover(baseList, fit, base);
          aligned.push(compact(stroke));
          cur.onChange(aligned);
        }
        stroke = [];
        queue();
      },
      opt
    );

    canvas.addEventListener(
      'pointercancel',
      (e) => {
        if (pointer === e.pointerId) {
          pointer = undefined;
          stroke = [];
          queue();
        }
      },
      opt
    );

    refresh.current = () => {
      if (!latest.current.strokes.length) heat = undefined;
      queue();
    };

    resize();
    window.addEventListener('resize', resize, opt);

    return () => {
      cancelAnimationFrame(frame);
      events.abort();
      refresh.current = undefined;
      latest.current.onCanvasReady?.(null);
      stage.current?.setFrost(null);
    };
  }, [stage]);

  useEffect(() => {
    if (active) {
      replayStartRef.current = null;
      refresh.current?.();
    }
  }, [active]);

  useEffect(() => {
    if (replayKey !== prevReplayKeyRef.current) {
      prevReplayKeyRef.current = replayKey;
      replayStartRef.current = replayKey > 0 && !active ? performance.now() : null;
      refresh.current?.();
    }
  }, [replayKey, active]);

  useEffect(() => {
    refresh.current?.();
  }, [strokes, reserveForReply, replySplit]);

  // The lens shader composites this density mask with the live room.
  return (
    <canvas
      ref={ref}
      data-testid="frost-canvas"
      className={`absolute inset-0 z-[15] h-full w-full touch-none opacity-0 ${
        active ? 'cursor-crosshair' : 'pointer-events-none'
      }`}
    />
  );
}
