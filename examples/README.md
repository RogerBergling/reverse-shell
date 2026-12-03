# Compose and environment examples

The root `compose.yaml` is the normal deployment: it pulls the published GHCR image, publishes only on loopback and uses the hardened runtime flags.

```bash
cp .env.example .env
docker compose up -d
open http://localhost:8008
```

## `.env`

`.env` is local and ignored by git. Start from `.env.example`:

| Variable | Default | Purpose |
|---|---|---|
| `APP_THEME` | `dark` | First-visit theme: `dark`, `light` or `system`. A saved toggle wins. |
| `RSW_BIND` | `127.0.0.1` | Host interface for the published port. Keep loopback unless an authenticated proxy is in front. |
| `RSW_PORT` | `8008` | Host port. The container always listens on `8080`. |

Do not commit `.env`. It contains no target credentials and needs none.

## Published image (`examples/compose.ghcr.yaml`)

Use this if you only downloaded the example file or want the GHCR deployment isolated from the root compose project:

```bash
docker compose -f examples/compose.ghcr.yaml up -d
```

## Build from source (`examples/compose.build.yaml`)

Use this for a local checkout, a modified version or a CI-like test:

```bash
docker compose -f examples/compose.build.yaml up -d --build
```

The build context is `..` (the repository root), so the Dockerfile and static `public/` directory are included. The local image is tagged `reverse-shell-workbench:local`; nothing is pushed.

## Changing the published port

```bash
RSW_PORT=8018 docker compose up -d
# http://localhost:8018
```

Or set it once in `.env`:

```dotenv
RSW_PORT=8018
```

## LAN access

The app has no built-in authentication or TLS. If you need shared access, keep the container on loopback and put an authenticated HTTPS reverse proxy in front of it. Do not change `RSW_BIND` to `0.0.0.0` on an untrusted network.

## GHCR pull access

If the package is private, make it public once under **Packages → reverse-shell → Package settings → Change visibility → Public**, or authenticate:

```bash
echo "$GITHUB_TOKEN" | docker login ghcr.io -u YOUR_USERNAME --password-stdin
```

The publish workflow builds `linux/amd64` and `linux/arm64` on every push to `main` and publishes `latest`, the branch tag and a `sha-` tag.
