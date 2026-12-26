#!/bin/sh
# Makes an upright film (9:16) ready for its page (src/pages/updates/[slug].astro).
#
#   sh scripts/encode-post-film.sh SOURCE.mp4 SLUG STILL_SECONDS
#
# Needs ffmpeg. Writes public/films/SLUG/:
# - film.mp4: the whole film, H.264, 720 × 1280, ready to start at once;
# - film.m3u8, start.mp4 and NN.m4s: the same film in pieces of four seconds,
#   which is what lets people jump ahead (the site's host only sends whole
#   files);
# - still.webp: the frame STILL_SECONDS into the film, shown before it plays.
# Cloudflare refuses a file over 25 MB, so this stops if film.mp4 is larger.
set -eu

source=$1
slug=$2
still=$3
out="$(dirname "$0")/../public/films/$slug"
tmp="$out.tmp"

rm -rf "$tmp"
mkdir -p "$tmp"
# hqdn3d takes out the camera's grain on the plain wall, which costs more
# than the people do. A key frame every four seconds starts each piece.
ffmpeg -v error -y -i "$source" \
  -vf "hqdn3d=1.5:1.5:5:5,scale=720:1280:flags=lanczos" \
  -c:v libx264 -profile:v high -level 3.1 -preset slower -crf 30 \
  -pix_fmt yuv420p -force_key_frames "expr:gte(t,n_forced*4)" \
  -c:a aac -b:a 96k -ar 48000 -map_metadata -1 -movflags +faststart \
  "$tmp/film.mp4"
if [ "$(wc -c <"$tmp/film.mp4")" -gt 25000000 ]; then
  echo "film.mp4 is over 25 MB: raise -crf" >&2
  exit 1
fi
ffmpeg -v error -y -i "$tmp/film.mp4" -c copy -f hls -hls_time 4 \
  -hls_playlist_type vod -hls_segment_type fmp4 \
  -hls_fmp4_init_filename start.mp4 \
  -hls_segment_filename "$tmp/%02d.m4s" "$tmp/film.m3u8"
ffmpeg -v error -y -ss "$still" -i "$source" -frames:v 1 \
  -vf "scale=720:1280:flags=lanczos" -c:v libwebp -quality 82 \
  "$tmp/still.webp"
rm -rf "$out"
mv "$tmp" "$out"
ls -l "$out"
