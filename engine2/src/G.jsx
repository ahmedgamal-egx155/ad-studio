import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, useVideoConfig, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {Fonts, useFonts, Grain, Vignette, CtaPill} from './shared';
import {fitFor} from './lib/fit';
import {Skin, TypeSkin, hardCut} from './lib/motion';

// Concept 4 - layered parallax. Three planes move at three speeds: the backdrop
// crawls, the mid band slides, the foreground card and type rush past.
const Layers = ({scene, th, idx, isLast = false}) => {
  const frame = useCurrentFrame();
  const dur = scene.durF + 16;
  const opIn = hardCut(th) ? 1 : interpolate(frame, [0, 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const opOut = hardCut(th) ? 1 : interpolate(frame, [dur - 10, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const bgY = -frame * 0.55;
  const midY = 260 - frame * 1.6;
  const fgY = 120 - frame * 2.9;
  const dir = idx % 2 === 0 ? 1 : -1;
  const after = frame >= Math.round(scene.durF * 0.5);
  const flipF = Math.round(scene.durF * 0.5);
  const tagPop = interpolate(frame, [flipF - 1, flipF + 3], [0.72, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const cap = fitFor('comparison:caption', scene.caption);

  return (
    <AbsoluteFill style={{opacity: opIn * opOut, backgroundColor: th.ink, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translateY(${bgY}px) scale(1.35)`, filter: 'grayscale(0.85) brightness(0.42)'}}>
        <Img src={asset(scene.photo)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>

      <div style={{position: 'absolute', left: 0, right: 0, top: midY, height: 300, background: th.accent, opacity: 0.92, transform: `rotate(${dir * 4}deg) scale(1.2)`}} />

      <div style={{position: 'absolute', top: fgY, left: 60, right: 60, height: 640, borderRadius: 44, overflow: 'hidden', border: `8px solid #fff`, boxShadow: '0 40px 90px rgba(0,0,0,0.6)'}}>
        <Img src={asset(scene.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: after ? 'saturate(1.18) contrast(1.1)' : 'grayscale(0.92) brightness(0.78)'}} />
        <div style={{position: 'absolute', inset: 0, background: th.accent, opacity: after ? 0 : 0.06}} />
      </div>

      <div style={{position: 'absolute', top: fgY + 52, right: 104, transform: `scale(${tagPop})`, fontFamily: 'KufiBlack', fontSize: 40, color: after ? th.ink : 'rgba(255,255,255,0.95)', background: after ? th.accent : 'rgba(0,0,0,0.55)', padding: '10px 28px', borderRadius: 16, whiteSpace: 'nowrap', border: after ? 'none' : '2px solid rgba(255,255,255,0.35)'}}>{after ? th.withLabel : th.withoutLabel}</div>

      <div style={{position: 'absolute', top: 900, left: 70, right: 70, direction: 'rtl', fontFamily: 'KufiBlack', fontSize: cap.size, color: '#fff', lineHeight: 1.24, textShadow: '0 10px 34px rgba(0,0,0,0.75)'}}>
        <TypeSkin th={th} startF={6} index={idx}>{cap.lines.map((ln, i) => <div key={i} style={{whiteSpace: 'nowrap'}}>{ln}</div>)}</TypeSkin>
      </div>

      {isLast && th.cta ? <CtaPill th={th} bottom={200} size={40} pad={'14px 42px'} /> : null}
      <div style={{position: 'absolute', bottom: 120, left: 0, right: 0, textAlign: 'center', fontFamily: 'SansBold', fontSize: 24, letterSpacing: 8, color: 'rgba(255,255,255,0.8)'}}>{th.brand}</div>
      <Vignette strength={0.55} />
    </AbsoluteFill>
  );
};

export const Comparison = (props) => {
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <Fonts />
      {tl.items.map((scene, i) => (
        <Sequence key={i} from={Math.max(0, scene.startF - 8)} durationInFrames={scene.durF + 22} name={`layer${i}`}>
          <Skin th={th} index={i} durF={scene.durF + 22}>
            <Layers scene={scene} th={th} idx={i} isLast={i === tl.items.length - 1} />
          </Skin>
        </Sequence>
      ))}
      {tl.items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={0.15} /> : null}
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
