#!/usr/bin/env python3
"""Static verification for the Reverse Shell Workbench repository.

Checks required files, module references, security headers, packaging,
documentation links and the public catalogue's guardrails. The Node tests cover
the generator behaviour; this script is the cheap repository-level gate.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
ERRORS: list[str] = []
CHECKS = 0

PRIVATE_MARKERS = [
    "private.invalid",
    "ssh.bergling.net",
    "192.168.7.10",
    "backup_bergling_sk",
    "micro_bergling_sk",
    "stor_bergling_sk",
]


def check(condition: bool, message: str) -> None:
    global CHECKS
    CHECKS += 1
    if not condition:
        ERRORS.append(message)


def read(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except FileNotFoundError:
        ERRORS.append(f"Missing required file: {path.relative_to(ROOT)}")
        return ""


def require(path: str) -> None:
    check((ROOT / path).is_file(), f"Missing required file: {path}")


def main() -> int:
    for path in [
        "README.md",
        "SECURITY.md",
        "LICENSE",
        "package.json",
        "Dockerfile",
        "compose.yaml",
        ".dockerignore",
        ".editorconfig",
        ".env.example",
        "start.py",
        "docs/INSTALL.md",
        "examples/README.md",
        "examples/compose.build.yaml",
        "examples/compose.ghcr.yaml",
        "public/index.html",
        "public/LICENSE.txt",
        "public/version.json",
        "public/assets/css/app.css",
        "public/assets/js/app.js",
        "public/assets/js/theme-init.js",
        "public/assets/js/ui.js",
        "public/assets/js/storage.js",
        "public/assets/js/version.js",
        "public/assets/js/generator.js",
        "public/assets/js/ssh.js",
        "public/assets/js/data/payloads.js",
        "public/assets/js/data/learn.js",
        "public/assets/js/pages/generator.js",
        "public/assets/js/pages/ssh.js",
        "public/assets/js/pages/learn.js",
        "public/assets/js/pages/about.js",
        "scripts/smoke.py",
        "scripts/check-js.mjs",
        "tests/generator.test.js",
        "tests/ssh.test.js",
        "tests/content.test.js",
        ".github/workflows/ci.yml",
        ".github/workflows/docker-publish.yml",
        ".github/workflows/gitleaks.yml",
    ]:
        require(path)

    index = read(PUBLIC / "index.html")
    readme = read(ROOT / "README.md")
    check("docs/INSTALL.md" in readme, "README must link to the installation guide")
    check("SECURITY.md" in readme, "README must link to the security policy")
    check("github.com/0dayCTF/reverse-shell-generator" in readme, "README must credit the reference generator")
    check("PayloadsAllTheThings" in readme, "README must credit PayloadsAllTheThings")
    check("RogerBergling/ssh" in readme, "README must credit the SSH Workbench")

    install_guide = read(ROOT / "docs" / "INSTALL.md")
    for heading in ("## Requirements", "## Quick install", "## Security model", "## Troubleshooting"):
        check(heading in install_guide, f"docs/INSTALL.md is missing section: {heading}")
    security_policy = read(ROOT / "SECURITY.md")
    check("security/advisories/new" in security_policy, "SECURITY.md must explain private vulnerability reporting")
    check("Threat model" in security_policy, "SECURITY.md must document the threat model")

    for document in (ROOT / "README.md", ROOT / "docs" / "INSTALL.md", ROOT / "SECURITY.md"):
        content = read(document)
        for target in re.findall(r"\[[^\]]*\]\(([^)]+)\)", content):
            if target.startswith(("http://", "https://", "mailto:", "#")):
                continue
            path = target.split("#", 1)[0]
            if not path:
                continue
            resolved = (document.parent / path).resolve()
            check(resolved.is_file(), f"{document.relative_to(ROOT)} has broken local link: {target}")

    check("/assets/css/app.css" in index, "index.html must reference the local stylesheet")
    check("/assets/js/app.js" in index, "index.html must reference the local app module")
    check("/assets/js/theme-init.js" in index, "index.html must load the pre-paint theme init")
    check("/theme.js" in index, "index.html must load the runtime theme default")
    check(not re.search(r"<script(?![^>]*\bsrc=)[^>]*>", index), "index.html must not contain inline scripts")
    check(not re.search(r"<(?:link|script)[^>]+(?:href|src)=[\"']https?://", index), "index.html must not load external CSS or JavaScript")
    check(not re.search(r"\bon(?:click|submit|input|change|load|error)\s*=", index), "index.html must not contain inline event handlers")
    for marker in ("data-build-number", "data-live-clock", "data-build-date"):
        check(marker in index, f"index.html lacks the build stamp slot: {marker}")

    version_js = read(PUBLIC / "assets/js/version.js")
    for marker in ("hourCycle: 'h23'", "data-build-number", "buildNumber", "formatBuildDate"):
        check(marker in version_js, f"version.js missing build/clock marker: {marker}")

    js_files = sorted((PUBLIC / "assets" / "js").rglob("*.js"))
    check(len(js_files) >= 12, "expected a multi-module JavaScript application")
    import_pattern = re.compile(r"(?:from\s+|import\s*\()\s*[\"'](\.[^\"']+)[\"']")
    for file in js_files:
        content = read(file)
        for target in import_pattern.findall(content):
            resolved = (file.parent / target).resolve()
            check(resolved.is_file(), f"{file.relative_to(ROOT)} imports missing module {target}")

    payloads = read(PUBLIC / "assets/js/data/payloads.js")
    check("export const PAYLOADS" in payloads, "payload catalogue is missing")
    check("export const LISTENERS" in payloads, "listener catalogue is missing")
    check("export const FAMILIES" in payloads, "family metadata is missing")
    check("export const PAYLOAD_BY_ID" in payloads, "payload lookup is missing")
    check("export const LISTENER_BY_ID" in payloads, "listener lookup is missing")
    check(payloads.count("payload({") + payloads.count("bind({") + payloads.count("msf({") + payloads.count("upgrade({") >= 60, "expected at least 60 payloads")
    check("StrictHostKeyChecking=no" not in payloads, "payload catalogue must not include an insecure host-key default")
    for marker in ("{ip}", "{port}", "{shell}"):
        check(marker in payloads, f"payload template placeholder missing: {marker}")

    generator = read(PUBLIC / "assets/js/generator.js")
    for marker in ("buildShareHash", "encodeTransport", "validateTarget", "utf16leBase64", "filterPayloads"):
        check(marker in generator, f"generator.js missing public function: {marker}")

    ssh_builder = read(PUBLIC / "assets/js/ssh.js")
    for marker in ("buildSshInvocation", "buildSshScript", "buildSshHostBlock", "validateSsh", "renderSshDiagram", "RemoteForward"):
        check(marker in ssh_builder, f"ssh.js missing public function: {marker}")
    check("StrictHostKeyChecking=no" not in ssh_builder, "ssh.js must not generate an insecure host-key default")

    learn = read(PUBLIC / "assets/js/data/learn.js")
    article_slugs = set(re.findall(r"slug:\s*'([^']+)'", learn))
    check(len(article_slugs) >= 8, "expected at least eight learning articles")
    for slug in re.findall(r"docs:\s*'([^']+)'", payloads):
        check(slug in article_slugs, f"payload links to missing learn article: {slug}")

    about = read(PUBLIC / "assets/js/pages/about.js")
    for credit in ("0dayCTF", "PayloadsAllTheThings", "InternalAllTheThings", "RogerBergling/ssh", "RogerBergling/Learning", "RogerBergling/bind-gui"):
        check(credit in about, f"about page is missing credit: {credit}")
    check("Thank you" in about, "about page must thank the sources")

    start = read(ROOT / "start.py")
    for header in [
        "Content-Security-Policy",
        "script-src 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "Referrer-Policy",
        "X-Content-Type-Options",
        "Cross-Origin-Opener-Policy",
        "Cross-Origin-Resource-Policy",
    ]:
        check(header in start, f"start.py is missing security header directive: {header}")
    check("list_directory" in start and "send_error(404" in start, "directory listing must be disabled")
    check("server_version" in start, "start.py must override the default server banner")
    check("version_string" in start, "start.py must not advertise the Python runtime")
    check("isprintable" in start, "start.py must sanitize request-log output")
    for prefix in ('"/ssh"', '"/learn"', '"/about"'):
        check(prefix in start, f"start.py route allowlist is missing {prefix}")

    dockerfile = read(ROOT / "Dockerfile")
    check(bool(re.search(r"^USER\s+(?!root\b)\S+", dockerfile, re.MULTILINE)), "Dockerfile must run as a non-root user")
    check("HEALTHCHECK" in dockerfile, "Dockerfile must define a healthcheck")
    check("public/version.json" in dockerfile, "Dockerfile must bake build metadata")
    compose = read(ROOT / "compose.yaml")
    check("ghcr.io/rogerbergling/reverse-shell:latest" in compose, "compose must use the GHCR image")
    check("read_only: true" in compose, "compose must use a read-only filesystem")
    check("no-new-privileges:true" in compose, "compose must set no-new-privileges")
    check("cap_drop:" in compose, "compose must drop Linux capabilities")
    check("${RSW_PORT:-8008}:8080" in compose, "compose must publish the documented default port")
    check("${RSW_BIND:-127.0.0.1}" in compose, "compose must default the bind to loopback")
    check("/var/run/docker.sock" not in compose, "compose must not mount the Docker socket")
    check("APP_THEME" in read(ROOT / ".env.example"), ".env.example must document APP_THEME")
    check("RSW_PORT" in read(ROOT / ".env.example"), ".env.example must document RSW_PORT")
    check("RSW_BIND" in read(ROOT / ".env.example"), ".env.example must document RSW_BIND")
    examples = read(ROOT / "examples" / "README.md")
    check(".env.example" in examples, "examples/README.md must explain the .env workflow")
    check("compose.build.yaml" in examples, "examples/README.md must cover the local build")
    check("compose.ghcr.yaml" in examples, "examples/README.md must cover the GHCR example")
    example_compose = read(ROOT / "examples" / "compose.build.yaml")
    check("read_only: true" in example_compose, "the local build example must use a read-only filesystem")
    check("no-new-privileges:true" in example_compose, "the local build example must set no-new-privileges")

    publish = read(ROOT / ".github" / "workflows" / "docker-publish.yml")
    check("ghcr.io" in publish, "publish workflow must target GHCR")
    check("linux/amd64,linux/arm64" in publish, "publish workflow must build multi-arch")
    check("packages: write" in publish, "publish workflow needs packages: write")

    try:
        version = json.loads(read(PUBLIC / "version.json"))
        for key in ("version", "imageTag", "commit", "buildDate"):
            check(key in version, f"version.json is missing key: {key}")
    except json.JSONDecodeError:
        ERRORS.append("public/version.json is not valid JSON")

    package = json.loads(read(ROOT / "package.json"))
    check(package.get("type") == "module", "package.json must be an ES module package")
    check("node --test" in package.get("scripts", {}).get("test", ""), "npm test must run node --test")
    check(package.get("name") == "reverse-shell-workbench", "package.json should identify Reverse Shell Workbench")

    text_files = [
        file for file in ROOT.rglob("*")
        if file.is_file()
        and ".git" not in file.parts
        and file.suffix in {".js", ".json", ".md", ".py", ".yml", ".yaml", ".html", ".css", ".cfg", ".toml"}
    ]
    # These files intentionally contain the marker list itself. They are not
    # published examples and must be excluded from the scan.
    marker_files = {
        Path(__file__).resolve(),
        (ROOT / "tests" / "content.test.js").resolve(),
    }
    for file in text_files:
        if file.resolve() in marker_files:
            continue
        content = read(file)
        for marker in PRIVATE_MARKERS:
            check(marker not in content, f"private data marker '{marker}' found in {file.relative_to(ROOT)}")

    if ERRORS:
        print(f"verification failed: {len(ERRORS)} issue(s) across {CHECKS} checks\n")
        for error in ERRORS:
            print(f"  - {error}")
        print()
        return 1

    print(f"verification passed: {CHECKS} checks")
    return 0


if __name__ == "__main__":
    sys.exit(main())
