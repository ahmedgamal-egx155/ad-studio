import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {splitRows, rowSize} from './lib/text';
import {Fonts, useFonts, Rows, Grain, Vignette} from './shared';

// Template 2 - the text is the hero, the photo is a dim drifting backdrop.
const Bg = ({scene, dur}) => {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, dur], [-30, 30]);
  const opIn = interpolate(frame, [0, 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const opOut = interpolate(frame, [dur - 10, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: opIn * opOut}}>
      <Img
        src={asset(scene.photo)}
        style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(1.22) translateX(${drift}px)`, filter: 'blur(16px) brightness(0.34) saturate(0.85)'}}
      />
    </AbsoluteFill>
  );
};

const Panel = ({scene, idx, th}) => {
  const frame = useCurrentFrame();
  const dur = scene.durF + 20;
  const contentOp =
    interpolate(frame, [8, 15], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) *
    interpolate(frame, [dur - 16, dur - 8], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const rows = splitRows(scene.caption, scene.rows);
  const size = rowSize(rows, rows.length > 2 ? 96 : 112, 54);
  const colors = rows.map((r, i) => (i === rows.length - 1 && rows.length > 1 ? th.accent : '#ffffff'));
  const sizes = rows.map((r, i) => (i === rows.length - 1 && rows.length > 2 ? Math.round(size * 0.55) : size));
  const sweep = interpolate(frame, [2, 22], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const labelOp = interpolate(frame, [0, 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{backgroundColor: 'rgba(0,0,0,0.35)'}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 6, background: 'rgba(255,255,255,0.14)'}} />
      <div style={{position: 'absolute', top: 0, right: 0, height: 6, width: `${sweep * 100}%`, background: th.accent}} />
      <div style={{position: 'absolute', top: 150, right: 72, opacity: labelOp, fontFamily: 'SansBold', fontSize: 24, letterSpacing: 7, color: 'rgba(255,255,255,0.75)'}}>{th.brand}</div>
      <div style={{position: 'absolute', top: 150, left: 72, opacity: labelOp, fontFamily: 'KufiMed', fontSize: 26, color: 'rgba(255,255,255,0.6)'}}>{th.location}</div>
      <div style={{position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 70px', opacity: contentOp}}>
        <Rows rows={rows} startF={3} sizes={sizes} colors={colors} />
      </div>
      <div style={{position: 'absolute', bottom: 118, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{width: 90, height: 6, background: th.accent, opacity: 0.9, borderRadius: 3}} />
      </div>
    </AbsoluteFill>
  );
};

export const BigType = (props) => {
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <Fonts />
      {tl.items.map((scene, idx) => (
        <Sequence key={'bg' + idx} from={Math.max(0, scene.startF - 8)} durationInFrames={scene.durF + 20} name={`bg${idx + 1}`}>
          <Bg scene={scene} dur={scene.durF + 20} />
        </Sequence>
      ))}
      {tl.items.map((scene, idx) => (
        <Sequence key={'p' + idx} from={Math.max(0, scene.startF - 8)} durationInFrames={scene.durF + 20} name={`scene${idx + 1}`}>
          <Panel scene={scene} idx={idx} th={th} />
        </Sequence>
      ))}
      {tl.items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={props.musicVolume != null ? props.musicVolume : 0.2} /> : null}
      <Vignette strength={0.6} />
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
