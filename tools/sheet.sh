#!/bin/bash
# sheet.sh out.jpg a.png b.png ...   contact sheet, 4 across, alpha shown on grey
out=$1; shift; args=(); fc=""; lay=""; l=""; i=0
for f in "$@"; do args+=(-i "$f"); fc+="color=0x7a8a90:s=640x440:d=1[b$i];[$i]format=rgba,scale=640:440:force_original_aspect_ratio=decrease[t$i];[b$i][t$i]overlay=(W-w)/2:(H-h)/2:shortest=1,format=rgb24[a$i];"; lay+="[a$i]"; l+="$([ $i -gt 0 ] && echo '|')$(( (i%4)*640 ))_$(( (i/4)*440 ))"; i=$((i+1)); done
if [ $i -eq 1 ]; then ffmpeg -v error -y "${args[@]}" -filter_complex "${fc%;}" -map "[a0]" -frames:v 1 "$out"; else ffmpeg -v error -y "${args[@]}" -filter_complex "${fc}${lay}xstack=inputs=$i:layout=$l:fill=black" -frames:v 1 "$out"; fi
