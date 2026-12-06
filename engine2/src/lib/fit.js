// Shared text fitting for every composition.
//
// The composition guarantees the fit, not the caller: it lays the caption out itself,
// steps the size down to that block's floor, and only if the text still does not fit at
// the floor does it cut at a word boundary and add an ellipsis.
//
// It lays the text out by character budget rather than by measuring the browser, on
// purpose. Measuring Arabic Kufi in the render browser proved unreliable (canvas metrics
// disagree with layout, and a measurement taken before the webfont is ready comes back
// ~25% narrow), and a narrow measurement is exactly how a line escapes the frame. The
// per-character width below is calibrated on the wide end for Noto Kufi Arabic Black, so
// the budget errs toward one word fewer per line, never one more.

const CHAR_W = 0.66; // em per character, upper bound for this font
const SPACE_W = 0.28;

const cache = new Map();

const wrap = (words, size, maxWidth) => {
  const cap = Math.max(2, maxWidth / size); // width budget in em
  const lines = [];
  let cur = '';
  let used = 0;
  for (const w of words) {
    const add = (cur ? SPACE_W : 0) + w.length * CHAR_W; // used, in em
    if (!cur || used + add <= cap) {
      cur = cur ? cur + ' ' + w : w;
      used += add;
    } else {
      lines.push(cur);
      cur = w;
      used = w.length * CHAR_W;
    }
  }
  if (cur) lines.push(cur);
  return lines;
};

// fitText -> {text, size, lines, truncated}
// maxWidth is the usable box in px; maxLines is how many lines that box can hold.
// widthScale < 1 leaves room for layouts that add gaps between words (kinetic type).
export const fitText = ({
  text,
  family = 'KufiBlack',
  weight = 900,
  maxSize,
  minSize,
  maxWidth,
  maxLines = 3,
  widthScale = 1,
}) => {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  const box = Math.max(40, Math.round(maxWidth * widthScale));
  if (!clean) return {text: '', size: maxSize, lines: [], truncated: false};

  const key = [family, weight, maxSize, minSize, box, maxLines, clean].join('|');
  const hit = cache.get(key);
  if (hit) return hit;

  const words = clean.split(' ');

  for (let size = maxSize; size >= minSize; size -= 1) {
    const lines = wrap(words, size, box);
    if (lines.length <= maxLines) {
      const res = {text: clean, size, lines, truncated: false};
      cache.set(key, res);
      return res;
    }
  }

  // Still too long at the floor: cut at a word boundary and mark it.
  const lines = wrap(words, minSize, box).slice(0, maxLines);
  const last = lines[lines.length - 1].split(' ');
  if (last.length > 1) last.pop();
  lines[lines.length - 1] = last.join(' ') + '…';
  const res = {text: lines.join(' '), size: minSize, lines, truncated: true};
  cache.set(key, res);
  return res;
};

// Per concept floors, kept in one place so the docs and the code cannot drift apart.
export const FLOORS = {
  'before-after:split': {maxSize: 72, minSize: 40, maxLines: 2, maxWidth: 920},
  'before-after:after': {maxSize: 74, minSize: 40, maxLines: 2, maxWidth: 920},
  'question-answer:question': {maxSize: 116, minSize: 64, maxLines: 2, maxWidth: 912},
  'question-answer:answer': {maxSize: 100, minSize: 52, maxLines: 3, maxWidth: 924},
  'steps:caption': {maxSize: 74, minSize: 42, maxLines: 3, maxWidth: 880},
  'comparison:caption': {maxSize: 76, minSize: 42, maxLines: 3, maxWidth: 940},
  'customer-voice:message': {maxSize: 46, minSize: 30, maxLines: 4, maxWidth: 754},
  'countdown:caption': {maxSize: 78, minSize: 42, maxLines: 3, maxWidth: 940},
};

export const fitFor = (slot, text) => fitText({...FLOORS[slot], text});
