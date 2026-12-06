// Fail the render instead of shipping a broken ad.
//
// A throw from calculateMetadata or from the composition itself aborts the render with a
// non-zero exit code, so the queue can never produce a black video with voice over it.
// The code in the message is stable: key your queue's error handling on it.

export const REASONS = {
  E_BEFORE_AFTER_NEEDS_TWO_PHOTOS:
    'before-after needs at least 2 scenes with photos: the first two are the matched before/after pair, one photo cannot be split into a before and an after',
};

export const requireScenes = (props, min, code) => {
  const n = Array.isArray(props && props.scenes) ? props.scenes.length : 0;
  if (n < min) {
    const err = new Error(`${code}: ${REASONS[code] || 'not enough scenes'} (got ${n})`);
    err.code = code;
    throw err;
  }
};
