#!/usr/bin/env bash
# Menyimpan kunci wallet BOT di VPS tanpa menampilkannya di layar.
# - Ketikan/tempelan kunci TIDAK terlihat (read -s) dan tidak masuk riwayat perintah.
# - Disimpan di ~/.config/penjaga-cuaca/rahasia.env dengan izin 600 (hanya akunmu yang bisa membaca),
#   di LUAR folder kode, jadi tidak mungkin ikut ke git.
# - Pakai kunci WALLET BOT (khusus, berisi sedikit ETH), BUKAN kunci wallet deploy atau wallet pribadimu.
set -euo pipefail
DIR="${PENJAGA_DIR_PENGATURAN:-$HOME/.config/penjaga-cuaca}"
umask 077
mkdir -p "$DIR"
chmod 700 "$DIR"

echo "Tempel kunci privat WALLET BOT, lalu Enter. Tulisan tidak akan terlihat."
echo "(Boleh dengan atau tanpa 0x di depan; kalau tanpa, 0x ditambahkan otomatis.)"
read -rs KUNCI
echo
KUNCI="${KUNCI//[[:space:]]/}" # buang spasi/Enter yang ikut tertempel
[[ "$KUNCI" =~ ^[0-9a-fA-F]{64}$ ]] && KUNCI="0x$KUNCI"
[[ "$KUNCI" =~ ^0x[0-9a-fA-F]{64}$ ]] || { unset KUNCI; echo "Bentuk kunci salah (harus 0x + 64 huruf/angka). Tidak disimpan." >&2; exit 1; }
printf 'PENJAGA_KUNCI=%s\n' "$KUNCI" > "$DIR/rahasia.env"
chmod 600 "$DIR/rahasia.env"
echo "Tersimpan di $DIR/rahasia.env (izin 600). Isinya tidak ditampilkan."
# Alamat (publik) dihitung dari kunci; kunci diberikan lewat variabel lingkungan, tidak lewat baris perintah.
cd "$(dirname "$0")"
# Node pribadi (kalau dipasang di ~/node-penjaga, lihat README) dipakai lebih dulu.
[ -x "$HOME/node-penjaga/bin/node" ] && PATH="$HOME/node-penjaga/bin:$PATH"
ALAMAT=$(PENJAGA_KUNCI="$KUNCI" node --input-type=module -e \
  "import {privateKeyToAccount} from 'viem/accounts'; console.log(privateKeyToAccount(process.env.PENJAGA_KUNCI).address)" 2>/dev/null || echo "(jalankan npm ci dulu untuk melihatnya)")
unset KUNCI
echo "Alamat wallet bot (boleh dilihat siapa saja; kirim ETH Base ke sini): $ALAMAT"
