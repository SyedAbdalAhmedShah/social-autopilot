// UI shapes. The store maps API data (lib/store.tsx) into these.
export type Post = {
  id: number; status: string; approved: boolean; project: string; hook: string; body: string; tags: string; thumb: string;
  day: number; time: string; // weekday 0=Mon and "9:00 AM", both in the workspace timezone
  problem: string; // why it failed or is retrying; '' if fine
};
export type Entry = { id: number; day: string; text: string; priv: boolean };

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const PLATFORMS = ['Instagram', 'X', 'Threads', 'LinkedIn'] as const;
export type Platform = (typeof PLATFORMS)[number];
export type Accounts = Record<Platform, boolean>;
export const LIMITS: Record<Platform, number> = { Instagram: 2200, X: 280, Threads: 500, LinkedIn: 3000 };

export const THUMBS = [
  'linear-gradient(135deg,#3B2BA8,#8B5CF6)', 'linear-gradient(135deg,#0F5F73,#2BB3A3)', 'linear-gradient(135deg,#7A2E5C,#E0568F)',
  'linear-gradient(135deg,#2D3A8C,#4F8CF0)', 'linear-gradient(135deg,#8A4B12,#E8A33D)', 'linear-gradient(135deg,#1F5A3A,#59B37A)',
];

export function postText(p: Pick<Post, 'hook' | 'body' | 'tags'>) {
  return `${p.hook}\n\n${p.body}\n\n${p.tags}`;
}
export function when(p: Post) {
  return `${DAYS[p.day]} ${p.time}`;
}
