# syntax=docker/dockerfile:1

# The application is a static SPA. The image contains no API, database or
# write path and runs as an unprivileged user. Payloads, listeners and SSH
# plans are generated in the browser.
FROM python:3.12-alpine@sha256:e064671ca452259bab50e8e2c7bd896e39e9a343bb06ca25234adf6fe18d0fc7

ARG APP_VERSION=dev
ARG IMAGE_TAG=local
ARG GIT_SHA=local
ARG BUILD_DATE=

LABEL org.opencontainers.image.title="Reverse Shell Workbench" \
      org.opencontainers.image.description="Browser-only reverse shell, listener and SSH reverse-tunnel workbench" \
      org.opencontainers.image.version="$APP_VERSION" \
      org.opencontainers.image.revision="$GIT_SHA" \
      org.opencontainers.image.source="https://github.com/RogerBergling/reverse-shell" \
      org.opencontainers.image.licenses="MIT" \
      io.reverse-shell-workbench.build.version="$APP_VERSION" \
      io.reverse-shell-workbench.build.image-tag="$IMAGE_TAG" \
      io.reverse-shell-workbench.build.revision="$GIT_SHA" \
      io.reverse-shell-workbench.build.date="$BUILD_DATE"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app

COPY --chown=app:app start.py ./start.py
COPY --chown=app:app public ./public

# Bake build metadata into the file read by the footer and About page.
RUN APP_VERSION="$APP_VERSION" IMAGE_TAG="$IMAGE_TAG" GIT_SHA="$GIT_SHA" BUILD_DATE="$BUILD_DATE" \
    python3 -c "import json, os; data = {'version': os.environ['APP_VERSION'], 'imageTag': os.environ['IMAGE_TAG'], 'commit': os.environ['GIT_SHA'], 'buildDate': os.environ.get('BUILD_DATE') or None}; open('public/version.json', 'w', encoding='utf-8').write(json.dumps(data, indent=2) + '\n')" \
    && chown app:app public/version.json

USER 10001:10001

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["python3", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/', timeout=2).read()"]

CMD ["python3", "start.py", "--host", "0.0.0.0", "--port", "8080", "--no-browser"]
