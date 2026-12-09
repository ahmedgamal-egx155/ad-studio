import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, spring, useVideoConfig, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {Fonts, useFonts, Words, Grain, Vignette} from './shared';

// Template 1 - full-bleed photo, one caption at a time.
// Scenes never share a frame: each shot ends where the next begins, so two captions
// can never be on screen together.
const Shot = ({scene, idx, tailFrames, th}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const dur = scene.durF + Math.max(0, tailFrames || 0);
  const z0 = idx === 0 ? 1.3 : 1.045;
  const z1 = idx === 0 ? 1.06 : 1.16;
  const scale = interpolate(frame, [0, dur], [z0, z1]);
  const ty = interpolate(frame, [0, dur], [idx % 2 === 0 ? -14 : 14, idx % 2 === 0 ? 10 : -10]);
  const opIn = interpolate(frame, [0, 6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const opOut = interpolate(frame, [dur - 5, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const barS = spring({frame: frame - 5, fps, config: {damping: 14, stiffness: 150}});
  const big = scene.caption.length > 34 ? 66 : 78;

  return (
    <AbsoluteFill style={{opacity: opIn * opOut, backgroundColor: th.ink}}>
      <AbsoluteFill style={{transform: `scale(${scale}) translateY(${ty}px)`}}>
        <Img src={asset(scene.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(1.06) contrast(1.07) brightness(1.02)'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.55) 26%, rgba(0,0,0,0.10) 58%, rgba(0,0,0,0.55) 100%)'}} />
      <Vignette strength={0.75} />

      <div style={{position: 'absolute', top: 96, right: 64, display: 'flex', alignItems: 'center', gap: 14}}>
        <div style={{width: 12, height: 12, borderRadius: 6, background: th.accent}} />
        <div style={{fontFamily: 'SansBold', fontSize: 26, letterSpacing: 5, color: 'rgba(255,255,255,0.92)'}}>{th.brand}</div>
      </div>
      <div style={{position: 'absolute', top: 96, left: 64, fontFamily: 'KufiMed', fontSize: 26, color: 'rgba(255,255,255,0.72)'}}>{th.location}</div>

      <div style={{position: 'absolute', top: 1080, left: 0, right: 0, padding: '0 84px', display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <div style={{width: 132, height: 9, background: th.accent, transform: `scaleX(${barS})`, marginBottom: 30, borderRadius: 4}} />
        <Words text={scene.caption} startF={5} size={big} th={th} />
      </div>
    </AbsoluteFill>
  );
};

const EndCard = ({th, cta}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = spring({frame, fps, config: {damping: 200}});
  const sweep = interpolate(frame, [4, 26], [0, 1], {extrapolateRight: 'clamp'});
  const ctaIn = interpolate(frame, [14, 26], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{backgroundColor: th.ink, opacity: a}}>
      <AbsoluteFill style={{background: `radial-gradient(80% 60% at 50% 40%, ${th.accent}24 0%, rgba(0,0,0,0) 70%)`}} />
      <div style={{position: 'absolute', top: 560, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
        <div style={{width: 220, height: 10, background: th.accent, transform: `scaleX(${sweep})`, borderRadius: 5}} />
        <div style={{fontFamily: 'KufiBlack', fontWeight: 900, fontSize: 116, color: '#fff', letterSpacing: 2, direction: 'ltr'}}>{th.brand}</div>
        <div style={{fontFamily: 'KufiBold', fontSize: 46, color: 'rgba(255,255,255,0.86)'}}>{th.tagline}</div>
        <div style={{fontFamily: 'SansBold', fontSize: 72, color: th.accent, direction: 'ltr', letterSpacing: 2, marginTop: 26}}>{th.phone}</div>
        {cta ? (
          <div style={{opacity: ctaIn, marginTop: 30, padding: '26px 62px', borderRadius: 999, background: th.accent, color: '#141414', fontFamily: 'KufiBold', fontSize: 54, boxShadow: `0 18px 50px ${th.accent}59`}}>{cta}</div>
        ) : null}
        <div style={{fontFamily: 'KufiMed', fontSize: 34, color: 'rgba(255,255,255,0.6)'}}>{th.services}</div>
      </div>
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};

export const FullBleed = (props) => {
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  const endFrom = Math.max(0, tl.totalFrames - Math.min(74, Math.round(tl.endCardFrames)));
  const gapF = Math.max(0, Math.round((Number(props.gapSeconds) || 0.3) * tl.fps));
  const last = tl.items.length - 1;

  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <Fonts />
      {tl.items.map((scene, idx) => {
        // Each shot runs from its own start to the next scene's start (or to the end card),
        // so one caption leaves the screen before the next arrives.
        const endAt = idx === last ? endFrom : tl.items[idx + 1].startF;
        const tail = Math.max(0, endAt - (scene.startF + scene.durF));
        return (
          <Sequence key={idx} from={Math.max(0, scene.startF)} durationInFrames={scene.durF + tail} name={`scene${idx + 1}`}>
            <Shot scene={scene} idx={idx} tailFrames={tail} th={th} />
          </Sequence>
        );
      })}
      <Sequence from={endFrom} durationInFrames={Math.max(1, tl.totalFrames - endFrom)}>
        <EndCard th={th} cta={props.cta} />
      </Sequence>
      {tl.items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={props.musicVolume != null ? props.musicVolume : 0.17} /> : null}
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};
