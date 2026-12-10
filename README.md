# Reverse Shell Workbench

> **Live demos and hosted apps:** <https://blog.bergling.net/apps/>

**Project facts (2026-12-03):** version **1.0.0** · browser-only static SPA · zero runtime dependencies · MIT licensed.

Reverse Shell Workbench is a local-first payload generator and learning tool. It builds reverse shells, bind shells, listeners, MSFVenom commands and TTY-upgrade recipes, then gives you the context needed to review them. A separate **SSH reverse studio** builds the target-side and relay-side commands for a reverse SSH tunnel, with diagrams, server-policy checks and a Host block.

Everything runs in the browser. There is no API, database, account, upload endpoint or server-side store. The container only serves static files.

```text
choose target → choose payload → review requirements → copy / download
choose relay → choose remote forward → review policy → copy both sides
```

<img src="docs/reverse-shell.svg" alt="Reverse Shell Workbench icon" width="96" height="96">

[![blog.bergling.net](https://img.shields.io/badge/blog-blog.bergling.net-21759b?logo=wordpress&logoColor=white)](https://blog.bergling.net)

## Screenshots

The interface follows the dark operations design used by [SSH Workbench](https://github.com/RogerBergling/ssh), [Learning Lab](https://github.com/RogerBergling/Learning) and [BIND Workbench](https://github.com/RogerBergling/bind-gui). It supports dark and light themes.

| Generator | Payloads and listener |
|---|---|
| ![Generator home](docs/screenshots/home.png) | ![Payload list and generated listener](docs/screenshots/generator.png) |

| SSH reverse studio | Connection map |
|---|---|
| ![SSH reverse tunnel builder](docs/screenshots/ssh.png) | ![Reverse SSH tunnel diagram](docs/screenshots/ssh-diagram.png) |

| Learning track | About and credits |
|---|---|
| ![Learning guides](docs/screenshots/learn.png) | ![Sources and thank-you page](docs/screenshots/about.png) |

Mobile layout: ![Mobile generator](docs/screenshots/mobile.png)

Light theme: ![Light theme](docs/screenshots/light.png)

## The easy way

**You only need Docker.** No clone, Python, Node or build step. The Compose file is the only file you download.

```bash
curl -O https://raw.githubusercontent.com/RogerBergling/reverse-shell/main/compose.yaml
docker compose up -d
```

Open **<http://localhost:8008>**.

Stop it with `docker compose down`. The container is read-only, drops all Linux capabilities, sets `no-new-privileges`, binds to loopback and does **not** mount the Docker socket.

If the image pull is denied, the GHCR package may still be private: make it public once under **Packages → reverse-shell → Package settings → Change visibility → Public**, or run `docker login ghcr.io`.

Copy `.env.example` to `.env` if you want a different theme or host port. `.env` is ignored by git; see [Compose and environment examples](examples/README.md) for the build-from-source and GHCR variants.

**No Docker?** Clone the repository and run:

```bash
git clone https://github.com/RogerBergling/reverse-shell.git
cd reverse-shell
python3 start.py
```

The launcher chooses a free port in `8080–8099`, prints the URL and opens a browser. Python 3.10+ is required. Node.js 20+ is only needed for development checks.

```bash
python3 start.py --port 8008 --no-browser
python3 start.py --host 127.0.0.1
```

Opening `public/index.html` through `file://` will not work because ES modules and `/version.json` require an HTTP origin.

## Configuration

```bash
cp .env.example .env
```

| Variable | Default | Purpose |
|---|---|---|
| `APP_THEME` | `dark` | First-visit theme: `dark`, `light` or `system`. A saved toggle choice wins. |
| `RSW_BIND` | `127.0.0.1` | Host interface for the published container port. Keep loopback unless an authenticated proxy is in front. |
| `RSW_PORT` | `8008` | Host port. The container always listens on `8080`. |

More examples: [local build](examples/compose.build.yaml), [GHCR deployment](examples/compose.ghcr.yaml) and [example notes](examples/README.md).

## What it does

### 1. Payload generator

The home page is a complete command centre:

- **Target bar** — LHOST, LPORT, shell token and transport encoding, with inline validation.
- **Reverse shells** — Bash TCP/UDP, netcat variants, BusyBox, Ncat, socat, Python 2/3, Perl, Ruby, PHP, Node.js, Java, Groovy, OGNL, Lua, Awk, Go, Rust, C, OpenSSL, Telnet, Zsh, SQLite3 and PowerShell.
- **Bind shells** — netcat, BusyBox, Ncat, socat, Python, PHP, PowerShell and Windows netcat, with a matching connect command.
- **Listeners** — netcat variants, rlwrap, Ncat, UDP, socat TTY, OpenSSL TLS, Metasploit multi/handler and pwncat-cs.
- **MSFVenom** — Linux, Windows, macOS, PHP, Python, Bash, WAR and ASPX artifacts, with the matching handler payload.
- **TTY upgrades** — Python PTY, `script`, the full raw-terminal workflow and terminal-size fixes.
- **Encoding** — raw, URL, double URL, UTF-8 base64 and base64url. PowerShell `-EncodedCommand` is generated as its own payload with the correct UTF-16LE representation.
- **Favourites and recents** — stored in this browser, not on a server.
- **Share links** — copy a URL that restores the target, family and payload choice.
- **Copy both** — payload and listener with run-order comments.
- **Download** — grab the generated text for a scratch file or script.

Every payload states its requirements, notes and target OS. The listener card explains what to start and what to check before triggering the callback.

### 2. SSH reverse studio

A dedicated page at `#/ssh` goes deeper than a payload one-liner:

- **Relay and target fields** — relay host/user/port/key, remote bind and port, target host and port, victim SSH user.
- **Options** — `IdentitiesOnly`, `ExitOnForwardFailure`, keepalives, `-N`, compression, verbose logging and a reconnect loop.
- **Outputs** — target-side one-liner, relay-side connect command, `~/.ssh/config` Host block and `.sh` script.
- **Review** — blocking errors, warnings, recommendations and a policy checklist.
- **Path map** — an explanatory SVG showing the target-initiated SSH transport and the forwarding path.
- **Argument-by-argument explanation** — every generated flag has a reason.
- **Deep-dive content** — the difference between a reverse tunnel, a forced-command key and a shell over existing SSH; `GatewayPorts`, `AllowTcpForwarding`, `PermitOpen`, detection and troubleshooting.

The builder never adds `StrictHostKeyChecking=no`, never embeds private keys and keeps loopback as the default remote bind.

### 3. Learning track

Eight practical guides:

- How a reverse shell actually works.
- Choosing a payload for the target you have.
- Listeners and TTY upgrades.
- Encoding, quoting and transport.
- SSH reverse tunnels, properly.
- Troubleshooting a shell that will not cooperate.
- The quick reference.
- Responsible use and the privacy model.

## Privacy and security model

- **No uploads.** The target draft, favourites and SSH builder state live in browser `localStorage`.
- **No execution.** The app never runs a generated command. It only copies or downloads text.
- **No external assets.** No external fonts, CSS, scripts, analytics or third-party requests. The CSP is `self`-only.
- **Escaped rendering.** User-controlled strings are HTML-escaped before rendering.
- **Safe defaults.** Host-key verification is never disabled; TLS listener examples use a certificate; wildcard remote binds are flagged.
- **Hardened server.** Directory listings are disabled, paths are contained to `public/`, symlink escapes are blocked, security headers are set and logs are control-character sanitised.
- **Share links contain target fields.** The data is in the URL hash, not sent to the server, but do not post a link publicly.

Read the full [security policy](SECURITY.md) and the in-app **About & credits** page. For deployment, use localhost or an HTTPS reverse proxy with authentication.

## Important limits

- Validation is heuristic, not a live connection test or `sshd -t`.
- A template may not match your exact netcat, PowerShell, Python or OpenSSH build.
- The catalogue is not a C2, exploitation framework, AV-evasion suite or persistence tool.
- Listener commands are examples; endpoint protection and network policy may block them.
- A reverse SSH tunnel is not a shell by itself. The target still needs a reachable service, typically sshd.
- Browser storage is plaintext and scoped to the exact origin. Clearing site data removes the saved draft.
- **Use this only on systems you own or have explicit written permission to test.** The tool cannot grant authorization.

## Development

```bash
python3 scripts/verify.py
python3 -m py_compile start.py scripts/verify.py scripts/smoke.py
python3 scripts/smoke.py
node scripts/check-js.mjs
node --test
```

### Project layout

```text
start.py                              hardened Python static server
public/index.html                     app shell
public/assets/css/app.css             design system and layouts
public/assets/js/app.js               hash router and theme
public/assets/js/generator.js         payload generation, validation, share links
public/assets/js/ssh.js               reverse SSH builder, validation, diagram
public/assets/js/storage.js           browser-local persistence
public/assets/js/ui.js                icons, toast, copy/download helpers
public/assets/js/data/payloads.js     public payload, listener and family catalogue
public/assets/js/data/learn.js        learning articles
public/assets/js/pages/               generator, SSH studio, learn, about
tests/                                Node unit tests
scripts/                              verification, smoke test, syntax check
.github/workflows/                    CI, GHCR publish, secret scan
docs/INSTALL.md                       install, configure, operate
SECURITY.md                           threat model and reporting
```

## Credits and thank you

This project would be much smaller without the people who documented reverse shells and built generators:

- **[0dayCTF/reverse-shell-generator](https://github.com/0dayCTF/reverse-shell-generator)** and [revshells.com](https://www.revshells.com/) — the reference workflow for target fields, payload selection, listeners and encoding. The design and code here are original, but the shape of the problem is inspired by that project.
- **[PayloadsAllTheThings](https://github.com/swisskyrepo/PayloadsAllTheThings)** and **[InternalAllTheThings](https://github.com/swisskyrepo/InternalAllTheThings)** — the community payload catalogue and the current home of the Reverse Shell Cheatsheet. Many payload ideas and commands come from this material.
- **[RogerBergling/ssh](https://github.com/RogerBergling/ssh)** — my SSH Workbench. The reverse-tunnel model, Host block, argument explanations, safety review and diagram approach are adapted from it.
- **[RogerBergling/Learning](https://github.com/RogerBergling/Learning)** and **[RogerBergling/bind-gui](https://github.com/RogerBergling/bind-gui)** — the design language and explanation-first workbench patterns.

The in-app **About & credits** page has the fuller thank-you and links to the primary documentation.

Reverse Shell Workbench is unofficial and is not affiliated with any of the credited projects.

## License

MIT, see [LICENSE](LICENSE). Use at your own risk and only with authorization.
