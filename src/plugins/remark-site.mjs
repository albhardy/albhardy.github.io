// Remark plugin for this site's Markdown content.
//
// 1. `::image-full{file="..." alt="..." caption="..." height="..." width="..." type="full"}`
//    on its own line renders the image block (formerly the Jekyll `image-full.html` include):
//    - with a `caption` attribute (even an empty one): <figure><img><figcaption></figure>
//    - without: a fixed-height banner using a background image
//    - `type="full"` makes the block span the full viewport width
// 2. `<!--more-->` becomes the `#read-more` anchor (previously done in the project layout).
// 3. All other HTML comments are removed from the output, so hidden notes stay out of the page source.
import { visit, SKIP } from 'unist-util-visit';

const DIRECTIVE = /^::image-full\{(.*)\}\s*$/;
const ATTR = /([a-z]+)="([^"]*)"/g;
const MORE = /<!--\s*more\s*-->/g;
const COMMENT = /<!--[\s\S]*?-->/g;
const READ_MORE = '<a class="anchor" id="read-more"></a>';

const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

export function imageFullHtml(attrs) {
  const url = '/assets/images' + (attrs.file ?? '');
  const full = attrs.type ? ' is-full-bleed' : '';
  if ('caption' in attrs) {
    const a = [
      `src="${attr(url)}"`,
      attrs.alt !== undefined && `alt="${attr(attrs.alt)}"`,
      attrs.width && `width="${attr(attrs.width)}"`,
      attrs.height && `height="${attr(attrs.height)}"`,
    ].filter(Boolean);
    return `<figure class="image-full${full}">\n<img ${a.join(' ')} loading="lazy">\n<figcaption>${attrs.caption}</figcaption>\n</figure>`;
  }
  const style = attrs.height ? ` style="height:${attr(attrs.height)}"` : '';
  const label = attrs.alt ? ` role="img" aria-label="${attr(attrs.alt)}"` : '';
  return `<div class="BannerContainer${full}"${style}><div class="BannerImage BannerImage--background"${label} style="background-image: url('${attr(url)}');"></div></div>`;
}

/** Drop whitespace-only text at the start and end of a paragraph's children. */
function trimEdges(children) {
  const kids = children.filter((c, i) => !(c.type === 'text' && c.value.trim() === '' && (i === 0 || i === children.length - 1)));
  if (kids[0]?.type === 'text') kids[0] = { ...kids[0], value: kids[0].value.replace(/^\s+/, '') };
  const last = kids.length - 1;
  if (kids[last]?.type === 'text') kids[last] = { ...kids[last], value: kids[last].value.replace(/\s+$/, '') };
  return kids.filter((c) => !(c.type === 'text' && c.value === ''));
}

function parseAttrs(s) {
  return Object.fromEntries([...s.matchAll(ATTR)].map((m) => [m[1], m[2]]));
}

export default function remarkSite() {
  return (tree, file) => {
    const source = String(file.value);

    visit(tree, 'paragraph', (node, index, parent) => {
      if (!parent || index === undefined || !node.position) return;
      const raw = source.slice(node.position.start.offset, node.position.end.offset);
      if (!raw.includes('::image-full')) return;

      // Attributes are read from the source, because the parsed text has smart quotes.
      const directives = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => DIRECTIVE.test(l))
        .map((l) => imageFullHtml(parseAttrs(l.match(DIRECTIVE)[1])));

      // An image line may sit directly above or below text in the same paragraph:
      // split the paragraph around each image line.
      const replacement = [];
      let current = [];
      let used = 0;
      const flush = () => {
        const kids = trimEdges(current);
        if (kids.length) replacement.push({ type: 'paragraph', children: kids });
        current = [];
      };
      for (const child of node.children) {
        if (child.type !== 'text' || !child.value.includes('::image-full')) {
          current.push(child);
          continue;
        }
        const lines = child.value.split(/\r?\n/);
        lines.forEach((line, i) => {
          if (/^\s*::image-full\{.*\}\s*$/.test(line) && used < directives.length) {
            flush();
            replacement.push({ type: 'html', value: directives[used++] });
          } else {
            current.push({ type: 'text', value: line + (i < lines.length - 1 ? '\n' : '') });
          }
        });
      }
      flush();

      if (used !== directives.length) {
        console.warn(`[remark-site] ${file.path}: could not place ${directives.length - used} ::image-full line(s)`);
        return;
      }
      parent.children.splice(index, 1, ...replacement);
      return [SKIP, index + replacement.length];
    });

    visit(tree, 'html', (node, index, parent) => {
      const value = node.value.replace(MORE, READ_MORE).replace(COMMENT, '');
      if (value.trim() === '' && parent && index !== undefined) {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
      node.value = value;
    });
  };
}
