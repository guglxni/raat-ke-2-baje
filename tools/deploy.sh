#!/bin/sh
# Puts the last commit of this folder on Azure App Service. Needs `az login`. See docs/HOSTING.md.
set -eu
APP="${AZURE_APP:-raat-ke-2-baje}"
GROUP="${AZURE_GROUP:-rg-raat-ke-2-baje}"
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || echo "Changes you have not committed are left out."
DIR="$(mktemp -d)"
trap 'rm -rf "$DIR"' EXIT
git archive --format=zip -o "$DIR/game.zip" HEAD web tools package.json
az webapp deploy --resource-group "$GROUP" --name "$APP" --type zip --src-path "$DIR/game.zip" --output none
echo "Commit $(git rev-parse --short HEAD) is at https://$(az webapp show -g "$GROUP" -n "$APP" --query defaultHostName -o tsv)"
