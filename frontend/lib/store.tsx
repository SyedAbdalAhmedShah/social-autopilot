'use client';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { initialAccounts, initialEntries, initialPosts, type Accounts, type Entry, type Platform, type Post } from './data';

type Prefs = { day: string; time: string; count: string };
type State = { posts: Post[]; entries: Entry[]; accounts: Accounts; autopilot: boolean; voice: string; prefs: Prefs };
type Ctx = State & {
  approvedCount: number;
  updatePost: (id: number, patch: Partial<Post>) => void;
  addEntry: (text: string, priv: boolean) => void;
  toggleAccount: (p: Platform) => void;
  setAutopilot: (v: boolean) => void;
  setVoice: (v: string) => void;
  setPref: (k: keyof Prefs, v: string) => void;
  reset: () => void;
};
const KEY = 'sunday-state-v1';
const fresh = (): State => ({ posts: initialPosts, entries: initialEntries, accounts: initialAccounts, autopilot: false, voice: 'Confident', prefs: { day: 'Sunday', time: '6:00 PM', count: '12 posts' } });
const C = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(fresh);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setS({ ...fresh(), ...JSON.parse(raw) }); } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify(s)); }, [s, ready]);
  const value = useMemo<Ctx>(() => ({
    ...s,
    approvedCount: s.posts.filter((p) => p.approved).length,
    updatePost: (id, patch) => setS((x) => ({ ...x, posts: x.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    addEntry: (text, priv) => setS((x) => ({ ...x, entries: [...x.entries, { id: Date.now(), day: 'Today', text, priv }] })),
    toggleAccount: (p) => setS((x) => ({ ...x, accounts: { ...x.accounts, [p]: !x.accounts[p] } })),
    setAutopilot: (v) => setS((x) => ({ ...x, autopilot: v })),
    setVoice: (v) => setS((x) => ({ ...x, voice: v })),
    setPref: (k, v) => setS((x) => ({ ...x, prefs: { ...x.prefs, [k]: v } })),
    reset: () => setS(fresh()),
  }), [s]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useStore() {
  const v = useContext(C);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}
