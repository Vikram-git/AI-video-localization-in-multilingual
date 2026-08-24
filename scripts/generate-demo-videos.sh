#!/usr/bin/env bash
# Generate three ~1-minute spoken English MP4s for the Localize upload page.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/apps/web/public/demo"
FONT="/System/Library/Fonts/Supplemental/Arial.ttf"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

mkdir -p "$OUT"

# ~165 words at ~165 wpm ≈ 60 seconds of speech.
cat > "$TMP/01-product-intro.txt" <<'EOF'
Hello and welcome. This is a one minute sample video for Voice Versa, our video localization product. You can upload this clip on the website and translate it into another language. The speaker is talking in clear English with no background music, so speech recognition should work well. Voice Versa transcribes the audio, translates the words, and builds a new dubbed soundtrack. You can also burn subtitles into the picture. Imagine a product walkthrough recorded once in English. With one upload, you can reach viewers in Tamil, Spanish, Hindi, Japanese, French, and more. Choose a target language, keep or replace the original audio, and start the job. When processing finishes, you will get a localized MP4, a transcript, and subtitle files. Try this sample first, then upload your own content. After the job completes, open the script editor if a phrase needs a better translation. Thank you for watching this product introduction. We hope it helps you test the pipeline quickly.
EOF

cat > "$TMP/02-travel-tokyo.txt" <<'EOF'
Last spring I spent a week in Tokyo, and I still think about the first morning. I left the hotel before sunrise and walked toward the fish market. The streets were quiet, then slowly filled with bicycles, bakery lights, and the smell of coffee. At a small stall, a cook handed me grilled fish and rice, and we talked with smiles more than words. Later I rode the train across the city, watching neighborhoods change from wooden houses to glass towers. In the afternoon I visited a garden where koi moved under maple trees, and I sat still for a long time. Travel is not only famous temples. It is also the kindness of strangers, the taste of something new, and the feeling that a city can become a teacher. If you ever go, walk without rushing, listen to the station announcements, and let one unplanned street surprise you. Buy a pastry, take a photograph, and write a few notes at night. That is how a trip becomes a story you keep.
EOF

cat > "$TMP/03-science-heart.txt" <<'EOF'
Today we will learn how the human heart moves blood through the body. The heart is a muscle about the size of a fist, and it beats around one hundred thousand times each day. It has four chambers. The right side receives blood that has already delivered oxygen, and it sends that blood to the lungs. The left side receives oxygen rich blood from the lungs and pumps it out to the rest of the body. Valves open and close so blood flows in only one direction. Exercise, sleep, and a balanced diet help this system stay strong. When you climb stairs, your heart rate rises so muscles get more oxygen. When you rest, it slows again. Scientists study the heart because even a small change in rhythm can affect energy and health. Remember this simple idea: the heart is a pump, the vessels are roads, and oxygen is the cargo that keeps every cell alive. Review this once, then explain it in your own words. Thank you for watching this short science lesson.
EOF

render() {
  local id="$1" voice="$2" rate="$3" color="$4" title="$5" subtitle="$6"
  local script="$TMP/${id}.txt"
  local aiff="$TMP/${id}.aiff"
  local wav="$TMP/${id}.wav"
  local title_file="$TMP/${id}-title.txt"
  local sub_file="$TMP/${id}-sub.txt"
  local out="$OUT/${id}.mp4"

  printf '%s\n' "$title" > "$title_file"
  printf '%s\n' "$subtitle" > "$sub_file"

  say -v "$voice" -r "$rate" -f "$script" -o "$aiff"
  ffmpeg -y -hide_banner -loglevel error -i "$aiff" -ac 1 -ar 44100 "$wav"

  local dur
  dur="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$wav")"

  ffmpeg -y -hide_banner -loglevel error \
    -f lavfi -i "color=c=${color}:s=1280x720:d=${dur}:r=24" \
    -i "$wav" \
    -filter_complex "[0:v]drawtext=fontfile=${FONT}:textfile=${title_file}:fontsize=48:fontcolor=white:x=(w-text_w)/2:y=h/2-70,drawtext=fontfile=${FONT}:textfile=${sub_file}:fontsize=22:fontcolor=0xcbd5e1:x=(w-text_w)/2:y=h/2+8,drawtext=fontfile=${FONT}:text='VOICE VERSA DEMO':fontsize=14:fontcolor=0x94a3b8:x=(w-text_w)/2:y=80" \
    -c:v libx264 -pix_fmt yuv420p -preset medium -crf 26 \
    -c:a aac -b:a 96k -ac 1 -ar 44100 \
    -shortest -movflags +faststart \
    "$out"

  ffprobe -v error -show_entries format=duration,size -of default=nw=1 "$out"
  echo "wrote $out"
}

render "01-product-intro" "Samantha" 150 "0x042f2e" "Product intro" "English sample · about 1 minute · Voice Versa"
render "02-travel-tokyo" "Daniel" 150 "0x1e3a5f" "A morning in Tokyo" "English sample · about 1 minute · Voice Versa"
render "03-science-heart" "Karen" 150 "0x3b0764" "How the heart works" "English sample · about 1 minute · Voice Versa"

ls -lh "$OUT"
