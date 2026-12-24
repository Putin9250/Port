import { defineConfig } from 'vite';
import { projects } from './src/projects.js';
import { cardHTML } from './src/render.js';
import { readFileSync } from 'node:fs';

// <!--icon:name--> in index.html becomes the SVG in src/icons/<name>.svg
// (icons from Remix Icon, https://remixicon.com, license in src/icons/LICENSE).
const inlineIcons = {
  name: 'inline-icons',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace(/<!--icon:([a-z0-9-]+)-->/g, (_, name) =>
        readFileSync(new URL(`./src/icons/${name}.svg`, import.meta.url), 'utf8')
          .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
          .trim(),
      ),
  },
};

// Writes the project cards into index.html, so the grid is in the page
// before any script runs (faster first paint, readable by search engines).
const prerenderCards = {
  name: 'prerender-cards',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace(
        '<!--cards-->',
        projects
          .map((p, i) =>
            cardHTML(p, `/src/assets/work/${p.image}`, {
              lazy: i > 2,
              iconSrc: p.icon ? `/src/assets/icons/${p.icon}` : null,
            }),
          )
          .join('\n'),
      ),
  },
};

// In the build, start downloading the main font with the page instead of after the CSS,
// so text doesn't flash in a fallback font first.
const preloadFont = {
  name: 'preload-font',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html, ctx) => {
      const font = Object.keys(ctx.bundle ?? {}).find((f) => /schibsted-grotesk-latin-wght.*\.woff2$/.test(f));
      if (!font) return html;
      return html.replace(
        '<link rel="stylesheet"',
        `<link rel="preload" href="./${font}" as="font" type="font/woff2" crossorigin>\n    <link rel="stylesheet"`,
      );
    },
  },
};

// A relative base means the same build works at username.github.io/repo/
// and on a custom domain later, with nothing to change.
export default defineConfig({
  base: './',
  plugins: [prerenderCards, inlineIcons, preloadFont],
  server: { watch: { ignored: ['**/dist/**'] } },
});
