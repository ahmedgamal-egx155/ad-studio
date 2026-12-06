// Colour presets. A second axis, independent of the motion style: the same video in red,
// pink, black, blue, green or gold. A preset only sets the accent and the ink the accent
// sits on; the concepts derive everything else (gradients, card fills, chip colours) from
// those two, so a preset works on all six without per-concept work.
//
// Passing accent or ink directly in the job overrides the preset, for a brand colour.
export const COLOURS = {
  red: {id: 'red', label: 'أحمر', labelEn: 'red', accent: '#FF2D2D', ink: '#120000'},
  pink: {id: 'pink', label: 'بمبي', labelEn: 'pink', accent: '#FF2E93', ink: '#14000C'},
  black: {id: 'black', label: 'أسود', labelEn: 'black', accent: '#EDEDED', ink: '#000000'},
  blue: {id: 'blue', label: 'أزرق', labelEn: 'blue', accent: '#2563FF', ink: '#000A22'},
  green: {id: 'green', label: 'أخضر', labelEn: 'green', accent: '#00D26A', ink: '#00170C'},
  gold: {id: 'gold', label: 'ذهبي', labelEn: 'gold', accent: '#FFB300', ink: '#1A1200'},
};

export const COLOUR_IDS = Object.keys(COLOURS);
export const DEFAULT_COLOUR = 'gold';
export const resolveColour = (id) => COLOURS[id] || null;
