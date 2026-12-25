#!/bin/sh
# Puts the last commit of this folder on Azure App Service. Needs `az login`. See docs/HOSTING.md.
set -eu
APP="${AZURE_APP:-raat-ke-2-baje}"
GROUP="${AZURE_GROUP:-rg-raat-ke-2-baje}"
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || echo "Changes you have not committed are left out."
DIR="$(mktemp -d)"
trap 'rm -rf "$DIR"' EXIT
mkdir "$DIR/game"
git archive HEAD web tools package.json package-lock.json | tar -x -C "$DIR/game"
# What sign-in needs, without the test tools.
(cd "$DIR/game" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error)
[ -d "$DIR/game/node_modules/better-auth" ]
(cd "$DIR/game" && zip -qr ../game.zip .)
az webapp deploy --resource-group "$GROUP" --name "$APP" --type zip --src-path "$DIR/game.zip" --output none
echo "Commit $(git rev-parse --short HEAD) is at https://$(az webapp show -g "$GROUP" -n "$APP" --query defaultHostName -o tsv)"
