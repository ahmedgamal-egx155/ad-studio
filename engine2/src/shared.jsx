import React, {useEffect, useState} from 'react';
import {AbsoluteFill, delayRender, continueRender, staticFile, useCurrentFrame, interpolate, spring, useVideoConfig, Easing} from 'remotion';
import {useDesign} from './lib/motion';

export const YELLOW = '#FFC400';
export const BLACK = '#0B0B0B';

export const Fonts = () => (
  <style>{`
    @font-face{font-family:'KufiBlack';src:url('${staticFile('fonts/NotoKufiArabic-Black.ttf')}') format('truetype');font-weight:900;}
    @font-face{font-family:'KufiBold';src:url('${staticFile('fonts/NotoKufiArabic-Bold.ttf')}') format('truetype');font-weight:700;}
    @font-face{font-family:'KufiMed';src:url('${staticFile('fonts/NotoKufiArabic-Medium.ttf')}') format('truetype');font-weight:500;}
    @font-face{font-family:'SansBold';src:url('${staticFile('fonts/NotoSansArabic-Bold.ttf')}') format('truetype');font-weight:700;}
    *{ -webkit-font-smoothing: antialiased; }
  `}</style>
);

export const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const faces = ['900 80px KufiBlack', '700 80px KufiBold', '500 80px KufiMed', '700 80px SansBold'];
    Promise.all(faces.map((f) => document.fonts.load(f)))
      .then(() => continueRender(handle))
      .catch(() => continueRender(handle));
  }, [handle]);
};

export const Grain = ({opacity = 0.09}) => (
  <AbsoluteFill
    style={{
      backgroundImage: `url(${staticFile('grain.png')})`,
      backgroundSize: '540px 960px',
      opacity,
      mixBlendMode: 'overlay',
      pointerEvents: 'none',
    }}
  />
);

export const Vignette = ({strength = 0.85}) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(120% 90% at 50% 45%, rgba(0,0,0,0) 35%, rgba(0,0,0,${strength}) 100%)`,
      pointerEvents: 'none',
    }}
  />
);

// Word-by-word reveal. The words are the same; the way they arrive is the design's.
export const Words = ({text, lines, startF, size = 78, color = '#fff', family = 'KufiBlack', stagger, weight = 900, align = 'center', lineHeight = 1.32, shadow = true, th}) => {
  const frame = useCurrentFrame();
  const d = useDesign(th);
  const step = stagger != null ? stagger : d.typeStagger;
  const masked = d.type === 'mask' || d.type === 'underline';
  const rows = Array.isArray(lines) && lines.length ? lines : [String(text || '')];
  let wordIndex = 0;
  return (
    <div
      style={{
        direction: 'rtl',
        display: 'flex',
        flexDirection: 'column',
        alignItems: align === 'center' ? 'center' : 'flex-start',
        gap: '0.06em',
        fontFamily: family,
        fontWeight: weight,
        fontSize: size,
        lineHeight,
        color,
        textShadow: shadow ? '0 6px 26px rgba(0,0,0,0.55)' : 'none',
      }}
    >
      {rows.map((row, ri) => (
        <div key={ri} style={{display: 'flex', gap: '0.26em', whiteSpace: 'nowrap', justifyContent: align === 'center' ? 'center' : 'flex-start'}}>
          {row.split(' ').filter(Boolean).map((w) => {
            const i = wordIndex++;
            const f = frame - startF - i * step;
            const p = interpolate(f, [0, d.typeFrames], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
            const inner = masked
              ? {display: 'inline-block', transform: `translateY(${(1 - p) * 118}%)`}
              : {
                  display: 'inline-block',
                  opacity: p,
                  transform: `translateY(${(1 - p) * (d.type === 'lift' ? 42 : 12)}px)`,
                  letterSpacing: d.type === 'fade' ? `${(1 - p) * 0.05}em` : undefined,
                };
            return (
              <span key={i} style={{display: 'inline-block', overflow: masked ? 'hidden' : undefined, paddingBottom: masked ? '0.12em' : undefined, verticalAlign: 'bottom'}}>
                <span style={inner}>{w}</span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export const PopWord = ({text, startF, size = 120, color = '#fff', bg = 'transparent'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - startF, fps, config: {damping: 11, stiffness: 180, mass: 0.6}});
  return (
    <div
      style={{
        direction: 'rtl',
        fontFamily: 'KufiBlack',
        fontWeight: 900,
        fontSize: size,
        color,
        background: bg,
        padding: bg === 'transparent' ? 0 : '0.06em 0.24em',
        transform: `scale(${0.86 + s * 0.14})`,
        opacity: interpolate(frame - startF, [0, 4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        lineHeight: 1.18,
        display: 'inline-block',
      }}
    >
      {text}
    </div>
  );
};

export const Rows = ({rows, startF, sizes, colors}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <div style={{direction: 'rtl', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16}}>
      {rows.map((r, i) => {
        const s = spring({frame: frame - startF - i * 5, fps, config: {damping: 200, stiffness: 120, mass: 1}});
        return (
          <div key={i} style={{overflow: 'hidden', padding: '0 6px'}}>
            <div
              style={{
                transform: `translateY(${(1 - s) * 115}%)`,
                fontFamily: 'KufiBlack',
                fontWeight: 900,
                fontSize: sizes[i] || sizes[0],
                color: colors[i] || colors[0],
                lineHeight: 1.12,
                letterSpacing: '-0.01em',
              }}
            >
              {r}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// The call to action on the last scene. It is drawn only when the job carries a cta
// string; an empty cta means no button at all, never a fallback word.
// The pill sizes its own text down to fit one line, so nothing is truncated.
// It arrives the way the design arrives: punched, dropped, dissolved or lifted.
export const CtaPill = ({th, bottom = 90, size = 44, font = 'KufiBlack', pad = '18px 46px', delay = 10, invert = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const d = useDesign(th);
  const text = String((th && th.cta) || '').trim();
  if (!text) return null;
  const f = frame - delay;
  const p = interpolate(f, [0, d.entry === 'snap' ? 7 : 15], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const drop = d.entry === 'card' ? spring({frame: f, fps, config: {damping: 12, stiffness: 170}}) : null;
  const opacity = drop != null ? Math.min(1, Math.max(0, drop * 1.5)) : p;
  let transform;
  if (d.entry === 'snap') transform = `scale(${1.34 - p * 0.34})`;
  else if (d.entry === 'card') transform = `translateY(${(1 - drop) * -48}px)`;
  else if (d.entry === 'dissolve') transform = `translateY(${(1 - p) * 20}px)`;
  else transform = `translateY(${(1 - p) * 32}px)`;
  const fs = Math.min(size, Math.max(26, Math.floor(780 / Math.max(1, text.length) / 0.62)));
  const bg = invert ? th.ink : th.accent;
  const fg = invert ? th.accent : th.ink;
  return (
    <div style={{position: 'absolute', bottom, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity, transform}}>
      <div style={{maxWidth: 880, background: bg, color: fg, fontFamily: font, fontSize: fs, lineHeight: 1.12, padding: pad, borderRadius: 999, whiteSpace: 'nowrap', direction: 'rtl', boxShadow: `0 16px 44px ${th.accent}44`}}>{text}</div>
    </div>
  );
};
