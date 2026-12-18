#!/usr/bin/env bash
# Rebuild and restart the production compose stack on the EC2 host.
# Run from the repo root after `git pull`.
#
# Previous deploys pruned images *after* `docker compose up --build`.
# If the disk is already full, unpacking the frontend image fails with
# "no space left on device". Reclaim unused images and BuildKit cache
# first. Never prune volumes — Postgres data lives there.
set -euo pipefail

echo "Disk before Docker cleanup:"
df -h / || true
docker system df || true

docker container prune -f || true
docker image prune -af || true
docker builder prune -af || true

echo "Disk after Docker cleanup:"
df -h / || true
docker system df || true

docker compose pull
docker compose up -d --build --remove-orphans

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
