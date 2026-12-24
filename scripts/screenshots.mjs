// Turns screenshots into the WebP images the site uses.
//
//   1. Capture each site in Chrome DevTools as "Nest Hub Max" (1280×800).
//   2. Put the PNG files in the screenshots/ folder.
//   3. Run: npm run screenshots
//
// Each file is matched to a project by the website name in its file name
// (Chrome names them like "www.startup-movers.com_Nest_Hub_Max_1.png").
// You can also name a file after a project's slug, e.g. "ai-brain.png".
// Output: src/assets/work/<project image>, at most 1600×1000 WebP. Never cropped.

import { readdir, mkdir } from 'node:fs/promises';
import { join, extname, basename } from 'node:path';
import sharp from 'sharp';
import { projects } from '../src/projects.js';

const IN = 'screenshots';
const OUT = 'src/assets/work';
const WIDTH = 1600;
const HEIGHT = 1000; // 16:10, same shape as 1280×800. Images are scaled to fit, never cut.

const norm = (s) => s.toLowerCase().replace(/^www\./, '');

function findProject(file) {
  const name = basename(file, extname(file)).toLowerCase();

  // Named after a slug: "ai-brain.png"
  const bySlug = projects.find((p) => name === p.slug || name.startsWith(`${p.slug}_`));
  if (bySlug) return bySlug;

  // Named by Chrome: "<host>_<path parts>_Nest_Hub_Max_1"
  const host = norm(name.split('_')[0]);
  const rest = name.slice(name.indexOf('_') + 1);
  const sameHost = projects.filter((p) => p.url && norm(new URL(p.url).host) === host);
  if (sameHost.length <= 1) return sameHost[0];

  // Several projects on one host (GitHub Pages): match the path too.
  return sameHost.find((p) => {
    const firstPath = new URL(p.url).pathname.split('/').filter(Boolean)[0];
    return firstPath && rest.startsWith(firstPath.toLowerCase());
  });
}

await mkdir(IN, { recursive: true });
const files = (await readdir(IN)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));

if (!files.length) {
  console.log(`No screenshots found. Put PNG files in ${IN}/ and run this again.`);
  process.exit(0);
}

const missed = [];
for (const file of files) {
  const project = findProject(file);
  if (!project) {
    missed.push(file);
    continue;
  }
  const out = join(OUT, project.image);
  await sharp(join(IN, file))
    .rotate()
    .resize(WIDTH, HEIGHT, { fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb')
    .webp({ quality: 82 })
    .toFile(out);
  console.log(`${file}  ->  ${out}  (${project.name})`);
}

if (missed.length) {
  console.log('\nCould not match these to a project. Rename each to the project slug, e.g. "ai-brain.png":');
  missed.forEach((f) => console.log(`  ${f}`));
}
