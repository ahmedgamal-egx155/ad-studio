import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, spring, useVideoConfig, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {Fonts, useFonts, Grain, CtaPill} from './shared';
import {fitFor} from './lib/fit';
import {Skin, TypeSkin, hardCut} from './lib/motion';

// Concept 3 - motion graphics. Numbered shapes draw themselves: a ring strokes on,
// the number pops inside it, a connector line grows to the next step, dots fill.
const Step = ({scene, th, idx, total, isLast = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ring = interpolate(frame, [2, 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const cap = fitFor('steps:caption', scene.caption);
  const dotGap = total > 8 ? 8 : 18;
  const dotW = total > 8 ? 18 : 26;
  const num = spring({frame: frame - 10, fps, config: {damping: 10, stiffness: 200}});
  const photo = spring({frame: frame - 6, fps, config: {damping: 18, stiffness: 120}});
  const line = interpolate(frame, [14, 34], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const dur = scene.durF + 16;
  const opOut = hardCut(th) ? 1 : interpolate(frame, [dur - 10, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const R = 92;
  const C = 2 * Math.PI * R;

  return (
    <AbsoluteFill style={{opacity: opOut, backgroundColor: th.ink}}>
      <AbsoluteFill style={{background: `linear-gradient(160deg, ${th.ink} 0%, #171512 55%, ${th.ink} 100%)`}} />
      <div style={{position: 'absolute', top: 200, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{position: 'relative', width: 240, height: 240}}>
          <svg width="240" height="240" viewBox="0 0 240 240">
            <circle cx="120" cy="120" r={R} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="10" />
            <circle
              cx="120"
              cy="120"
              r={R}
              fill="none"
              stroke={th.accent}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - ring)}
              transform="rotate(-90 120 120)"
            />
          </svg>
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'KufiBlack', fontSize: 120, color: '#fff', transform: `scale(${num})`}}>{idx + 1}</div>
        </div>
      </div>

      <div style={{position: 'absolute', top: 470, left: 0, right: 0, textAlign: 'center', fontFamily: 'SansBold', fontSize: 24, letterSpacing: 10, color: 'rgba(255,255,255,0.5)'}}>{th.stepWord} {idx + 1} {th.ofWord} {total}</div>

      <div style={{position: 'absolute', top: 560, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{width: 760, height: 620, borderRadius: 40, overflow: 'hidden', border: `6px solid ${th.accent}`, transform: `scale(${0.9 + photo * 0.1})`, opacity: photo}}>
          <Img src={asset(scene.photo)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        </div>
      </div>

      <div style={{position: 'absolute', bottom: 300, left: 100, right: 100, direction: 'rtl', textAlign: 'center', fontFamily: 'KufiBlack', fontSize: cap.size, color: '#fff', lineHeight: 1.25, opacity: photo}}>
        <TypeSkin th={th} startF={4} index={idx}>{cap.lines.map((ln, i) => <div key={i} style={{whiteSpace: 'nowrap'}}>{ln}</div>)}</TypeSkin>
      </div>

      {isLast && th.cta ? <CtaPill th={th} bottom={80} size={40} pad={'14px 42px'} /> : null}
      <div style={{position: 'absolute', bottom: 190, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: dotGap}}>
        {Array.from({length: total}).map((_, i) => (
          <div
            key={i}
            style={{
              width: i === idx ? Math.max(48, dotW * 2.8) : dotW,
              height: 12,
              borderRadius: 6,
              background: i < idx ? th.accent : i === idx ? th.accent : 'rgba(255,255,255,0.22)',
              transform: `scaleX(${i === idx ? 0.4 + line * 0.6 : 1})`,
              opacity: i > idx ? 0.5 : 1,
            }}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const Steps = (props) => {
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  // Any number of steps: the count comes from the job, nothing is capped or dropped.
  const total = Math.max(1, tl.items.length);
  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <Fonts />
      {tl.items.map((scene, i) => (
        <Sequence key={i} from={Math.max(0, scene.startF - 8)} durationInFrames={scene.durF + 22} name={`step${i + 1}`}>
          <Skin th={th} index={i} durF={scene.durF + 22}>
            <Step scene={scene} th={th} idx={i} total={total} isLast={i === tl.items.length - 1} />
          </Skin>
        </Sequence>
      ))}
      {tl.items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={0.16} /> : null}
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};
