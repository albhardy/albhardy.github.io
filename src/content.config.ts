import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Files whose name starts with `_` are drafts and are not published (same as Jekyll).
const markdown = (base: string) =>
  glob({
    base,
    pattern: ['**/*.md', '!**/_*.md'],
    // Keep the filename (with its original casing) as the id, e.g. `2014-1-chinatown-coLAB`.
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  });

// Dates are written as `YYYY-MM-DD` (parsed by YAML into a Date) or `DD-MM-YYYY` (a string,
// as saved by the CMS). Both are read as calendar dates in UTC.
const siteDate = z.union([z.date(), z.string()]).transform((value, ctx) => {
  if (value instanceof Date) return value;
  const dmy = value.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
  const ymd = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const date = dmy
    ? new Date(Date.UTC(+dmy[3], +dmy[2] - 1, +dmy[1]))
    : ymd
      ? new Date(Date.UTC(+ymd[1], +ymd[2] - 1, +ymd[3]))
      : new Date(value);
  if (Number.isNaN(date.getTime())) {
    ctx.addIssue({ code: 'custom', message: `Unrecognised date: ${value}` });
    return z.NEVER;
  }
  return date;
});

const tags = z.array(z.string()).nullish().transform((t) => t ?? []);

const notes = defineCollection({
  loader: markdown('./src/content/notes'),
  schema: z.looseObject({
    title: z.string(),
    // Usually taken from the filename (YYYY-MM-DD-slug.md); a `date` field overrides it.
    date: siteDate.optional(),
    category: z.string().optional(),
    description: z.string().optional(),
    tags,
  }),
});

const projects = defineCollection({
  loader: markdown('./src/content/projects'),
  schema: z.looseObject({
    title: z.string(),
    date: siteDate,
    orderid: z.number(),
    blurb: z.string().optional(),
    description: z.string().optional(),
    tags,
  }),
});

const events = defineCollection({
  loader: markdown('./src/content/events'),
  schema: z.looseObject({
    title: z.string(),
    date: siteDate,
    category: z.string().optional(),
    blurb: z.string().optional(),
    tags,
  }),
});

const pages = defineCollection({
  loader: markdown('./src/content/pages'),
  schema: z.looseObject({
    title: z.string(),
    permalink: z.string(),
    description: z.string().optional(),
  }),
});

export const collections = { notes, projects, events, pages };
