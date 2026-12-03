# Install, upgrade and operate

Reverse Shell Workbench is a static single-page application with a small Python launcher. This guide covers Docker, local Python, configuration, security and troubleshooting.

## Requirements

- **Docker path:** Docker Engine 24+ with Compose v2, or Podman with a Compose-compatible frontend.
- **Local path:** Python 3.10+.
- **Development checks:** Node.js 20+ for `node --test` and `scripts/check-js.mjs`.
- **Browser:** a current Chromium, Firefox or Safari with ES modules, `dialog` and `localStorage`. The app degrades to an in-memory draft if storage is blocked.

No external runtime packages, databases, accounts or API keys are required.

## Quick install

### Docker (recommended)

```bash
curl -O https://raw.githubusercontent.com/RogerBergling/reverse-shell/main/compose.yaml
docker compose up -d
```

Open <http://localhost:8008>. The Compose file publishes the container only on loopback, uses a read-only filesystem, drops all Linux capabilities and sets `no-new-privileges`.

Stop and update:

```bash
docker compose down
docker compose pull
docker compose up -d --force-recreate
```

### Local Python

```bash
git clone https://github.com/RogerBergling/reverse-shell.git
cd reverse-shell
python3 start.py
```

Useful options:

```bash
python3 start.py --port 8008 --no-browser
python3 start.py --host 127.0.0.1
python3 start.py --help
```

The launcher picks a free port in `8080–8099` when no port is supplied. It serves only `public/` and has no write path.

### Run as a service (example)

Use your process manager's normal pattern. A minimal `systemd` unit on a trusted host:

```ini
[Unit]
Description=Reverse Shell Workbench
After=network.target

[Service]
Type=simple
User=reverse-shell
WorkingDirectory=/opt/reverse-shell
ExecStart=/usr/bin/python3 start.py --host 127.0.0.1 --port 8008 --no-browser
Restart=on-failure
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadOnlyPaths=/opt/reverse-shell

[Install]
WantedBy=multi-user.target
```

Put an authenticated HTTPS reverse proxy in front if other people need access. The app has no built-in authentication and should not be exposed directly to the internet.

## Configuration

| Variable | Values | Default | Purpose |
|---|---|---|---|
| `APP_THEME` | `dark`, `light`, `system` | `dark` | First-visit theme. A saved toggle choice overrides it. |
| `RSW_BIND` | an interface address | `127.0.0.1` | Host interface for the published Compose port. Keep loopback unless an authenticated proxy is in front. |
| `RSW_PORT` | a TCP port | `8008` | Host port. The container always listens on `8080`. |

Set them in `.env` for Compose or in the service environment:

```bash
cp .env.example .env
```

```yaml
environment:
  APP_THEME: ${APP_THEME:-dark}
```

Do not commit `.env`. Only `.env.example` belongs in the repository. See [Compose and environment examples](../examples/README.md) for build-from-source and GHCR variants.

## Security model

- **Static only.** The server serves files from `public/`; it has no upload, login, database or write endpoint.
- **Local state.** The target draft, payload selection, favourites, recent list and SSH builder state are in `localStorage`. They are not sent to the server.
- **No execution.** The page only copies or downloads generated text. It does not connect to a target, scan, exploit or persist anything.
- **No third-party requests.** The CSP restricts scripts, styles, images, fonts and connections to the same origin. `/version.json` is local.
- **Escaped output.** User-controlled values are escaped before becoming HTML.
- **Safe defaults.** Host-key verification is not disabled. Remote binds default to loopback. Wildcards and privileged ports are flagged.
- **Hardened server.** Directory listings are disabled, paths are contained to `public/`, symlink escapes are blocked, security headers are set and request logs strip control characters.
- **Authorization is not a technical control.** The app cannot verify that you are allowed to test a system. Do not use it without permission.

Read [SECURITY.md](../SECURITY.md) and the in-app **About & credits** page for the full threat model.

## Updating

1. Read the release notes and the diff.
2. Pull the new image or repository.
3. Rebuild and recreate the container.
4. Hard-refresh the browser if an old service worker or cache is suspected. This app does not register a service worker, but proxies may cache assets.
5. Re-run the verification commands if you modified the repository.

```bash
python3 scripts/verify.py
python3 scripts/smoke.py
node scripts/check-js.mjs
node --test
```

## Troubleshooting

### `404` on `/ssh`, `/learn` or `/about`

Those are hash-router entry points. The launcher is allowed to serve the app shell for them. If you use a different static server, configure a rewrite to `index.html` for `/ssh`, `/learn/*` and `/about`. Do not add a catch-all rewrite for missing assets.

### The page loads but assets are stale

The launcher sends `Cache-Control: no-store`. A reverse proxy may override it. Check the proxy and hard-refresh. `version.json` shows the build metadata baked into the image.

### Clipboard copy fails

Clipboard access requires a secure context or a user gesture. `http://localhost` is treated as secure by browsers; a plain HTTP LAN address may not be. The app falls back to `document.execCommand('copy')`, but some hardened browsers block both. Select the text manually.

### Local storage is unavailable

Private windows, storage partitioning and enterprise policies can block `localStorage`. The app keeps the draft in memory for the current tab and shows a warning. Clearing site data deletes the saved draft.

### Docker image pull is denied

The GHCR package may be private. Make it public under **Packages → reverse-shell → Package settings → Change visibility → Public**, or run `docker login ghcr.io` with a token that can read packages.

### Port 8008 is in use

Change the host side of the Compose mapping, for example `127.0.0.1:8018:8080`, or pass a different `--port` to `start.py`. SSH Workbench uses 8006, Learning Lab 8003 and BIND Workbench 8005; 8008 keeps this workbench separate.

### A generated payload does not connect

That is usually not a page bug. Check, in order:

1. The listener is running and bound to an address the target can reach.
2. The target can resolve and reach LHOST:LPORT (VPN address, firewall, security group, proxy).
3. The interpreter or binary in the template exists on the target.
4. The quoting survives the injection point.
5. The target's endpoint protection or network policy is not blocking the process or connection.

See the in-app **Learn → Troubleshooting** guide.

### A reverse SSH tunnel stays up but the connect-back fails

The tunnel only forwards a port. Confirm the target-side service (usually sshd) is listening on the forwarded host/port, and confirm the relay's `AllowTcpForwarding`, `PermitOpen` and `GatewayPorts` policy. A loopback remote bind means you must connect from the relay itself.

## License

MIT. See [LICENSE](../LICENSE).
