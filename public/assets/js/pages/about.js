import { icon } from '../ui.js';

const CREDITS = [
  {
    name: '0dayCTF / reverse-shell-generator',
    url: 'https://github.com/0dayCTF/reverse-shell-generator',
    site: 'revshells.com',
    tag: 'Workflow reference',
    icon: 'terminal',
    text: 'The generator that made this workflow familiar: target fields, payload list, listener, encoding and copy-first ergonomics. This project does not copy its design or code; it thanks it for the shape of the problem.',
  },
  {
    name: 'PayloadsAllTheThings',
    url: 'https://github.com/swisskyrepo/PayloadsAllTheThings',
    site: 'swisskyrepo',
    tag: 'Payload knowledge',
    icon: 'layers',
    text: 'The community catalogue behind many of the ideas and templates here. The reverse shell cheatsheet now lives in InternalAllTheThings; both are linked below.',
  },
  {
    name: 'InternalAllTheThings',
    url: 'https://github.com/swisskyrepo/InternalAllTheThings',
    site: 'Reverse shell cheatsheet',
    tag: 'Payload knowledge',
    icon: 'book',
    text: 'The current home of the Reverse Shell Cheatsheet, including the Bash, netcat, socat, PowerShell, OpenSSL and TTY-upgrade material that informed the catalogue.',
  },
  {
    name: 'RogerBergling / ssh',
    url: 'https://github.com/RogerBergling/ssh',
    site: 'SSH Workbench',
    tag: 'My own project',
    icon: 'route',
    text: 'The SSH reverse-tunnel builder, Host-block format, argument explanations, safety review and diagram approach are adapted from my own SSH Workbench. That project goes deeper into ssh_config, jumps and TLS transports.',
  },
  {
    name: 'RogerBergling / Learning',
    url: 'https://github.com/RogerBergling/Learning',
    site: 'Learning Lab',
    tag: 'Design language',
    icon: 'book',
    text: 'The card-based learning layout, article blocks, progress-free reading style and the idea that a tool should teach beside the thing it does.',
  },
  {
    name: 'RogerBergling / bind-gui',
    url: 'https://github.com/RogerBergling/bind-gui',
    site: 'BIND Workbench',
    tag: 'Design language',
    icon: 'sliders',
    text: 'The structured-control, explanation-first workbench pattern: generated output beside the form, with every option given a reason.',
  },
];

const FURTHER = [
  ['OpenSSH manual', 'https://man.openbsd.org/ssh', 'The authoritative source for -R, ssh_config, RemoteForward, ProxyJump and server policy.'],
  ['ssh_config', 'https://man.openbsd.org/ssh_config', 'RemoteForward, ExitOnForwardFailure, ServerAliveInterval and the rest of the connection options.'],
  ['Ncat', 'https://nmap.org/ncat/', 'Ncat flags, TLS options and listener behaviour.'],
  ['Socat', 'https://www.dest-unreach.org/socat/doc/socat.html', 'The address and pty options used by the socat payloads and listeners.'],
  ['PowerShell docs', 'https://learn.microsoft.com/powershell/', 'PowerShell syntax, EncodedCommand and logging.'],
  ['MITRE ATT&CK', 'https://attack.mitre.org/techniques/T1059/', 'Command and scripting interpreter techniques, useful for defensive mapping.'],
];

export function renderAboutPage(view) {
  view.innerHTML = `<header class="page-head credits-hero">
    <div class="page-head-copy">
      <span class="eyebrow">About · sources · thank you</span>
      <h1>Good work is always <em>standing on more good work</em>.</h1>
      <p class="page-lede">This workbench exists because other people documented reverse shells, built generators and published their notes. Here is exactly what inspired it, what was adapted, and how the local-only privacy model works.</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#/">${icon('terminal')}Open the generator</a>
        <a class="btn btn-ghost" href="#/learn">${icon('book')}Read the guides</a>
        <a class="btn btn-ghost" href="https://github.com/RogerBergling/reverse-shell" target="_blank" rel="noopener noreferrer">${icon('github')}Source repository</a>
      </div>
    </div>
    <aside class="credits-hero-note">
      <span class="pill ok">${icon('check', 13)}Thank you</span>
      <p>To 0dayCTF, swisskyrepo and everyone who maintains the payload catalogues: this would be a much worse page without your work.</p>
    </aside>
  </header>

  <div class="section-head"><div><span class="eyebrow">The sources</span><h2>Thank you to these projects</h2><p>Links point to the original authors. This workbench is unofficial and is not affiliated with any of them.</p></div></div>
  <div class="credits-grid">
    ${CREDITS.map((credit) => `<article class="credit-card">
      <div class="credit-card-head">
        <span class="feature-icon">${icon(credit.icon)}</span>
        <span class="pill ${credit.tag === 'My own project' ? 'violet' : credit.tag === 'Design language' ? 'accent' : 'ok'}">${credit.tag}</span>
      </div>
      <h3>${credit.name}</h3>
      <p>${credit.text}</p>
      <div class="credit-links">
        <a href="${credit.url}" target="_blank" rel="noopener noreferrer">${icon('github', 14)}GitHub ${icon('external', 12)}</a>
        <span>${credit.site}</span>
      </div>
    </article>`).join('')}
  </div>

  <div class="section-head"><div><span class="eyebrow">Attribution details</span><h2>What came from where</h2></div></div>
  <div class="attribution-grid">
    <section class="panel-card">
      <h2>From the generator and the cheat sheet</h2>
      <ul class="security-list">
        <li><strong>Workflow ideas:</strong> target IP/port, OS filter, payload list, listener, encoding and raw output.</li>
        <li><strong>Payload families:</strong> Bash, netcat, socat, Python, Perl, Ruby, PHP, PowerShell, OpenSSL, Java, Lua, Go and TTY upgrades.</li>
        <li><strong>Listener patterns:</strong> netcat variants, rlwrap, socat, OpenSSL and Metasploit multi/handler.</li>
        <li><strong>Wording and safety prompts:</strong> reviewed and rewritten for this project; no private data or third-party branding is copied.</li>
      </ul>
    </section>
    <section class="panel-card">
      <h2>From my own SSH Workbench</h2>
      <ul class="security-list">
        <li><strong>Reverse-tunnel model:</strong> target-initiated SSH, relay-side remote forward and a separate connect-back command.</li>
        <li><strong>Output discipline:</strong> argv arrays, POSIX single-quote rendering, Host blocks and an argument-by-argument explanation.</li>
        <li><strong>Safety defaults:</strong> no <code>StrictHostKeyChecking=no</code>, loopback-forward guidance and explicit policy warnings.</li>
        <li><strong>Visual language:</strong> the dark operations theme, cards, pills, code blocks and review findings adapted from the workbench family, with the Learning Lab card layouts for the guides.</li>
      </ul>
    </section>
  </div>

  <div class="section-head"><div><span class="eyebrow">Privacy &amp; security</span><h2>A tool that stays in the browser</h2><p>The same model as the rest of this workbench family: static files, local state, no backend.</p></div></div>
  <div class="security-grid">
    <div class="security-item">${icon('shield')}<div><strong>No uploads or accounts</strong><span>There is no API, database, telemetry or third-party request. The target draft and favourites live in this browser's localStorage.</span></div></div>
    <div class="security-item">${icon('lock')}<div><strong>No execution</strong><span>The page never runs a generated command. It only copies or downloads text that you review and run elsewhere.</span></div></div>
    <div class="security-item">${icon('code')}<div><strong>Escaped rendering</strong><span>User-controlled strings are escaped before becoming HTML. The CSP forbids inline scripts and external assets.</span></div></div>
    <div class="security-item">${icon('network')}<div><strong>Static launcher</strong><span>The Python server only serves <code>public/</code>, binds to loopback by default, disables directory listings and returns security headers.</span></div></div>
    <div class="security-item">${icon('share')}<div><strong>Share links can contain targets</strong><span>A share link carries the IP, port and payload choice in the URL hash. The hash is not sent to the server, but do not post it publicly.</span></div></div>
    <div class="security-item">${icon('warning')}<div><strong>Heuristic validation</strong><span>The checks catch malformed addresses and dangerous defaults. They cannot test the target's actual binaries, egress or policy.</span></div></div>
  </div>

  <div class="attribution-grid">
    <section class="panel-card">
      <h2>What this is not</h2>
      <ul class="security-list">
        <li>A C2, exploitation framework, scanner or persistence tool.</li>
        <li>A guarantee that a payload works on a particular netcat, PowerShell or Python build.</li>
        <li>An AV-evasion or EDR-bypass suite. The catalogue is deliberately readable.</li>
        <li>A substitute for authorization, scope, logging or cleanup.</li>
      </ul>
      <div class="callout warn">${icon('warning')}<p><strong>Use only on systems you own or have explicit written permission to test.</strong> The tool cannot grant permission. If you are unsure, stop and ask the system owner.</p></div>
    </section>
    <section class="panel-card">
      <h2>Build and verify</h2>
      <p class="muted">The project is a zero-runtime-dependency static SPA with a Python launcher and Node tests. The container serves static files only.</p>
      <div class="code-block"><div class="code-block-head"><span>Local checks</span></div><pre><code>python3 start.py
python3 scripts/verify.py
python3 scripts/smoke.py
node scripts/check-js.mjs
node --test</code></pre></div>
      <p class="muted">Version <span data-app-version>dev</span> · build <span data-build-number>local</span> · MIT licensed. See <a href="https://github.com/RogerBergling/reverse-shell" target="_blank" rel="noopener noreferrer">the repository</a> for install and security documentation.</p>
    </section>
  </div>

  <div class="section-head"><div><span class="eyebrow">Further reading</span><h2>Primary documentation beats folklore</h2></div></div>
  <div class="further-grid">
    ${FURTHER.map(([name, url, text]) => `<a class="further-card" href="${url}" target="_blank" rel="noopener noreferrer"><span class="feature-icon">${icon('external')}</span><strong>${name}</strong><span>${text}</span></a>`).join('')}
  </div>

  <div class="thanks-footer">
    <span class="feature-icon">${icon('shield')}</span>
    <div><h2>Thank you, again.</h2><p>To the maintainers of the payload catalogues and to everyone who writes down the path instead of only the answer: this page is better because you shared your work.</p></div>
    <a class="btn btn-primary btn-sm" href="#/">${icon('terminal')}Build something, carefully</a>
  </div>`;
  document.title = 'About & credits · Reverse Shell Workbench';
}
