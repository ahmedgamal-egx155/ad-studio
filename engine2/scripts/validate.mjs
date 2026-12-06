#!/usr/bin/env node
// Validates a job JSON against one concept's contract before a render is queued.
// Usage: node scripts/validate.mjs --concept <id> --job <path.json> [--root .]
// Exit 0 = renderable, 1 = blocked (errors listed), warnings do not block.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const get = (k) => {
  const i = args.indexOf('--' + k);
  return i >= 0 ? args[i + 1] : null;
};

const concept = get('concept');
const jobPath = get('job');
const root = get('root') || process.cwd();
if (!concept || !jobPath) {
  console.error('usage: node scripts/validate.mjs --concept <id> --job <path.json> [--root .]');
  process.exit(1);
}

// Per concept: how many scenes, how many photos, caption caps (characters), rules.
const RULES = {
  'before-after': {scenes: [2, 6], photos: 'one per scene', captionMax: 60, captionHard: 90,
    note: 'scene 0 = the "before" photo, scene 1 = the "after" photo of the same subject; scenes 2+ are extra after shots'},
  'question-answer': {scenes: [2, 8], photos: 'none used', captionMax: 60, questionMax: 30, captionHard: 90,
    note: 'scenes must alternate: even index = question (max 30 chars), odd index = its answer'},
  steps: {scenes: [2, 4], photos: 'one per scene', captionMax: 50, captionHard: 80,
    note: 'hard cap of 4 steps: scenes past the 4th get their audio played with no picture, so send 4 at most'},
  comparison: {scenes: [2, 6], photos: 'one per scene', captionMax: 50, captionHard: 80,
    note: 'each scene flips from a desaturated "without" state to a full-colour "with" state halfway through'},
  'customer-voice': {scenes: [2, 6], photos: 'one per scene', captionMax: 70, captionHard: 110,
    note: 'caption is the customer message that types itself; the reply bubble uses replyText, or phone on the last scene and tagline elsewhere'},
  countdown: {scenes: [2, 6], photos: 'one per scene', captionMax: 50, captionHard: 80,
    note: 'no price is ever drawn: the price box stays an empty slot for the user to fill'},
};

const rule = RULES[concept];
const errors = [];
const warnings = [];
const notes = [];
if (!rule) {
  console.error(`unknown concept "${concept}". known: ${Object.keys(RULES).join(', ')}`);
  process.exit(1);
}

let job;
try {
  job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
} catch (e) {
  console.error(`cannot read job JSON: ${e.message}`);
  process.exit(1);
}

const scenes = Array.isArray(job.scenes) ? job.scenes : [];
const fps = Number(job.fps) || 24;
const len = (s) => String(s || '').trim().length;

if (!job.brand) errors.push('brand is empty (the end card / lockup needs it)');
if (scenes.length < rule.scenes[0]) {
  const code = concept === 'before-after' ? 'E_BEFORE_AFTER_NEEDS_TWO_PHOTOS: ' : '';
  errors.push(`${code}${scenes.length} scenes: ${concept} needs at least ${rule.scenes[0]}`);
}
if (scenes.length > rule.scenes[1]) {
  const msg = `${scenes.length} scenes: ${concept} is built for at most ${rule.scenes[1]}`;
  concept === 'steps' ? errors.push(msg) : warnings.push(msg + ' (extra scenes still render, but the layout is not designed for them)');
}

const exists = (p) => {
  if (!p) return false;
  if (/^(https?:|data:|blob:)/i.test(p)) return true;
  return fs.existsSync(path.join(root, 'public', String(p).replace(/^\/+/, '')));
};

let total = Number(job.leadSeconds ?? 0.5) + Number(job.tailSeconds ?? 1.1);
scenes.forEach((s, i) => {
  const at = `scene ${i}`;
  if (!s.audio) errors.push(`${at}: no audio file (every scene's length comes from its audio)`);
  else if (!exists(s.audio)) errors.push(`${at}: audio not found in public/: ${s.audio}`);
  if (!(Number(s.audioSeconds) > 0)) errors.push(`${at}: audioSeconds must be a positive number (measured length of that clip)`);

  const c = len(s.caption);
  const cap = concept === 'question-answer' && i % 2 === 0 ? rule.questionMax : rule.captionMax;
  const hard = rule.captionHard;
  if (!c) warnings.push(`${at}: empty caption`);
  else if (c > hard) errors.push(`${at}: caption is ${c} characters, over the hard limit of ${hard} for ${concept} - it will overflow the frame`);
  else if (c > cap) warnings.push(`${at}: caption is ${c} characters, over the safe ${cap} for ${concept} - expect it to run tight or wrap an extra line`);

  if (concept === 'question-answer' && s.photo) notes.push(`${at}: photo ignored (question-answer is type only, it draws no photos)`);
  if (concept !== 'question-answer' && !s.photo) errors.push(`${at}: no photo (this concept draws one per scene)`);
  else if (concept !== 'question-answer' && !exists(s.photo)) errors.push(`${at}: photo not found in public/: ${s.photo}`);

  total += Number(s.audioSeconds) || 0;
});
total += Number(job.gapSeconds ?? 0.3) * Math.max(0, scenes.length - 1);

if (total > 30) warnings.push(`total length ${total.toFixed(1)}s: over 30s, most placements cut off before that`);
if (total < 8) warnings.push(`total length ${total.toFixed(1)}s: under 8s, very short for a vertical ad`);

if (concept === 'question-answer' && scenes.length % 2 !== 0) {
  warnings.push('odd scene count: the last question has no answer card');
}

console.log(`${concept}: ${scenes.length} scenes, ${total.toFixed(2)}s at ${fps} fps`);
console.log(`note: ${rule.note}`);
if (notes.length) {
  console.log('\nnotes:');
  notes.forEach((n) => console.log('  - ' + n));
}
if (warnings.length) {
  console.log('\nwarnings:');
  warnings.forEach((w) => console.log('  - ' + w));
}
if (errors.length) {
  console.log('\nerrors:');
  errors.forEach((e) => console.log('  - ' + e));
  console.log('\nBLOCKED');
  process.exit(1);
}
console.log('\nOK to render');
