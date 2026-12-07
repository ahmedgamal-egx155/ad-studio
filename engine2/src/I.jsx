import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, spring, useVideoConfig, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {Fonts, useFonts, Grain, CtaPill} from './shared';
import {fitFor} from './lib/fit';
import {Skin, TypeSkin, beatFrames, hardCut} from './lib/motion';

// Concept 6 - fast cut rhythm. Everything lands on a beat: the picture hard-cuts
// every few frames, a number ticks down, the price slot stays empty on purpose.
// frames per beat: the cut rhythm is part of the style (see lib/motion.js)

const Beat = ({scene, th, idx, beatIndex, totalBeats, BEAT, isLast = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const dur = scene.durF + 14;
  const opOut = hardCut(th) ? 1 : interpolate(frame, [dur - 8, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const beat = Math.floor(frame / BEAT);
  const inBeat = frame % BEAT;
  const punch = interpolate(inBeat, [0, 3], [1.06, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const flash = interpolate(inBeat, [0, 2], [0.35, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const alt = beat % 2 === 0;
  const num = spring({frame: frame - 2, fps, config: {damping: 12, stiffness: 240}});
  const sceneBeats = Math.max(1, Math.floor(dur / BEAT));
  const tick = Math.max(1, 3 - Math.floor((frame % dur) / (dur / 3)));
  const cap = fitFor('countdown:caption', scene.caption);

  return (
    <AbsoluteFill style={{opacity: opOut, backgroundColor: th.ink}}>
      <AbsoluteFill style={{transform: `scale(${punch})`}}>
        <Img src={asset(scene.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: alt ? 'saturate(1.25) contrast(1.15)' : 'saturate(0.9) contrast(1.25) brightness(0.85)'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: alt ? 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.25) 60%, rgba(0,0,0,0.6) 100%)' : `linear-gradient(135deg, ${th.accent}33 0%, rgba(0,0,0,0.75) 60%)`}} />
      <AbsoluteFill style={{backgroundColor: '#fff', opacity: flash}} />

      <div style={{position: 'absolute', top: 130, right: 60, fontFamily: 'KufiBlack', fontSize: 150, color: alt ? th.accent : '#fff', transform: `scale(${num})`, lineHeight: 1}}>{tick}</div>

      {th.offerLabel ? (<div style={{position: 'absolute', top: 300, left: 60, padding: '10px 24px', borderRadius: 12, background: th.accent}}>
        <div style={{fontFamily: 'SansBold', fontSize: 24, letterSpacing: 4, color: th.ink}}>{th.offerLabel}</div>
      </div>) : null}

      <div style={{position: 'absolute', bottom: 470, left: 70, right: 70, direction: 'rtl'}}>
        <div style={{fontFamily: 'KufiBlack', fontSize: cap.size, color: '#fff', lineHeight: 1.22, textShadow: '0 8px 30px rgba(0,0,0,0.8)'}}><TypeSkin th={th} startF={4} index={idx}>{cap.lines.map((ln, i) => <div key={i} style={{whiteSpace: 'nowrap'}}>{ln}</div>)}</TypeSkin></div>
      </div>

      <div style={{position: 'absolute', bottom: 300, left: 70, right: 70, height: 130, borderRadius: 20, border: `4px dashed ${th.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26, background: 'rgba(0,0,0,0.35)'}}>
        <div style={{fontFamily: 'KufiBold', fontSize: 40, color: 'rgba(255,255,255,0.8)'}}>{th.priceLabel}</div>
        <div style={{fontFamily: 'KufiBlack', fontSize: 64, color: th.accent, letterSpacing: 8}}>— —</div>
      </div>

      {isLast && th.cta ? <CtaPill th={th} bottom={170} size={38} pad={'14px 40px'} /> : null}
      <div style={{position: 'absolute', bottom: 120, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 10}}>
        {Array.from({length: totalBeats}).map((_, i) => (
          <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: i <= beat ? th.accent : 'rgba(255,255,255,0.2)'}} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const Countdown = (props) => {
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  const BEAT = beatFrames(th);
  const totalBeats = Math.floor(tl.totalFrames / BEAT);
  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <Fonts />
      {tl.items.map((scene, i) => (
        <Sequence key={i} from={Math.max(0, scene.startF - 6)} durationInFrames={scene.durF + 20} name={`beat${i}`}>
          <Skin th={th} index={i} durF={scene.durF + 20}>
            <Beat scene={scene} th={th} idx={i} beatIndex={Math.floor(scene.startF / BEAT)} totalBeats={totalBeats} BEAT={BEAT} isLast={i === tl.items.length - 1} />
          </Skin>
        </Sequence>
      ))}
      {tl.items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={0.16} /> : null}
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};
