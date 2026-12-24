// Markup for project cards and the project view.
// Shared by vite.config.js (cards are written into the HTML at build time)
// and main.js (the project view is filled in when a card opens).

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const initial = (name) => esc(name.trim()[0].toUpperCase());
export const kindsOf = (p) => [].concat(p.kind);
const statusClass = (status) => `status status--${status.toLowerCase().replace(/\s+/g, '-')}`;

// The project's favicon if it has one, otherwise its first letter on its brand colour.
export function tileHTML(p, iconSrc, large = false) {
  const cls = `tile${large ? ' tile--lg' : ''}`;
  if (p.icon && iconSrc) {
    return `<span class="${cls} tile--icon" aria-hidden="true"><img src="${esc(iconSrc)}" alt="" width="64" height="64" decoding="async" /></span>`;
  }
  return `<span class="${cls}" style="background:${esc(p.color)}" aria-hidden="true">${initial(p.name)}</span>`;
}

export function cardHTML(p, src, { lazy = true, tag = 'li', iconSrc = null } = {}) {
  return `<${tag} class="card" data-slug="${esc(p.slug)}">
  <a href="#${esc(p.slug)}" class="card-link" data-open="${esc(p.slug)}">
    <span class="card-media" data-flip-id="${esc(p.slug)}">
      <img src="${esc(src)}" alt="${esc(p.name)} home page" width="1600" height="1000"${lazy ? ' loading="lazy"' : ''} decoding="async" />
    </span>
    <span class="card-meta">
      ${tileHTML(p, iconSrc)}
      <span class="card-text">
        <span class="card-name">${esc(p.name)}</span>
        <span class="card-sub">${esc(kindsOf(p)[0])}, ${esc(p.builtAt)}</span>
      </span>
      <span class="${statusClass(p.status)}">${esc(p.status)}</span>
    </span>
  </a>
</${tag}>`;
}

export function viewerHTML(p, src, iconSrc = null) {
  const offline = p.status === 'Not live';
  const noLink = p.internal || !p.url;
  const linkLabel = offline ? 'Open hosted copy' : p.status === 'Demo' ? 'Open demo' : 'Visit site';
  const links = [
    noLink
      ? `<p class="detail-offline">${
          p.internal ? 'Internal tool behind a staff sign-in, so there\'s no public link.' : 'This site isn\'t live right now.'
        }</p>`
      : `<a class="btn btn--ink" href="${esc(p.url)}" target="_blank" rel="noopener">${linkLabel}</a>`,
    p.repo ? `<a class="btn" href="${esc(p.repo)}" target="_blank" rel="noopener">View code</a>` : '',
  ].join('');

  return `<article class="detail">
  ${
    noLink
      ? `<div class="detail-media" data-flip-id="${esc(p.slug)}">`
      : `<a class="detail-media" data-flip-id="${esc(p.slug)}" href="${esc(p.url)}" target="_blank" rel="noopener" data-cursor="${linkLabel}" tabindex="-1">`
  }
    <img src="${esc(src)}" alt="${esc(p.name)} home page" width="1600" height="1000" />
  ${noLink ? '</div>' : '</a>'}
  <div class="detail-info">
    <div class="detail-head">
      ${tileHTML(p, iconSrc, true)}
      <div>
        <h2 id="viewer-title">${esc(p.name)}</h2>
        <p class="detail-host">${p.internal ? 'Internal tool' : esc(new URL(p.url).host.replace(/^www\./, ''))}</p>
      </div>
    </div>
    <p class="detail-summary">${esc(p.summary)}</p>
    <div class="detail-links">${links}</div>
    ${p.note ? `<p class="detail-note">${esc(p.note)}</p>` : ''}
    <dl class="detail-meta">
      <div><dt>Type</dt><dd>${esc(kindsOf(p).join(', '))}</dd></div>
      <div><dt>Built for</dt><dd>${esc(p.builtAt)}</dd></div>
      <div><dt>My part</dt><dd>${esc(p.role)}</dd></div>
      <div><dt>Status</dt><dd><span class="${statusClass(p.status)}">${esc(p.status)}</span></dd></div>
    </dl>
    <h3>Stack</h3>
    <ul class="tags">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    <h3>Highlights</h3>
    <ul class="detail-points">${p.points.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
  </div>
</article>`;
}
