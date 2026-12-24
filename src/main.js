import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import Lenis from 'lenis';
import { projects, kinds, stacks, kindOrder } from './projects.js';
import { cardHTML, viewerHTML, kindsOf } from './render.js';
import { initContact } from './contact.js';

gsap.registerPlugin(Flip);

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const grid = $('[data-grid]');
const cards = $$('.card', grid);
const bySlug = Object.fromEntries(projects.map((p) => [p.slug, p]));

// The build rewrites image paths, so read the final URLs from the cards in the page.
const imageSrc = Object.fromEntries(cards.map((c) => [c.dataset.slug, $('.card-media img', c).getAttribute('src')]));
const iconSrc = Object.fromEntries(cards.map((c) => [c.dataset.slug, $('.tile img', c)?.getAttribute('src') ?? null]));

/* ─────────────────────────── Smooth scroll ─────────────────────────── */

let lenis = null;
if (!reduced) {
  lenis = new Lenis({ duration: 1.1, autoRaf: false });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

function scrollToEl(el, offset = 0) {
  if (lenis) lenis.scrollTo(el, { offset });
  else if (el === 0) window.scrollTo(0, 0);
  else el.scrollIntoView();
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-scroll]');
  if (!link) return;
  const id = link.getAttribute('href').slice(1);
  const target = id === 'top' ? 0 : document.getElementById(id);
  if (target === null) return;
  e.preventDefault();
  const wasOpen = menuOpen();
  closeMenu();
  // Wait a beat for the menu to slide away so scrolling isn't locked.
  setTimeout(() => scrollToEl(target, -headerOffset()), wasOpen ? 60 : 0);
});

/* ─────────────────────────── Phone menu ─────────────────────────── */

const rail = $('[data-rail]');
const scrim = $('.rail-scrim');
const menuBtn = $('[data-menu-open]');
const phoneLayout = window.matchMedia('(max-width: 900px)');
const mbar = $('.mbar');

const headerOffset = () => (phoneLayout.matches ? mbar.offsetHeight + 12 : 16);
const menuOpen = () => rail.classList.contains('is-open');

function openMenu() {
  rail.classList.add('is-open');
  scrim.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
  rail.setAttribute('role', 'dialog');
  rail.setAttribute('aria-modal', 'true');
  lenis?.stop();
  document.body.classList.add('is-locked');
  if (!reduced) gsap.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.4 });
  setTimeout(() => $('.rail-mhead button', rail).focus({ preventScroll: true }), 50);
}

function closeMenu() {
  if (!menuOpen()) return;
  rail.classList.remove('is-open');
  scrim.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
  rail.removeAttribute('role');
  rail.removeAttribute('aria-modal');
  document.body.classList.remove('is-locked');
  lenis?.start();
  menuBtn.focus({ preventScroll: true });
}

menuBtn.addEventListener('click', openMenu);
$$('[data-menu-close]').forEach((el) => el.addEventListener('click', closeMenu));
phoneLayout.addEventListener('change', () => phoneLayout.matches || closeMenu());

/* ─────────────────────────── Filters ─────────────────────────── */

const state = { collection: 'all', kind: 'all', stack: null, q: '' };

const matches = (p, s = state) =>
  (s.collection === 'all' || p.collection === s.collection) &&
  (s.kind === 'all' || kindsOf(p).includes(s.kind)) &&
  (!s.stack || p.stack.includes(s.stack)) &&
  (!s.q || [p.name, ...kindsOf(p), p.builtAt, p.summary, ...p.stack].join(' ').toLowerCase().includes(s.q));

// Counts in the rail and profile
const counts = {
  all: projects.length,
  client: projects.filter((p) => p.collection === 'client').length,
  personal: projects.filter((p) => p.collection === 'personal').length,
};
$$('[data-count]').forEach((el) => (el.textContent = counts[el.dataset.count]));

// Stack list in the rail
$('[data-stack-list]').innerHTML = stacks
  .map((s) => `<button type="button" data-stack="${s}" aria-pressed="false" data-cursor="Show ${s} work">${s}</button>`)
  .join('');

// Type chips in the toolbar
$('[data-kinds]').innerHTML = ['all', ...kinds]
  .map((k) => {
    const label = k.replace(/&/g, '&amp;');
    const hint = k === 'all' ? 'Show every type' : `Show ${label} work`;
    return `<button type="button" data-kind="${label}" aria-pressed="${k === 'all'}" data-cursor="${hint}">${k === 'all' ? 'All types' : label}</button>`;
  })
  .join('');

const resultCount = $('[data-result-count]');
const empty = $('[data-empty]');
const toolbar = $('[data-toolbar]');
const search = $('[data-search]');

// Position of a project in the grid: the type's own order first (see kindOrder), then list order.
function rank(p) {
  const custom = kindOrder[state.kind]?.indexOf(p.slug) ?? -1;
  return custom >= 0 ? custom : 100 + projects.indexOf(p);
}

function visibleProjects() {
  return projects.filter((p) => matches(p)).sort((a, b) => rank(a) - rank(b));
}

function syncPressed() {
  $$('[data-collection]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.collection === state.collection));
  $$('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === state.kind));
  $$('[data-stack]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.stack === state.stack));
}

let activeFlip = null;
let heightTween = null;

function applyFilters() {
  syncPressed();
  const animate = !reduced;

  // A new filter while the last one is still animating: finish that one first,
  // so no card is left mid-flight with leftover positioning.
  if (activeFlip) activeFlip.progress(1);
  heightTween?.kill();
  gsap.set(grid, { clearProps: 'height' });

  const startHeight = grid.offsetHeight;
  const flipState = animate ? Flip.getState(cards) : null;

  let shown = 0;
  cards.forEach((card) => {
    const p = bySlug[card.dataset.slug];
    const on = matches(p);
    card.classList.toggle('is-hidden', !on);
    card.style.order = state.kind in kindOrder ? rank(p) : '';
    if (on) shown++;
  });

  resultCount.textContent = `${shown} ${shown === 1 ? 'project' : 'projects'}`;
  empty.hidden = shown > 0;

  if (animate) {
    // Cards are taken out of the page flow while they move. Hold the grid's height
    // and ease it to the new size, so the sections below never slide under the cards.
    const endHeight = grid.offsetHeight;
    heightTween = gsap.fromTo(grid, { height: startHeight }, { height: endHeight, duration: 0.7, ease: 'power3.inOut', clearProps: 'height' });

    activeFlip = Flip.from(flipState, {
      duration: 0.7,
      ease: 'power3.inOut',
      absolute: true,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.55, delay: 0.2, ease: 'power3.out', clearProps: 'opacity,transform,scale' }),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.92, duration: 0.35, ease: 'power2.in' }),
      onComplete: () => {
        activeFlip = null;
        lenis?.resize();
      },
    });
  }

  // If the grid's top has scrolled away, bring it back under the toolbar.
  const top = grid.getBoundingClientRect().top;
  const covered = phoneLayout.matches ? mbar.offsetHeight : toolbar.offsetHeight;
  if (top < covered) scrollToEl(grid, -covered - 12);
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-collection], [data-kind], [data-stack], [data-clear]');
  if (!btn) return;
  if (btn.dataset.collection) state.collection = btn.dataset.collection;
  if (btn.dataset.kind) state.kind = btn.dataset.kind;
  if (btn.dataset.stack) state.stack = state.stack === btn.dataset.stack ? null : btn.dataset.stack;
  if ('clear' in btn.dataset) {
    Object.assign(state, { collection: 'all', kind: 'all', stack: null, q: '' });
    search.value = '';
  }
  const fromMenu = menuOpen() && rail.contains(btn);
  if (fromMenu) closeMenu();
  applyFilters();
  if (fromMenu) setTimeout(() => scrollToEl(toolbar, -headerOffset()), 60);
});

let searchTimer;
search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = search.value.trim().toLowerCase();
    applyFilters();
  }, 140);
});

resultCount.textContent = `${projects.length} projects`;

/* ─────────────────────────── Project view ─────────────────────────── */

const viewer = $('[data-viewer]');
const sheet = $('[data-sheet]');
const body = $('[data-viewer-body]');
const backdrop = $('.viewer-backdrop');
const posLabel = $('[data-pos]');
let current = null;
let returnFocus = null;

function sequence() {
  const list = visibleProjects();
  return list.some((p) => p.slug === current) ? list : projects;
}

function cardMedia(slug) {
  const card = cards.find((c) => c.dataset.slug === slug);
  if (!card || card.classList.contains('is-hidden')) return null;
  const media = $('.card-media', card);
  const r = media.getBoundingClientRect();
  const inView = r.bottom > 0 && r.top < window.innerHeight;
  return inView ? media : null;
}

function renderViewer(p) {
  const seq = sequence();
  const i = seq.findIndex((x) => x.slug === p.slug);
  const more = [1, 2, 3].map((n) => seq[(i + n) % seq.length]).filter((x) => x && x.slug !== p.slug);
  const uniqueMore = [...new Map(more.map((x) => [x.slug, x])).values()];

  body.innerHTML =
    viewerHTML(p, imageSrc[p.slug], iconSrc[p.slug]) +
    (uniqueMore.length
      ? `<section class="more"><h3>More work</h3><ul class="grid">${uniqueMore
          .map((x) => cardHTML(x, imageSrc[x.slug], { iconSrc: iconSrc[x.slug] }).replace(`data-flip-id="${x.slug}"`, ''))
          .join('')}</ul></section>`
      : '');
  posLabel.textContent = `${i + 1} of ${seq.length}`;
  const single = seq.length < 2;
  $$('[data-step]').forEach((b) => (b.disabled = single));
}

function openProject(slug, { from = 'card', dir = 0 } = {}) {
  const p = bySlug[slug];
  if (!p) return;
  const alreadyOpen = !viewer.hidden;
  current = slug;

  if (alreadyOpen) {
    renderViewer(p);
    sheet.scrollTop = 0;
    if (!reduced) gsap.fromTo(body, { opacity: 0, x: dir * 28 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' });
    return;
  }

  returnFocus = document.activeElement;
  const source = from === 'card' ? cardMedia(slug) : null;
  const flipState = source && !reduced ? Flip.getState(source) : null;

  renderViewer(p);
  viewer.hidden = false;
  sheet.scrollTop = 0;
  lenis?.stop();
  document.body.classList.add('is-locked');
  hideCursor();

  if (!reduced) {
    const tl = gsap.timeline();
    tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0);
    if (flipState) {
      source.style.opacity = '0';
      tl.fromTo(sheet, { backgroundColor: 'rgba(255,255,255,0)' }, { backgroundColor: 'rgba(255,255,255,1)', duration: 0.45, ease: 'power2.out' }, 0.25);
      tl.add(Flip.from(flipState, { targets: $('.detail-media', body), duration: 0.85, ease: 'expo.inOut' }), 0);
      tl.from(['.viewer-bar', '.detail-info > *', '.more'].flatMap((s) => $$(s, sheet)), { opacity: 0, y: 16, duration: 0.6, stagger: 0.03, ease: 'power3.out' }, 0.45);
    } else {
      tl.from(sheet, { y: 60, opacity: 0, duration: 0.6, ease: 'expo.out' }, 0);
    }
  }
  sheet.focus({ preventScroll: true });
}

function closeProject() {
  if (viewer.hidden) return;
  const slug = current;
  current = null;

  const finish = () => {
    viewer.hidden = true;
    gsap.set([sheet, backdrop, body], { clearProps: 'all' });
    cards.forEach((c) => {
      const m = $('.card-media', c);
      m.style.opacity = '';
      m.style.zIndex = '';
      m.style.position = '';
    });
    document.body.classList.remove('is-locked');
    lenis?.start();
    const card = cards.find((c) => c.dataset.slug === slug);
    const focusTarget = card && !card.classList.contains('is-hidden') ? $('.card-link', card) : returnFocus;
    focusTarget?.focus({ preventScroll: true });
  };

  if (reduced) return finish();

  const target = cardMedia(slug);
  const detailMedia = $('.detail-media', body);
  const tl = gsap.timeline({ onComplete: finish });

  if (target && detailMedia) {
    const flipState = Flip.getState(detailMedia);
    cards.forEach((c) => ($('.card-media', c).style.opacity = ''));
    target.style.position = 'relative';
    target.style.zIndex = '110';
    tl.add(Flip.from(flipState, { targets: target, duration: 0.75, ease: 'expo.inOut', clearProps: 'transform' }), 0);
    tl.to(sheet, { opacity: 0, duration: 0.3, ease: 'power2.out' }, 0);
  } else {
    tl.to(sheet, { y: 40, opacity: 0, duration: 0.4, ease: 'power2.in' }, 0);
  }
  tl.to(backdrop, { opacity: 0, duration: 0.5, ease: 'power2.out' }, 0.1);
}

function step(dir) {
  const seq = sequence();
  const i = seq.findIndex((p) => p.slug === current);
  const next = seq[(i + dir + seq.length) % seq.length];
  history.replaceState({ slug: next.slug }, '', `#${next.slug}`);
  openProject(next.slug, { dir });
}

function requestClose() {
  if (history.state?.slug) history.back(); // popstate closes it
  else {
    history.replaceState(null, '', location.pathname + location.search);
    closeProject();
  }
}

// Opening: cards in the grid push a history entry, so Back closes the view.
grid.addEventListener('click', (e) => {
  const link = e.target.closest('[data-open]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  history.pushState({ slug: link.dataset.open }, '', `#${link.dataset.open}`);
  openProject(link.dataset.open);
});

// Cards under "More work" swap the view in place.
body.addEventListener('click', (e) => {
  const link = e.target.closest('[data-open]');
  if (!link) return;
  e.preventDefault();
  history.replaceState({ slug: link.dataset.open }, '', `#${link.dataset.open}`);
  openProject(link.dataset.open, { dir: 1 });
});

viewer.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) requestClose();
  const s = e.target.closest('[data-step]');
  if (s) step(Number(s.dataset.step));
});

window.addEventListener('popstate', () => {
  const slug = location.hash.slice(1);
  if (bySlug[slug]) openProject(slug, { from: 'none' });
  else closeProject();
});

/* ─────────────────────────── Keyboard ─────────────────────────── */

document.addEventListener('keydown', (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);

  if (!viewer.hidden) {
    if (e.key === 'Escape') requestClose();
    else if (e.key === 'ArrowRight' && !typing) step(1);
    else if (e.key === 'ArrowLeft' && !typing) step(-1);
    else if (e.key === 'Tab') {
      // Keep focus inside the open view.
      const f = $$('a[href], button:not([disabled])', sheet);
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
      else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
    }
    return;
  }

  if (menuOpen()) {
    if (e.key === 'Escape') closeMenu();
    return;
  }

  if (e.key === '/' && !typing) {
    e.preventDefault();
    search.focus();
  } else if (e.key === 'Escape' && document.activeElement === search && search.value) {
    search.value = '';
    state.q = '';
    applyFilters();
  }
});

/* ─────────────────────────── Cursor label ─────────────────────────── */

const cursor = $('[data-cursor-label]');
let hideCursor = () => {};

if (finePointer && !reduced) {
  document.documentElement.classList.add('has-cursor');
  const x = gsap.quickTo(cursor, 'x', { duration: 0.45, ease: 'power3' });
  const y = gsap.quickTo(cursor, 'y', { duration: 0.45, ease: 'power3' });
  gsap.set(cursor, { xPercent: -50, yPercent: -50, scale: 0.6 });
  let shown = false;

  const show = (on) => {
    if (on === shown) return;
    shown = on;
    gsap.to(cursor, { autoAlpha: on ? 1 : 0, scale: on ? 1 : 0.6, duration: 0.3, ease: 'power3.out' });
  };
  hideCursor = () => show(false);

  // Project cards say "Open project"; anything with data-cursor="…" says its own label.
  document.addEventListener('pointermove', (e) => {
    x(e.clientX);
    y(e.clientY);
    const target = e.target.closest?.('[data-cursor], .card-link');
    if (target) {
      const label = target.dataset.cursor || 'Open project';
      if (cursor.textContent !== label) cursor.textContent = label;
    }
    show(!!target);
  });
  document.addEventListener('pointerleave', () => show(false));
}

/* ─────────────────────────── Toolbar shadow ─────────────────────────── */

const onScroll = () => toolbar.classList.toggle('is-stuck', toolbar.getBoundingClientRect().top <= 0.5);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ─────────────────────── Current section in the rail ─────────────────────── */

const spyLinks = $$('[data-spy-nav] a[href^="#"]');
const spySections = spyLinks.map((a) => document.getElementById(a.getAttribute('href').slice(1)));

function updateSpy() {
  const line = window.innerHeight * 0.35;
  let active = -1;
  spySections.forEach((sec, i) => {
    if (sec && sec.getBoundingClientRect().top <= line) active = i;
  });
  // At the very bottom, the last section counts even if it's short.
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) active = spySections.length - 1;
  spyLinks.forEach((a, i) => {
    if (i === active) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', updateSpy, { passive: true });
window.addEventListener('resize', updateSpy);
updateSpy();

/* ─────────────────────────── Start ─────────────────────────── */

initContact();

if (!reduced) {
  gsap.from('.profile > *', { y: 18, opacity: 0, duration: 0.9, stagger: 0.06, ease: 'expo.out' });
  gsap.from(cards, { y: 32, opacity: 0, duration: 1.1, stagger: 0.06, delay: 0.15, ease: 'expo.out', clearProps: 'all' });
}

// Deep links: #project-slug opens that project, #about etc. scroll to the section.
const startHash = location.hash.slice(1);
if (bySlug[startHash]) openProject(startHash, { from: 'none' });
else if (startHash && document.getElementById(startHash)) {
  requestAnimationFrame(() => scrollToEl(document.getElementById(startHash), -16));
}
