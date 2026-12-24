#!/bin/zsh
# Reference art from the image model behind OPENAIROUTER_BASE_URL / OPENAIROUTER_API_KEY.
#   imagegen.sh gen  <out.png> <size> "<prompt>"                       text -> image
#   imagegen.sh edit <out.png> <size> "<prompt>" <in1.png> [in2 ...]   image(s) + text -> image
# size: 1536x1024 | 1024x1536 | 1024x1024.  MODEL (default gpt-image-2.5), QUALITY (default high), BG (opaque|transparent).
set -e
: ${OPENAIROUTER_BASE_URL:?set OPENAIROUTER_BASE_URL} ${OPENAIROUTER_API_KEY:?set OPENAIROUTER_API_KEY}
mode=$1 out=$2 size=$3 prompt=$4; shift 4
model=${MODEL:-gpt-image-2.5} quality=${QUALITY:-high} bg=${BG:-opaque}
tmp=$(mktemp)
if [[ $mode == gen ]]; then
  python3 -c 'import json,sys; print(json.dumps({"model":sys.argv[1],"prompt":sys.argv[2],"size":sys.argv[3],"quality":sys.argv[4],"background":sys.argv[5],"n":1}))' \
    "$model" "$prompt" "$size" "$quality" "$bg" > $tmp.json
  code=$(curl -s -m 600 -o $tmp -w '%{http_code}' "$OPENAIROUTER_BASE_URL/images/generations" \
    -H "Authorization: Bearer $OPENAIROUTER_API_KEY" -H 'Content-Type: application/json' --data-binary @$tmp.json)
else
  args=()
  for f in "$@"; do args+=(-F "image[]=@$f"); done
  code=$(curl -s -m 600 -o $tmp -w '%{http_code}' "$OPENAIROUTER_BASE_URL/images/edits" \
    -H "Authorization: Bearer $OPENAIROUTER_API_KEY" \
    --form-string "model=$model" --form-string "prompt=$prompt" --form-string "size=$size" \
    --form-string "quality=$quality" --form-string "background=$bg" "${args[@]}")
fi
python3 - "$tmp" "$out" "$code" <<'EOF'
import sys, json, base64, urllib.request
raw = open(sys.argv[1], 'rb').read()
try:
    d = json.loads(raw)
except Exception:
    sys.exit(f'HTTP {sys.argv[3]}: {raw[:400]!r}')
item = (d.get('data') or [None])[0]
if not item:
    sys.exit(f'HTTP {sys.argv[3]}: {json.dumps(d)[:600]}')
if item.get('b64_json'):
    open(sys.argv[2], 'wb').write(base64.b64decode(item['b64_json']))
else:
    urllib.request.urlretrieve(item['url'], sys.argv[2])
print('wrote', sys.argv[2])
EOF
rm -f $tmp $tmp.json
