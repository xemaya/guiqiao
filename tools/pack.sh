#!/bin/bash
# raw paintings -> trimmed webp in assets/art, with their sizes in src/art.json
cd "$(dirname "$0")/.."; mkdir -p assets/art; echo "{" > /tmp/art.$$; first=1
for f in assets/raw/*.png; do n=$(basename $f .png); [ $n = room ] && continue; w=1536; case $n in far_*|room_*) q=84;; ground_*|fore_*) q=88;; *) q=88;; esac
  crop=""; if ffprobe -v error -show_entries stream=pix_fmt -of csv=p=0 $f | grep -qE 'rgba|ya'; then
    b=$(ffmpeg -hide_banner -i $f -vf "alphaextract,format=gray,bbox=min_val=26" -frames:v 1 -f null - 2>&1 | grep -oE 'crop=[0-9:]+' | tail -1 | cut -d= -f2); crop="$b"; fi
  size=$(ffprobe -v error -show_entries stream=width,height -of csv=p=0 $f); iw=${size%,*}; ih=${size#*,}
  if [ -n "$crop" ]; then IFS=: read cw ch cx cy <<< "$crop"; else cw=$iw; ch=$ih; cx=0; cy=0; fi
  out=assets/art/$n.webp; rw=$cw; [ $rw -gt 2048 ] && rw=2048
  [ $out -nt $f ] || cwebp -quiet -q $q -alpha_q 92 -m 6 -crop $cx $cy $cw $ch -resize $rw 0 $f -o $out
  [ $first = 1 ] || echo "," >> /tmp/art.$$; first=0; printf '"%s":[%d,%d]' $n $cw $ch >> /tmp/art.$$
done; echo "}" >> /tmp/art.$$; mv /tmp/art.$$ src/art.json; du -sh assets/art; cat src/art.json
