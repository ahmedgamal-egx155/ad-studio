// ad-studio relay worker (v3: many photos + one script split across the scenes)
//
// Owner (the page, with passcode):
//   POST /render   { brand, phone, tagline, cta, style, voice, music,
//                    scenes: ["نص المشهد 1", ...], photos:[{mime,b64}, ...] }
//                  header x-owner-key: <passcode>  (or body.passcode)
//                  legacy: text1/text2 instead of scenes
//   GET  /job/<id> header x-owner-key
//   GET  /video/<id> header x-owner-key -> the finished MP4 (kept 24 hours)
//   POST /ideas      { script, brand } header x-owner-key -> four ad ideas
//
// Runner (GitHub Actions, machine key):
//   GET  /queue            header x-relay-key -> { jobs:[{id,...,photoCount,photos:[url],photo1,photo2}] }
//   GET  /photo/<id>/<n>   header x-relay-key -> image bytes
//   POST /ack/<id>         header x-relay-key -> marks done and deletes the photos
//   POST /result/<id>      header x-relay-key, body = MP4 bytes -> stored 24 hours
//
// Storage: KV binding JOBS. No GitHub token anywhere: the workflow polls /queue,
// renders, commits the MP4 itself, then acks so the photos are dropped.

const ALLOWED_ORIGINS = [
  'https://ahmedgamal-egx155.github.io',
  'http://localhost:8080',
  'null',
];

const MAX_PHOTOS = 20;
const MAX_TOTAL_B64 = 24 * 1024 * 1024; // ~18MB of image bytes
const PER_IP_DAILY = 6;
const GLOBAL_DAILY = 40;
const PHOTO_TTL = 6 * 3600;      // source photos: dropped after 6 hours even if never acked
const JOB_TTL = 2 * 86400;       // a job that is never finished disappears after 2 days
const VIDEO_TTL = 24 * 3600;     // finished videos are kept 24 hours
const MAX_VIDEO_BYTES = 24 * 1024 * 1024;
const IDEAS_PER_IP_DAILY = 40;
const VOICE_PER_IP_DAILY = 60;   // voice previews are cached: a listening session is not a render
const IDEAS_GLOBAL_DAILY = 200;

// every idea maps to a composition that exists in the render pipeline (see engine2/CONTRACTS.md)
// needs: minPhotos = uploaded photos required; usesPhotos = false means photos are ignored;
// minScenes/maxScenes = number of text scenes; even = scene count must be even;
// cap/hard = safe / hard character limit per line; qMax = limit for the question lines (question-answer)
const IDEAS = [
  { id: 'before-after', title: 'قبل وبعد', pitch: 'الشاشة تنقسم نصين: قبل باهت وبعد منوّر.', short: 'صورة لكل مشهد',
    note: 'الأحسن صورتين لنفس الحاجة: قبل وبعد.',
    needs: { minPhotos: 0, usesPhotos: true, minScenes: 1, maxScenes: 20, cap: 60, hard: 90 } },
  { id: 'question-answer', title: 'سؤال وجواب', pitch: 'سؤال من الزبون يفتح الكلام، وبعده الجواب.', short: 'من غير صور',
    note: 'من غير صور. اكتب سطر سؤال وبعده سطر جوابه (عدد السطور زوجي، والسؤال لحد ٣٠ حرف).',
    needs: { minPhotos: 0, usesPhotos: false, minScenes: 2, maxScenes: 20, even: true, cap: 60, hard: 90, qMax: 30 } },
  { id: 'steps', title: 'خطوات', pitch: 'الشغل خطوات مرقّمة، كل خطوة بصورة.', short: 'صورة لكل خطوة',
    note: 'صورة لكل خطوة.',
    needs: { minPhotos: 0, usesPhotos: true, minScenes: 1, maxScenes: 20, cap: 50, hard: 80 } },
  { id: 'comparison', title: 'مقارنة', pitch: 'كل مشهد يبدأ باهت وينوّر، والفرق يبان.', short: 'صورة لكل مشهد',
    note: 'صورة لكل مشهد.',
    needs: { minPhotos: 0, usesPhotos: true, minScenes: 1, maxScenes: 20, cap: 50, hard: 80 } },
  { id: 'customer-voice', title: 'محادثة عميل', pitch: 'كلام الزبون بيتكتب في محادثة، وردّك بعده.', short: 'صورة لكل مشهد',
    note: 'الرد سطر واحد لكل الإعلان (الرقم في آخر مشهد، والجملة التعريفية في الباقي).',
    needs: { minPhotos: 0, usesPhotos: true, minScenes: 1, maxScenes: 20, cap: 70, hard: 110 } },
  { id: 'countdown', title: 'عدّاد', pitch: 'عدّاد ٣ و٢ و١ بيحسّس إن العرض هيخلص.', short: 'صورة لكل مشهد',
    note: 'خانة السعر بتفضل فاضية، ومش بنكتب أي سعر.',
    needs: { minPhotos: 0, usesPhotos: true, minScenes: 1, maxScenes: 20, cap: 50, hard: 80 } },
];

// the same rules the page applies; the relay is the real gate, so a blocked job never reaches the queue
function checkIdea(ideaId, scenes, photoCount) {
  const idea = IDEAS.find((i) => i.id === ideaId);
  if (!idea) return null; // classic or unknown: nothing to check
  const n = idea.needs;
  if (photoCount < n.minPhotos) return 'الفكرة دي محتاجة ' + n.minPhotos + ' صور على الأقل.';
  if (scenes.length < n.minScenes) return 'الفكرة دي محتاجة ' + n.minScenes + ' مشاهد على الأقل.';
  if (scenes.length > n.maxScenes) return 'الفكرة دي أقصاها ' + n.maxScenes + ' مشاهد.';
  if (n.even && scenes.length % 2 !== 0) return 'عدد السطور لازم يبقى زوجي (سؤال وجوابه).';
  for (let i = 0; i < scenes.length; i++) {
    const len = String(scenes[i]).trim().length;
    const lim = n.qMax && i % 2 === 0 ? n.qMax : n.hard;
    if (len > lim) return 'السطر ' + (i + 1) + ' طويل (' + len + ' حرف، الحد ' + lim + ').';
  }
  return null;
}
const IDEA_IDS = IDEAS.map((i) => i.id);

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : 'https://ahmedgamal-egx155.github.io',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,x-owner-key,x-relay-key,x-images,x-error',
    'Access-Control-Max-Age': '86400',
  };
}

function json(obj, status = 200, origin = '') {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) },
  });
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function clean(v, max = 200) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
}

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a, b) {
  a = String(a || '');
  b = String(b || '');
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function ownerOk(request, env, body) {
  const key = request.headers.get('x-owner-key') || (body && body.passcode) || '';
  return safeEqual(key, env.OWNER_PASSCODE);
}

function relayOk(request, env) {
  return safeEqual(request.headers.get('x-relay-key') || '', env.RELAY_KEY);
}

async function bumpCounter(env, key, limit) {
  const cur = parseInt((await env.JOBS.get(key)) || '0', 10);
  if (cur >= limit) return false;
  await env.JOBS.put(key, String(cur + 1), { expirationTtl: 172800 });
  return true;
}

async function geminiPitches(env, script, brand) {
  const prompt =
    'اكتب لكل فكرة من الأفكار التالية جملة واحدة قصيرة بالمصري تشرح للمعلن شكل الإعلان عنده، ' +
    'وتذكر الحركة. لا تغيّر معنى الفكرة. الإعلان: ' + (brand ? 'البراند: ' + brand + '. ' : '') + 'النص: ' + script + '\n' +
    'الأفكار: ' + IDEAS.map((i) => i.id + ' = ' + i.title + ' (' + i.motion + ')').join(' | ') + '\n' +
    'ارجع JSON فقط بالشكل {"full-bleed":"...","big-type":"...","offer-cards":"...","classic":"..."} وكل جملة أقل من 110 حرف.';
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  for (const m of models) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + env.GEMINI_API_KEY, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.8 } }),
      });
      clearTimeout(t);
      if (!r.ok) continue;
      const j = await r.json();
      const txt = j.candidates && j.candidates[0] && j.candidates[0].content.parts[0].text;
      const obj = JSON.parse(txt);
      const out = {};
      for (const id of IDEA_IDS) {
        const v = clean(obj[id], 140);
        if (v) out[id] = v;
      }
      if (Object.keys(out).length === IDEA_IDS.length) return out;
    } catch (e) {
      clearTimeout(t);
    }
  }
  return null;
}


// A voice preview: the same Gemini speech model the render uses, on the text the page
// already holds. Nothing is added to the text. Cached per voice+text so a second listen
// costs nothing and a retry is instant.
function wavFromPcm(pcm, rate) {
  const head = new ArrayBuffer(44);
  const v = new DataView(head);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length);
  out.set(new Uint8Array(head), 0);
  out.set(pcm, 44);
  return out;
}

async function digest(text) {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function geminiSpeech(env, text, voice) {
  const name = voice.startsWith('gemini-') ? voice.slice(7) : 'Kore';
  const models = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts'];
  for (const m of models) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + env.GEMINI_API_KEY, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: name } } },
          },
        }),
      });
      clearTimeout(t);
      if (!r.ok) continue;
      const j = await r.json();
      const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      const data = parts.map((p) => (p.inlineData && p.inlineData.data) || '').find(Boolean);
      if (!data) continue;
      const bin = atob(data);
      const pcm = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) pcm[i] = bin.charCodeAt(i);
      return wavFromPcm(pcm, 24000);
    } catch (e) {
      clearTimeout(t);
    }
  }
  return null;
}

// The two Edge voices the render uses when Gemini fails. The preview must speak the same
// voice the video will use, so it speaks the same service: a WebSocket to the read-aloud
// endpoint, a speech.config frame, the SSML frame, then binary frames carrying the mp3.
// Same text, nothing added.
const EDGE_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_VOICES = { shakir: 'ar-EG-ShakirNeural', salma: 'ar-EG-SalmaNeural' };

async function edgeGec() {
  // Windows file-time ticks floored to the 5-minute window, hashed with the public token.
  const ticks = BigInt(Math.floor(Date.now() / 1000) + 11644473600) * 10000000n;
  const win = (ticks / 3000000000n) * 3000000000n;
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(win) + EDGE_TOKEN));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function edgeSsml(text, voiceName, lang) {
  const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  return "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='" + lang +
    "'><voice name='" + voiceName + "'><prosody rate='0%' pitch='0Hz'>" + esc + '</prosody></voice></speak>';
}

async function edgeSpeech(text, voice) {
  const voiceName = EDGE_VOICES[voice];
  if (!voiceName) return null;
  let gec;
  try { gec = await edgeGec(); } catch (e) { return null; }
  const wsUrl = 'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=' +
    EDGE_TOKEN + '&Sec-MS-GEC=' + gec + '&Sec-MS-GEC-Version=1-130.0.2849.68&ConnectionId=' +
    crypto.randomUUID().replace(/-/g, '');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  let ws = null;
  try {
    const r = await fetch(wsUrl, {
      headers: {
        Upgrade: 'websocket',
        Pragma: 'no-cache',
        'Cache-Control': 'no-cache',
        Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'manual',
      signal: ctl.signal,
    });
    ws = r.webSocket;
    if (!ws) {
      clearTimeout(timer);
      return { err: 'no_ws', detail: 'status ' + r.status + ' loc ' + String(r.headers.get('location') || '').slice(0, 80) + ' ct ' + String(r.headers.get('content-type') || '').slice(0, 40) };
    }
    ws.accept();
    const chunks = [];
    const done = new Promise((resolve, reject) => {
      ws.addEventListener('message', (ev) => {
        const d = ev.data;
        if (typeof d === 'string') {
          if (d.indexOf('Path:turn.end') !== -1) resolve(chunks);
          return;
        }
        const buf = new Uint8Array(d);
        if (buf.length < 2) return;
        const hlen = (buf[0] << 8) | buf[1];
        const header = new TextDecoder().decode(buf.subarray(2, 2 + hlen));
        if (header.indexOf('Path:audio') === -1) return;
        chunks.push(buf.slice(2 + hlen));
      });
      ws.addEventListener('close', () => resolve(chunks));
      ws.addEventListener('error', () => reject(new Error('ws_error')));
    });
    const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    ws.send('X-Timestamp:' + stamp + '\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n' +
      '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}');
    ws.send('X-RequestId:' + crypto.randomUUID().replace(/-/g, '') + '\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:' +
      stamp + '\r\nPath:ssml\r\n\r\n' + edgeSsml(text, voiceName, 'ar-EG'));
    const parts = await done;
    clearTimeout(timer);
    try { ws.close(); } catch (e) {}
    if (!parts.length) return { err: 'no_audio' };
    let total = 0;
    for (const p of parts) total += p.length;
    const out = new Uint8Array(total);
    let off = 0;
    for (const p of parts) { out.set(p, off); off += p.length; }
    return out;
  } catch (e) {
    clearTimeout(timer);
    try { if (ws) ws.close(); } catch (e2) {}
    return { err: 'throw', detail: String(e && e.message ? e.message : e).slice(0, 120) };
  }
}

// The job record is written once, at creation, and never rewritten afterwards. What happens
// later lands in its own key: the upload writes jmeta:<id>, the ack writes jstate:<id>. Two
// writers can no longer overwrite each other's field, and a finished state always wins over
// the queued one the record started with, whatever order the two writes landed in.
async function mergeJob(env, job) {
  const id = job.id;
  const [mraw, sraw] = await Promise.all([env.JOBS.get('jmeta:' + id), env.JOBS.get('jstate:' + id)]);
  const out = { ...job };
  if (mraw) {
    try {
      const meta = JSON.parse(mraw);
      out.video = !!meta.video;
      if (meta.images) out.images = meta.images;
      if (meta.voiceUsed) out.voiceUsed = meta.voiceUsed;
      out.voiceFallback = !!meta.voiceFallback;
    } catch (e) {}
  }
  if (sraw) {
    try {
      const st = JSON.parse(sraw);
      if (st.status) out.status = st.status;
      if (st.error) out.error = st.error;
      if (st.done) out.done = st.done;
    } catch (e) {}
  }
  // A job whose video is already stored has finished, whatever order the writes landed in.
  if (out.video && out.status === 'queued') out.status = 'done';
  // Records written before the split keep the video only in video:<id>; heal the rare one.
  if (!mraw && !sraw && out.status === 'queued' && Date.now() - (job.created || 0) > 180000) {
    try {
      const v = await env.JOBS.getWithMetadata('video:' + id, { type: 'stream' });
      if (v && v.value) {
        try { v.value.cancel(); } catch (e) {}
        out.video = true;
        out.status = 'done';
      }
    } catch (e) {}
  }
  return out;
}

async function listJobs(env) {
  const out = [];
  let cursor;
  do {
    const page = await env.JOBS.list({ prefix: 'job:', cursor });
    for (const k of page.keys) {
      const raw = await env.JOBS.get(k.name);
      if (raw) {
        try {
          out.push(JSON.parse(raw));
        } catch (e) {}
      }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  out.sort((a, b) => (a.created || 0) - (b.created || 0));
  return out;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: cors(origin) });
    }

    if (url.pathname === '/health') {
      return json({ ok: true, gate: !!env.OWNER_PASSCODE, kv: !!env.JOBS, v: 9 }, 200, origin);
    }

    if (url.pathname === '/render') {
      if (request.method !== 'POST') return json({ error: 'method' }, 405, origin);
      if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin' }, 403, origin);

      let body;
      try {
        body = await request.json();
      } catch (e) {
        return json({ error: 'bad json' }, 400, origin);
      }

      if (!ownerOk(request, env, body)) return json({ error: 'passcode' }, 401, origin);

      const photos = Array.isArray(body.photos) ? body.photos.slice(0, MAX_PHOTOS) : [];
      let total = 0;
      for (const p of photos) total += (p && p.b64 ? String(p.b64).length : 0);
      if (total > MAX_TOTAL_B64) return json({ error: 'photos too large' }, 413, origin);

      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const d = today();
      if (!(await bumpCounter(env, `rl:ip:${ip}:${d}`, PER_IP_DAILY))) {
        return json({ error: 'daily limit for this connection, try tomorrow' }, 429, origin);
      }
      if (!(await bumpCounter(env, `rl:global:${d}`, GLOBAL_DAILY))) {
        return json({ error: 'daily limit reached, try tomorrow' }, 429, origin);
      }

      // the page splits the script into one chunk per photo; fall back to the old two lines
      let scenes = Array.isArray(body.scenes)
        ? body.scenes.map((s) => clean(typeof s === 'string' ? s : (s && s.text) || '', 400)).filter(Boolean).slice(0, MAX_PHOTOS)
        : [];
      if (!scenes.length) {
        if (body.text1) scenes.push(clean(body.text1, 400));
        if (body.text2) scenes.push(clean(body.text2, 400));
      }

      const ideaReq = clean(body.idea, 20);
      if (ideaReq === 'question-answer' && scenes.length > 2 && scenes.length % 2 !== 0) scenes = scenes.slice(0, -1);
      const blocked = checkIdea(ideaReq, scenes, photos.filter((p) => p && p.b64).length);
      if (blocked) return json({ error: blocked, code: 'blocked' }, 422, origin);

      const id = newId();
      const job = {
        id,
        created: Date.now(),
        status: 'queued',
        brand: clean(body.brand, 60),
        phone: clean(body.phone, 30),
        tagline: clean(body.tagline, 120),
        cta: clean(body.cta, 40),
        style: clean(body.style, 20) || 'dynamic',
        color: clean(body.color, 20) || 'gold',
        voice: clean(body.voice, 30) || 'salma',
        music: clean(body.music, 10) || 'on',
        idea: IDEA_IDS.includes(ideaReq) ? ideaReq : 'classic',
        scenes,
        photoCount: 0,
      };

      for (let i = 0; i < photos.length; i++) {
        const p = photos[i];
        if (!p || !p.b64) continue;
        const mime = clean(p.mime, 40) || 'image/jpeg';
        let raw = String(p.b64);
        const comma = raw.indexOf(',');
        if (raw.slice(0, 5) === 'data:') raw = raw.slice(comma + 1);
        let bytes;
        try {
          const bin = atob(raw);
          bytes = new Uint8Array(bin.length);
          for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
        } catch (e) {
          return json({ error: 'bad photo encoding' }, 400, origin);
        }
        if (!bytes.length) continue;
        await env.JOBS.put(`photo:${id}:${i + 1}`, bytes, { metadata: { mime }, expirationTtl: PHOTO_TTL });
        job.photoCount = i + 1;
      }

      await env.JOBS.put(`job:${id}`, JSON.stringify(job), { expirationTtl: JOB_TTL });

      // kick the runner immediately so the user does not wait for the cron tick
      const kick = async () => {
        if (!env.GH_TOKEN) return;
        try {
          await fetch('https://api.github.com/repos/ahmedgamal-egx155/ad-studio/actions/workflows/render.yml/dispatches', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + env.GH_TOKEN,
              Accept: 'application/vnd.github+json',
              'User-Agent': 'ad-studio-relay',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ ref: 'main' }),
          });
        } catch (e) {}
      };
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(kick());
      else await kick();

      return json({ id, status: 'queued', scenes: job.scenes.length, photos: job.photoCount }, 200, origin);
    }

    if (url.pathname === '/queue') {
      if (!relayOk(request, env)) return json({ error: 'relay key' }, 401, origin);
      const jobs = await listJobs(env);
      const pending = [];
      for (const j of jobs) {
        if (j.status !== 'queued') continue;
        const merged = await mergeJob(env, j);
        if (merged.status === 'queued') pending.push(merged);
      }
      return json(
        {
          jobs: pending.map((j) => {
            const count = j.photoCount || 0;
            const photos = [];
            for (let i = 1; i <= count; i++) photos.push(`${url.origin}/photo/${j.id}/${i}`);
            return { ...j, photoCount: count, photos, photo1: photos[0] || '', photo2: photos[1] || '' };
          }),
        },
        200,
        origin
      );
    }

    if (url.pathname.startsWith('/ack/')) {
      if (request.method !== 'POST') return json({ error: 'method' }, 405, origin);
      if (!relayOk(request, env)) return json({ error: 'relay key' }, 401, origin);
      const id = url.pathname.split('/')[2] || '';
      const raw = await env.JOBS.get(`job:${id}`);
      if (!raw) return json({ error: 'not found' }, 404, origin);
      const job = JSON.parse(raw);
      const errCode = clean(request.headers.get('x-error') || '', 40);
      const prevRaw = await env.JOBS.get('jstate:' + id);
      let prev = null;
      try { prev = prevRaw ? JSON.parse(prevRaw) : null; } catch (e) {}
      // done is terminal: a late failure report cannot take a finished job back.
      if (!(prev && prev.status === 'done')) {
        const st = { status: errCode ? 'failed' : 'done', done: Date.now() };
        if (errCode) st.error = errCode;
        await env.JOBS.put('jstate:' + id, JSON.stringify(st), { expirationTtl: 172800 });
      }
      const count = job.photoCount || MAX_PHOTOS;
      for (let i = 1; i <= count; i++) await env.JOBS.delete(`photo:${id}:${i}`);
      return json({ ok: true, id }, 200, origin);
    }


    if (url.pathname.startsWith('/result/')) {
      if (request.method !== 'POST') return json({ error: 'method' }, 405, origin);
      if (!relayOk(request, env)) return json({ error: 'relay key' }, 401, origin);
      const id = url.pathname.split('/')[2] || '';
      const raw = await env.JOBS.get(`job:${id}`);
      if (!raw) return json({ error: 'not found' }, 404, origin);
      const buf = await request.arrayBuffer();
      if (!buf.byteLength) return json({ error: 'empty' }, 400, origin);
      if (buf.byteLength > MAX_VIDEO_BYTES) return json({ error: 'too large' }, 413, origin);
      await env.JOBS.put(`video:${id}`, buf, { metadata: { mime: 'video/mp4' }, expirationTtl: VIDEO_TTL });
      const rep = String(request.headers.get('x-images') || '');
      const num = (k) => { const m = rep.match(new RegExp('(?:^|;)' + k + '=(\\d{1,3})')); return m ? parseInt(m[1], 10) : 0; };
      const meta = {
        video: true,
        uploaded: Date.now(),
        images: { uploaded: num('u'), generated: num('g'), fallback: num('f'), broken: num('b') },
        voiceUsed: String(request.headers.get('x-voice') || '').slice(0, 40) || null,
        voiceFallback: String(request.headers.get('x-fallback') || '') === '1',
      };
      await env.JOBS.put('jmeta:' + id, JSON.stringify(meta), { expirationTtl: JOB_TTL });
      return json({ ok: true, id, bytes: buf.byteLength }, 200, origin);
    }

    if (url.pathname.startsWith('/video/')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method' }, 405, origin);
      if (!ownerOk(request, env, null)) return json({ error: 'passcode' }, 401, origin);
      const id = (url.pathname.split('/')[2] || '').replace(/[^a-f0-9]/g, '');
      const val = await env.JOBS.get(`video:${id}`, { type: 'arrayBuffer' });
      if (!val) return json({ error: 'not found or expired' }, 404, origin);
      return new Response(request.method === 'HEAD' ? null : val, {
        headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(val.byteLength), 'Cache-Control': 'no-store', ...cors(origin) },
      });
    }

    if (url.pathname === '/ideas') {
      if (request.method !== 'POST') return json({ error: 'method' }, 405, origin);
      if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin' }, 403, origin);
      let body;
      try {
        body = await request.json();
      } catch (e) {
        return json({ error: 'bad json' }, 400, origin);
      }
      if (!ownerOk(request, env, body)) return json({ error: 'passcode' }, 401, origin);
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const d = today();
      const okIp = await bumpCounter(env, `rl:ideas:ip:${ip}:${d}`, IDEAS_PER_IP_DAILY);
      const okGl = okIp && (await bumpCounter(env, `rl:ideas:global:${d}`, IDEAS_GLOBAL_DAILY));
      const script = clean(body.script, 1200);
      const brand = clean(body.brand, 60);
      const ideas = IDEAS;
      const source = 'fixed';
      return json({ ideas, source }, 200, origin);
    }

    if (url.pathname === '/voice') {
      if (request.method !== 'POST') return json({ error: 'method' }, 405, origin);
      if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin' }, 403, origin);
      let vbody;
      try {
        vbody = await request.json();
      } catch (e) {
        return json({ error: 'bad json' }, 400, origin);
      }
      if (!ownerOk(request, env, vbody)) return json({ error: 'passcode' }, 401, origin);
      const vtext = clean(vbody.text, 900);
      const vvoice = String(vbody.voice || 'gemini-kore').toLowerCase();
      if (!vtext) return json({ error: 'empty' }, 400, origin);
      const vGemini = vvoice.startsWith('gemini-');
      if (!vGemini && !EDGE_VOICES[vvoice]) return json({ error: 'voice_not_previewable' }, 400, origin);
      const vip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const vd = today();
      const vok = await bumpCounter(env, `rl:voice:ip:${vip}:${vd}`, VOICE_PER_IP_DAILY);
      if (!vok) return json({ error: 'limit' }, 429, origin);
      const vkey = 'voice:' + (await digest(vvoice + '|' + vtext));
      const vtype = vGemini ? 'audio/wav' : 'audio/mpeg';
      const vhit = await env.JOBS.get(vkey, { type: 'arrayBuffer' });
      if (vhit) {
        return new Response(vhit, {
          headers: { 'Content-Type': vtype, 'Content-Length': String(vhit.byteLength), 'Cache-Control': 'no-store', ...cors(origin) },
        });
      }
      const vaudio = vGemini ? await geminiSpeech(env, vtext, vvoice) : await edgeSpeech(vtext, vvoice);
      if (!vaudio || vaudio.err) return json({ error: 'tts_failed', voice: vvoice, stage: (vaudio && vaudio.err) || 'none', detail: (vaudio && vaudio.detail) || '' }, 502, origin);
      await env.JOBS.put(vkey, vaudio, { expirationTtl: 3600 });
      return new Response(vaudio, {
        headers: { 'Content-Type': vtype, 'Content-Length': String(vaudio.byteLength), 'Cache-Control': 'no-store', ...cors(origin) },
      });
    }

    if (url.pathname.startsWith('/job/')) {
      const id = url.pathname.split('/')[2] || '';
      if (!ownerOk(request, env, null)) return json({ error: 'passcode' }, 401, origin);
      const raw = await env.JOBS.get(`job:${id}`);
      if (!raw) return json({ error: 'not found' }, 404, origin);
      const job = await mergeJob(env, JSON.parse(raw));
      return json({ id: job.id, status: job.status, created: job.created, scenes: (job.scenes || []).length, photos: job.photoCount || 0, video: !!job.video, images: job.images || null, voiceUsed: job.voiceUsed || null, voiceFallback: !!job.voiceFallback, error: job.error || '' }, 200, origin);
    }

    if (url.pathname.startsWith('/photo/')) {
      if (!relayOk(request, env)) return new Response('relay key', { status: 401, headers: cors(origin) });
      const parts = url.pathname.split('/');
      const id = parts[2] || '';
      const n = parts[3] || '1';
      const val = await env.JOBS.getWithMetadata(`photo:${id}:${n}`, { type: 'arrayBuffer' });
      if (!val || !val.value) return new Response('not found', { status: 404, headers: cors(origin) });
      const mime = (val.metadata && val.metadata.mime) || 'image/jpeg';
      return new Response(val.value, {
        headers: { 'Content-Type': mime, 'Cache-Control': 'no-store', ...cors(origin) },
      });
    }

    return json({ error: 'not found' }, 404, origin);
  },
};
