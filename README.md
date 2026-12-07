# albhardy.github.io

Personal website of Albert Hardy, built with [Astro](https://astro.build/). All content is Markdown.

![theme preview](/screenshot.png)

## Development

Requires Node.js 22.23 or later.

```sh
npm install      # once
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
npm run preview  # serve dist/ locally
```

## Content

| Folder | What | URL |
|---|---|---|
| `src/content/notes/` | Notes. The filename sets the date: `YYYY-MM-DD-slug.md` | `/notes/YYYY/MM/slug/` |
| `src/content/projects/` | Projects (`date`, `orderid`, `blurb`) | `/projects/<filename>/` |
| `src/content/events/` | Workshops and events (`date`, `blurb`) | `/events/YYYY/MM/DD/<slug>.html` |
| `src/content/pages/` | Standalone pages, served at their `permalink` | e.g. `/me/` |
| `public/assets/images/` | Images | `/assets/images/...` |

Files whose name starts with `_` are drafts and are not published.

Put `<!--more-->` after the opening paragraph: the text before it is the excerpt used in lists,
search and link previews.

### Images

Put the image block on its own line, with a blank line before and after:

```md
::image-full{file="/2023/08/photo.jpg" alt="Description" caption="Caption"}
::image-full{file="/2023/08/photo.jpg" alt="Description" height="500px"}
::image-full{file="/2023/08/photo.jpg" alt="Description" height="500px" type="full"}
```

- `file` is relative to `public/assets/images`.
- With `caption` (even `caption=""`) the image is shown as a figure; without it, as a
  fixed-height banner.
- `type="full"` makes it span the full width of the window.

Plain Markdown images (`![alt](/assets/images/...)`) also work.

After adding or replacing images, run `npm run images`. It writes resized WebP versions
(`<name>-800w.webp`, `<name>-1600w.webp`) next to each JPG/PNG and records image sizes in
`src/data/images.json`; image blocks then serve the WebP versions automatically. Originals are
never changed. Commit the generated files with the images.

### Editing in the browser

Netlify CMS is available at `/admin/` (configuration in `public/admin/config.yml`).

## Deployment

Pushing to `master` builds and deploys the site with GitHub Actions
(`.github/workflows/deploy.yml`). In the repository settings, **Pages → Build and deployment →
Source** must be set to **GitHub Actions**.

## License

The theme is available as open source under the terms of the [MIT License](http://opensource.org/licenses/MIT).
