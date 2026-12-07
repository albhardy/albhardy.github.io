// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkSite from './src/plugins/remark-site.mjs';

export default defineConfig({
  site: 'https://tanutama.com',
  // `preserve` keeps the URL shapes of the old Jekyll site: `foo/index.astro` builds
  // `/foo/` while `foo.astro` builds `/foo.html` (used for event pages).
  build: { format: 'preserve' },
  trailingSlash: 'ignore',
  markdown: {
    processor: unified({
      remarkPlugins: [remarkSite],
      // `--` en dash, `---` em dash, as kramdown did.
      smartypants: { dashes: 'oldschool' },
    }),
  },
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          loadPaths: ['src/styles'],
          // The Minima and Font Awesome 4 partials predate the Sass module system.
          silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'slash-div', 'if-function'],
        },
      },
    },
  },
});
