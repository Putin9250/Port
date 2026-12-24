# Sahil Kumar, portfolio (gallery version)

Static site built with Vite, GSAP (with Flip) and Lenis, laid out like a design gallery. No backend. The contact form sends through EmailJS.

## Run it

```bash
npm install
cp .env.example .env   # then fill in the three EmailJS values
npm run dev            # local preview
npm run build          # output goes to dist/
```

## Contact form (EmailJS)

Put these in `.env`:

```
VITE_EMAILJS_SERVICE_ID=
VITE_EMAILJS_TEMPLATE_ID=
VITE_EMAILJS_PUBLIC_KEY=
```

Your EmailJS template can use these variables: `{{from_name}}`, `{{reply_to}}`, `{{phone}}`, `{{message}}`.
Until the values are set, the form tells visitors to email you directly.

## Project screenshots

Screenshots are 16:10, the same shape as Chrome DevTools' "Nest Hub Max" (1280×800).

1. In Chrome, open DevTools, turn on the device toolbar, pick **Nest Hub Max**.
2. Use the device toolbar menu > **Capture screenshot**.
3. Put the PNG files in a `screenshots/` folder in this project.
4. Run `npm run screenshots`.

Each file is matched to its project by the website name in the file name
(for example `www.startup-movers.com_Nest_Hub_Max_1.png`) and saved as
`src/assets/work/<project>.webp` at 1600×1000. If a name doesn't match, rename the file
to the project's slug from `src/projects.js`, such as `ai-brain.png`.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repo, on the `main` branch.
2. Repo Settings > Pages > Source: **GitHub Actions**.
3. Repo Settings > Secrets and variables > Actions: add the three `VITE_EMAILJS_*` values as secrets.
4. Push. `.github/workflows/deploy.yml` builds and publishes the site (about a minute).
   Before pushing, run `git pull` if anything was changed on GitHub.

## Live site and custom domain

The site is live at **https://www.uttamwebsolution.in/** (DNS at Hostinger).

- `public/CNAME` holds the domain and is copied into every build.
- Settings > Pages > Source must stay on **GitHub Actions**. If it's switched to
  "Deploy from a branch", GitHub serves the unbuilt source files and the page breaks.
- DNS: four A records for `@` (185.199.108.153, .109.153, .110.153, .111.153)
  and a CNAME for `www` pointing to `putin9250.github.io`.
- The build uses relative paths, so the same code works on the domain and at
  putin9250.github.io/Port/.

## Where things are

- `src/projects.js`: every project (name, type, stack, links, text). Add or edit projects here.
- `index.html`: profile, about, experience and contact text.
- `src/render.js`: markup for project cards and the project view.
- `src/style.css`: design. Colours and fonts are at the top.
- `src/main.js`: filters, search, project view, animation.
- `src/contact.js`: form validation and EmailJS.
- `src/assets/work/`: project screenshots (1600px wide, 16:9, WebP).
- `public/Sahil-Kumar-Resume.pdf`: the resume the site links to.
