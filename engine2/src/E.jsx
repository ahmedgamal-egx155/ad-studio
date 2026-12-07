import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, spring, useVideoConfig, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {Fonts, useFonts, Grain, Vignette, CtaPill} from './shared';
import {fitFor} from './lib/fit';
import {Skin, TypeSkin, hardCut} from './lib/motion';

// Concept 2 - question and answer, kinetic type.
// Scenes alternate: even index is a question on a dark card, odd index is its answer
// on an accent card. The words themselves are the animation: each one flies in from
// its own direction, overshoots, rotates, settles, then keeps breathing on screen.
const Kinetic = ({text, lines, startF, size, color, align = 'center'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rows = Array.isArray(lines) && lines.length ? lines : [String(text || '')];
  let wordIndex = 0;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', gap: '0.04em', direction: 'rtl'}}>
      {rows.map((row, ri) => (
      <div key={ri} style={{display: 'flex', gap: '0.22em', whiteSpace: 'nowrap', justifyContent: align === 'center' ? 'center' : 'flex-start'}}>
      {row.split(' ').filter(Boolean).map((w) => {
        const i = wordIndex++;
        const delay = startF + i * 3;
        const s = spring({frame: frame - delay, fps, config: {damping: 11, stiffness: 210, mass: 0.55}});
        const dir = i % 2 === 0 ? 1 : -1;
        const rot = (1 - s) * 14 * dir;
        const y = (1 - s) * 90 * (i % 3 === 0 ? 1 : -0.6);
        const x = (1 - s) * 70 * dir;
        const breathe = Math.sin((frame - delay) / 22 + i) * 0.012;
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              fontFamily: 'KufiBlack',
              fontWeight: 900,
              fontSize: size,
              lineHeight: 1.16,
              color,
              opacity: s,
              transform: `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${0.7 + s * 0.3 + breathe})`,
              filter: `blur(${(1 - s) * 6}px)`,
              textShadow: '0 8px 30px rgba(0,0,0,0.55)',
            }}
          >
            {w}
          </span>
        );
      })}
      </div>
      ))}
    </div>
  );
};

const Question = ({scene, th}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const mark = spring({frame: frame - 20, fps, config: {damping: 9, stiffness: 160}});
  const cap = fitFor('question-answer:question', scene.caption);
  const drift = Math.sin(frame / 26) * 8;
  const dur = scene.durF + 18;
  const opOut = hardCut(th) ? 1 : interpolate(frame, [dur - 8, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: opOut, backgroundColor: th.ink}}>
      <AbsoluteFill style={{background: `radial-gradient(70% 50% at 50% 42%, ${th.accent}22 0%, rgba(0,0,0,0) 72%)`}} />
      <div style={{position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 84px'}}>
        <TypeSkin th={th} startF={1} index={0}><Kinetic text={cap.text} lines={cap.lines} startF={2} size={cap.size} color="#fff" /></TypeSkin>
      </div>
      <div style={{position: 'absolute', bottom: 240 + drift, left: 0, right: 0, textAlign: 'center', fontFamily: 'KufiBlack', fontSize: 300, color: th.accent, transform: `scale(${mark}) rotate(${(1 - mark) * -20}deg)`, opacity: 0.18}}>؟</div>
    </AbsoluteFill>
  );
};

const Answer = ({scene, th, isLast = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const bg = spring({frame: frame - 2, fps, config: {damping: 200, stiffness: 120}});
  const cap = fitFor('question-answer:answer', scene.caption);
  const dur = scene.durF + 18;
  const opOut = hardCut(th) ? 1 : interpolate(frame, [dur - 8, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: opOut, backgroundColor: th.accent}}>
      <AbsoluteFill style={{transform: `scale(${0.95 + bg * 0.05})`, backgroundColor: th.accent}} />
      <div style={{position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 76px'}}>
        <TypeSkin th={th} startF={1} index={1}><Kinetic text={cap.text} lines={cap.lines} startF={2} size={cap.size} color={th.ink} /></TypeSkin>
      </div>
      {isLast && th.cta ? <CtaPill th={th} bottom={150} size={46} invert /> : null}
    </AbsoluteFill>
  );
};

export const QuestionAnswer = (props) => {
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <Fonts />
      {tl.items.map((scene, i) => (
        <Sequence key={i} from={Math.max(0, scene.startF - 6)} durationInFrames={scene.durF + 24} name={`qa${i}`}>
          <Skin th={th} index={i} durF={scene.durF + 24}>
            {i % 2 === 0 ? <Question scene={scene} th={th} /> : <Answer scene={scene} th={th} isLast={i === tl.items.length - 1} />}
          </Skin>
        </Sequence>
      ))}
      {tl.items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={0.12} /> : null}
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
