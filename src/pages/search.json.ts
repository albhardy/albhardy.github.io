// Index used by /search/ (Simple-Jekyll-Search, public/search.js).
import { getNotes, getProjects, getEvents, noteDate, noteUrl, projectUrl, eventUrl, plainText } from '../lib/site';

const describe = (text?: string) => plainText(text ?? '') || 'no description';

export async function GET() {
  const [notes, projects, events] = await Promise.all([getNotes(), getProjects(), getEvents()]);
  const index = [
    ...notes.map((n) => ({
      title: plainText(n.data.title),
      url: noteUrl(n),
      category: n.data.category ?? 'notes',
      tags: n.data.tags.join(', '),
      date: noteDate(n).toISOString(),
      description: describe(n.data.description),
    })),
    ...projects.map((p) => ({
      title: plainText(p.data.title),
      url: projectUrl(p),
      category: 'project',
      date: p.data.date.toISOString(),
      description: describe(p.data.description),
    })),
    ...events.map((e) => ({
      title: plainText(e.data.title),
      url: eventUrl(e),
      category: 'events',
      date: e.data.date.toISOString(),
      description: describe(e.data.blurb),
    })),
  ];
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
}
