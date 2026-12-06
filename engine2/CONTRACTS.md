# Six concept compositions: what they accept, and where they break

All six are Remotion compositions in the same project, driven by the same job JSON shape as the
three templates in `README.md`. None of them is a garage-only one-off: no copy, photo, colour or
timing is baked into the code. Each one is a different *layout and animation*, and the garage
strings you saw are just the default props.

One job JSON = brand block + `scenes[]`. Every scene is `{photo, audio, audioSeconds, caption}`.
Scene length comes from `audioSeconds` (the measured length of that scene's voice clip), never
from a fixed timer.

## The six, side by side

| # | composition id | reusable | text lines it draws | photos | sample length | hard limit |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `before-after` | yes | 1 caption per scene | 1 per scene | 18.9s | none: 1 to 20 scenes; with a single scene the photo plays full frame with no split |
| 2 | `question-answer` | yes | 1 line per scene, alternating question / answer | **none used** (type-only) | 21.4s | scene count must be even; questions capped at 30 characters |
| 3 | `steps` | yes | 1 caption per step | 1 per step | 18.9s | none: any number of steps, each scene is one step |
| 4 | `comparison` | yes | 1 caption per scene | 1 per scene | 18.9s | none beyond text length |
| 5 | `customer-voice` | yes, with a caveat | 1 customer line per scene + one reply line | 1 per scene (blurred backdrop) | 18.9s | the reply is one shared line, not per-scene copy |
| 6 | `countdown` | yes | 1 caption per scene | 1 per scene | 18.9s | **no price or discount is ever drawn**; the price box is an empty slot |

Output for all six: 1080x1920, 24 fps, h264 + aac, one mp4. Duration is whatever the audio adds up
to: `lead + sum(audioSeconds) + gap x (scenes-1) + tail`, default lead 0.5s, gap 0.3s, tail 1.1s.

## Global props (all six)

```json
{
  "fps": 24,
  "brand": "AUTO GARAGE",
  "tagline": "رفاهية عربيتك مسؤوليتنا",
  "phone": "010 64812018",
  "services": "أفلام حماية · عزل حراري · تلميع · كماليات",
  "location": "نجع حمادي",
  "accent": "#FFC400",
  "ink": "#0B0B0B",
  "leadSeconds": 0.5,
  "gapSeconds": 0.3,
  "tailSeconds": 1.1,
  "music": "music/a.wav",
  "musicVolume": 0.15,
  "scenes": [ {"photo": "img/a1.jpg", "audio": "voice2/v1.wav", "audioSeconds": 3.2, "caption": "..."} ]
}
```

`accent` is the one brand colour every concept uses; `ink` is the dark it pairs with. Photos and
audio are paths inside `public/` or absolute `https://` URLs, so the site builder can hand in
uploaded files and a hosted voice track without touching the code.

Optional copy props, added for this pack, all defaulting to the strings in the samples:
`beforeLabel` (قبل), `afterLabel` (بعد), `withoutLabel` (من غير), `withLabel` (مع),
`customerName` (عميل), `customerInitial` (ع), `offerLabel` (OFFER ENDS), `priceLabel` (السعر),
`stepWord` (خطوة), `ofWord` (من), `replyText` (empty: falls back to `phone` on the last scene and
`tagline` elsewhere).

## Per concept

### 1 `before-after`
Splits the frame down the middle: scene 0's photo dull and grey on the left, scene 1's photo lit
and saturated on the right, accent divider sweeping. Scenes 2+ become full-frame "after" shots
with their own captions. The caption on the split comes from scene 1.
Photos: scene 0 and scene 1 should be the same subject shot the same way, or the split reads as
two different cars. One photo total is not usable.

### 2 `question-answer`
Type-only, no photos. Even scenes are the question (dark card, big kinetic words, faint ؟), odd
scenes are its answer (accent card). One question must be followed by its answer, so scene count
has to be even, and each pair is one audio clip each: 6 scenes = 3 questions + 3 answers.

### 3 `steps`
Numbered ring, tick track, photo card. It counts steps itself from the job (`خطوة 3 من 10`), so the
counter and the dot row follow however many scenes the job has: one step or twenty, nothing is
dropped. Past eight steps the dots tighten so the row still fits the frame.

### 4 `comparison`
Layered parallax: backdrop, accent band and photo card at three speeds. Each scene flips halfway
from a desaturated "without" state to a full-colour "with" state. One photo per scene; there is no
second photo to pair, the comparison is made with the colour and the label.

### 5 `customer-voice`
A chat: the caption types itself into a white bubble with a caret, three dots pulse, then a yellow
reply bubble springs in. The reply is one line for the whole ad: `replyText` if set, otherwise
`phone` on the last scene and `tagline` on the others. If a script needs a different answer per
message, that is a code change.

### 6 `countdown`
Hard cuts on the beat, a 3-2-1 digit per scene, "OFFER ENDS" chip, beat ticks, and a price box that
is drawn as an empty dashed slot. It never draws a number: a price or discount has to be added by
whoever fills the slot, or left out.

## Transitions: nothing is drawn twice

Every composition fades or wipes between scenes, and a persistent element (brand line, phone,
caption, chip) must never be drawn twice while two scenes are on screen.

- `offer-cards` used to overlap the outgoing card and the incoming card during the wipe, which put
  two footers on top of each other. Cards now tile: the incoming card's left inset closes while the
  outgoing card's right inset opens at the same rate, so at every frame the two visible regions
  fill the frame with no overlap. Verified at the wipe frame.
- `before-after`: the after-shot's "بعد" chip and caption sat 30px and 10px away from the split's
  equivalents, so the crossfade showed both. They are now at identical positions, so the crossfade
  is a clean dissolve.
- `comparison`: the caption drifted with the foreground layer, so two scenes crossfading sat at
  different heights. It is now pinned; the parallax comes from the backdrop, the accent band and the
  photo card.
- `question-answer`, `steps`, `customer-voice`, `countdown`: every persistent element already sits
  at a fixed position across scenes, so their crossfades are dissolves rather than collisions.

## Style and colour (two independent props)

```json
{ "style": "dynamic", "color": "red" }
```

No demo content: `brand`, `tagline`, `phone`, `services`, `location` default to empty and the
compositions draw nothing where they are empty. Only the sample jobs in `jobs/` carry the garage
strings. In `customer-voice` the reply bubble is not drawn when there is no `replyText`, tagline
or phone.

### `style` (motion, `src/lib/motion.js`). Default `dynamic`. Unknown id falls back to the default.

| id | name | what moves differently |
| --- | --- | --- |
| `rwish` | رويش | slow horizontal card flip (24 frames) on every scene change, type rises with blur and wide letter-spacing that settles, slow typing |
| `dynamic` | ديناميكي | fast vertical flip (11 frames) with a shake and a white flash on the cut, type slams in from alternating sides with overshoot |
| `fast` | حركة سريعة | hard cut with no dissolve, strobe flash, frame jitter, type appears instantly, countdown cuts every 4 frames instead of 8, fastest typing |
| `calm` | هادي | plain crossfade with a slow push, no flash, no shake, type fades up |

### `color` (palette, `src/lib/colors.js`). Default `gold`.

| id | name | accent | ink |
| --- | --- | --- | --- |
| `red` | أحمر | #FF2D2D | #120000 |
| `pink` | بمبي | #FF2E93 | #14000C |
| `black` | أسود | #EDEDED | #000000 |
| `blue` | أزرق | #2563FF | #000A22 |
| `green` | أخضر | #00D26A | #00170C |
| `gold` | ذهبي | #FFB300 | #1A1200 |

A named `color` wins over raw `accent`/`ink`. Raw `accent`/`ink` apply only when no `color` is named
(custom brand colour). With neither, `gold`. The two props are independent: any style with any colour.

## The three questions

**1. Which concepts break on a long line, and what happens then?**
None of them can overflow any more: the composition lays the caption out itself and guarantees it.
The shared helper in `src/lib/fit.js` breaks the text into lines by a per-character width budget
for the font, steps the size down one pixel at a time to that block's floor, and only if it still
does not fit at the floor does it cut at a word boundary and add an ellipsis. Every rendered line
is `white-space: nowrap`, so the browser cannot re-wrap it into an extra line after the fact.
Floors per block:

| block | max size | floor | max lines |
| --- | --- | --- | --- |
| before-after, split caption | 72 | 40 | 2 |
| before-after, after-shot caption | 74 | 40 | 2 |
| question-answer, question | 116 | 64 | 2 |
| question-answer, answer | 100 | 52 | 3 |
| steps, caption | 74 | 42 | 3 |
| comparison, caption | 76 | 42 | 3 |
| customer-voice, message bubble | 46 | 30 | 4 |
| countdown, caption | 78 | 42 | 3 |

I verified it: a 130-character answer in concept 2 and a 130-character caption in concept 4 both
land inside their line budget at the floor with a trailing ellipsis, fully inside the frame. The
validator's character ceilings are still there as a second line of defence so a script is caught
before it renders at all: `before-after` 60 / 90, `question-answer` 60 per answer and 30 per
question / 90, `steps` 50 / 80, `comparison` 50 / 80, `customer-voice` 70 / 110, `countdown` 50 / 80
characters (safe / hard).

**1b. Photo count is never a refusal.** Every concept takes one photo or twenty. The one case that
used to refuse, `before-after` with a single photo, no longer does: the single photo plays full frame
as one shot with the before/after split left out, and the "بعد" chip is hidden because there is no
before to compare against. The only refusal left is a job with no scene at all, which throws
`E_NEEDS_AT_LEAST_ONE_PHOTO` (render exits 1, no mp4). One practical ceiling is real and is not a
design cap: the validator is tested up to 20 scenes, because a 20-scene ad at 24 fps is over a
minute of video and takes a few minutes to render. Ten scenes render in about 2.5 minutes on one
core here.

**2. How many photos does each concept use when given ten, and is that a limit?**
- `before-after`: uses 10. No limit (the four-scene split-plus-after-shots layout extends to any
  count). A limit that used to exist, now removed: it required two.
- `question-answer`: uses 0. It is a type-only concept and draws no photos at all. Not a refusal,
  and not silent either: the validator prints "photos: 10 provided, 0 used" and notes each ignored
  photo.
- `steps`: uses 10. A limit that used to exist, now removed: it was capped at four steps.
- `comparison`: uses 10. No limit.
- `customer-voice`: uses 10. No limit on photos; the reply bubble is still one line for the whole ad.
- `countdown`: uses 10. No limit.

**3. Which concept depends on a price or an offer the user has not supplied?**
Only `countdown`. It hardcodes the "OFFER ENDS" idea and an empty price box; it draws no number and
no percentage. If the user supplies nothing, the ad still renders with a visibly blank price slot,
which looks unfinished. The other five never reference a price, an offer or a deadline.

## Validator

```
node scripts/validate.mjs --concept <id> --job <path.json> [--root .]
```

Checks scene count, photo presence and file existence, audio presence and `audioSeconds`, caption
length against the safe and hard ceilings above, total duration, and the concept-specific rules
(even scene count for `question-answer`, 4-step cap for `steps`, two-photo minimum for
`before-after`). Exit 0 renderable, exit 1 blocked, warnings and notes do not block. It is the
second line of defence: the composition itself already guarantees the fit and refuses to render
`before-after` without two photos. Wire the validator in front of the queue so a stranger's script
is rejected with a reason instead of queueing a render that will fail.

## Rendering

```
npx remotion render src/index.js <composition-id> out/<name>.mp4 \
  --props=jobs/<job>.json --concurrency=1 --crf=25
```

`jobs/garage-sample.json` is the 4-scene job used for concepts 1, 3, 4, 5 and 6;
`jobs/garage-qa.json` is the 6-scene job used for concept 2.
