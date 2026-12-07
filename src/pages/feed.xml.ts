import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE, getNotes, noteDate, noteUrl, excerpt } from '../lib/site';

// Latest notes, like jekyll-feed (now RSS 2.0 instead of Atom).
export async function GET(context: APIContext) {
  const notes = (await getNotes()).slice(0, 10);
  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site!,
    items: notes.map((note) => ({
      title: note.data.title,
      link: noteUrl(note),
      pubDate: noteDate(note),
      description: excerpt(note.body),
      categories: note.data.category ? [note.data.category] : [],
    })),
  });
}
