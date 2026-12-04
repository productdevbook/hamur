#!/usr/bin/env bash
# Only Arial, kept in the cache volume: ttf-mscorefonts-installer fetches 30 files from SourceForge mirrors that drop connections.
set -euo pipefail

sha256=85297a4d146e9c87ac6f74822734bdee5f4b2a722d7eaa584b7f2cbf76f478f6
dir="$HOME/.local/share/fonts/arial"
if [ ! -f "$dir/arial.ttf" ]; then
  sudo apt-get update -qq
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq cabextract
  mkdir -p "$dir"
  for _ in 1 2 3 4 5; do
    curl -fsSL --retry 3 --retry-all-errors -o "$RUNNER_TEMP/arial32.exe" https://downloads.sourceforge.net/corefonts/arial32.exe && break
    sleep 10
  done
  echo "$sha256  $RUNNER_TEMP/arial32.exe" | sha256sum --check
  cabextract -q -L -F '*.ttf' -d "$dir" "$RUNNER_TEMP/arial32.exe"
fi
fc-cache -f "$dir"
fc-list | grep -i arial
