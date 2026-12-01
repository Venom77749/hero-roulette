#!/usr/bin/env bash
# Downloads the source art/sound packs from OpenGameArt into assets_src/ (needed only to re-run tools/pack_assets.py).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p assets_src && cd assets_src
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
for f in DawnLike_5.zip RPGsounds_Kenney.zip rc_art_-_fire_smoke_animations.zip 2d-special-effects.zip; do
  [ -f "$f" ] || curl -fsSL -A "$UA" -o "$f" "https://opengameart.org/sites/default/files/$f"
  d="${f%.zip}"; mkdir -p "$d"; (cd "$d" && unzip -q -o "../$f")
done
echo "assets_src ready"
