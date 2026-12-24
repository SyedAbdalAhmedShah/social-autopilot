'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DAYS, PLATFORMS, THUMBS, type Accounts, type Entry, type Post } from './data';

// ---- API (backend/app/routes.py) ----
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}/api${path}`, { ...init, headers: { 'Content-Type': 'application/json' } });
  if (!r.ok) {
    const b = await r.json().catch(() => null);
    throw new Error(typeof b?.detail === 'string' ? b.detail : `Request failed (${r.status})`);
  }
  return (r.status === 204 ? undefined : await r.json()) as T;
}

export type Settings = {
  timezone: string; automationOn: boolean; genDay: number; genHour: number; postsPerWeek: number;
  tone: string; slots: string[]; githubRepos: string[];
};
type ApiDelivery = { platform: string; status: string; error: string | null; attempts: number };
type ApiPost = { id: number; status: string; scheduledAt: string | null; project: string; hook: string; body: string; hashtags: string[]; deliveries: ApiDelivery[] };
type ApiEntry = { id: number; text: string; isPrivate: boolean; createdAt: string };
type ApiAccount = { platform: string; connected: boolean; expiresAt: string | null };
type Data = { settings: Settings; posts: ApiPost[]; entries: ApiEntry[]; accounts: ApiAccount[] };
type Edit = Partial<Pick<Post, 'hook' | 'body' | 'tags'>>;

// ---- time helpers: everything is shown in the workspace timezone ----
const DAY_MS = 864e5;
function zoned(at: string | Date, tz: string) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const o = Object.fromEntries(f.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  const wd = DAYS.indexOf(o.weekday);
  return { wd, monday: Date.UTC(+o.year, +o.month - 1, +o.day - wd), time: `${o.hour}:${o.minute} ${o.dayPeriod}` };
}
export const slotLabel = (s: string) => { const [h, m] = s.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const short = (ms: number, withMonth = true) => new Date(ms).toLocaleDateString('en-US', { timeZone: 'UTC', ...(withMonth && { month: 'short' }), day: 'numeric' });
const parseTags = (t: string) => t.split(/[\s,]+/).map((x) => x.replace(/^#+/, '')).filter(Boolean);
const platformName = (p: string) => PLATFORMS.find((x) => x.toLowerCase() === p) ?? p;
const MAX_ATTEMPTS = 3; // backend/app/worker.py
// why a post did not (fully) go out; '' when nothing failed
function problem(p: ApiPost) {
  const bad = p.deliveries.filter((d) => d.status === 'failed').map((d) => { const e = d.error ?? 'failed', n = platformName(d.platform); return e.startsWith(n) ? e : `${n}: ${e}`; });
  if (p.status === 'failed') return bad.join(' · ') || 'No connected account could publish it.';
  if (p.status === 'queued' && bad.length) {
    const n = Math.max(...p.deliveries.map((d) => d.attempts));
    return `Retrying (attempt ${n} of ${MAX_ATTEMPTS}) · ${bad.join(' · ')}`;
  }
  return '';
}
export type Problem = { id: number; hook: string; when: string; reason: string; failed: boolean };
export type Expiring = { platform: string; days: number };

type Ctx = {
  posts: Post[]; entries: Entry[]; accounts: Accounts; settings: Settings; autopilot: boolean; approvedCount: number;
  weekDates: number[]; weekLabel: string; slotLabels: string[];
  problems: Problem[]; expiring: Expiring[];
  editPost: (id: number, patch: Edit) => void;
  savePost: (id: number) => Promise<void>;
  approvePost: (id: number) => Promise<void>;
  retryPost: (id: number) => Promise<void>;
  addEntry: (text: string, priv: boolean) => Promise<void>;
  patchSettings: (patch: Partial<Settings>) => Promise<void>;
  generate: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api<Settings>('/settings'), api<ApiPost[]>('/posts'), api<ApiEntry[]>('/entries'), api<ApiAccount[]>('/accounts')])
      .then(([settings, posts, entries, accounts]) => setData({ settings, posts, entries, accounts }))
      .catch((e) => setLoadError(String(e.message ?? e)));
  }, []);
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(''), 5000); return () => clearTimeout(t); }, [error]);

  // run an API call, surface failures in the toast, then rethrow so callers can stop
  const run = useCallback(async <T,>(p: Promise<T>) => { try { return await p; } catch (e) { setError((e as Error).message); throw e; } }, []);
  const putPost = (p: ApiPost) => setData((d) => d && { ...d, posts: d.posts.map((x) => (x.id === p.id ? p : x)) });

  const value = useMemo<Ctx | null>(() => {
    if (!data) return null;
    const tz = data.settings.timezone;
    const mapped = data.posts.filter((p) => p.scheduledAt).map((p) => {
      const z = zoned(p.scheduledAt!, tz);
      return {
        z, post: {
          id: p.id, status: p.status, approved: p.status !== 'draft', project: p.project, hook: p.hook, body: p.body,
          tags: p.hashtags.map((h) => `#${h}`).join(' '), thumb: THUMBS[p.id % THUMBS.length], day: z.wd, time: z.time, problem: problem(p), ...edits[p.id],
        } as Post,
      };
    });
    // show the newest drafted week; with no posts yet, the week the next generate will fill
    const monday = mapped.length ? Math.max(...mapped.map((m) => m.z.monday)) : zoned(new Date(), tz).monday + 7 * DAY_MS;
    const posts = mapped.filter((m) => m.z.monday === monday).map((m) => m.post);
    const end = monday + 6 * DAY_MS;
    const sameMonth = new Date(monday).getUTCMonth() === new Date(end).getUTCMonth();
    const slotLabels = data.settings.slots.map(slotLabel);
    for (const p of posts) if (!slotLabels.includes(p.time)) slotLabels.push(p.time);

    const save = async (id: number) => {
      const e = edits[id];
      if (!e) return;
      const body = { ...(e.hook !== undefined && { hook: e.hook }), ...(e.body !== undefined && { body: e.body }), ...(e.tags !== undefined && { hashtags: parseTags(e.tags) }) };
      putPost(await run(api<ApiPost>(`/posts/${id}`, { method: 'PATCH', body: JSON.stringify(body) })));
      setEdits(({ [id]: cur = {}, ...rest }) => { // keep anything typed while the request was in flight
        const left = Object.fromEntries(Object.entries(cur).filter(([k, v]) => e[k as keyof Edit] !== v));
        return Object.keys(left).length ? { ...rest, [id]: left } : rest;
      });
    };
    return {
      posts,
      entries: data.entries.filter((e) => Date.now() - Date.parse(e.createdAt) < 8 * DAY_MS).reverse() // same window generate reads
        .map((e) => ({ id: e.id, day: DAYS[zoned(e.createdAt, tz).wd], text: e.text, priv: e.isPrivate })),
      accounts: Object.fromEntries(PLATFORMS.map((p) => [p, !!data.accounts.find((a) => a.platform === p.toLowerCase())?.connected])) as Accounts,
      settings: data.settings,
      autopilot: data.settings.automationOn,
      approvedCount: posts.filter((p) => p.approved).length,
      weekDates: DAYS.map((_, i) => new Date(monday + i * DAY_MS).getUTCDate()),
      weekLabel: `${short(monday)} to ${short(end, !sameMonth)}`,
      slotLabels,
      // across all weeks: a failure from last week must not hide because the newest week is shown
      problems: mapped.filter((m) => m.post.problem).map((m) => ({
        id: m.post.id, hook: m.post.hook, reason: m.post.problem, failed: m.post.status === 'failed',
        when: `${DAYS[m.z.wd]} ${short(m.z.monday + m.z.wd * DAY_MS)}, ${m.z.time}`,
      })),
      expiring: data.accounts.filter((a) => a.connected && a.expiresAt)
        .map((a) => ({ platform: platformName(a.platform), days: Math.floor((Date.parse(a.expiresAt!) - Date.now()) / DAY_MS) }))
        .filter((a) => a.days <= 14),
      editPost: (id, patch) => setEdits((x) => ({ ...x, [id]: { ...x[id], ...patch } })),
      savePost: save,
      approvePost: async (id) => {
        await save(id); // don't approve text the server hasn't got
        putPost(await run(api<ApiPost>(`/posts/${id}/approve`, { method: 'POST' })));
      },
      retryPost: async (id) => { putPost(await run(api<ApiPost>(`/posts/${id}/approve`, { method: 'POST' }))); },
      addEntry: async (text, priv) => {
        const e = await run(api<ApiEntry>('/entries', { method: 'POST', body: JSON.stringify({ text, isPrivate: priv }) }));
        setData((d) => d && { ...d, entries: [e, ...d.entries] });
      },
      patchSettings: async (patch) => {
        const settings = await run(api<Settings>('/settings', { method: 'PATCH', body: JSON.stringify(patch) }));
        setData((d) => d && { ...d, settings });
      },
      generate: async () => {
        const created = await run(api<ApiPost[]>('/generate', { method: 'POST' }));
        setData((d) => d && { ...d, posts: [...d.posts, ...created] });
      },
    };
  }, [data, edits, run]);

  if (loadError) return (
    <div className="container stack g12" style={{ paddingTop: 48 }}>
      <h1 className="serif" style={{ fontSize: 28 }}>Can&apos;t reach the backend</h1>
      <p className="soft" style={{ margin: 0 }}>Tried {API_URL}: {loadError}. Start it with <code>cd backend &amp;&amp; .venv/bin/uvicorn app.main:app --reload</code>, then reload this page.</p>
    </div>
  );
  if (!value) return <p className="container muted" style={{ paddingTop: 48 }}>Loading…</p>;
  return (
    <C.Provider value={value}>
      {children}
      {error && <div className="toast" role="alert" style={{ background: '#3A1414', borderColor: '#6B2A2A', color: 'var(--danger)' }}>{error}</div>}
    </C.Provider>
  );
}
export function useStore() {
  const v = useContext(C);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}
