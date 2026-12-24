export type Post = {
  id: number; day: number; slot: 0 | 1; project: string; hook: string; body: string; tags: string;
  thumb: string; approved: boolean;
};
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DATES = [21, 22, 23, 24, 25, 26, 27];
export const SLOTS = ['9:00 AM', '5:00 PM'];
export const PLATFORMS = ['Instagram', 'X', 'Threads', 'LinkedIn'] as const;
export type Platform = (typeof PLATFORMS)[number];
export const LIMITS: Record<Platform, number> = { Instagram: 2200, X: 280, Threads: 500, LinkedIn: 3000 };

const G = [
  'linear-gradient(135deg,#3B2BA8,#8B5CF6)', 'linear-gradient(135deg,#0F5F73,#2BB3A3)', 'linear-gradient(135deg,#7A2E5C,#E0568F)',
  'linear-gradient(135deg,#2D3A8C,#4F8CF0)', 'linear-gradient(135deg,#8A4B12,#E8A33D)', 'linear-gradient(135deg,#1F5A3A,#59B37A)',
];
const raw: [string, string, string, string][] = [
  ['Habit tracker', 'I shipped dark mode in one evening.', 'Swapped 40 hard-coded colors for theme tokens, then tested on OLED and light screens. Lesson: set up design tokens first.', '#flutter #buildinpublic #darkmode'],
  ['Client store', 'A checkout bug cost one store real sales.', 'Found a rounding error in the cart total. Fixed it, tested it and deployed the same day. Small bugs, big money.', '#ecommerce #debugging #freelance'],
  ['Chat app', 'Push notifications are harder than chat.', 'Background handlers, token refresh and silent failures. Here is what finally worked.', '#flutter #firebase #mobile'],
  ['Dashboard', 'Milestone delivered, and the client is happy.', 'Charts, filters and CSV export shipped. Here is how I scoped it so it stayed on time.', '#freelance #dataviz #clientwork'],
  ['Habit tracker', 'Three small habits beat one big goal.', 'Why the app nudges one tiny action a day, and what the early data says.', '#productdesign #habits'],
  ['Client store', 'What I learned from a 2 AM deploy.', 'Feature flags and a rollback plan saved the launch. Never ship without both.', '#devops #freelance'],
  ['Chat app', 'Typing indicators without the lag.', 'A tiny debounce changed how the whole chat feels. Two lines of code.', '#flutter #ux'],
  ['Dashboard', 'Charts people actually read.', 'Three rules I follow so a dashboard answers a question in five seconds.', '#dataviz #design'],
  ['Habit tracker', 'Why I deleted a feature users asked for.', 'Fewer settings made the app easier to love. What I measured before cutting it.', '#productdesign #buildinpublic'],
  ['Client store', 'Speeding up a slow product page.', 'Image sizes and one database index cut load time in half.', '#performance #webdev'],
  ['Chat app', 'Offline mode, the unglamorous way.', 'A simple queue and honest error messages beat a clever sync engine.', '#flutter #offlinefirst'],
  ['Dashboard', 'What my client taught me about reports.', 'People do not want more charts. They want one answer. Here is how I rebuilt the first screen.', '#freelance #ux'],
];
export const initialPosts: Post[] = raw.map(([project, hook, body, tags], i) => ({
  id: i, day: Math.floor(i / 2), slot: (i % 2) as 0 | 1, project, hook, body, tags, thumb: G[i % G.length], approved: i === 0 || i === 3 || i === 5,
}));

export type Entry = { id: number; day: string; text: string; priv: boolean };
export const initialEntries: Entry[] = [
  { id: 1, day: 'Mon', text: 'Shipped dark mode for my habit tracker app.', priv: false },
  { id: 2, day: 'Tue', text: 'Fixed a checkout bug for an online store. Rounding error in the cart total.', priv: true },
  { id: 3, day: 'Thu', text: 'Built a Flutter chat screen with push notifications.', priv: false },
  { id: 4, day: 'Fri', text: 'Delivered the dashboard milestone and the client approved it.', priv: true },
];

export type Accounts = Record<Platform, boolean>;
export const initialAccounts: Accounts = { Instagram: false, X: true, Threads: false, LinkedIn: true };

export function postText(p: Pick<Post, 'hook' | 'body' | 'tags'>) {
  return `${p.hook}\n\n${p.body}\n\n${p.tags}`;
}
export function when(p: Post) {
  return `${DAYS[p.day]} ${SLOTS[p.slot]}`;
}
