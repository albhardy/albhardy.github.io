// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkSite from './src/plugins/remark-site.mjs';

export default defineConfig({
  site: 'https://albhardy.github.io',
  // `preserve` keeps the URL shapes of the old Jekyll site: `foo/index.astro` builds
  // `/foo/` while `foo.astro` builds `/foo.html` (used for event pages).
  build: { format: 'preserve' },
  trailingSlash: 'ignore',
  // Downloaded at build time and served from this site (was a render-blocking
  // Google Fonts import). Only the regular weight, as before.
  fonts: [
    {
      name: 'Oswald',
      cssVariable: '--font-oswald',
      provider: fontProviders.google(),
      weights: [400],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['sans-serif'],
    },
    {
      name: 'Roboto',
      cssVariable: '--font-roboto',
      provider: fontProviders.google(),
      weights: [400],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['sans-serif'],
    },
  ],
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
