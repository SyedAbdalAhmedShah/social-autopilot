// Social Autopilot — zero-dependency Node 22 app.
// Sections: Posts (drafts) -> Queue (approved/scheduled) -> Automation (settings, connections, log)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.join(__dir, 'data', 'db.json');
const PORT = process.env.PORT || 3000;
const PLATFORMS = ['instagram', 'x', 'threads', 'linkedin'];

// ---------- tiny JSON store ----------
const defaults = {
  posts: [], notes: [], log: [],
  settings: { automationOn: false, genDay: 0, genHour: 18, postsPerWeek: 12, tone: 'confident, practical, first person, no fluff',
              githubRepos: '', slots: ['09:00', '17:00'], lastGeneratedWeek: '' },
};
let db = fs.existsSync(DB_FILE) ? { ...defaults, ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) } : structuredClone(defaults);
db.settings = { ...defaults.settings, ...db.settings };
const save = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
const log = (msg, level = 'info') => { db.log.unshift({ at: new Date().toISOString(), level, msg }); db.log = db.log.slice(0, 200); save(); };
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- generation ----------
function nextMonday(from = new Date()) {
  const d = new Date(from); d.setHours(0, 0, 0, 0);
  const add = ((8 - d.getDay()) % 7) || 7; // next Monday (strictly after today)
  d.setDate(d.getDate() + add); return d;
}
const weekKey = (d) => d.toISOString().slice(0, 10);

async function githubActivity() {
  const repos = db.settings.githubRepos.split(/[\s,]+/).filter(Boolean);
  if (!repos.length || !process.env.GITHUB_TOKEN) return '';
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  let out = '';
  for (const r of repos) {
    try {
      const res = await fetch(`https://api.github.com/repos/${r}/commits?since=${since}&per_page=30`, {
        headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'User-Agent': 'social-autopilot' } });
      if (!res.ok) { log(`GitHub ${r}: HTTP ${res.status}`, 'warn'); continue; }
      const commits = await res.json();
      if (commits.length) out += `\n[${r}]\n` + commits.map(c => '- ' + c.commit.message.split('\n')[0]).join('\n');
    } catch (e) { log(`GitHub ${r}: ${e.message}`, 'warn'); }
  }
  return out;
}

function parseJSON(t) { const m = t.match(/\[[\s\S]*\]/); return JSON.parse(m ? m[0] : t); }

async function draftWithClaude(material, count) {
  const prompt = `You write social media posts for a freelance developer/designer. Using ONLY the work log below, write ${count} distinct posts for next week.
Tone: ${db.settings.tone}.
Rules: each post has "hook" (one punchy first line), "description" (2-5 short lines, what was done and what I learned/achieved), "hashtags" (4-8, no #), "imagePrompt" (one sentence describing a fitting image), "project" (name). Never reveal client names, secrets or private figures; refer to "a client" instead unless the log marks something as public.
Return ONLY a JSON array.

WORK LOG:
${material}`;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', max_tokens: 8000, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${await res.text()}`);
  const j = await res.json();
  return parseJSON(j.content.map(c => c.text || '').join(''));
}

function draftFallback(material, count) {
  const lines = material.split('\n').map(l => l.replace(/^[-*\s]+/, '').trim()).filter(l => l && !l.startsWith('['));
  const items = lines.length ? lines : ['Shipped improvements this week'];
  return Array.from({ length: count }, (_, i) => {
    const it = items[i % items.length];
    return { hook: `This week I worked on: ${it.slice(0, 70)}`, description: `${it}\nSmall steps, shipped consistently.`,
             hashtags: ['buildinpublic', 'dev', 'freelance', 'shipping'], imagePrompt: it, project: '' };
  });
}

async function generateWeek() {
  const monday = nextMonday();
  const notes = db.notes.filter(n => Date.now() - new Date(n.at) < 8 * 864e5).map(n => '- ' + n.text).join('\n');
  const material = `${notes}\n${await githubActivity()}`.trim();
  if (!material) { log('Generate skipped: no work log entries or GitHub activity this week', 'warn'); return 0; }
  const count = Number(db.settings.postsPerWeek) || 12;
  let drafts;
  try {
    if (process.env.ANTHROPIC_API_KEY) drafts = await draftWithClaude(material, count);
    else { drafts = draftFallback(material, count); log('No ANTHROPIC_API_KEY set: used simple template drafts', 'warn'); }
  } catch (e) { log(`AI drafting failed (${e.message}); used template drafts`, 'error'); drafts = draftFallback(material, count); }
  // spread over 7 days using time slots
  const slots = db.settings.slots; let n = 0;
  for (const d of drafts.slice(0, count)) {
    const day = Math.floor(n / slots.length) % 7, slot = slots[n % slots.length];
    const when = new Date(monday); when.setDate(when.getDate() + day);
    const [h, m] = slot.split(':').map(Number); when.setHours(h, m, 0, 0);
    db.posts.push({ id: uid(), status: 'draft', scheduledAt: when.toISOString(), platforms: [...PLATFORMS],
      hook: d.hook || '', description: d.description || '', hashtags: (d.hashtags || []).map(h => String(h).replace(/^#/, '')),
      imagePrompt: d.imagePrompt || '', imageUrl: '', project: d.project || '', results: {}, week: weekKey(monday) });
    n++;
  }
  db.settings.lastGeneratedWeek = weekKey(monday); save();
  log(`Generated ${n} draft posts for week of ${weekKey(monday)}`);
  return n;
}

// ---------- publishing ----------
const fullText = (p) => `${p.hook}\n\n${p.description}\n\n${p.hashtags.map(h => '#' + h).join(' ')}`.trim();
const imgUrl = (p, base) => p.imageUrl || `${base}/card/${p.id}.png`;
const publishers = {
  async x(p) {
    const t = process.env.X_ACCESS_TOKEN; if (!t) return { simulated: true };
    let text = fullText(p); if (text.length > 280) text = text.slice(0, 277) + '…';
    const r = await fetch('https://api.x.com/2/tweets', { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
    if (!r.ok) throw new Error(`X ${r.status}: ${await r.text()}`); return { id: (await r.json()).data?.id };
  },
  async threads(p) {
    const t = process.env.THREADS_ACCESS_TOKEN, u = process.env.THREADS_USER_ID; if (!t || !u) return { simulated: true };
    const q = new URLSearchParams({ access_token: t, text: fullText(p).slice(0, 500), media_type: p.imageUrl ? 'IMAGE' : 'TEXT' });
    if (p.imageUrl) q.set('image_url', p.imageUrl);
    let r = await fetch(`https://graph.threads.net/v1.0/${u}/threads?${q}`, { method: 'POST' });
    if (!r.ok) throw new Error(`Threads ${r.status}: ${await r.text()}`);
    const { id } = await r.json();
    r = await fetch(`https://graph.threads.net/v1.0/${u}/threads_publish?${new URLSearchParams({ access_token: t, creation_id: id })}`, { method: 'POST' });
    if (!r.ok) throw new Error(`Threads publish ${r.status}: ${await r.text()}`); return await r.json();
  },
  async instagram(p) {
    const t = process.env.INSTAGRAM_ACCESS_TOKEN, u = process.env.INSTAGRAM_USER_ID; if (!t || !u) return { simulated: true };
    if (!p.imageUrl) throw new Error('Instagram needs a public image URL (set an image on the post)');
    let r = await fetch(`https://graph.facebook.com/v21.0/${u}/media?${new URLSearchParams({ access_token: t, image_url: p.imageUrl, caption: fullText(p).slice(0, 2200) })}`, { method: 'POST' });
    if (!r.ok) throw new Error(`IG ${r.status}: ${await r.text()}`);
    const { id } = await r.json();
    r = await fetch(`https://graph.facebook.com/v21.0/${u}/media_publish?${new URLSearchParams({ access_token: t, creation_id: id })}`, { method: 'POST' });
    if (!r.ok) throw new Error(`IG publish ${r.status}: ${await r.text()}`); return await r.json();
  },
  async linkedin(p) {
    const t = process.env.LINKEDIN_ACCESS_TOKEN, a = process.env.LINKEDIN_AUTHOR_URN; if (!t || !a) return { simulated: true };
    const r = await fetch('https://api.linkedin.com/rest/posts', { method: 'POST',
      headers: { Authorization: `Bearer ${t}`, 'LinkedIn-Version': '202411', 'X-Restli-Protocol-Version': '2.0.0', 'content-type': 'application/json' },
      body: JSON.stringify({ author: a, commentary: fullText(p).slice(0, 3000), visibility: 'PUBLIC',
        distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: 'PUBLISHED' }) });
    if (!r.ok) throw new Error(`LinkedIn ${r.status}: ${await r.text()}`); return { id: r.headers.get('x-restli-id') };
  },
};

let publishing = false;
async function publishPost(p) {
  p.results = {}; let failed = false;
  for (const plat of p.platforms) { // one platform after another
    try { const out = await publishers[plat](p); p.results[plat] = { ok: true, ...out, at: new Date().toISOString() };
      log(`${out.simulated ? 'SIMULATED (no credentials)' : 'Posted'} → ${plat}: "${p.hook.slice(0, 50)}"`); }
    catch (e) { failed = true; p.results[plat] = { ok: false, error: e.message }; log(`${plat} failed: ${e.message}`, 'error'); }
    await new Promise(r => setTimeout(r, 2000));
  }
  p.status = failed ? 'failed' : 'posted'; save();
}
async function tick(force = false) {
  if (publishing) return; publishing = true;
  try {
    const now = new Date(), s = db.settings;
    if (s.automationOn && now.getDay() === Number(s.genDay) && now.getHours() >= Number(s.genHour) && s.lastGeneratedWeek !== weekKey(nextMonday(now))) await generateWeek();
    if (s.automationOn || force)
      for (const p of db.posts.filter(p => p.status === 'queued' && new Date(p.scheduledAt) <= now)) await publishPost(p);
  } catch (e) { log('tick error: ' + e.message, 'error'); } finally { publishing = false; }
}
setInterval(tick, 60_000);

// ---------- placeholder image card (SVG) ----------
const esc = (s) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function wrap(t, n) { const w = t.split(/\s+/), out = []; let l = ''; for (const x of w) { if ((l + ' ' + x).length > n) { out.push(l); l = x; } else l = (l + ' ' + x).trim(); } if (l) out.push(l); return out.slice(0, 7); }
const card = (p) => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e1b4b"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><rect width="1080" height="1080" fill="url(#g)"/><text x="80" y="140" fill="#c4b5fd" font-family="sans-serif" font-size="34">${esc(p.project || 'This week')}</text>${wrap(p.hook, 22).map((l, i) => `<text x="80" y="${320 + i * 100}" fill="#fff" font-family="sans-serif" font-weight="700" font-size="76">${esc(l)}</text>`).join('')}</svg>`;

// ---------- HTTP ----------
const body = (req) => new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch { r({}); } }); });
const send = (res, code, data, type = 'application/json') => { res.writeHead(code, { 'content-type': type }); res.end(type === 'application/json' ? JSON.stringify(data) : data); };
const status = () => ({ anthropic: !!process.env.ANTHROPIC_API_KEY, github: !!process.env.GITHUB_TOKEN,
  instagram: !!(process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_USER_ID), x: !!process.env.X_ACCESS_TOKEN,
  threads: !!(process.env.THREADS_ACCESS_TOKEN && process.env.THREADS_USER_ID), linkedin: !!(process.env.LINKEDIN_ACCESS_TOKEN && process.env.LINKEDIN_AUTHOR_URN) });

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'); const p = url.pathname; const m = req.method;
  try {
    if (p === '/' ) return send(res, 200, fs.readFileSync(path.join(__dir, 'public', 'index.html')), 'text/html');
    if (p.startsWith('/card/')) { const post = db.posts.find(x => x.id === p.split('/')[2].split('.')[0]); return post ? send(res, 200, card(post), 'image/svg+xml') : send(res, 404, {}); }
    if (p === '/api/state') return send(res, 200, { ...db, connections: status() });
    if (p === '/api/notes' && m === 'POST') { const b = await body(req); if (b.text?.trim()) db.notes.unshift({ id: uid(), at: new Date().toISOString(), text: b.text.trim() }); save(); return send(res, 200, { ok: true }); }
    if (p.startsWith('/api/notes/') && m === 'DELETE') { db.notes = db.notes.filter(n => n.id !== p.split('/')[3]); save(); return send(res, 200, { ok: true }); }
    if (p === '/api/generate' && m === 'POST') return send(res, 200, { created: await generateWeek() });
    if (p === '/api/settings' && m === 'POST') { Object.assign(db.settings, await body(req)); save(); return send(res, 200, db.settings); }
    if (p === '/api/run-queue' && m === 'POST') { await tick(true); return send(res, 200, { ok: true }); }
    const mm = p.match(/^\/api\/posts\/(\w+)(?:\/(\w+))?$/);
    if (mm) {
      const post = db.posts.find(x => x.id === mm[1]); if (!post) return send(res, 404, {});
      if (m === 'DELETE') { db.posts = db.posts.filter(x => x !== post); save(); return send(res, 200, { ok: true }); }
      if (m === 'PUT') { const b = await body(req); for (const k of ['hook', 'description', 'hashtags', 'imageUrl', 'imagePrompt', 'scheduledAt', 'platforms']) if (k in b) post[k] = b[k]; save(); return send(res, 200, post); }
      if (m === 'POST' && mm[2] === 'approve') { post.status = 'queued'; save(); return send(res, 200, post); }
      if (m === 'POST' && mm[2] === 'unapprove') { post.status = 'draft'; save(); return send(res, 200, post); }
      if (m === 'POST' && mm[2] === 'retry') { post.status = 'queued'; save(); return send(res, 200, post); }
    }
    send(res, 404, { error: 'not found' });
  } catch (e) { send(res, 500, { error: e.message }); }
}).listen(PORT, () => console.log(`Social Autopilot on http://localhost:${PORT}`));
