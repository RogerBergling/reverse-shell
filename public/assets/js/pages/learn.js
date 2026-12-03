import { ARTICLES, articleBySlug, articleIndex } from '../data/learn.js';
import {
  copyText,
  esc,
  icon,
} from '../ui.js';

const CATEGORIES = ['All', 'Foundations', 'Payloads', 'Hands-on', 'SSH', 'Policy'];
const LEVELS = { Beginner: 'ok', Intermediate: 'accent', Advanced: 'violet' };

let filterText = '';
let filterCategory = 'All';

function categoryChips() {
  return `<div class="filter-chips learn-categories">
    ${CATEGORIES.map((category) => `<button class="chip ${filterCategory === category ? 'active' : ''}" type="button" data-learn-category="${esc(category)}">${esc(category)}</button>`).join('')}
  </div>`;
}

function articleCard(article, index) {
  return `<a class="article-card learn-article-card" href="#/learn/${esc(article.slug)}" data-article-card>
    <div class="article-card-head">
      <span class="pill ${article.category === 'SSH' ? 'violet' : article.category === 'Policy' ? 'warn' : 'accent'}">${esc(article.category)}</span>
      <span class="article-minutes">${article.minutes} min</span>
    </div>
    <h3><span class="article-index">${String(index + 1).padStart(2, '0')}</span>${esc(article.title)}</h3>
    <p>${esc(article.summary)}</p>
    <div class="article-card-foot">
      <span>${esc(article.level)}</span>
      <span>Read ${icon('arrow', 13)}</span>
    </div>
  </a>`;
}

function renderLearnList(view) {
  const filtered = ARTICLES.filter((article) => {
    if (filterCategory !== 'All' && article.category !== filterCategory) return false;
    if (!filterText.trim()) return true;
    return `${article.title} ${article.summary} ${article.category} ${article.level}`.toLowerCase().includes(filterText.trim().toLowerCase());
  });
  view.innerHTML = `<header class="page-head learn-hero">
    <div class="page-head-copy">
      <span class="eyebrow">Field notes · local reading</span>
      <h1>Learn the path, not just the <em>payload</em>.</h1>
      <p class="page-lede">Eight short guides for the parts that break after the first callback: routing, listener choice, TTY upgrades, encoding, SSH reverse tunnels, troubleshooting and responsible use.</p>
      <div class="hero-stats">
        <div class="hero-stat"><strong>${ARTICLES.length}</strong><span>guides</span></div>
        <div class="hero-stat"><strong>${ARTICLES.reduce((total, article) => total + article.minutes, 0)}</strong><span>minutes</span></div>
        <div class="hero-stat"><strong>1</strong><span>authorized use rule</span></div>
      </div>
    </div>
    <aside class="learn-hero-note">
      <span class="pill accent">Start here</span>
      <h2>New to reverse shells?</h2>
      <p>Read the foundations guide, then pick a payload and keep the listener guide open beside it.</p>
      <a class="btn btn-primary btn-sm" href="#/learn/how-reverse-shells-work">${icon('book')}How a reverse shell works</a>
    </aside>
  </header>
  <div class="learn-toolbar">
    ${categoryChips()}
    <div class="search-field learn-search">
      ${icon('search', 16)}
      <input id="learn-search" type="search" placeholder="Search the guides…" value="${esc(filterText)}" autocomplete="off" spellcheck="false" aria-label="Search guides">
      <kbd class="search-kbd">/</kbd>
    </div>
    <span class="filter-result" id="learn-count">${filtered.length} shown</span>
  </div>
  <div class="article-grid learn-grid" id="learn-grid">
    ${filtered.length ? filtered.map(articleCard).join('') : `<div class="empty-panel"><h2>No guides match that filter</h2><p>Clear the search or choose a different category.</p><button class="btn btn-ghost btn-sm" type="button" data-action="clear-learn-filter">Clear filter</button></div>`}
  </div>
  <div class="learn-note-strip">
    <span class="pill ok">${icon('lock', 13)}No tracking</span>
    <span class="pill">${icon('book', 13)}Local reading</span>
    <p>These are practical notes, not a substitute for the target's documentation or your engagement rules. The <a href="#/about">credits page</a> names every upstream source.</p>
  </div>`;
  document.title = 'Learn · Reverse Shell Workbench';
}

function renderBlocks(article) {
  return article.blocks.map((block) => {
    switch (block.t) {
      case 'h2':
        return `<h2 id="${esc(block.id)}">${block.title || block.html}</h2>`;
      case 'h3':
        return `<h3>${block.title || block.html}</h3>`;
      case 'p':
        return `<p>${block.html}</p>`;
      case 'code':
        return `<div class="learn-code">
          <div class="learn-code-head"><span>${esc(block.label || 'Shell')}</span><button class="btn btn-ghost btn-xs" type="button" data-copy-code>${icon('copy', 13)}Copy</button></div>
          <pre><code>${esc(block.code)}</code></pre>
        </div>`;
      case 'callout':
        return `<div class="callout ${esc(block.tone || 'info')}">${icon(block.tone === 'danger' ? 'error' : block.tone === 'warn' ? 'warning' : block.tone === 'ok' ? 'check' : 'info')}<div>${block.title ? `<strong>${esc(block.title)}</strong>` : ''}<p>${block.html}</p></div></div>`;
      case 'table':
        return `<div class="table-scroll"><table class="learn-table"><thead><tr>${block.head.map((head) => `<th>${head}</th>`).join('')}</tr></thead><tbody>${block.rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      case 'steps':
        return `<ol class="learn-steps">${block.items.map((item) => `<li>${item}</li>`).join('')}</ol>`;
      case 'list':
        return `<ul class="compact-list">${block.items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
      default:
        return '';
    }
  }).join('');
}

function renderArticle(view, slug) {
  const article = articleBySlug(slug);
  if (!article) {
    view.innerHTML = `<section class="empty-state">
      <div class="empty-icon error">${icon('search')}</div>
      <h2>Guide not found</h2>
      <p>There is no guide with the slug <code>${esc(slug)}</code>. It may have been renamed, or the link may be old.</p>
      <div class="empty-actions"><a class="btn btn-primary" href="#/learn">${icon('book')}All guides</a></div>
    </section>`;
    document.title = 'Guide not found · Reverse Shell Workbench';
    return;
  }
  const index = articleIndex(slug);
  const previous = index > 0 ? ARTICLES[index - 1] : null;
  const next = index < ARTICLES.length - 1 ? ARTICLES[index + 1] : null;
  const toc = article.blocks.filter((block) => block.t === 'h2');
  view.innerHTML = `<article class="article-layout">
    <div class="article-body">
      <a class="back-link" href="#/learn">${icon('arrow-left', 14)}All guides</a>
      <header class="article-head">
        <div class="article-head-meta">
          <span class="pill ${article.category === 'SSH' ? 'violet' : article.category === 'Policy' ? 'warn' : 'accent'}">${esc(article.category)}</span>
          <span class="pill ${LEVELS[article.level] || 'accent'}">${esc(article.level)}</span>
          <span class="article-minutes">${icon('clock', 13)} ${article.minutes} min</span>
        </div>
        <h1>${esc(article.title)}</h1>
        <p class="article-summary">${esc(article.summary)}</p>
      </header>
      <div class="article-content">${renderBlocks(article)}</div>
      <div class="article-next">
        ${previous ? `<a class="article-nav" href="#/learn/${esc(previous.slug)}"><span>Previous</span><strong>${esc(previous.title)}</strong></a>` : ''}
        ${next ? `<a class="article-nav next" href="#/learn/${esc(next.slug)}"><span>Next</span><strong>${esc(next.title)}</strong></a>` : ''}
      </div>
      <div class="cta-panel">
        <div><h2>Put it into practice</h2><p>Build a payload with the target and listener in view, then review the requirements before you run it.</p></div>
        <a class="btn btn-primary btn-sm" href="#/">${icon('terminal')}Open the generator</a>
      </div>
    </div>
    <aside class="article-side">
      <div class="panel-card article-toc">
        <span class="eyebrow">On this page</span>
        <nav>${toc.map((block) => `<button class="toc-link" type="button" data-toc="${esc(block.id)}">${block.title || block.html}</button>`).join('')}</nav>
      </div>
      <div class="panel-card article-side-note">
        <span class="eyebrow">Related</span>
        ${ARTICLES.filter((item) => item.slug !== article.slug && (item.category === article.category || item.category === 'Policy')).slice(0, 3).map((item) => `<a href="#/learn/${esc(item.slug)}">${icon('book', 13)}${esc(item.title)}</a>`).join('')}
      </div>
      <div class="panel-card article-side-note">
        <span class="eyebrow">Remember</span>
        <p>Generated text is not authorization. Use it only on systems you own or have explicit permission to test.</p>
        <a href="#/learn/responsible-use">Read the responsible-use guide ${icon('arrow', 13)}</a>
      </div>
    </aside>
  </article>`;
  document.title = `${article.title} · Reverse Shell Workbench`;
}

function updateList() {
  const grid = document.getElementById('learn-grid');
  const count = document.getElementById('learn-count');
  if (!grid) return;
  const filtered = ARTICLES.filter((article) => {
    if (filterCategory !== 'All' && article.category !== filterCategory) return false;
    if (!filterText.trim()) return true;
    return `${article.title} ${article.summary} ${article.category} ${article.level}`.toLowerCase().includes(filterText.trim().toLowerCase());
  });
  if (count) count.textContent = `${filtered.length} shown`;
  grid.innerHTML = filtered.length ? filtered.map(articleCard).join('') : `<div class="empty-panel"><h2>No guides match that filter</h2><p>Clear the search or choose a different category.</p><button class="btn btn-ghost btn-sm" type="button" data-action="clear-learn-filter">Clear filter</button></div>`;
  document.querySelectorAll('[data-learn-category]').forEach((button) => button.classList.toggle('active', button.dataset.learnCategory === filterCategory));
}

export function renderLearnPage(view, param) {
  filterText = '';
  filterCategory = 'All';
  if (param) {
    renderArticle(view, param);
    const tocHandler = (event) => {
      const button = event.target.closest('[data-toc]');
      if (!button) return;
      document.getElementById(button.dataset.toc)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const copyHandler = (event) => {
      const button = event.target.closest('[data-copy-code]');
      if (!button) return;
      copyText(button.closest('.learn-code')?.querySelector('pre')?.textContent || '', 'Snippet copied.');
    };
    view.addEventListener('click', tocHandler);
    view.addEventListener('click', copyHandler);
    return () => {
      view.removeEventListener('click', tocHandler);
      view.removeEventListener('click', copyHandler);
    };
  }
  renderLearnList(view);
  const onInput = (event) => {
    if (!event.target.matches('#learn-search')) return;
    filterText = event.target.value;
    updateList();
  };
  const onClick = (event) => {
    const category = event.target.closest('[data-learn-category]');
    if (category) {
      filterCategory = category.dataset.learnCategory;
      updateList();
      return;
    }
    if (event.target.closest('[data-action="clear-learn-filter"]')) {
      filterText = '';
      filterCategory = 'All';
      const search = document.getElementById('learn-search');
      if (search) search.value = '';
      updateList();
    }
  };
  const shortcut = (event) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (event.key === '/' && !typing) {
      event.preventDefault();
      document.getElementById('learn-search')?.focus();
    }
  };
  view.addEventListener('input', onInput);
  view.addEventListener('click', onClick);
  document.addEventListener('keydown', shortcut);
  return () => {
    view.removeEventListener('input', onInput);
    view.removeEventListener('click', onClick);
    document.removeEventListener('keydown', shortcut);
  };
}
