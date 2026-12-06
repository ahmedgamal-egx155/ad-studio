// Timing model shared by every composition.
// A scene's length comes from its own audio clip. Nothing else decides it.
export const computeTimeline = (props) => {
  const fps = Number(props.fps) || 24;
  const lead = props.leadSeconds != null ? Number(props.leadSeconds) : 0.5;
  const gap = props.gapSeconds != null ? Number(props.gapSeconds) : 0.3;
  const tail = props.tailSeconds != null ? Number(props.tailSeconds) : 1.1;
  const scenes = Array.isArray(props.scenes) ? props.scenes : [];

  let t = lead;
  const items = scenes.map((s, i) => {
    const dur = Number(s.audioSeconds) || 3;
    const item = {
      ...s,
      index: i,
      start: t,
      dur,
      startF: Math.round(t * fps),
      durF: Math.max(1, Math.round(dur * fps)),
    };
    t += dur + gap;
    return item;
  });

  const totalSeconds = scenes.length ? t - gap + tail : tail;
  return {
    fps,
    lead,
    gap,
    tail,
    items,
    totalSeconds,
    totalFrames: Math.max(1, Math.ceil(totalSeconds * fps)),
    endCardFrames: Math.min(Math.round(3 * fps), Math.round(totalSeconds * fps)),
  };
};
