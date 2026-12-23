import { useEffect, useRef } from 'react';
import { Hero3DShowcase } from '@/engine/Hero3DShowcase';
import type { GiftKind, GiftPalette } from '@/state/cabinState';

interface Gift3DStageProps {
  kind: GiftKind;
  palette: GiftPalette;
  unwrapSignal: number;
}

export default function Gift3DStage({ kind, palette, unwrapSignal }: Gift3DStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<Hero3DShowcase | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const hero = new Hero3DShowcase(el);
    heroRef.current = hero;
    hero.showGift(kind, palette);
    hero.start();

    return () => {
      hero.dispose();
      heroRef.current = null;
    };
  }, [kind, palette]);

  useEffect(() => {
    if (unwrapSignal > 0) {
      heroRef.current?.triggerUnwrap();
    }
  }, [unwrapSignal]);

  return (
    <div
      ref={hostRef}
      className="mx-auto h-[230px] w-full overflow-hidden rounded-2xl border border-[#e6c280]/20 bg-gradient-to-b from-[#1e1718]/80 to-[#110d0f]/90"
    />
  );
}
