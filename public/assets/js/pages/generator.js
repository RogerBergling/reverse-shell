import {
  FAMILIES,
  LISTENER_BY_ID,
  LISTENERS,
  OS_OPTIONS,
  PAYLOADS,
  PAYLOAD_BY_ID,
  SHELLS,
  familyById,
} from '../data/payloads.js';
import {
  ENCODINGS,
  buildShareHash,
  defaultState,
  familyCounts,
  filterPayloads,
  generate,
  listenerEntryFor,
  normalizeState,
  payloadUsesShell,
  rememberPayload,
  selectPayload,
  stateFromQuery,
  toggleFavorite,
  validateSelection,
  validateTarget,
} from '../generator.js';
import { isPersistent, loadState, saveState } from '../storage.js';
import {
  confirmDialog,
  copyText,
  debounce,
  downloadText,
  esc,
  icon,
  osLabel,
  storageNotice,
  toast,
} from '../ui.js';

const SAVE_SOON = 250;

let state = null;
let cleanupFns = [];
let searchShortcutAttached = false;

function currentEntry() {
  if (state.family === 'listeners') return LISTENER_BY_ID[state.selected.listeners] || null;
  return PAYLOAD_BY_ID[state.selected[state.family]] || null;
}

function selectedId() {
  return state.family === 'listeners' ? state.selected.listeners : state.selected[state.family];
}

function persist() {
  const result = saveState(state);
  if (!result.ok) toast('Could not save the draft in this browser.', { tone: 'danger' });
  return result;
}

const persistSoon = debounce(() => persist(), SAVE_SOON);

function setState(patch) {
  state = normalizeState({ ...state, ...patch });
}

function renderHero() {
  const counts = familyCounts();
  return `<header class="page-head generator-hero">
    <div class="page-head-copy">
      <span class="eyebrow">Reverse shell workbench · local-first</span>
      <h1>Build a <em>reverse shell</em> you can explain.</h1>
      <p class="page-lede">Choose a payload, aim the callback at your listener and get a reviewed command with the requirements attached. No uploads, no accounts, no execution — just the text you need before you test.</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#/ssh">${icon('route')}Open SSH reverse studio</a>
        <a class="btn btn-ghost" href="#/learn/how-reverse-shells-work">${icon('book')}How it works</a>
        <a class="btn btn-ghost" href="#/learn/listeners-and-tty">${icon('headphones')}Listeners &amp; TTY</a>
      </div>
      <div class="hero-stats">
        <div class="hero-stat"><strong>${PAYLOADS.length}</strong><span>payloads &amp; recipes</span></div>
        <div class="hero-stat"><strong>${counts.reverse}</strong><span>reverse shells</span></div>
        <div class="hero-stat"><strong>${LISTENERS.length}</strong><span>listeners</span></div>
        <div class="hero-stat"><strong>0</strong><span>uploads</span></div>
      </div>
    </div>
    <aside class="hero-side generator-hero-side">
      <div class="mini-flow">
        <div class="mini-flow-row">
          <div class="mini-node client"><span>You</span><small>listener</small></div>
          <div class="mini-rail"></div>
          <div class="mini-node gateway"><span>Callback</span><small>LHOST:LPORT</small></div>
          <div class="mini-rail"></div>
          <div class="mini-node target"><span>Target</span><small>shell</small></div>
        </div>
        <div class="mini-flow-forwards">
          <span class="mini-forward reverse">outbound TCP</span>
          <span class="mini-forward">no inbound port</span>
        </div>
      </div>
      <div class="build-card mini-status-card">
        <div class="build-card-head">
          <span class="status-dot"></span>
          <div><strong>Target state</strong><span data-hero-target>10.10.14.5:4444 · bash</span></div>
        </div>
        <div class="build-grid">
          <div><span>Payload</span><strong data-hero-payload>Bash -i</strong></div>
          <div><span>Encoding</span><strong data-hero-encoding>raw</strong></div>
          <div><span>Listener</span><strong data-hero-listener>nc</strong></div>
          <div><span>Mode</span><strong>authorized</strong></div>
        </div>
      </div>
    </aside>
  </header>
  <div class="use-strip">
    <span class="pill ok">${icon('lock', 13)}Local only</span>
    <span class="pill warn">${icon('shield', 13)}Authorized use only</span>
    <span class="use-strip-copy">Generated in your browser. Nothing is uploaded, executed or sent to a third party.</span>
    <a class="use-strip-link" href="#/learn/responsible-use">Read the rules ${icon('arrow', 13)}</a>
  </div>
  ${isPersistent() ? '' : storageNotice()}`;
}

function renderTargetBar() {
  const validation = validateTarget(state);
  return `<section class="target-panel panel-card" aria-labelledby="target-title">
    <div class="target-panel-head">
      <div>
        <span class="eyebrow">01 · Target</span>
        <h2 id="target-title">Where should the shell call back?</h2>
        <p>LHOST is the address the <strong>target</strong> can reach, not necessarily your laptop's loopback.</p>
      </div>
      <div class="inline-actions">
        <button class="btn btn-ghost btn-sm" type="button" data-action="share">${icon('share')}Copy share link</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="reset">${icon('reset')}Reset</button>
      </div>
    </div>
    <div class="target-grid">
      <label class="field target-host-field">
        <span class="field-label">LHOST · callback address <span class="required-dot">*</span></span>
        <input id="target-host" data-target="host" value="${esc(state.host)}" placeholder="10.10.14.5 or tun0.example" spellcheck="false" autocomplete="off" autocapitalize="off" maxlength="253">
        <small class="field-help">VPN/tun address, LAN address or a public relay. Hostnames are allowed.</small>
      </label>
      <label class="field target-port-field">
        <span class="field-label">LPORT · callback port <span class="required-dot">*</span></span>
        <span class="input-with-button">
          <input id="target-port" data-target="port" value="${esc(state.port)}" placeholder="4444" inputmode="numeric" autocomplete="off" maxlength="5">
          <button class="btn btn-ghost btn-sm" type="button" data-action="port-plus" title="Increase port by one">+1</button>
        </span>
        <small class="field-help">1–65535. Ports below 1024 may need privileges on your listener.</small>
      </label>
      <label class="field">
        <span class="field-label">Shell token</span>
        <select data-shell aria-describedby="shell-help">
          ${SHELLS.map((shell) => `<option value="${esc(shell.value)}" ${state.shell === shell.value ? 'selected' : ''}>${esc(shell.label)}</option>`).join('')}
        </select>
        <small class="field-help" id="shell-help">Used only where a template contains <code>{shell}</code>.</small>
      </label>
      <label class="field">
        <span class="field-label">Transport encoding</span>
        <select data-encoding aria-describedby="encoding-help">
          ${ENCODINGS.map((encoding) => `<option value="${esc(encoding.id)}" ${state.encoding === encoding.id ? 'selected' : ''}>${esc(encoding.label)}</option>`).join('')}
        </select>
        <small class="field-help" id="encoding-help">${esc(ENCODINGS.find((item) => item.id === state.encoding)?.hint || '')}</small>
      </label>
    </div>
    <div class="target-feedback" id="target-feedback" aria-live="polite">${renderTargetFeedback(validation)}</div>
  </section>`;
}

function renderTargetFeedback(validation = validateTarget(state)) {
  if (validation.errors.length) {
    return `<span class="pill danger">${icon('error', 13)}Target invalid</span><span class="feedback-text">${esc(validation.errors[0])}</span>`;
  }
  if (validation.warnings.length) {
    return `<span class="pill warn">${icon('warning', 13)}Check target</span><span class="feedback-text">${esc(validation.warnings[0])}</span>`;
  }
  return `<span class="pill ok">${icon('check', 13)}Target ready</span><span class="feedback-text">Callbacks will target <code>${esc(state.host)}:${esc(state.port)}</code>.</span>`;
}

function renderTabs() {
  const counts = familyCounts();
  return `<nav class="tabbar payload-tabs" role="tablist" aria-label="Payload families">
    ${FAMILIES.map((family) => `<button class="tab ${state.family === family.id ? 'active' : ''}" type="button" role="tab" aria-selected="${state.family === family.id}" data-family="${esc(family.id)}">
      ${icon(family.icon, 16)}${esc(family.label)}<span class="tab-count">${counts[family.id]}</span>
    </button>`).join('')}
  </nav>`;
}

function renderOsChips() {
  if (state.family === 'listeners' || state.family === 'upgrade') return '';
  return `<div class="filter-chips os-chips" aria-label="Filter by target OS">
    ${OS_OPTIONS.map((os) => `<button class="chip ${state.os === os.id ? 'active' : ''}" type="button" data-os="${esc(os.id)}">${esc(os.label)}</button>`).join('')}
  </div>`;
}

function renderList() {
  const items = filterPayloads({
    family: state.family,
    os: state.os,
    query: state.query,
    favorites: state.favorites,
  });
  const list = document.getElementById('payload-list');
  const count = document.getElementById('payload-count');
  if (count) count.textContent = `${items.length} shown`;
  if (!list) return;
  if (!items.length) {
    list.innerHTML = `<div class="empty-panel payload-empty">
      <h2>No matching payloads</h2>
      <p>Clear the search or change the OS filter. Every command in this catalogue is reviewed for what it needs, not just what it does.</p>
      ${state.query ? '<button class="btn btn-ghost btn-sm" type="button" data-action="clear-search">Clear search</button>' : ''}
    </div>`;
    return;
  }
  list.innerHTML = items.map((item) => {
    const selected = item.id === selectedId();
    const favorite = state.favorites.includes(item.id);
    const targets = item.os?.length ? item.os.map(osLabel).join(' · ') : 'Any target';
    const tags = item.tags?.length ? item.tags.slice(0, 2).join(' · ') : '';
    return `<div class="payload-row ${selected ? 'active' : ''}" data-row="${esc(item.id)}">
      <button class="payload-pick" type="button" data-payload="${esc(item.id)}" aria-pressed="${selected}">
        <span class="payload-row-top">
          <strong>${esc(item.name)}</strong>
          ${item.family === 'listeners' ? '<span class="mini-badge muted">listener</span>' : ''}
        </span>
        <span class="payload-summary">${esc(item.summary || 'Review the requirements before use.')}</span>
        <span class="payload-meta">${esc(targets)}${tags ? ` · ${esc(tags)}` : ''}</span>
      </button>
      ${item.family === 'listeners' ? '' : `<button class="fav-btn ${favorite ? 'active' : ''}" type="button" data-fav="${esc(item.id)}" title="${favorite ? 'Remove from favourites' : 'Add to favourites'}" aria-label="${favorite ? 'Remove from favourites' : 'Add to favourites'}">${icon(favorite ? 'star-fill' : 'star', 15)}</button>`}
    </div>`;
  }).join('');
}

function renderRecent() {
  const holder = document.getElementById('recent-strip');
  if (!holder) return;
  const items = state.recent.map((id) => PAYLOAD_BY_ID[id]).filter(Boolean).slice(0, 6);
  if (!items.length) {
    holder.innerHTML = '';
    holder.hidden = true;
    return;
  }
  holder.hidden = false;
  holder.innerHTML = `<div class="recent-strip-label">${icon('clock', 13)}Recent</div>
    <div class="recent-strip-chips">
      ${items.map((item) => `<button class="recent-chip" type="button" data-recent="${esc(item.id)}" title="Switch to ${esc(item.name)}">${esc(item.name)}<span>${esc(familyById(item.family).short)}</span></button>`).join('')}
    </div>`;
}

function renderPayloadPanel() {
  return `<aside class="payload-panel panel-card" aria-labelledby="payload-title">
    <div class="payload-panel-head">
      <div>
        <span class="eyebrow">02 · Payload</span>
        <h2 id="payload-title">Pick the callback</h2>
      </div>
      <span class="tab-count" id="payload-count">—</span>
    </div>
    <div class="search-field payload-search">
      ${icon('search', 16)}
      <input id="payload-search" type="search" placeholder="Search payloads…" value="${esc(state.query)}" autocomplete="off" spellcheck="false" aria-label="Search payloads" aria-keyshortcuts="Control+K Meta+K">
      <kbd class="search-kbd">Ctrl K</kbd>
    </div>
    ${renderOsChips()}
    <div id="recent-strip" class="recent-strip" hidden></div>
    <div class="payload-list" id="payload-list" data-payload-list></div>
    <p class="payload-panel-foot">${icon('info', 14)}Favourites persist in this browser. Search is only a filter; the output stays visible.</p>
  </aside>`;
}

function listenerTitle(entry) {
  if (entry.family === 'bind') return 'Connect to the target';
  if (entry.family === 'msfvenom') return 'Matching Metasploit handler';
  return 'Listener on your machine';
}

function renderListenerSection(generated, validation) {
  if (generated.isListener) {
    return `<div class="callout info">${icon('headphones')}<p><strong>This is the listener itself.</strong> Start it here, then run a reverse payload on the target. The listener stays open until you stop it.</p></div>`;
  }
  if (generated.entry?.family === 'upgrade') {
    return `<div class="callout info">${icon('sliders')}<p><strong>This is a recipe, not a callback.</strong> Run it from the shell you already have. No listener is required; the next step is a PTY and terminal sizing.</p></div>`;
  }
  if (!generated.listener) return '';
  const listener = listenerEntryFor(generated.entry);
  const disabled = validation.valid ? '' : 'disabled';
  return `<section class="listener-card" aria-labelledby="listener-title">
    <div class="listener-card-head">
      <div>
        <span class="eyebrow">03 · Catch it</span>
        <h2 id="listener-title">${esc(listenerTitle(generated.entry))}</h2>
      </div>
      <button class="btn btn-primary btn-sm" type="button" data-action="copy-listener" ${disabled}>${icon('copy')}Copy listener</button>
    </div>
    <div class="term mini-term">
      <div class="term-head"><span class="term-dots"><i></i><i></i><i></i></span><span>listener</span><span class="term-spacer"></span></div>
      <pre class="term-code"><code>${esc(generated.listener)}</code></pre>
    </div>
    ${listener ? `<p class="listener-note">${esc(listener.notes)}</p>` : ''}
    ${generated.entry?.family === 'bind' ? '<p class="listener-note">The target is already listening; this command connects from your side.</p>' : ''}
    <div class="inline-actions">
      <button class="btn btn-ghost btn-sm" type="button" data-action="copy-both" ${disabled}>${icon('layers')}Copy payload + listener</button>
      <a class="button-like" href="#/learn/listeners-and-tty">Listener &amp; TTY guide ${icon('arrow', 13)}</a>
    </div>
  </section>`;
}

function renderValidation(validation) {
  if (validation.errors.length) {
    return `<div class="callout danger validation-callout">${icon('error')}<div><strong>Fix the target before copying.</strong><ul>${validation.errors.map((error) => `<li>${esc(error)}</li>`).join('')}</ul></div></div>`;
  }
  if (validation.warnings.length) {
    return `<div class="callout warn validation-callout">${icon('warning')}<div><strong>Review these before you run it.</strong><ul>${validation.warnings.map((warning) => `<li>${esc(warning)}</li>`).join('')}</ul></div></div>`;
  }
  return '';
}

function renderDetails(entry, validation) {
  const requirements = entry.requirements || [];
  const tags = entry.tags || [];
  const shellToken = payloadUsesShell(entry);
  const listenerName = entry.family === 'listeners'
    ? 'This command'
    : entry.listener
      ? (LISTENER_BY_ID[entry.listener]?.name || entry.listener)
      : 'None';
  return `<div class="output-details">
    <p class="output-summary">${esc(entry.summary || '')}</p>
    <div class="detail-facts">
      <div><span>Family</span><strong>${esc(familyById(entry.family).label)}</strong></div>
      <div><span>Targets</span><strong>${esc(entry.os?.length ? entry.os.map(osLabel).join(' · ') : 'Any')}</strong></div>
      <div><span>Listener</span><strong>${esc(listenerName)}</strong></div>
      <div><span>Shell token</span><strong>${shellToken ? esc(state.shell) : 'Fixed or none'}</strong></div>
    </div>
    ${tags.length ? `<div class="detail-tags">${tags.map((tag) => `<span class="mini-badge">${esc(tag)}</span>`).join('')}</div>` : ''}
    <details class="inline-details" open>
      <summary>${icon('list')}Requirements and notes</summary>
      <div>
        ${requirements.length ? `<ul class="compact-list">${requirements.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>` : '<p>No special requirements beyond a route to LHOST:LPORT.</p>'}
        ${entry.notes ? `<p>${esc(entry.notes)}</p>` : ''}
        ${entry.docs ? `<a href="#/learn/${esc(entry.docs)}">Read the related guide ${icon('arrow', 13)}</a>` : ''}
      </div>
    </details>
    ${entry.special === 'ps-encoded' ? `<details class="inline-details"><summary>${icon('code')}Decoded PowerShell source</summary><div><p>PowerShell decodes this before execution. It is not hidden from PowerShell logging.</p><pre class="raw-code">${esc(generatedRawForDetails(entry))}</pre></div></details>` : ''}
    <p class="source-note">${icon('book', 13)}Coverage inspired by PayloadsAllTheThings and revshells.com. <a href="#/about">Sources &amp; thanks</a>.</p>
  </div>`;
}

function generatedRawForDetails(entry) {
  if (!state) return '';
  const values = { ip: state.host.trim(), port: String(state.port).trim(), shell: state.shell };
  return String(entry.command || '').replace(/\{(ip|port|shell)\}/g, (match, key) => values[key] ?? match);
}

function renderOutput() {
  const generated = generate(state);
  const targetValidation = validateTarget(state);
  const selectionValidation = validateSelection(state);
  const validation = {
    ...targetValidation,
    warnings: [...targetValidation.warnings, ...selectionValidation.warnings],
  };
  const entry = generated.entry;
  const dynamic = document.getElementById('output-dynamic');
  const title = document.getElementById('output-title');
  const status = document.getElementById('output-status');
  if (!dynamic) return;
  if (!entry) {
    dynamic.innerHTML = '<div class="empty-panel"><h2>Select a payload</h2><p>Pick a family and a payload to build a command.</p></div>';
    return;
  }
  if (title) title.textContent = `${entry.name}${state.family === 'listeners' ? ' listener' : ''}`;
  if (status) {
    status.className = `pill ${validation.errors.length ? 'danger' : validation.warnings.length ? 'warn' : 'ok'}`;
    status.innerHTML = validation.errors.length ? `${icon('error', 13)}Fix target` : validation.warnings.length ? `${icon('warning', 13)}Review` : `${icon('check', 13)}Ready`;
  }
  document.querySelectorAll('[data-action="copy-payload"], [data-action="copy-both"]').forEach((button) => {
    button.disabled = button.dataset.action === 'copy-both' ? !(validation.valid && generated.listener) : !validation.valid;
  });
  const isListener = generated.isListener;
  const label = isListener ? 'Generated listener' : entry.family === 'upgrade' ? 'Generated recipe' : 'Generated payload';
  const copyButton = document.querySelector('[data-action="copy-payload"]');
  if (copyButton) copyButton.innerHTML = `${icon('copy')}${isListener ? 'Copy listener' : entry.family === 'upgrade' ? 'Copy recipe' : 'Copy payload'}`;
  const termLabel = document.querySelector('.output-term .term-label');
  if (termLabel) termLabel.textContent = isListener ? 'rsw://listener' : entry.family === 'upgrade' ? 'rsw://recipe' : 'rsw://payload';
  const targetLabel = isListener ? 'on this machine' : `→ ${state.host}:${state.port}`;
  dynamic.innerHTML = `
    ${renderValidation(validation)}
    <div class="command-block">
      <div class="command-label"><span>${esc(label)}</span><span>${esc(targetLabel)}</span></div>
      <pre class="terminal-command"><code>${esc(generated.command)}</code></pre>
      <div class="command-foot">
        <span>${generated.encoded ? `${icon('code', 14)}Transport-encoded output` : `${icon('terminal', 14)}Raw command text`}</span>
        <button class="button-like" type="button" data-action="raw-toggle">${generated.encoded ? 'Show raw' : 'Copy raw'}</button>
      </div>
      ${generated.encoded ? `<div class="raw-reveal" id="raw-reveal" hidden><pre class="raw-code">${esc(generated.raw)}</pre><button class="btn btn-ghost btn-sm" type="button" data-action="copy-raw">${icon('copy')}Copy raw</button></div>` : ''}
    </div>
    ${generated.encoded ? `<div class="callout info">${icon('info')}<p><strong>Encoding is transport, not encryption.</strong> Decode the output before running it, and review what the decoded command will do. It does not hide the payload from logs or security controls.</p></div>` : ''}
    ${renderListenerSection(generated, validation)}
    ${renderDetails(entry, validation)}
    <div class="output-share">
      <button class="btn btn-ghost btn-sm" type="button" data-action="share">${icon('share')}Copy share link</button>
      <button class="btn btn-ghost btn-sm" type="button" data-action="open-ssh">${icon('route')}SSH reverse studio</button>
      <span class="output-share-note">The link carries the target and payload choice only.</span>
    </div>`;
}

function renderOutputPanel() {
  return `<section class="output-panel" aria-labelledby="output-title">
    <div class="output-panel-head">
      <div>
        <span class="eyebrow">03 · Output</span>
        <h2 id="output-title">Generated command</h2>
      </div>
      <div class="output-panel-actions">
        <span class="pill ok" id="output-status">${icon('check', 13)}Ready</span>
        <button class="btn btn-primary btn-sm" type="button" data-action="copy-payload">${icon('copy')}Copy payload</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="download">${icon('download')}Download</button>
      </div>
    </div>
    <div class="term output-term">
      <div class="term-head">
        <span class="term-dots"><i></i><i></i><i></i></span>
        <span class="term-label">rsw://payload</span>
        <span class="term-spacer"></span>
        <span class="term-meta">browser-generated</span>
      </div>
      <div id="output-dynamic" class="output-dynamic"></div>
    </div>
  </section>`;
}

function renderFooterCta() {
  return `<section class="learn-teaser generator-teaser">
    <div>
      <span class="eyebrow">Go deeper</span>
      <h2>From callback to comfortable terminal.</h2>
      <p>A shell that lands is not the finish line. Pair the listener with a PTY, understand terminal size and keep the SSH path separate from the callback.</p>
      <div class="link-row">
        <a class="btn btn-ghost btn-sm" href="#/learn/listeners-and-tty">${icon('headphones')}Listeners &amp; TTY</a>
        <a class="btn btn-ghost btn-sm" href="#/ssh">${icon('route')}SSH reverse studio</a>
        <a class="btn btn-ghost btn-sm" href="#/learn/choose-a-payload">${icon('book')}Choose a payload</a>
      </div>
    </div>
    <div class="learn-teaser-list">
      <a href="#/learn/how-reverse-shells-work"><span>01</span><div><strong>How a reverse shell works</strong><small>Socket, descriptors, listener, route</small></div>${icon('arrow')}</a>
      <a href="#/learn/encoding-and-transport"><span>02</span><div><strong>Encoding without fooling yourself</strong><small>URL, base64 and PowerShell</small></div>${icon('arrow')}</a>
      <a href="#/learn/ssh-reverse-tunnels"><span>03</span><div><strong>SSH reverse tunnels, properly</strong><small>Relay, -R, policy and detection</small></div>${icon('arrow')}</a>
    </div>
  </section>`;
}

function renderPage() {
  return `${renderHero()}
    ${renderTargetBar()}
    ${renderTabs()}
    <div class="payload-layout">
      ${renderPayloadPanel()}
      ${renderOutputPanel()}
    </div>
    ${renderFooterCta()}`;
}

function updateHeroSlots() {
  const entry = currentEntry();
  const target = document.querySelector('[data-hero-target]');
  const payload = document.querySelector('[data-hero-payload]');
  const encoding = document.querySelector('[data-hero-encoding]');
  const listener = document.querySelector('[data-hero-listener]');
  if (target) target.textContent = `${state.host}:${state.port} · ${state.shell}`;
  if (payload) payload.textContent = entry?.name || '—';
  if (encoding) encoding.textContent = ENCODINGS.find((item) => item.id === state.encoding)?.label.replace(' (raw)', '') || state.encoding;
  const listenerName = entry?.listener ? LISTENER_BY_ID[entry.listener]?.name || entry.listener : 'none';
  if (listener) listener.textContent = listenerName;
}

function updateFeedback() {
  const holder = document.getElementById('target-feedback');
  if (holder) holder.innerHTML = renderTargetFeedback();
}

function updateSelectionUI() {
  document.querySelectorAll('[data-row]').forEach((row) => {
    const active = row.dataset.row === selectedId();
    row.classList.toggle('active', active);
    const pick = row.querySelector('[data-payload]');
    if (pick) pick.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-fav]').forEach((button) => {
    const active = state.favorites.includes(button.dataset.fav);
    button.classList.toggle('active', active);
    button.innerHTML = icon(active ? 'star-fill' : 'star', 15);
    button.title = active ? 'Remove from favourites' : 'Add to favourites';
    button.setAttribute('aria-label', button.title);
  });
}

function syncFromState() {
  updateHeroSlots();
  updateFeedback();
  renderList();
  renderRecent();
  renderOutput();
}

function switchFamily(family) {
  if (!FAMILIES.some((item) => item.id === family)) return;
  setState({ family });
  if (state.os !== 'all') {
    const visible = filterPayloads({
      family,
      os: state.os,
      query: state.query,
      favorites: state.favorites,
    });
    if (visible.length && !visible.some((item) => item.id === selectedId())) {
      const first = visible[0];
      if (family === 'listeners') state.selected.listeners = first.id;
      else state = selectPayload(state, first.id);
      if (PAYLOAD_BY_ID[first.id]) state = rememberPayload(state, first.id);
      adjustShellForEntry(first);
    }
  }
  persist();
  document.getElementById('view').innerHTML = renderPage();
  syncFromState();
  document.querySelector(`[data-family="${family}"]`)?.focus({ preventScroll: true });
}

function selectRecent(id) {
  const payload = PAYLOAD_BY_ID[id];
  if (!payload) return;
  state = rememberPayload(selectPayload(normalizeState({ ...state, family: payload.family, query: '' }), id), id);
  persist();
  document.getElementById('view').innerHTML = renderPage();
  syncFromState();
}

function adjustShellForEntry(entry) {
  if (!payloadUsesShell(entry)) return;
  const windowsOnly = entry.os.length > 0 && entry.os.every((os) => os === 'windows');
  const unixOnly = entry.os.every((os) => os === 'linux' || os === 'macos' || os === 'any');
  const shell = SHELLS.find((item) => item.value === state.shell);
  if (windowsOnly && shell?.kind !== 'windows') state.shell = 'cmd.exe';
  if (unixOnly && shell?.kind !== 'unix') state.shell = 'bash';
  const shellSelect = document.querySelector('[data-shell]');
  if (shellSelect) shellSelect.value = state.shell;
}

function choosePayload(id) {
  const entry = state.family === 'listeners' ? LISTENER_BY_ID[id] : PAYLOAD_BY_ID[id];
  if (!entry) return;
  if (state.family === 'listeners') setState({ selected: { ...state.selected, listeners: id } });
  else setState(selectPayload(state, id));
  adjustShellForEntry(entry);
  if (PAYLOAD_BY_ID[id]) state = rememberPayload(state, id);
  persist();
  updateSelectionUI();
  renderRecent();
  renderOutput();
  updateHeroSlots();
  updateFeedback();
}

function resetAll() {
  confirmDialog({
    title: 'Reset the generator?',
    message: 'The target, payload selection, favourites and recent list will be cleared from this browser.',
    confirmLabel: 'Reset everything',
    tone: 'danger',
    details: ['The learning articles and SSH studio are not affected.', 'This only clears this browser\'s saved state.'],
  }).then((ok) => {
    if (!ok) return;
    state = defaultState();
    saveState(state);
    document.getElementById('view').innerHTML = renderPage();
    syncFromState();
    toast('Generator reset.', { tone: 'ok' });
  });
}

function shareLink() {
  const url = new URL(window.location.href);
  url.hash = buildShareHash(state);
  copyText(url.toString(), 'Share link copied. It contains the target and payload choice.');
}

function bundleText(generated) {
  if (!generated.listener) return generated.command;
  if (generated.entry?.family === 'msfvenom') {
    return `# 1. Generate the artifact on your machine\n${generated.command}\n\n# 2. Start the matching handler\n${generated.listener}\n\n# 3. Deliver and execute the artifact on the target, then return to the handler.`;
  }
  if (generated.entry?.family === 'bind') {
    return `# 1. Start the bind shell on the target\n${generated.command}\n\n# 2. Connect from your machine\n${generated.listener}`;
  }
  return `# 1. Start the listener on your machine\n${generated.listener}\n\n# 2. Run the payload on the target\n${generated.command}`;
}

function onViewClick(event) {
  const familyButton = event.target.closest('[data-family]');
  if (familyButton) {
    switchFamily(familyButton.dataset.family);
    return;
  }
  const osButton = event.target.closest('[data-os]');
  if (osButton) {
    setState({ os: osButton.dataset.os });
    persist();
    document.querySelectorAll('[data-os]').forEach((button) => button.classList.toggle('active', button.dataset.os === state.os));
    const visible = filterPayloads({
      family: state.family,
      os: state.os,
      query: state.query,
      favorites: state.favorites,
    });
    if (visible.length && !visible.some((item) => item.id === selectedId())) {
      choosePayload(visible[0].id);
      renderList();
      return;
    }
    renderList();
    return;
  }
  const favoriteButton = event.target.closest('[data-fav]');
  if (favoriteButton) {
    state = toggleFavorite(state, favoriteButton.dataset.fav);
    persist();
    renderList();
    updateSelectionUI();
    return;
  }
  const payloadButton = event.target.closest('[data-payload]');
  if (payloadButton) {
    choosePayload(payloadButton.dataset.payload);
    return;
  }
  const recentButton = event.target.closest('[data-recent]');
  if (recentButton) {
    selectRecent(recentButton.dataset.recent);
    return;
  }
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const generated = generate(state);
  const validation = validateTarget(state);
  switch (actionButton.dataset.action) {
    case 'share':
      shareLink();
      break;
    case 'reset':
      resetAll();
      break;
    case 'port-plus': {
      const current = Number(state.port);
      const next = Number.isSafeInteger(current) && current >= 1 && current < 65535 ? current + 1 : 4444;
      setState({ port: String(next) });
      persist();
      const input = document.getElementById('target-port');
      if (input) input.value = state.port;
      updateFeedback();
      renderOutput();
      updateHeroSlots();
      break;
    }
    case 'copy-payload':
      if (!validation.valid) return;
      copyText(generated.command, 'Payload copied. Review it before running it.');
      break;
    case 'copy-listener':
      if (!validation.valid || !generated.listener) return;
      copyText(generated.listener, 'Listener copied. Start it before triggering the payload.');
      break;
    case 'copy-both':
      if (!validation.valid || !generated.listener) return;
      copyText(bundleText(generated), 'Payload and listener copied with run-order comments.');
      break;
    case 'copy-raw':
      copyText(generated.raw, 'Raw unencoded command copied.');
      break;
    case 'raw-toggle': {
      const reveal = document.getElementById('raw-reveal');
      if (!reveal) {
        copyText(generated.raw, 'Raw unencoded command copied.');
        break;
      }
      reveal.hidden = !reveal.hidden;
      actionButton.textContent = reveal.hidden ? 'Show raw' : 'Hide raw';
      break;
    }
    case 'download': {
      if (!validation.valid) return;
      const family = generated.entry?.family;
      const extension = family === 'upgrade' || family === 'listeners' ? 'txt' : 'sh';
      const filename = `${generated.entry?.id || 'payload'}.${extension}`;
      downloadText(filename, `${generated.command}\n`, 'text/plain;charset=utf-8');
      toast(`Downloaded ${filename}.`, { tone: 'ok' });
      break;
    }
    case 'clear-search':
      setState({ query: '' });
      persist();
      const search = document.getElementById('payload-search');
      if (search) search.value = '';
      renderList();
      break;
    case 'open-ssh':
      window.location.hash = '#/ssh';
      break;
    default:
      break;
  }
}

function onViewInput(event) {
  const input = event.target;
  if (input.matches('[data-target="host"]')) {
    state.host = input.value;
    updateFeedback();
    renderOutput();
    updateHeroSlots();
    persistSoon();
    return;
  }
  if (input.matches('[data-target="port"]')) {
    state.port = input.value;
    updateFeedback();
    renderOutput();
    updateHeroSlots();
    persistSoon();
    return;
  }
  if (input.matches('#payload-search')) {
    state.query = input.value;
    renderList();
    persistSoon();
  }
}

function onViewChange(event) {
  const input = event.target;
  if (input.matches('[data-shell]')) {
    setState({ shell: input.value });
    persist();
    renderOutput();
    updateHeroSlots();
    return;
  }
  if (input.matches('[data-encoding]')) {
    setState({ encoding: input.value });
    persist();
    renderOutput();
    updateHeroSlots();
    const help = document.getElementById('encoding-help');
    if (help) help.textContent = ENCODINGS.find((item) => item.id === state.encoding)?.hint || '';
  }
}

function attachKeyboard() {
  if (searchShortcutAttached) return () => {};
  const handler = (event) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      document.getElementById('payload-search')?.focus();
      document.getElementById('payload-search')?.select();
      return;
    }
    if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      document.getElementById('payload-search')?.focus();
      document.getElementById('payload-search')?.select();
    }
  };
  document.addEventListener('keydown', handler);
  searchShortcutAttached = true;
  return () => {
    document.removeEventListener('keydown', handler);
    searchShortcutAttached = false;
  };
}

export function renderGeneratorPage(view, query) {
  const saved = loadState();
  let base = normalizeState(saved || defaultState());
  const hasQuery = ['ip', 'port', 'payload', 'shell', 'encoding', 'family', 'os'].some((key) => query.has(key));
  if (hasQuery) base = stateFromQuery(query, base);
  state = normalizeState(base);
  if (hasQuery) {
    // A shared link should not silently inherit a filter from the local draft.
    state.query = '';
    // Keep the address bar clean after applying the shared state. The draft is
    // saved below, so a reload still restores the same target.
    history.replaceState(null, '', '#/');
  }
  view.innerHTML = renderPage();
  syncFromState();
  const removeKeyboard = attachKeyboard();
  const onClick = (event) => onViewClick(event);
  const onInput = (event) => onViewInput(event);
  const onChange = (event) => onViewChange(event);
  view.addEventListener('click', onClick);
  view.addEventListener('input', onInput);
  view.addEventListener('change', onChange);
  const cleanup = () => {
    view.removeEventListener('click', onClick);
    view.removeEventListener('input', onInput);
    view.removeEventListener('change', onChange);
    removeKeyboard();
    persist();
  };
  cleanupFns.push(cleanup);
  persist();
  return () => {
    cleanupFns = cleanupFns.filter((item) => item !== cleanup);
    cleanup();
  };
}
