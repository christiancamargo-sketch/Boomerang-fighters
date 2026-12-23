#!/bin/bash
# GORRAZO by INKCAP: para quien ya tiene Node.js instalado (nodejs.org, versión 20 o más nueva).
cd "$(dirname "$0")/.." || exit 1
if ! command -v node >/dev/null 2>&1; then
  for d in /opt/homebrew/bin /usr/local/bin "$HOME/.volta/bin"; do [ -x "$d/node" ] && PATH="$d:$PATH"; done
fi
if ! command -v node >/dev/null 2>&1; then
  echo; echo "  Falta Node.js. Usa la carpeta GORRAZO-Mac, que ya lo trae, o bájalo de https://nodejs.org"; echo
  read -r -n 1 -p "  Presiona una tecla para cerrar."; exit 1
fi
if [ ! -f dist/index.html ]; then
  echo "  Preparando el juego por primera vez…"
  [ -d node_modules ] || npm install --no-audit --no-fund
  node build.mjs
fi
node servidor/servidor.mjs "$@"
