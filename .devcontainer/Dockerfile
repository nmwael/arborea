FROM mcr.microsoft.com/devcontainers/typescript-node:1-22-bookworm

# Runtime/system libraries used by Chromium when running Playwright browser tests.
# Buildx-friendly: combined apt-get into single layer; no secrets baked in.
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
     ca-certificates \
     curl \
     ffmpeg \
     jq \
     libasound2 \
     libatk-bridge2.0-0 \
     libatk1.0-0 \
     libcups2 \
     libdrm2 \
     libgbm1 \
     libglib2.0-0 \
     libgtk-3-0 \
     libnspr4 \
     libnss3 \
     libx11-6 \
     libxcb1 \
     libxcomposite1 \
     libxdamage1 \
     libxext6 \
     libxfixes3 \
     libxkbcommon0 \
     libxrandr2 \
     gh \
     lynx \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g @devcontainers/cli
USER root