// Create resized WebP versions of the images in public/assets/images and record their sizes.
//
//   npm run images
//
// For every JPG/PNG, writes `<name>-800w.webp` and `<name>-1600w.webp` next to it (only sizes
// smaller than the original; an image narrower than 800px gets a single WebP at its own width).
// Originals are left untouched. Sizes go to src/data/images.json, which the `::image-full`
// plugin uses for `srcset` and `width`/`height`. Re-running only processes new or changed images.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve('public/assets/images');
const MANIFEST = path.resolve('src/data/images.json');
const WIDTHS = [800, 1600];
const QUALITY = 78;
const SOURCE = /\.(jpe?g|png)$/i;

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]))
  );
  return files.flat();
}

const variantPath = (file, w) => file.replace(SOURCE, `-${w}w.webp`);

async function mtime(file) {
  try {
    return (await fs.stat(file)).mtimeMs;
  } catch {
    return 0;
  }
}

let manifest = {};
try {
  manifest = JSON.parse(await fs.readFile(MANIFEST, 'utf8'));
} catch {}

const files = (await walk(ROOT)).filter((f) => SOURCE.test(f)).sort();
const next = {};
let created = 0;
let before = 0;
let after = 0;

for (const file of files) {
  const key = '/' + path.relative(ROOT, file).split(path.sep).join('/');
  const srcTime = await mtime(file);
  const meta = await sharp(file).metadata();
  // EXIF orientations 5-8 are rotated by 90 degrees.
  const [width, height] = (meta.orientation ?? 1) >= 5 ? [meta.height, meta.width] : [meta.width, meta.height];
  const widths = WIDTHS.filter((w) => w < width);
  if (widths.length < WIDTHS.length) widths.push(Math.min(width, WIDTHS.at(-1)));

  const webp = [];
  for (const w of [...new Set(widths)]) {
    const out = variantPath(file, w);
    if ((await mtime(out)) < srcTime) {
      await sharp(file).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(out);
      created++;
    }
    webp.push(w);
  }

  const original = (await fs.stat(file)).size;
  const largest = (await fs.stat(variantPath(file, webp.at(-1)))).size;
  before += original;
  after += largest;
  next[key] = { width, height, webp };
}

// Remove WebP files whose original no longer exists.
const keep = new Set(files.flatMap((f) => next['/' + path.relative(ROOT, f).split(path.sep).join('/')].webp.map((w) => variantPath(f, w))));
for (const f of (await walk(ROOT)).filter((f) => /-\d+w\.webp$/.test(f) && !keep.has(f))) {
  await fs.unlink(f);
}

await fs.mkdir(path.dirname(MANIFEST), { recursive: true });
await fs.writeFile(MANIFEST, JSON.stringify(next, null, 1) + '\n');

const mb = (n) => (n / 1024 / 1024).toFixed(1) + ' MB';
console.log(`${files.length} images, ${created} WebP files written.`);
console.log(`Largest version per image: ${mb(before)} originals -> ${mb(after)} WebP.`);
