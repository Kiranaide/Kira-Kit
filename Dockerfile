# syntax=docker/dockerfile:1.7

# Multi-stage BuildKit DAG: parallel dep installs, isolated registry and Vite
# builds, and four disjoint runtime layers so small edits rarely rebuild all.
# Debian (glibc) base on purpose: Rolldown and Tailwind Oxide ship faster
# prebuilt natives for glibc than for musl.
FROM oven/bun:1.4.4 AS base
WORKDIR /app
ENV BUN_INSTALL_CACHE_DIR=/root/.bun/install/cache

# ---- CLI runtime deps ----
# packages/cli/src imports runtime `dependencies` only, so --production keeps
# tsdown/vitest/@types out of the image. Separate cache id from the root
# install so both stages can run at once without lock contention.
FROM base AS cli-deps
COPY packages/cli/package.json packages/cli/bun.lock ./packages/cli/
RUN --mount=type=cache,id=kira-bun-cli,target=/root/.bun/install/cache \
    cd packages/cli && bun install --frozen-lockfile --production

# ---- Showcase site deps (Vite toolchain) ----
FROM base AS site-deps
COPY package.json bun.lock ./
RUN --mount=type=cache,id=kira-bun-root,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

# ---- Registry outputs: public/{r,schema,docs,llms.txt} + src/themes ----
# COPY order runs least to most frequently edited.
FROM cli-deps AS registry-build
COPY kira-kit.json registry.json ./
COPY packages/cli/src ./packages/cli/src
COPY src/index.css ./src/index.css
COPY src/styles ./src/styles
# Required before qualityGate(): loadItemMetaMap() parses registry.json, which
# includes src/themes/registry.json. Without it, loadItemMetaMap() catches ENOENT
# and returns an empty map, silently disabling imports-deps and lib checks.
COPY src/themes ./src/themes
COPY src/lib ./src/lib
COPY src/hooks ./src/hooks
COPY src/components/ui ./src/components/ui

ARG SKIP_CHECKS=0
RUN if [ "$SKIP_CHECKS" = "1" ]; then \
      bun packages/cli/src/index.ts build --skip-checks; \
    else \
      bun packages/cli/src/index.ts build; \
    fi \
 && touch -d @0 /app/src/themes /app/src/themes/*.json

# ---- Vite bundle ----
# No public/ here on purpose: static assets and registry JSON land in their own
# runtime layers, so editing them never re-runs Vite.
FROM site-deps AS site-build
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json tsconfig.registry-node.json ./
COPY src/assets ./src/assets
COPY src/styles ./src/styles
COPY src/index.css src/main.tsx src/router.tsx ./src/
COPY src/lib ./src/lib
COPY src/hooks ./src/hooks
COPY src/components ./src/components
COPY src/pages ./src/pages
COPY --from=registry-build /app/src/themes/ ./src/themes/
ENV NODE_ENV=production
RUN bun ./node_modules/vite/bin/vite.js build

# ---- Serve: nginx over four disjoint trees ----
FROM nginx:1-alpine AS runtime
# Container listen port; override in Coolify (or `docker run -e PORT=...`).
# The stock nginx entrypoint envsubst-renders the template into conf.d/.
ENV PORT=80
COPY --link public/ /usr/share/nginx/html/
COPY --link --from=registry-build /app/public/ /usr/share/nginx/html/
COPY --link --from=site-build /app/dist/ /usr/share/nginx/html/
COPY --link docker/nginx.conf.template /etc/nginx/templates/default.conf.template

EXPOSE 80
