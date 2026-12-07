import React, {createContext, useContext} from 'react';
import {AbsoluteFill, useCurrentFrame, interpolate, Easing} from 'remotion';

// Four design templates. Each one is a complete motion language, not a skin: it decides
// how a scene arrives, what the camera does while it plays, how the type lands, and what
// the frame itself looks like. The concepts keep their own layouts; the design wraps them.
//
// id    | Arabic  | what actually moves
// zoom  | زوم     | hard cut, the shot punches in from 1.16 to rest in 6 frames and then
//       |         | drifts in slowly; every caption line rises out of its own mask, fast
// cards | بطاقات  | each scene is a rounded card inset in the frame; it slides in from the
//       |         | side with a slight tilt and settles, on a soft spring; text lifts in
// soft  | ناعم    | no cuts: long dissolve, the shot drifts outward the whole scene, a
//       |         | light band sweeps across the photo, text fades up wide and settles
// words | حروف    | the photo barely moves; a skewed accent panel swipes across the cut and
//       |         | the words do the moving, line by line out of a mask with an underline
//       |         | that draws itself under each line
export const DESIGNS = {
  zoom: {
    id: 'zoom', label: 'زوم', labelEn: 'zoom', sub: 'قطع واقتراب',
    entry: 'snap', entryFrames: 6, punch: 0.16, drift: 0.05,
    type: 'mask', typeFrames: 9, typeStagger: 3, typeCps: 22, beat: 6,
    radius: 0, inset: 0, grain: 0.08,
  },
  cards: {
    id: 'cards', label: 'بطاقات', labelEn: 'cards', sub: 'كروت بتنزلق',
    entry: 'card', entryFrames: 14, rotate: 3.4, drift: 0.03,
    type: 'lift', typeFrames: 13, typeStagger: 4, typeCps: 16, beat: 10,
    radius: 40, inset: 30, grain: 0.05,
  },
  soft: {
    id: 'soft', label: 'ناعم', labelEn: 'soft', sub: 'تلاشي وانزلاق',
    entry: 'dissolve', entryFrames: 22, drift: 0.07, sweep: true,
    type: 'fade', typeFrames: 20, typeStagger: 5, typeCps: 14, beat: 16,
    radius: 0, inset: 0, grain: 0.07,
  },
  words: {
    id: 'words', label: 'حروف', labelEn: 'words', sub: 'الكلام هو الحركة',
    entry: 'wipe', entryFrames: 11, drift: 0.02,
    type: 'underline', typeFrames: 12, typeStagger: 3, typeCps: 20, beat: 8,
    radius: 0, inset: 0, grain: 0.07,
  },
};

export const DESIGN_IDS = Object.keys(DESIGNS);
export const DEFAULT_DESIGN = 'zoom';

// Old jobs carry the four motion names. They keep rendering, mapped to the nearest design.
const LEGACY = {rwish: 'soft', dynamic: 'zoom', fast: 'zoom', calm: 'soft'};

export const resolveDesign = (id) => DESIGNS[id] || DESIGNS[LEGACY[id]] || DESIGNS[DEFAULT_DESIGN];

// Kept so nothing that still imports the old names breaks.
export const STYLES = DESIGNS;
export const STYLE_IDS = DESIGN_IDS;
export const DEFAULT_STYLE = DEFAULT_DESIGN;
export const resolveStyle = resolveDesign;

const DesignContext = createContext(DESIGNS[DEFAULT_DESIGN]);
export const useDesign = (th) => {
  const ctx = useContext(DesignContext);
  if (th && (th.style || th.design)) return resolveDesign(th.style || th.design);
  return ctx;
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};

// Wraps one scene: the cut, the camera, and the frame treatment of the design.
export const Skin = ({th, index = 0, durF = 60, children}) => {
  const frame = useCurrentFrame();
  const d = useDesign(th);
  const ink = (th && th.ink) || '#0B0B0B';
  const accent = (th && th.accent) || '#FFC400';
  const dir = index % 2 === 0 ? 1 : -1;

  let opacity = 1;
  let transform = 'none';
  let overlay = null;

  if (d.entry === 'snap') {
    // A punch-in that lands in a few frames, then a slow drift for the rest of the shot.
    const punch = interpolate(frame, [0, d.entryFrames], [1 + d.punch, 1], {...clamp, easing: Easing.out(Easing.quad)});
    const drift = 1 + (d.drift * Math.min(frame, durF)) / Math.max(1, durF);
    transform = `scale(${punch * drift})`;
  } else if (d.entry === 'card') {
    const slide = interpolate(frame, [0, d.entryFrames], [58 * dir, 0], {...clamp, easing: Easing.out(Easing.cubic)});
    const tilt = interpolate(frame, [0, d.entryFrames], [d.rotate * dir, 0], {...clamp, easing: Easing.out(Easing.cubic)});
    transform = `translateX(${slide}%) rotate(${tilt}deg)`;
  } else if (d.entry === 'dissolve') {
    opacity = interpolate(frame, [0, d.entryFrames], [0, 1], {...clamp, easing: Easing.inOut(Easing.quad)});
    const drift = 1 + d.drift * interpolate(frame, [0, durF], [1, 0], clamp);
    transform = `scale(${drift})`;
    const sweep = interpolate(frame, [2, 36], [0, 1], clamp);
    overlay = (
      <div
        style={{
          position: 'absolute', top: '-25%', bottom: '-25%', width: '46%',
          left: `${-55 + sweep * 165}%`, transform: 'rotate(15deg)',
          background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.14) 50%, rgba(255,255,255,0) 100%)',
          pointerEvents: 'none',
        }}
      />
    );
  } else {
    // words: a skewed accent panel swipes across the cut, the shot itself stays put.
    transform = `scale(${1 + (d.drift * Math.min(frame, durF)) / Math.max(1, durF)})`;
    const p = interpolate(frame, [0, d.entryFrames], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
    overlay = (
      <div
        style={{
          position: 'absolute', top: 0, bottom: 0, width: '64%',
          left: `${104 - p * 170}%`, transform: 'skewX(-10deg)',
          background: accent, opacity: 0.94, pointerEvents: 'none',
        }}
      />
    );
  }

  const frameStyle = d.inset
    ? {
        position: 'absolute', inset: d.inset, borderRadius: d.radius, overflow: 'hidden',
        boxShadow: '0 44px 110px rgba(0,0,0,0.6)',
      }
    : {position: 'absolute', inset: 0, overflow: 'hidden'};

  return (
    <DesignContext.Provider value={d}>
      <AbsoluteFill style={{opacity, transform, overflow: 'hidden', backgroundColor: ink}}>
        <div style={frameStyle}>{children}</div>
        {overlay}
      </AbsoluteFill>
    </DesignContext.Provider>
  );
};

// Wraps a text block. Keeps the block where the concept put it and moves its lines the way
// the design moves them. Each child line gets its own entrance; a single child gets one.
export const TypeSkin = ({th, startF = 0, index = 0, children, style, plain = false, hl = true}) => {
  const frame = useCurrentFrame();
  const d = useDesign(th);
  const accent = (th && th.accent) || '#FFC400';
  const f = frame - startF;
  const kids = React.Children.toArray(children);

  const lineStyle = (i) => {
    const f0 = f - i * d.typeStagger;

    if (plain) {
      // Bubbles and other boxes: the block arrives as one piece, nothing inside is masked.
      const p = interpolate(f0, [0, d.typeFrames], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
      return {opacity: p, transform: `translateY(${(1 - p) * 26}px)`};
    }

    if (d.type === 'mask' || d.type === 'underline') {
      const p = interpolate(f0, [0, d.typeFrames], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
      return {
        wrap: {overflow: 'hidden', paddingBottom: '0.1em'},
        inner: {display: 'block', transform: `translateY(${(1 - p) * 112}%)`, opacity: p > 0 ? 1 : 0},
        bar: d.type === 'underline' && hl
          ? {position: 'absolute', bottom: 0, right: 0, height: '0.1em', width: `${p * 100}%`, background: accent, borderRadius: '0.05em'}
          : null,
      };
    }

    if (d.type === 'lift') {
      const p = interpolate(f0, [0, d.typeFrames], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
      return {opacity: p, transform: `translateY(${(1 - p) * 34}px)`};
    }

    // fade
    const p = interpolate(f0, [0, d.typeFrames], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
    return {
      opacity: p,
      transform: `translateY(${(1 - p) * 12}px)`,
      letterSpacing: `${(1 - p) * 0.05}em`,
    };
  };

  return (
    <div style={style || {}}>
      {kids.map((kid, i) => {
        const s = lineStyle(i);
        if (s.wrap) {
          return (
            <div key={i} style={{...s.wrap, position: 'relative'}}>
              <div style={s.inner}>{kid}</div>
              {s.bar ? <div style={s.bar} /> : null}
            </div>
          );
        }
        return (
          <div key={i} style={{opacity: s.opacity, transform: s.transform, letterSpacing: s.letterSpacing}}>{kid}</div>
        );
      })}
    </div>
  );
};

// A design with a hard cut owns the transition: the concept must not fade its own scene in
// or out, or every cut dissolves through black and the cut never lands.
export const hardCut = (th) => resolveDesign(th && th.style).entry !== 'dissolve';

// A typed line's speed is part of the design.
export const typeSpeed = (th) => resolveDesign(th && th.style).typeCps;
// Cut rhythm for the concept that cuts on a beat.
export const beatFrames = (th) => resolveDesign(th && th.style).beat;
