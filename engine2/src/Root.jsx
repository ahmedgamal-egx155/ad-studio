import React from 'react';
import {Composition} from 'remotion';
import {FullBleed} from './A';
import {BigType} from './B';
import {OfferCards} from './C';
import {BeforeAfter} from './D';
import {QuestionAnswer} from './E';
import {Steps} from './F';
import {Comparison} from './G';
import {CustomerVoice} from './H';
import {Countdown} from './I';
import {computeTimeline} from './lib/timing';
import example from './job.example.json';
import sample from './job.sample.json';
import qa from './job.qa.json';
import {requireScenes} from './lib/guard';

const meta = (props) => {
  const tl = computeTimeline(props);
  return {durationInFrames: tl.totalFrames, fps: tl.fps, width: 1080, height: 1920, props};
};

export const Root = () => (
  <>
    <Composition id="full-bleed" component={FullBleed} defaultProps={example} calculateMetadata={({props}) => meta(props)} />
    <Composition id="big-type" component={BigType} defaultProps={example} calculateMetadata={({props}) => meta(props)} />
    <Composition id="offer-cards" component={OfferCards} defaultProps={example} calculateMetadata={({props}) => meta(props)} />
    <Composition id="before-after" component={BeforeAfter} defaultProps={sample} calculateMetadata={({props}) => {requireScenes(props, 2, 'E_BEFORE_AFTER_NEEDS_TWO_PHOTOS'); return meta(props);}} />
    <Composition id="question-answer" component={QuestionAnswer} defaultProps={qa} calculateMetadata={({props}) => meta(props)} />
    <Composition id="steps" component={Steps} defaultProps={sample} calculateMetadata={({props}) => meta(props)} />
    <Composition id="comparison" component={Comparison} defaultProps={sample} calculateMetadata={({props}) => meta(props)} />
    <Composition id="customer-voice" component={CustomerVoice} defaultProps={sample} calculateMetadata={({props}) => meta(props)} />
    <Composition id="countdown" component={Countdown} defaultProps={sample} calculateMetadata={({props}) => meta(props)} />
  </>
);
