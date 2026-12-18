#!/usr/bin/env bash
# Build the frontend and apply the production Compose stack on EC2.
# Run from the repo root after `git pull`.
#
# Previous deploys pruned images *after* `docker compose up --build`.
# If the disk is already full, unpacking the frontend image fails with
# "no space left on device". Reclaim unused images and BuildKit cache
# first. Never prune volumes — Postgres data lives there.
set -euo pipefail

# A tag identifies the backend build context even if a previous deploy pulled
# new source but did not finish. Only tag builds from a clean backend tree.
backend_changes="$(git status --porcelain --untracked-files=all --ignored=matching -- backend/)"
if [[ -n "$backend_changes" ]]; then
  echo "The backend build context has local changes. Deploy from a clean checkout." >&2
  exit 1
fi
backend_tree="$(git rev-parse HEAD:backend)"
export BACKEND_SOURCE_TAG="git-${backend_tree}"
backend_image="portfolio-backend:${BACKEND_SOURCE_TAG}"

echo "Disk before Docker cleanup:"
df -h / || true
docker system df || true

docker container prune -f || true
docker image prune -af || true
docker builder prune -af || true

echo "Disk after Docker cleanup:"
df -h / || true
docker system df || true

if docker image inspect "$backend_image" >/dev/null 2>&1; then
  echo "Reusing backend image $backend_image"
else
  echo "Building backend image $backend_image"
  docker compose build backend
fi
docker compose pull postgres redis caddy
docker compose build frontend
docker compose up -d --no-build --pull never --remove-orphans

# Caddy reads its config only at start, and `git pull` replaces the Caddyfile under the
# single-file bind mount, so the running container keeps the old routes. Recreate Caddy when
# the file differs from the running copy (a stopped or restarting Caddy counts as "differs").
# Validate first: a broken Caddyfile must stop the deploy, not take the site down.
if ! docker compose exec -T caddy cat /etc/caddy/Caddyfile 2>/dev/null | cmp -s - Caddyfile; then
  echo "Caddyfile changed or Caddy is not running: validating"
  docker run --rm -v "$PWD/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:2-alpine \
    caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
  docker compose up -d --force-recreate --no-deps caddy
fi
docker image prune -f || true
