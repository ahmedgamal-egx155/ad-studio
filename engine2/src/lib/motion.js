import React from 'react';
import {AbsoluteFill, useCurrentFrame, interpolate, Easing} from 'remotion';

// Motion styles. A style is the skin over the six concepts: it decides how a scene
// arrives, how hard the cut is, how the type enters, and how fast a typed line types.
// The concepts keep their own layouts and their own internal springs; the style wraps them.
//
// id      | Arabic name   | what actually moves
// rwish   | رويش          | slow horizontal card flip on every scene change, wide letter-spacing that
//         |               | settles, soft rise on the type
// dynamic | ديناميكي      | fast vertical flip with overshoot, a white flash on the cut, the frame shakes
//         |               | on entry, type slams in from alternating sides
// fast    | حركة سريعة    | hard cut with no dissolve, strobe flash, frame jitter every other frame,
//         |               | type appears instantly with no animation, tightest cut rhythm
// calm    | هادي          | plain crossfade with a slow push, no flash, no shake, type fades up
export const STYLES = {
  rwish: {
    id: 'rwish', label: 'رويش', labelEn: 'royal',
    entry: 'flip', axis: 'Y', entryFrames: 24, persp: 1700, flipDeg: 78, overshoot: 1.0,
    flash: 0, shake: 0, type: 'rise', typeFrames: 26, typeStagger: 4, typeCps: 14, beat: 14,
  },
  dynamic: {
    id: 'dynamic', label: 'ديناميكي', labelEn: 'dynamic',
    entry: 'flip', axis: 'X', entryFrames: 11, persp: 1200, flipDeg: 96, overshoot: 1.05,
    flash: 0.35, shake: 7, type: 'slam', typeFrames: 12, typeStagger: 2, typeCps: 26, beat: 8,
  },
  fast: {
    id: 'fast', label: 'حركة سريعة', labelEn: 'fast',
    entry: 'cut', axis: 'none', entryFrames: 2, persp: 1000, flipDeg: 0, overshoot: 1.06,
    flash: 0.55, shake: 12, type: 'instant', typeFrames: 2, typeStagger: 0.6, typeCps: 40, beat: 4,
  },
  calm: {
    id: 'calm', label: 'هادي', labelEn: 'calm',
    entry: 'fade', axis: 'none', entryFrames: 28, persp: 1000, flipDeg: 0, overshoot: 1.0,
    flash: 0, shake: 0, type: 'soft', typeFrames: 24, typeStagger: 3.4, typeCps: 18, beat: 18,
  },
};

export const STYLE_IDS = Object.keys(STYLES);
export const DEFAULT_STYLE = 'dynamic';
export const resolveStyle = (id) => STYLES[id] || STYLES[DEFAULT_STYLE];

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};

// Wraps one scene. Every concept puts its scene component inside this, so a style change
// changes the way the whole video cuts without touching a single layout.
export const Skin = ({th, index = 0, durF = 60, children}) => {
  const frame = useCurrentFrame();
  const s = resolveStyle(th && th.style);
  const dir = index % 2 === 0 ? 1 : -1;
  let opacity = 1;
  let transform = 'none';
  let flash = 0;

  if (s.entry === 'flip') {
    const p = interpolate(frame, [0, s.entryFrames], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
    const deg = (1 - p) * -s.flipDeg * dir;
    // Overscan while the card is turned, so the frame never shows its own edges.
    const grow = 1 + (1 - p) * 0.55;
    transform = s.axis === 'Y'
      ? `perspective(${s.persp}px) rotateY(${deg}deg) scale(${grow})`
      : `perspective(${s.persp}px) rotateX(${deg}deg) scale(${grow})`;
    opacity = interpolate(p, [0, 0.4], [0, 1], clamp);
    if (s.shake) {
      const k = 1 - p;
      transform += ` translate(${Math.sin(frame * 2.1) * s.shake * k}px, ${Math.cos(frame * 2.7) * s.shake * k}px)`;
    }
  } else if (s.entry === 'cut') {
    opacity = frame < 1 ? 0 : 1;
    const j = Math.sin(frame * 3.7) * s.shake + Math.cos(frame * 2.3) * s.shake * 0.6;
    transform = `scale(${s.overshoot}) translate(${j}px, ${-j * 0.5}px)`;
    flash = interpolate(frame, [0, 2, 6], [s.flash, s.flash * 0.5, 0], clamp);
  } else {
    const p = interpolate(frame, [0, s.entryFrames], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    opacity = p;
    transform = `scale(${1.04 - p * 0.04})`;
  }

  // A flash on the cut, drawn over the scene, only for the styles that use one.
  const flashNow = s.entry === 'flip' && s.flash
    ? interpolate(frame, [0, 3, 9], [s.flash, s.flash * 0.4, 0], clamp)
    : flash;

  return (
    <AbsoluteFill style={{opacity, transform, overflow: 'hidden'}}>
      {children}
      {flashNow > 0 ? <AbsoluteFill style={{backgroundColor: '#fff', opacity: flashNow, pointerEvents: 'none'}} /> : null}
    </AbsoluteFill>
  );
};

// Wraps a text block. Keeps the block where the concept put it and animates the contents.
export const TypeSkin = ({th, startF = 0, index = 0, children, style}) => {
  const frame = useCurrentFrame();
  const s = resolveStyle(th && th.style);
  const f = frame - startF;
  let opacity = 1;
  let transform = 'none';
  let filter = 'none';
  let extra = {};

  if (s.type === 'rise') {
    const p = interpolate(f, [0, s.typeFrames], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    opacity = p;
    transform = `translateY(${(1 - p) * 56}px)`;
    filter = `blur(${(1 - p) * 9}px)`;
    extra = {letterSpacing: `${(1 - p) * 0.06}em`};
  } else if (s.type === 'slam') {
    const p = interpolate(f, [0, s.typeFrames], [0, 1], {...clamp, easing: Easing.out(Easing.back(2.4))});
    const dir = index % 2 === 0 ? 1 : -1;
    opacity = Math.min(1, Math.max(0, p * 1.7));
    transform = `translateX(${(1 - p) * 150 * dir}px) rotate(${(1 - p) * 7 * dir}deg) scale(${1.14 - p * 0.14})`;
  } else if (s.type === 'instant') {
    opacity = f >= 1 ? 1 : 0;
    transform = 'none';
  } else {
    const p = interpolate(f, [0, s.typeFrames], [0, 1], clamp);
    opacity = p;
    transform = `translateY(${(1 - p) * 18}px)`;
    filter = `blur(${(1 - p) * 6}px)`;
  }

  return (
    <div style={{opacity, transform, filter, ...extra, ...(style || {})}}>{children}</div>
  );
};

// A typed line's speed is part of the style.
export const typeSpeed = (th) => resolveStyle(th && th.style).typeCps;
// Cut rhythm for the concept that cuts on a beat.
export const beatFrames = (th) => resolveStyle(th && th.style).beat;
