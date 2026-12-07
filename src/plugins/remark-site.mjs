// Remark plugin for this site's Markdown content.
//
// 1. `::image-full{file="..." alt="..." caption="..." height="..." width="..." type="full"}`
//    on its own line renders an image block (formerly the Jekyll `image-full.html` include):
//    - with a `caption` attribute (even an empty one): a figure with a caption
//    - without: a fixed-height banner, cropped to fill the box
//    - `type="full"` makes the block span the full window width
//    Images use the WebP versions made by `npm run images` (src/data/images.json) when available.
//    The first image on a page loads with high priority; the others load lazily.
// 2. YouTube iframes become a thumbnail with a play button; the player loads on click.
//    Other iframes get `loading="lazy"`.
// 3. `<!--more-->` becomes the `#read-more` anchor (previously done in the project layout).
// 4. All other HTML comments are removed from the output, so hidden notes stay out of the page source.
// 5. Heading levels are renumbered so they never skip a level after the page title,
//    keeping their original look (see normalizeHeadings).
import fs from 'node:fs';
import path from 'node:path';
import { visit, SKIP } from 'unist-util-visit';

const DIRECTIVE = /^::image-full\{(.*)\}\s*$/;
const ATTR = /([a-z]+)="([^"]*)"/g;
const MORE = /<!--\s*more\s*-->/g;
const COMMENT = /<!--[\s\S]*?-->/g;
const READ_MORE = '<a class="anchor" id="read-more"></a>';
const IMAGES = '/assets/images';
const CONTENT_SIZES = '(max-width: 800px) 100vw, 800px';

const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function loadManifest() {
  try {
    return JSON.parse(fs.readFileSync(path.resolve('src/data/images.json'), 'utf8'));
  } catch {
    return {};
  }
}

/** `<picture>` with WebP sources (when available) around an `<img>`. */
function picture(file, info, imgAttrs, sizes) {
  const src = IMAGES + file;
  const source = info?.webp?.length
    ? `<source type="image/webp" srcset="${info.webp
        .map((w) => `${encodeURI(IMAGES + file.replace(/\.[^.]+$/, `-${w}w.webp`))} ${w}w`)
        .join(', ')}" sizes="${sizes}">`
    : '';
  const attrs = Object.entries({ src, ...imgAttrs })
    .filter(([, v]) => v !== undefined && v !== false)
    .map(([k, v]) => (v === true ? k : `${k}="${attr(v)}"`))
    .join(' ');
  return `<picture>${source}<img ${attrs}></picture>`;
}

export function imageFullHtml(attrs, { manifest = {}, priority = false } = {}) {
  const file = attrs.file ?? '';
  const info = manifest[file];
  const full = attrs.type ? ' is-full-bleed' : '';
  const sizes = attrs.type ? '100vw' : CONTENT_SIZES;
  const loading = priority ? { loading: 'eager', fetchpriority: 'high' } : { loading: 'lazy' };

  if ('caption' in attrs) {
    // Keep the author's width/height; otherwise give the browser the real size to avoid layout shifts.
    const authorSize = attrs.width || attrs.height;
    let { width, height } = attrs;
    if (info) {
      // Only one dimension given (in px or unitless): add the other from the image's aspect ratio,
      // so the browser can reserve the space. The rendered size is unchanged.
      const px = (v) => (/^\d+(\.\d+)?(px)?$/.test(v ?? '') ? parseFloat(v) : undefined);
      if (px(height) && !width) width = String(Math.round((px(height) * info.width) / info.height));
      else if (px(width) && !height) height = String(Math.round((px(width) * info.height) / info.width));
    }
    const img = picture(
      file,
      info,
      {
        alt: attrs.alt,
        class: !authorSize && info ? 'has-intrinsic-size' : undefined,
        width: authorSize ? width : info?.width,
        height: authorSize ? height : info?.height,
        ...loading,
        decoding: 'async',
      },
      sizes
    );
    // An empty caption still means "show as a figure", but without an empty caption box.
    const caption = attrs.caption.trim() ? `\n<figcaption>${attrs.caption}</figcaption>` : '';
    return `<figure class="image-full${full}">\n${img}${caption}\n</figure>`;
  }

  const style = attrs.height ? ` style="height:${attr(attrs.height)}"` : '';
  const img = picture(
    file,
    info,
    {
      class: 'BannerImage BannerImage--img',
      alt: attrs.alt ?? '',
      width: info?.width,
      height: info?.height,
      ...loading,
      decoding: 'async',
    },
    sizes
  );
  return `<div class="BannerContainer${full}"${style}>${img}</div>`;
}

// ---------------------------------------------------------------- iframes
const YOUTUBE = /<iframe\b([^>]*?)\bsrc="([^"]*youtube(?:-nocookie)?\.com\/embed\/([\w-]+)[^"]*)"([^>]*)>\s*<\/iframe>/gi;

function lazyIframes(html) {
  return html.replace(/<iframe\b(?![^>]*\bloading=)/gi, '<iframe loading="lazy"');
}

function youtubeFacades(html) {
  return html.replace(YOUTUBE, (_, before, src, id, after) => {
    const rest = before + after;
    const title = rest.match(/\btitle="([^"]*)"/)?.[1];
    const label = title && !/^youtube video player$/i.test(title.trim()) ? `Play video: ${title}` : 'Play video';
    const autoplaySrc = src + (src.includes('?') ? '&amp;' : '?') + 'autoplay=1';
    let iframeAttrs = `${before} src="${autoplaySrc}"${after}`;
    if (/\ballow="/.test(iframeAttrs)) {
      if (!/\ballow="[^"]*autoplay/.test(iframeAttrs)) iframeAttrs = iframeAttrs.replace(/\ballow="/, 'allow="autoplay; ');
    } else {
      iframeAttrs += ' allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen';
    }
    return (
      `<div class="yt-facade">` +
      `<button type="button" class="yt-facade__button" aria-label="${attr(label)}">` +
      `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async">` +
      `<span class="yt-facade__play" aria-hidden="true"></span>` +
      `</button>` +
      `<template><iframe${iframeAttrs}></iframe></template>` +
      `</div>`
    );
  });
}

// ---------------------------------------------------------------- helpers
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

/**
 * Renumber headings so they follow the page title (h1) without skipping levels, e.g. a page
 * written with `###` sections gets h2s. A renumbered heading keeps its original look through a
 * class (`h3` = styled like an h3), see "Content headings" in style.scss.
 */
function normalizeHeadings(tree) {
  const stack = []; // [original depth, new depth]
  visit(tree, 'heading', (node) => {
    while (stack.length && stack.at(-1)[0] >= node.depth) stack.pop();
    const depth = Math.min((stack.at(-1)?.[1] ?? 1) + 1, 6);
    stack.push([node.depth, depth]);
    if (depth !== node.depth) {
      node.data = { ...node.data, hProperties: { ...node.data?.hProperties, className: [`h${node.depth}`] } };
      node.depth = depth;
    }
  });
}

// ---------------------------------------------------------------- plugin
export default function remarkSite() {
  const manifest = loadManifest();

  return (tree, file) => {
    normalizeHeadings(tree);

    const source = String(file.value);
    let imageCount = 0;
    const render = (line) => imageFullHtml(parseAttrs(line.match(DIRECTIVE)[1]), { manifest, priority: imageCount++ === 0 });

    visit(tree, 'paragraph', (node, index, parent) => {
      if (!parent || index === undefined || !node.position) return;
      const raw = source.slice(node.position.start.offset, node.position.end.offset);
      if (!raw.includes('::image-full')) return;

      // Attributes are read from the source, because the parsed text has smart quotes.
      const directives = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => DIRECTIVE.test(l));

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
            replacement.push({ type: 'html', value: render(directives[used++]) });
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
      let value = node.value.replace(MORE, READ_MORE).replace(COMMENT, '');
      if (value.trim() === '' && parent && index !== undefined) {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
      if (value.includes('<iframe')) value = youtubeFacades(lazyIframes(value));
      node.value = value;
    });
  };
}
