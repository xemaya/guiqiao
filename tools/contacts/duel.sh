#!/bin/bash
# bash tools/contacts/duel.sh <folder containing 计血.png and 守心.png>
# Only needed to re-pack the paintings. Release builds use the WebPs as-is.
set -euo pipefail
plates=${1:-assets/raw/duel}
target=${2:-assets/art/close}
[ "$(magick identify -format %wx%h "$plates/计血.png")" = 1536x1024 ]
[ "$(magick identify -format %wx%h "$plates/守心.png")" = 1254x1254 ]
mkdir -p "$target"

# Pack transparent source painting as three equal rows and four equal glyphs.
s="$plates/计血.png"
magick "$s" -write mpr:plate +delete \
  \( mpr:plate -crop 1536x192+0+48 +repage -resize '1536x128!' \) \
  \( mpr:plate -crop 1536x192+0+311 +repage -resize '1536x128!' \) \
  \( mpr:plate -crop 1536x100+0+572 +repage -resize '1536x128!' \) \
  -append -quality 93 -define webp:alpha-quality=95 "$target/duel.webp"
magick "$s" -write mpr:plate +delete \
  \( mpr:plate -crop 272x272+38+726 +repage \) \
  \( mpr:plate -crop 272x272+323+726 +repage \) \
  \( mpr:plate -crop 299x299+598+714 +repage \) \
  \( mpr:plate -crop 272x272+888+726 +repage \) \
  -resize 96x96 +append -quality 95 "$target/seals.webp"

# Boss emblems, in the order used by src/duel-meter.js.
# Pass the four packed rows directly to the final encoder.
for y in 166 473 783 1089; do
  magick "$plates/守心.png" -write mpr:plate +delete \
    \( mpr:plate -crop 304x304+15+$((y-152)) +repage \) \
    \( mpr:plate -crop 304x304+320+$((y-152)) +repage \) \
    \( mpr:plate -crop 304x304+627+$((y-152)) +repage \) \
    \( mpr:plate -crop 304x304+933+$((y-152)) +repage \) \
    -resize 96x96 +append miff:-
done | magick miff:- -append -quality 95 "$target/wards_ui.webp"
