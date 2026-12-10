import { getCollection, type CollectionEntry } from 'astro:content';

export const SITE = {
  title: '+ Albert',
  name: 'Albert',
  author: 'Albert Hardy',
  /** Brand line: browser tab, footer, default search description and RSS. */
  description: 'Complexity, shaped into clarity.',
  social: { twitter: 'alberthardy', linkedin: 'alberthardy' },
  notesPerPage: 5,
};

export const NAVIGATION = [
  { title: 'Projects', url: '/projects/' },
  { title: 'Notes', url: '/notes/' },
  { title: 'About', url: '/me/' },
];

export type Note = CollectionEntry<'notes'>;
export type Project = CollectionEntry<'projects'>;
export type Event = CollectionEntry<'events'>;
export type Page = CollectionEntry<'pages'>;

// ---------------------------------------------------------------- dates
// All dates are calendar dates stored as UTC midnight, so format them in UTC.
// en-US gives "Sep" (en-GB gives "Sept"), matching Ruby's strftime.
const fmt = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...opts });

const MONTH = fmt({ month: 'long' });
const MON = fmt({ month: 'short' });

const pad = (n: number) => String(n).padStart(2, '0');
export const year = (d: Date) => String(d.getUTCFullYear());
/** "May" */
export const monthName = (d: Date) => MONTH.format(d);
/** "May 12, 2021" (Minima's `%b %-d, %Y`) */
export const formatDate = (d: Date) => `${MON.format(d)} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
/** "12 May 2021" (Jekyll's `date_to_string`) */
export const dateToString = (d: Date) => `${pad(d.getUTCDate())} ${MON.format(d)} ${d.getUTCFullYear()}`;
/** "May 2021" */
export const monthYear = (d: Date) => `${MONTH.format(d)} ${d.getUTCFullYear()}`;
export const isoDate = (d: Date) => d.toISOString();

// ---------------------------------------------------------------- notes
const FILE_DATE = /^(\d{4})-(\d{2})-(\d{2})-(.+)$/;

/** Date of a note: the `date` field if set, otherwise the date in the filename. */
export function noteDate(note: Note): Date {
  if (note.data.date) return note.data.date;
  const m = note.id.match(FILE_DATE);
  if (!m) throw new Error(`Note filename must start with YYYY-MM-DD: ${note.id}`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

/** Slug from a `YYYY-MM-DD-slug` filename. */
export const fileSlug = (id: string) => id.match(FILE_DATE)?.[4] ?? id;

// ---------------------------------------------------------------- urls (identical to the Jekyll permalinks)
export const noteUrl = (n: Note) => {
  const d = noteDate(n);
  return `/notes/${year(d)}/${pad(d.getUTCMonth() + 1)}/${fileSlug(n.id)}/`;
};
export const eventUrl = (e: Event) => {
  const d = e.data.date;
  return `/events/${year(d)}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/${fileSlug(e.id)}.html`;
};
export const projectUrl = (p: Project) => `/projects/${p.id}/`;
export const notesPageUrl = (n: number) => (n === 1 ? '/notes/' : `/notes/page${n}/`);

// ---------------------------------------------------------------- collections, newest first
const byDateThenId = <T extends { id: string }>(date: (x: T) => Date) => (a: T, b: T) =>
  date(b).getTime() - date(a).getTime() || b.id.localeCompare(a.id);

export async function getNotes() {
  return (await getCollection('notes')).sort(byDateThenId(noteDate));
}
export async function getEvents() {
  return (await getCollection('events')).sort(byDateThenId((e) => e.data.date));
}
export async function getProjects() {
  return (await getCollection('projects')).sort(byDateThenId((p) => p.data.date));
}

/**
 * Previous (older) and next (newer) neighbours in a newest-first list,
 * matching Jekyll's `page.previous` / `page.next`.
 */
export function neighbours<T>(newestFirst: T[], item: T) {
  const i = newestFirst.indexOf(item);
  return { previous: newestFirst[i + 1], next: i > 0 ? newestFirst[i - 1] : undefined };
}

/** All events grouped by year, for the YearList component (/events/ and /workshops/). */
export async function eventYearGroups() {
  return groupByYear(await getEvents(), (e) => e.data.date).map((g) => ({
    year: g.year,
    items: g.items.map((e, i) => ({
      href: eventUrl(e),
      title: e.data.title,
      dateLabel: monthName(e.data.date),
      datetime: isoDate(e.data.date),
      blurb: e.data.blurb ?? '',
      // Same month as the entry above: shown once, still read out by screen readers.
      repeat: i > 0 && monthName(g.items[i - 1].data.date) === monthName(e.data.date),
    })),
  }));
}

/** Group a sorted list by year, keeping the order. */
export function groupByYear<T>(items: T[], date: (x: T) => Date) {
  const groups: { year: string; items: T[] }[] = [];
  for (const item of items) {
    const y = year(date(item));
    if (groups.at(-1)?.year !== y) groups.push({ year: y, items: [] });
    groups.at(-1)!.items.push(item);
  }
  return groups;
}

// ---------------------------------------------------------------- text helpers
/** Text before `<!--more-->` (or the first paragraph), with Markdown and HTML removed. */
export function excerpt(body: string | undefined): string {
  if (!body) return '';
  const cut = body.search(/<!--\s*more\s*-->/);
  const part = cut >= 0 ? body.slice(0, cut) : body.trim().split(/\r?\n\s*\r?\n/)[0];
  return plainText(part);
}

export function plainText(md: string): string {
  return md
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^::image-full\{.*\}\s*$/gm, ' ')
    .replace(/\s*\[\^[^\]]+\]/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/(\*\*|__|\*|_|`)/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Liquid's `truncatewords`. */
export function truncateWords(text: string, n: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  return words.length > n ? words.slice(0, n).join(' ') + '...' : words.join(' ');
}

/** Liquid's `slugify` (default mode). */
export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
