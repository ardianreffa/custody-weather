#!/usr/bin/env bash
# Pembungkus untuk cron: memuat pengaturan + rahasia dari luar folder kode, lalu menjalankan SATU putaran bot.
# Rahasia ada di ~/.config/penjaga-cuaca/rahasia.env (dibuat oleh isi-rahasia.sh, izin 600, tidak di git).
set -euo pipefail
cd "$(dirname "$0")"
# Node pribadi (kalau dipasang di ~/node-penjaga, lihat README) dipakai lebih dulu; cron tidak membaca PATH kamu.
[ -x "$HOME/node-penjaga/bin/node" ] && PATH="$HOME/node-penjaga/bin:$PATH"
DIR_PENGATURAN="${PENJAGA_DIR_PENGATURAN:-$HOME/.config/penjaga-cuaca}"
RAHASIA="$DIR_PENGATURAN/rahasia.env"
PENGATURAN="$DIR_PENGATURAN/pengaturan.env"

[ -f "$RAHASIA" ] || { echo "Belum ada $RAHASIA. Jalankan dulu ./isi-rahasia.sh" >&2; exit 1; }
[ -n "$(find "$RAHASIA" -perm 600)" ] || { echo "Izin $RAHASIA harus 600 (hanya kamu). Jalankan: chmod 600 $RAHASIA" >&2; exit 1; }
[ -f "$PENGATURAN" ] || { echo "Belum ada $PENGATURAN. Salin dari contoh-pengaturan.txt" >&2; exit 1; }

set -a
# shellcheck disable=SC1090
. "$PENGATURAN"
# shellcheck disable=SC1090
. "$RAHASIA"
set +a

mkdir -p log
# flock: kalau putaran sebelumnya belum selesai, putaran ini tidak dijalankan (tidak ada kiriman ganda).
if command -v flock >/dev/null; then
  exec flock -n log/.kunci node penjaga.mjs
else
  exec node penjaga.mjs
fi
