// Turns a caption into display rows for the big-type and card layouts.
// Short captions stay on one row, medium ones split in two, long ones in three.
export const splitRows = (caption, explicit) => {
  if (Array.isArray(explicit) && explicit.length) return explicit;
  const words = String(caption || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return [words.join(' ')];
  if (words.length <= 7) {
    const cut = Math.ceil(words.length / 2);
    return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
  }
  const a = Math.ceil(words.length / 3);
  const b = Math.ceil((words.length - a) / 2) + a;
  return [words.slice(0, a).join(' '), words.slice(a, b).join(' '), words.slice(b).join(' ')];
};

// Font size that keeps a row inside a given width budget (Arabic Kufi is wide).
export const rowSize = (rows, maxSize, minSize) => {
  const longest = rows.reduce((m, r) => Math.max(m, r.length), 1);
  const size = Math.round((maxSize * 14) / Math.max(14, longest * 0.85));
  return Math.max(minSize, Math.min(maxSize, size));
};
