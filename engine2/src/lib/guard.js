// Fail the render instead of shipping a broken ad.
//
// A throw from calculateMetadata or from the composition itself aborts the render with a
// non-zero exit code, so the queue can never produce a black video with voice over it.
// The code in the message is stable: key your queue's error handling on it.
//
// Photo count is not a reason to refuse: every composition takes one photo or twenty.
// The only refusal left is a job with no scene at all, because there is nothing to draw.

export const REASONS = {
  E_NEEDS_AT_LEAST_ONE_PHOTO:
    'this job has no scenes at all, so there is no photo to draw: send at least one scene with one photo',
};

export const requireScenes = (props, min, code) => {
  const n = Array.isArray(props && props.scenes) ? props.scenes.length : 0;
  if (n < min) {
    const err = new Error(`${code}: ${REASONS[code] || 'not enough scenes'} (got ${n})`);
    err.code = code;
    throw err;
  }
};
