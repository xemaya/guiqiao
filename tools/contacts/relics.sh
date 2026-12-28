#!/bin/bash
# Pack the hand-painted RGBA sheets without eating into neighboring
# cells at the lower mip levels. The game only needs the shipped WebPs.
set -euo pipefail
src=${1:-assets/raw/relics}
dest=${2:-assets/art/close}
mkdir -p "$dest"
for plate in 问名 破阵; do
  [ "$(magick identify -format '%wx%h' "$src/$plate.png")" = 1536x1024 ]
  magick "$src/$plate.png" -crop 512x512 +repage -resize 304x304 \
    -background none -gravity center -extent 320x320 +append -crop 960x320 +repage -append miff:-
done | magick miff:- \( "$src/锋痕.png" -resize 960x640! \) -append -quality 94 "$dest/relics.webp"
magick "$src/梁城.png" -resize '1856x960>' -quality 93 "$dest/liang.webp"
