import { GlassLayer, type GlassOptics } from './liquid-glass/glass-layer';

const lens: GlassOptics = {
  bendMode: 'bezel',
  refraction: 1.26,
  dispersion: .24,
  rimShine: .62,
  zoom: 1.015,
  mirror: 0,
  light: .54,
  shadow: 0,
  borderColor: '#fff4db',
  borderAlpha: .22,
  borderWidth: .75,
  tintColor: '#151a22',
  saturation: 1.14,
  frostMix: .78,
  frostEdge: .28,
  cursorLight: false,
};

// The curved rim stays sharp. Reading surfaces get more diffusion in the
// centre so a bright lamp behind the text doesn't wash out its strokes.
export function CabinGlass({ surface = 'bar' }: { surface?: 'bar' | 'tray' | 'dialog' }) {
  const dialog = surface === 'dialog';
  const tray = surface === 'tray';
  return <GlassLayer material="clear" sceneCanvas="canvas[data-cabin-frame]"
    optics={lens} pull={false} swell={false}
    tint={dialog ? .46 : tray ? .27 : .22}
    blur={dialog ? 9 : tray ? 2.6 : 2.2} />;
}
