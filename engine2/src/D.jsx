import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, spring, useVideoConfig, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {Fonts, useFonts, Words, Grain, Vignette, CtaPill} from './shared';
import {fitFor} from './lib/fit';
import {requireScenes} from './lib/guard';
import {Skin, TypeSkin, hardCut} from './lib/motion';

// Concept 1 - before / after. The difference is the hero: one frame split in two,
// the same car dull and grey on one side, done and lit on the other.
const Split = ({a, b, th, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const wipe = interpolate(frame, [6, 34], [0.5, 0.5], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const reveal = interpolate(frame, [4, 30], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const divider = 0.5 + Math.sin(frame / 30) * 0.02;
  const slide = spring({frame: frame - 10, fps, config: {damping: 16, stiffness: 120}});
  const cap = fitFor('before-after:split', b.caption);
  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <AbsoluteFill style={{width: '50%', overflow: 'hidden'}}>
        <Img src={asset(a.photo)} style={{width: '200%', height: '100%', objectFit: 'cover', filter: 'grayscale(0.95) brightness(0.55) contrast(0.9)'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{left: '50%', width: '50%', overflow: 'hidden', clipPath: `inset(0 0 0 ${(1 - reveal) * 100}%)`}}>
        <Img src={asset(b.photo)} style={{width: '200%', height: '100%', objectFit: 'cover', marginLeft: '-100%', filter: 'saturate(1.15) contrast(1.08) brightness(1.05)'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{left: `${divider * 100}%`, width: 4, marginLeft: -2, background: th.accent, boxShadow: `0 0 40px ${th.accent}`}} />
      <div style={{position: 'absolute', top: 150, left: 60, fontFamily: 'KufiBlack', fontSize: 64, color: 'rgba(255,255,255,0.75)', transform: `translateX(${(1 - slide) * -60}px)`}}>{th.beforeLabel}</div>
      <div style={{position: 'absolute', top: 150, right: 60, fontFamily: 'KufiBlack', fontSize: 64, color: th.accent, opacity: reveal, transform: `translateX(${(1 - slide) * 60}px)`}}>{th.afterLabel}</div>
      <AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.1) 45%, rgba(0,0,0,0.5) 100%)'}} />
      <div style={{position: 'absolute', bottom: 210, left: 80, right: 80, direction: 'rtl'}}>
        <TypeSkin th={th} startF={12}><Words text={cap.text} lines={cap.lines} startF={16} size={cap.size} th={th} /></TypeSkin>
      </div>
      <Vignette strength={0.6} />
    </AbsoluteFill>
  );
};

const AfterShot = ({scene, th, showChip = true, isLast = false}) => {
  const frame = useCurrentFrame();
  const dur = scene.durF + 14;
  const opIn = hardCut(th) ? 1 : interpolate(frame, [0, 7], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const opOut = hardCut(th) ? 1 : interpolate(frame, [dur - 9, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const scale = interpolate(frame, [0, dur], [1.02, 1.12]);
  const cap = fitFor('before-after:after', scene.caption);
  return (
    <AbsoluteFill style={{opacity: opIn * opOut, backgroundColor: th.ink}}>
      <AbsoluteFill style={{transform: `scale(${scale})`}}>
        <Img src={asset(scene.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(1.1) contrast(1.05)'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.15) 55%, rgba(0,0,0,0.5) 100%)'}} />
      {showChip ? (
        <div style={{position: 'absolute', top: 150, right: 60, padding: '10px 26px', borderRadius: 30, background: th.accent}}>
          <div style={{fontFamily: 'KufiBlack', fontSize: 34, color: th.ink}}>{th.afterLabel}</div>
        </div>
      ) : null}
      <div style={{position: 'absolute', bottom: 210, left: 80, right: 80, direction: 'rtl'}}>
        <TypeSkin th={th} startF={2}><Words text={cap.text} lines={cap.lines} startF={4} size={cap.size} th={th} /></TypeSkin>
      </div>
      {isLast && th.cta ? <CtaPill th={th} bottom={90} size={44} /> : null}
      <Vignette strength={0.55} />
    </AbsoluteFill>
  );
};

export const BeforeAfter = (props) => {
  requireScenes(props, 1, 'E_NEEDS_AT_LEAST_ONE_PHOTO');
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  const items = tl.items;
  const pairEnd = items.length > 1 ? items[1].startF + items[1].durF + 12 : Math.round(tl.totalFrames * 0.4);
  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <Fonts />
      {items.length > 1 ? (
        <Sequence from={0} durationInFrames={pairEnd} name="beforeafter">
          <Skin th={th} index={0} durF={pairEnd}>
            <Split a={items[0]} b={items[1]} th={th} dur={pairEnd} />
          </Skin>
        </Sequence>
      ) : null}
      {/* One photo: no before/after split, the single photo plays full frame as the after shot. */}
      {items.length === 1 ? (
        <Sequence from={0} durationInFrames={tl.totalFrames} name="single">
          <Skin th={th} index={0} durF={tl.totalFrames}>
            <AfterShot scene={items[0]} th={th} showChip={false} isLast />
          </Skin>
        </Sequence>
      ) : null}
      {items.slice(2).map((scene, i) => (
        <Sequence key={i} from={Math.max(0, scene.startF - 6)} durationInFrames={scene.durF + 20} name={`after${i}`}>
          <Skin th={th} index={i + 2} durF={scene.durF + 20}>
            <AfterShot scene={scene} th={th} isLast={i === items.length - 3} />
          </Skin>
        </Sequence>
      ))}
      {items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={0.15} /> : null}
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};
