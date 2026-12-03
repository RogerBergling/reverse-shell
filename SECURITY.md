# Security policy

Reverse Shell Workbench is a local-first generator for reverse shells, listeners, TTY upgrades and SSH reverse tunnels. This document describes the security model, the threat model and how to report a vulnerability.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Use GitHub's private vulnerability reporting:

**<https://github.com/RogerBergling/reverse-shell/security/advisories/new>**

Include the version or commit, the browser and OS, the exact reproduction, and the impact. Do not include live credentials, private keys or third-party target data. If you must demonstrate a payload, use documentation addresses such as `192.0.2.0/24` or `10.10.14.5` in a lab.

This is an unofficial project. There is no bounty program and no guaranteed response time, but reports are read and triaged.

## Scope

In scope:

- The static SPA and its Python launcher.
- HTML injection/XSS through user-controlled target fields, share links or rendered output.
- Path traversal, symlink escape, directory listing or header issues in `start.py`.
- Incorrect command generation that could cause a user to run something materially different from what the UI describes.
- Unsafe defaults in generated SSH or payload commands.
- Dependency or packaging problems in the Docker image and workflows.

Out of scope:

- A generated payload failing against a particular target OS, netcat build or EDR product.
- The fact that the tool can generate powerful commands. It is intended for authorized testing.
- Missing authentication on a deployment that the operator exposed to the internet without a proxy.
- Social engineering, phishing or claims that require unauthorized access to a third-party system.
- Denial of service through enormous local files or browser storage exhaustion.

## Threat model

### What the app protects

- **Browser data.** Target drafts, favourites and SSH plans are kept in `localStorage`. They are not uploaded. The server has no write path.
- **Generated text.** The page does not execute generated commands. It copies or downloads text.
- **Static serving.** The Python launcher contains requests to `public/`, blocks directory listings and symlink escapes, sets a restrictive CSP and security headers, and sanitises log output.
- **Supply chain.** No runtime JavaScript dependencies, no external fonts or CDNs, no analytics, no third-party requests. Container images are built from the repository and published to GHCR with provenance and an SBOM.
- **Safe defaults.** Generated SSH commands do not set `StrictHostKeyChecking=no`; remote binds default to `127.0.0.1`; wildcard binds and privileged ports are flagged; TLS examples require a certificate.

### What the app does not protect

- **Authorization.** The app cannot verify that you may test a system. That is an operator responsibility.
- **The target.** Nothing here scans, exploits, delivers, persists or evades EDR. The operator runs the generated text.
- **Secrets on your machine.** A shell history, terminal scrollback, screen recording or browser extension can capture what you copy.
- **Share links.** The URL hash can contain the target IP, port and payload choice. It is not sent to the server, but it is visible to anyone with the link.
- **Compromised browser or host.** A malicious extension can read `localStorage` and the clipboard.
- **Deployment mistakes.** The app has no built-in authentication or TLS. Exposing it directly to the internet is not supported.
- **Generated command correctness.** Validation is heuristic. Test in your own lab and compare with your OpenSSH, netcat, PowerShell and Python versions.

## Data handling

| Data | Where it lives | Leaves the browser? |
|---|---|---|
| LHOST / LPORT / shell / encoding | `localStorage` and the URL hash for share links | No |
| Favourites and recent payloads | `localStorage` | No |
| SSH relay/target plan | `localStorage` and the URL hash for share links | No |
| Theme preference | `localStorage` | No |
| Generated payload/listener text | Clipboard or a downloaded file you choose | Only where you paste or run it |

Clearing site data removes the saved draft. A private window usually keeps it only for the tab session.

## Generated commands

The catalogue is deliberately readable and includes commands that are powerful. Treat every generated command as code you must review:

- Confirm the target and the listener are within scope.
- Confirm the port, bind address and protocol.
- Confirm the interpreter or binary exists on the target.
- Confirm the command does not contain an option you did not intend.
- Remove the tunnel, listener, FIFO, uploaded file or key when the authorized work is complete.

The app does not provide evasion, packing, persistence or a C2 channel. If a payload is blocked by a security control, do not assume bypassing that control is authorized.

## Hardening a deployment

- Bind to `127.0.0.1` unless you have a specific reason not to.
- Put an authenticated HTTPS reverse proxy in front of any shared deployment.
- Keep the container read-only, drop capabilities and set `no-new-privileges` (the supplied Compose file does this).
- Do not mount the Docker socket.
- Keep the image and the Python runtime updated.
- Review `version.json` after deploying to confirm the expected build.
- Run the verification and smoke tests before publishing a modified repository.

## Credits and upstream security

Payload templates are inspired by public catalogues. Security issues in those projects should be reported to their maintainers, not here. The About page lists the upstream links.
