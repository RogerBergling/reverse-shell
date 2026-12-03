import { applyBuildInfo, loadBuildInfo } from './version.js';
import { getSettings, saveSettings } from './storage.js';
import { icon } from './ui.js';

const view = document.getElementById('view');
const themeToggle = document.getElementById('theme-toggle');
let activeCleanup = null;
let renderSequence = 0;

const TITLES = {
  generator: 'Reverse Shell Workbench — payloads, listeners and TTY upgrades',
  ssh: 'SSH reverse studio · Reverse Shell Workbench',
  learn: 'Learn · Reverse Shell Workbench',
  about: 'About & credits · Reverse Shell Workbench',
  notfound: 'Not found · Reverse Shell Workbench',
};

function parseRoute() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [beforeQuery, queryPart = ''] = raw.split('?');
  const [pathPart, fragment = ''] = beforeQuery.split('#');
  const segments = pathPart.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const page = segments[0] || 'generator';
  const param = segments.slice(1).join('/');
  return { page, param, fragment, query: new URLSearchParams(queryPart) };
}

function setNav(page) {
  const map = {
    generator: 'generator',
    ssh: 'ssh',
    learn: 'learn',
    about: 'about',
    notfound: '',
  };
  document.querySelectorAll('.nav a').forEach((anchor) => {
    const active = Boolean(map[page]) && anchor.dataset.nav === map[page];
    anchor.classList.toggle('active', active);
    if (active) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  });
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[character]));
}

async function loadPage(page, param, query) {
  switch (page) {
    case 'generator': {
      const { renderGeneratorPage } = await import('./pages/generator.js');
      return renderGeneratorPage(view, query);
    }
    case 'ssh': {
      const { renderSshPage } = await import('./pages/ssh.js');
      return renderSshPage(view, query);
    }
    case 'learn': {
      const { renderLearnPage } = await import('./pages/learn.js');
      return renderLearnPage(view, param, query);
    }
    case 'about': {
      const { renderAboutPage } = await import('./pages/about.js');
      return renderAboutPage(view, query);
    }
    default:
      return renderNotFound(view, page);
  }
}

function renderNotFound(target, page) {
  target.innerHTML = `<section class="empty-state">
    <div class="empty-icon">${icon('search')}</div>
    <h2>Page not found</h2>
    <p>There is no route for <code>${escapeHTML(page)}</code>. The address may be mistyped, or a link may be from an older version.</p>
    <div class="empty-actions">
      <a class="btn btn-primary" href="#/">${icon('home')}Open the generator</a>
      <a class="btn btn-ghost" href="#/ssh">SSH reverse studio</a>
    </div>
  </section>`;
  return null;
}

function showLoading() {
  view.innerHTML = `<div class="loading" role="status"><span class="spinner"></span>Loading the workbench…</div>`;
}

function showError(error) {
  console.error(error);
  view.innerHTML = `<section class="empty-state">
    <div class="empty-icon error">${icon('warning')}</div>
    <h2>This view could not be loaded</h2>
    <p>The application hit an unexpected error while rendering. Reload the page to try again. No draft, target or generated text was sent anywhere.</p>
    <div class="empty-actions">
      <button class="btn btn-primary" type="button" data-action="reload">${icon('reset')}Reload</button>
      <a class="btn btn-ghost" href="#/">Open the generator</a>
    </div>
    <details class="error-detail"><summary>Technical detail</summary><pre>${escapeHTML(error?.stack || error?.message || String(error))}</pre></details>
  </section>`;
  view.querySelector('[data-action="reload"]')?.addEventListener('click', () => location.reload());
}

async function render() {
  const sequence = ++renderSequence;
  const { page, param, query } = parseRoute();
  const isCurrent = () => sequence === renderSequence;

  if (typeof activeCleanup === 'function') {
    try {
      activeCleanup();
    } catch (error) {
      console.warn('Page cleanup failed', error);
    }
  }
  activeCleanup = null;

  const navPage = page === 'generator' ? 'generator' : page;
  setNav(navPage);
  document.title = TITLES[page] || TITLES.notfound;

  if (!location.hash) history.replaceState(null, '', '#/');

  showLoading();
  window.scrollTo({ top: 0, behavior: 'instant' });

  try {
    const cleanup = await loadPage(page, param, query);
    if (!isCurrent()) {
      if (typeof cleanup === 'function') cleanup();
      return;
    }
    activeCleanup = typeof cleanup === 'function' ? cleanup : null;
    const info = await loadBuildInfo();
    if (isCurrent()) applyBuildInfo(document, info);
  } catch (error) {
    if (isCurrent()) showError(error);
    return;
  }

  view.focus({ preventScroll: true });
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  if (themeToggle) {
    themeToggle.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
    themeToggle.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    themeToggle.title = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
  }
}

function defaultTheme() {
  const configured = window.__APP_THEME__;
  if (configured === 'light' || configured === 'dark') return configured;
  if (configured === 'system') {
    return window.matchMedia?.('(prefers-color-scheme: light)')?.matches ? 'light' : 'dark';
  }
  return 'dark';
}

function initTheme() {
  const settings = getSettings();
  applyTheme(settings.theme || defaultTheme());
  themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    saveSettings({ theme: next });
  });
}

function initShortcuts() {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      const dialog = document.querySelector('dialog[open]');
      if (dialog) dialog.close();
    }
  });
}

window.addEventListener('hashchange', render);
window.addEventListener('storage', (event) => {
  if (event.key === 'reverse-shell-workbench.settings.v1') {
    const settings = getSettings();
    applyTheme(settings.theme || defaultTheme());
  }
});

initTheme();
initShortcuts();
loadBuildInfo().then((info) => applyBuildInfo(document, info));
render();
