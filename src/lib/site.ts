import { getCollection, type CollectionEntry } from 'astro:content';

export const SITE = {
  title: 'Albert',
  name: 'Albert',
  author: 'Albert Hardy',
  /** Brand line: browser tab, footer, default search description and RSS. */
  description: 'Complexity, shaped into clarity.',
  social: { twitter: 'alberthardy', linkedin: 'alberthardy' },
  notesPerPage: 5,
};

// The logo mark (from public/assets/alb.svg, 40x40 units), drawn inline so it can animate.
export const LOGO_PATH =
  'M10.9907 10.0784C14.7663 3.53904 22.9903 1.21888 29.3596 4.89622C35.729 8.57356 37.8317 16.8559 34.0561 23.3953C32.5983 25.9203 30.4773 27.8162 28.0559 28.9808L26.6914 36.9318C26.4638 38.258 24.6024 38.39 24.1533 37.1117L21.766 30.3163C21.7533 30.3159 21.7406 30.3155 21.7279 30.315L21.7513 30.2745L21.7508 30.2733L11.1936 24.178L11.1674 24.2232C11.1589 24.2097 11.1505 24.1961 11.142 24.1826L4.06333 25.5128C2.73178 25.763 1.91536 24.085 2.95012 23.2247L9.15367 18.0675C8.9515 15.3883 9.53293 12.6034 10.9907 10.0784ZM30.1838 16.6489C30.1161 22.6241 23.6901 26.4319 18.617 23.5029C13.544 20.574 13.6286 13.105 18.7694 10.0588C23.9102 7.01251 30.2516 10.6737 30.1838 16.6489Z';
// The round hole in the logo's ring, in the same units (used by the logo motion lab).
export const LOGO_HOLE = { cx: 22.47, cy: 16.82, r: 7.71 };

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
