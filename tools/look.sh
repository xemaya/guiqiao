#!/bin/bash
# look.sh out.jpg cols w a b c ...   tile saved shots (names in .shots/), optional CROP=w:h:x:y
out=$1; cols=$2; w=$3; shift 3; args=(); fc=""; lay=""; l=""; i=0; n=$#; c=${CROP:+crop=$CROP,}
for f in "$@"; do args+=(-i .shots/$f.jpg); fc+="[$i]${c}scale=$w:-2[a$i];"; lay+="[a$i]"; i=$((i+1)); done
rows=$(( (n+cols-1)/cols )); ffmpeg -v error -y "${args[@]}" -filter_complex "${fc}${lay}concat=n=$n:v=1:a=0,tile=${cols}x${rows}:padding=4" -frames:v 1 $out 2>/dev/null || ffmpeg -v error -y "${args[@]}" -filter_complex "${fc}${lay}concat=n=$n:v=1:a=0[z];[z]tile=${cols}x${rows}:padding=4" -frames:v 1 $out
