import React from 'react';
import {Composition} from 'remotion';
import {FullBleed} from './A';
import {BigType} from './B';
import {OfferCards} from './C';
import {computeTimeline} from './lib/timing';
import example from './job.example.json';

const meta = (props) => {
  const tl = computeTimeline(props);
  return {durationInFrames: tl.totalFrames, fps: tl.fps, width: 1080, height: 1920, props};
};

export const Root = () => (
  <>
    <Composition id="full-bleed" component={FullBleed} defaultProps={example} calculateMetadata={({props}) => meta(props)} />
    <Composition id="big-type" component={BigType} defaultProps={example} calculateMetadata={({props}) => meta(props)} />
    <Composition id="offer-cards" component={OfferCards} defaultProps={example} calculateMetadata={({props}) => meta(props)} />
  </>
);
