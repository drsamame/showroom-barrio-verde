#!/usr/bin/env bash
# Genera la versión estática en ./out para GitHub Pages: sin API ni panel (necesitan servidor).
# Trabaja sobre una copia temporal, así que el proyecto normal no se toca. Uso: scripts/build-estatico.sh [/prefijo]
set -euo pipefail
cd "$(dirname "$0")/.."
RAIZ=$PWD
PREFIJO=${1:-}
COPIA=$RAIZ/.estatico-tmp # dentro del proyecto: así resuelve node_modules de la carpeta de arriba
rm -rf "$COPIA" && mkdir -p "$COPIA"
trap 'rm -rf "$COPIA"' EXIT
rsync -a --exclude node_modules --exclude .next --exclude out --exclude .estatico-tmp --exclude package-lock.json --exclude app/api --exclude app/admin --exclude 'data/*.jsonl' --exclude .env.local ./ "$COPIA/"
(cd "$COPIA" && NEXT_PUBLIC_ESTATICO=1 NEXT_PUBLIC_BASE="$PREFIJO" npx next build)
rm -rf "$RAIZ/out"
cp -R "$COPIA/out" "$RAIZ/out"
touch "$RAIZ/out/.nojekyll"
rm -rf "$COPIA"
echo "Listo: $RAIZ/out (prefijo: '${PREFIJO}')"
