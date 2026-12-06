import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, interpolate, spring, useVideoConfig, Img} from 'remotion';
import {computeTimeline} from './lib/timing';
import {asset, theme} from './lib/assets';
import {splitRows} from './lib/text';
import {Fonts, useFonts, PopWord, Grain} from './shared';

// Template 3 - hard cuts, bold colour cards, photo insets, CTA end card.
const Wipe = ({children, dur = 6}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{clipPath: `inset(0 0 0 ${(1 - p) * 100}%)`}}>{children}</AbsoluteFill>;
};

const TypeCard = ({big, small, pal, scene, th}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 13, stiffness: 190, mass: 0.7}});
  const bigSize = big.length > 14 ? 96 : 120;
  return (
    <AbsoluteFill style={{backgroundColor: pal.bg}}>
      <AbsoluteFill style={{background: 'radial-gradient(70% 45% at 50% 42%, rgba(255,255,255,0.10) 0%, rgba(0,0,0,0) 70%)'}} />
      <div style={{position: 'absolute', top: 128, right: 0, left: 0, display: 'flex', justifyContent: 'center', fontFamily: 'SansBold', fontSize: 24, letterSpacing: 8, color: pal.fg, opacity: 0.55}}>{th.brand}</div>
      <div style={{position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 76px', gap: 18}}>
        <div style={{transform: `scale(${0.9 + p * 0.1})`}}>
          <PopWord text={big} startF={1} size={bigSize} color={pal.fg} />
        </div>
        {small ? (
          <div style={{transform: `scale(${0.94 + p * 0.06})`, opacity: interpolate(frame, [5, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
            <div style={{direction: 'rtl', fontFamily: 'KufiBold', fontWeight: 700, fontSize: 58, color: pal.accent, background: pal.bg === th.accent ? 'rgba(0,0,0,0.08)' : `${th.accent}24`, padding: '10px 30px', borderRadius: 16, lineHeight: 1.2}}>{small}</div>
          </div>
        ) : null}
      </div>
      <div style={{position: 'absolute', bottom: 110, left: 0, right: 0, textAlign: 'center', fontFamily: 'KufiMed', fontSize: 30, color: pal.fg, opacity: 0.6}}>{scene.caption}</div>
    </AbsoluteFill>
  );
};

const PhotoCard = ({big, small, scene, th}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 15, stiffness: 170, mass: 0.8}});
  const zoom = interpolate(frame, [0, scene.durF + 8], [1.04, 1.14]);
  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
        <div style={{width: 900, height: 900, borderRadius: 48, overflow: 'hidden', border: `8px solid ${th.accent}`, transform: `scale(${0.92 + p * 0.08})`}}>
          <Img src={asset(scene.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`}} />
        </div>
      </AbsoluteFill>
      <div style={{position: 'absolute', top: 210, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
        <div style={{fontFamily: 'KufiBlack', fontWeight: 900, fontSize: 92, color: '#fff', textShadow: '0 6px 24px rgba(0,0,0,0.8)', direction: 'rtl'}}>{big}</div>
        <div style={{fontFamily: 'KufiBold', fontSize: 50, color: th.accent, direction: 'rtl'}}>{small}</div>
      </div>
      <div style={{position: 'absolute', bottom: 120, left: 0, right: 0, textAlign: 'center', fontFamily: 'SansBold', fontSize: 26, letterSpacing: 7, color: 'rgba(255,255,255,0.6)'}}>{th.brand} · {th.location}</div>
    </AbsoluteFill>
  );
};

const CTACard = ({th}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 12, stiffness: 160}});
  return (
    <AbsoluteFill style={{backgroundColor: th.accent}}>
      <div style={{position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24, padding: '0 90px', boxSizing: 'border-box'}}>
        <div style={{fontFamily: 'KufiBlack', fontWeight: 900, fontSize: 92, color: th.ink, direction: 'ltr', whiteSpace: 'nowrap', letterSpacing: 1, textAlign: 'center', maxWidth: '100%', transform: `scale(${0.94 + p * 0.06})`}}>{th.brand}</div>
        <div style={{fontFamily: 'KufiBold', fontSize: 54, color: th.ink, opacity: 0.85}}>{th.tagline}</div>
        <div style={{fontFamily: 'SansBold', fontSize: 96, color: th.ink, direction: 'ltr', marginTop: 18, letterSpacing: 3}}>{th.phone}</div>
        <div style={{fontFamily: 'KufiMed', fontSize: 38, color: 'rgba(0,0,0,0.72)', marginTop: 6}}>{th.services}</div>
        <div style={{fontFamily: 'KufiBold', fontSize: 42, color: th.ink, marginTop: 10, background: 'rgba(0,0,0,0.1)', padding: '8px 26px', borderRadius: 14}}>{th.location}</div>
      </div>
    </AbsoluteFill>
  );
};

export const OfferCards = (props) => {
  useFonts();
  const th = theme(props);
  const tl = computeTimeline(props);
  const palettes = [
    {bg: th.ink, fg: '#FFFFFF', accent: th.accent},
    {bg: th.accent, fg: th.ink, accent: th.ink},
    {bg: '#EFEFEF', fg: th.ink, accent: th.ink},
  ];
  const cards = [];
  tl.items.forEach((scene, idx) => {
    const rows = splitRows(scene.caption, scene.rows);
    const big = rows[0] || scene.caption;
    const small = rows.slice(1).join(' ');
    const half = Math.ceil(scene.durF / 2);
    cards.push({from: Math.max(0, scene.startF - 5), dur: half + 6, kind: 'type', big, small, pal: palettes[idx % palettes.length], scene});
    cards.push({from: scene.startF + half, dur: scene.durF - half + 8, kind: 'photo', big, small, scene});
  });
  const endFrom = Math.max(0, tl.totalFrames - Math.min(78, Math.round(tl.endCardFrames)));

  return (
    <AbsoluteFill style={{backgroundColor: th.ink}}>
      <Fonts />
      <Sequence from={0} durationInFrames={Math.max(1, tl.items.length ? tl.items[0].startF + 6 : 6)}>
        <AbsoluteFill style={{backgroundColor: th.accent}}>
          <div style={{position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <PopWord text={th.brand} startF={0} size={th.brand.length > 10 ? 96 : 150} color={th.ink} />
          </div>
        </AbsoluteFill>
      </Sequence>
      {cards.map((card, i) => (
        <Sequence key={i} from={card.from} durationInFrames={card.dur} name={`${card.kind}${i}`}>
          <Wipe>{card.kind === 'type' ? <TypeCard {...card} th={th} /> : <PhotoCard {...card} th={th} />}</Wipe>
        </Sequence>
      ))}
      <Sequence from={endFrom} durationInFrames={tl.totalFrames - endFrom}>
        <Wipe dur={5}>
          <CTACard th={th} />
        </Wipe>
      </Sequence>
      {tl.items.map((s, i) => (
        <Sequence key={'a' + i} from={s.startF} durationInFrames={s.durF + 30}>
          <Audio src={asset(s.audio)} />
        </Sequence>
      ))}
      {props.music ? <Audio src={asset(props.music)} volume={props.musicVolume != null ? props.musicVolume : 0.16} /> : null}
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};
