import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, spring, useVideoConfig, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {Fonts, useFonts, Grain, Vignette, CtaPill} from './shared';
import {fitFor} from './lib/fit';
import {Skin, TypeSkin, typeSpeed, hardCut} from './lib/motion';

// Concept 5 - typing. The line arrives as a written message: characters appear one
// by one with a caret, the bubble springs in, then the garage answers underneath.
const Typewriter = ({text, lines, startF, cps = 22, size = 46, color = '#111'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rows = Array.isArray(lines) && lines.length ? lines : [String(text || '')];
  const full = rows.join(' ');
  const chars = Math.max(0, Math.floor(((frame - startF) / fps) * cps));
  const caret = Math.floor((frame / (fps * 0.5)) % 2) === 0;
  const done = chars >= full.length;
  let budget = chars;
  const shownRows = rows.map((r) => {
    const take = Math.max(0, Math.min(r.length, budget));
    budget -= r.length + 1;
    return r.slice(0, take);
  });
  let caretRow = shownRows.findIndex((r, i) => r.length < rows[i].length);
  if (caretRow === -1) caretRow = rows.length - 1;
  return (
    <div style={{direction: 'rtl', fontFamily: 'KufiBold', fontSize: size, lineHeight: 1.45, color}}>
      {shownRows.map((r, i) => (
        <div key={i} style={{whiteSpace: 'nowrap'}}>
          {r}
          {i === caretRow ? <span style={{opacity: done ? 0 : (caret ? 1 : 0), color: '#666'}}>|</span> : null}
        </div>
      ))}
    </div>
  );
};

const Chat = ({scene, th, idx, isLast}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const dur = scene.durF + 16;
  const opOut = hardCut(th) ? 1 : interpolate(frame, [dur - 10, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const bubble = spring({frame: frame - 4, fps, config: {damping: 15, stiffness: 170}});
  const reply = spring({frame: frame - Math.round(scene.durF * 0.55), fps, config: {damping: 14, stiffness: 160}});
  const typing = frame > Math.round(scene.durF * 0.35) && frame < Math.round(scene.durF * 0.55);
  const cap = fitFor('customer-voice:message', scene.caption);
  // Nothing is drawn for a reply the job never supplied.
  const replyLine = th.replyText || (isLast ? th.phone : th.tagline);
  // A phone number is one unbreakable run of digits: keep it on one line and shrink it
  // only if it is longer than the bubble can hold, so the bubble always fits the number.
  const replyText = String(replyLine || '').trim();
  const replyIsNumber = /^[0-9\u0660-\u0669+\-\s]+$/.test(replyText);
  const replySize = replyIsNumber
    ? Math.min(40, Math.max(24, Math.floor((830 - 68) / Math.max(1, replyText.length) / 0.66)))
    : 40;
  // A number gets an explicit width: it is one unbreakable run, and the bubble has to hold
  // it with padding on both sides whatever its length.
  const replyBoxW = replyIsNumber ? Math.min(830, 68 + Math.ceil(replyText.length * replySize * 0.6)) : null;
  const replyStart = Math.round(scene.durF * 0.55);
  const replyBox = {background: th.accent, borderRadius: '10px 34px 34px 34px', padding: '30px 34px', boxSizing: 'border-box', width: replyBoxW || undefined, boxShadow: '0 20px 60px rgba(0,0,0,0.45)'};
  const replyBody = replyIsNumber
    ? <div style={{width: 'max-content', margin: '0 auto', direction: 'ltr', unicodeBidi: 'isolate', fontFamily: 'KufiBlack', fontSize: replySize, color: th.ink, lineHeight: 1.35, whiteSpace: 'nowrap'}}>{replyText}</div>
    : <div style={{direction: 'rtl', fontFamily: 'KufiBlack', fontSize: replySize, color: th.ink, lineHeight: 1.35}}>{replyLine}</div>;
  // A phone number takes its entrance on the bubble instead of on the glyphs: the digits
  // never cross the bubble's own edge, so no digit is cut while the line arrives.
  const replyBubble = replyIsNumber
    ? <TypeSkin th={th} startF={replyStart} index={idx} plain><div style={replyBox}>{replyBody}</div></TypeSkin>
    : <div style={replyBox}><TypeSkin th={th} startF={replyStart} index={idx} plain>{replyBody}</TypeSkin></div>;

  return (
    <AbsoluteFill style={{opacity: opOut, backgroundColor: '#0E1113'}}>
      <AbsoluteFill style={{opacity: 0.35}}>
        <Img src={asset(scene.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(3px) brightness(0.6)'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(to bottom, rgba(10,12,14,0.85) 0%, rgba(10,12,14,0.55) 40%, rgba(10,12,14,0.9) 100%)'}} />

      <div style={{position: 'absolute', top: 700, right: 60, display: 'flex', alignItems: 'center', gap: 16}}>
        <div style={{width: 64, height: 64, borderRadius: 32, background: th.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'KufiBlack', fontSize: 30, color: th.ink}}>{th.customerInitial}</div>
        <div style={{fontFamily: 'KufiBold', fontSize: 32, color: 'rgba(255,255,255,0.9)'}}>{th.customerName}</div>
      </div>

      <div style={{position: 'absolute', top: 870, right: 56, maxWidth: 830, width: 'fit-content', transform: `scale(${0.92 + bubble * 0.08})`, opacity: bubble, transformOrigin: 'top right'}}>
        <div style={{background: '#FFFFFF', borderRadius: '34px 10px 34px 34px', padding: '34px 38px', boxShadow: '0 20px 60px rgba(0,0,0,0.45)'}}>
          <Typewriter text={cap.text} lines={cap.lines} startF={8} cps={typeSpeed(th)} size={cap.size} color="#111" />
        </div>
        <div style={{textAlign: 'right', fontFamily: 'KufiMed', fontSize: 24, color: 'rgba(255,255,255,0.5)', marginTop: 12, direction: 'rtl'}}>الآن</div>
      </div>

      {typing ? (
        <div style={{position: 'absolute', top: 1180, left: 90, display: 'flex', gap: 10, alignItems: 'center'}}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{width: 14, height: 14, borderRadius: 7, background: th.accent, opacity: 0.4 + 0.6 * Math.abs(Math.sin((frame / 4) + i))}} />
          ))}
        </div>
      ) : null}

      <div style={{position: 'absolute', top: 1250, left: 56, right: 56, display: 'flex', justifyContent: 'flex-start', transform: `translateY(${(1 - reply) * 40}px)`, opacity: reply, transformOrigin: 'top left'}}>
        <div style={{display: 'flex', flexDirection: 'column', maxWidth: 830, minWidth: 0}}>
          {replyLine ? replyBubble : null}
          <div style={{textAlign: 'right', fontFamily: 'KufiMed', fontSize: 24, color: 'rgba(255,255,255,0.55)', marginTop: 12}}>الآن</div>
        </div>
      </div>

      {isLast && th.cta ? <CtaPill th={th} bottom={210} size={40} pad={'14px 42px'} /> : null}
      <div style={{position: 'absolute', bottom: 110, left: 0, right: 0, textAlign: 'center', fontFamily: 'SansBold', fontSize: 22, letterSpacing: 8, color: 'rgba(255,255,255,0.4)'}}>{th.brand}</div>
      <Vignette strength={0.5} />
    </AbsoluteFill>
  );
};

export const CustomerVoice = (props) => {
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  return (
    <AbsoluteFill style={{backgroundColor: '#0E1113'}}>
      <Fonts />
      {tl.items.map((scene, i) => (
        <Sequence key={i} from={Math.max(0, scene.startF - 8)} durationInFrames={scene.durF + 22} name={`msg${i}`}>
          <Skin th={th} index={i} durF={scene.durF + 22}>
            <Chat scene={scene} th={th} idx={i} isLast={i === tl.items.length - 1} />
          </Skin>
        </Sequence>
      ))}
      {tl.items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={0.12} /> : null}
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};
