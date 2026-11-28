#!/usr/bin/env bash
# VERIFIKASI KODE IndeksCuaca + PintuCuaca di Basescan (sesudah pasang di mainnet).
#
# Ibarat menempel salinan resep di etalase: Basescan mencocokkan kode sumber kita dengan kontrak yang
# terpasang, lalu menampilkan tanda centang "Verified" dan kode sumbernya untuk semua orang.
#
# - Kunci API dibaca `forge` langsung dari variabel lingkungan ETHERSCAN_API_KEY. Skrip ini tidak pernah
#   menuliskannya ke layar, ke berkas, atau ke baris perintah. Cara mengisinya: persiapan-deploy.md bagian 7.
# - Alamat dibaca dari catatan-deploy-mainnet.txt (ditulis oleh script/pasang-cuaca.sh MODE=mainnet).
# - Verifikasi tidak mengirim transaksi dan tidak memakai wallet.
#
# Pemakaian:
#   ./script/verifikasi-cuaca.sh                    # sungguhan (butuh ETHERSCAN_API_KEY)
#   PERIKSA_SAJA=1 CATATAN=out/catatan-latihan-mainnet.txt ./script/verifikasi-cuaca.sh
#                                                   # hanya menyiapkan bahan verifikasi, tanpa menghubungi Basescan
set -euo pipefail
export PATH="$PATH:$HOME/.foundry/bin"
cd "$(dirname "$0")/.."

CATATAN="${CATATAN:-catatan-deploy-mainnet.txt}"
berhenti() { echo "BERHENTI: $*" >&2; exit 1; }
ambil() { grep "^$1=" "$CATATAN" | tail -1 | cut -d= -f2; }

git diff --quiet v1-dikunci -- src || berhenti "folder src/ berbeda dari tanda v1-dikunci."
[ -f "$CATATAN" ] || berhenti "berkas $CATATAN tidak ada. Pasang kontrak dulu."
INDEKS=$(ambil INDEKS); PINTU=$(ambil PINTU)
[[ "$INDEKS" =~ ^0x[0-9a-fA-F]{40}$ && "$PINTU" =~ ^0x[0-9a-fA-F]{40}$ ]] || berhenti "alamat di $CATATAN tidak lengkap."

USDC=$(grep -o 'USDC = 0x[0-9a-fA-F]\{40\}' script/DaftarSaham.sol | cut -d' ' -f3)
DAFTAR=$(python3 -I - script/DaftarSaham.sol <<'PY'
import re,sys
s=open(sys.argv[1]).read()
rows=re.findall(r'IndeksCuaca\.Saham\(\s*(0x[0-9a-fA-F]{40}),\s*(0x[0-9a-fA-F]{40}),\s*(0x[0-9a-fA-F]{40})\s*\)',s)
assert len(rows)==10
print("["+",".join("(%s,%s,%s)"%r for r in rows)+"]")
PY
)
ARGS_INDEKS=$(cast abi-encode "c(address,(address,address,address)[])" "$USDC" "$DAFTAR")
ARGS_PINTU=$(cast abi-encode "c(address)" "$INDEKS")

if [ "${PERIKSA_SAJA:-0}" = "1" ]; then
  # Hanya membuat "bahan" yang akan dikirim ke Basescan (kode sumber + pengaturan kompiler), tanpa kunci.
  for k in "IndeksCuaca $INDEKS $ARGS_INDEKS" "PintuCuaca $PINTU $ARGS_PINTU"; do
    set -- $k
    J=$(forge verify-contract --chain 8453 --show-standard-json-input --constructor-args "$3" "$2" "src/$1.sol:$1")
    echo "$1: bahan verifikasi siap ($(echo "$J" | wc -c | tr -d ' ') byte; kompiler $(grep -o '"version": *"[^"]*"' <<<"$J" | head -1 || echo 'dari foundry.toml'))"
    python3 -I -c "import sys,json;d=json.loads(sys.stdin.read());o=d['settings']['optimizer'];print('   pengoptimal:',o, '| berkas sumber:', ', '.join(sorted(d['sources'])))" <<<"$J"
  done
  exit 0
fi

[ -n "${ETHERSCAN_API_KEY:-}" ] || berhenti "kunci API belum diisi. Ikuti persiapan-deploy.md bagian 7 (read -rs ETHERSCAN_API_KEY)."
[ "$(cast chain-id -r https://mainnet.base.org)" = "8453" ] || berhenti "RPC Base tidak menjawab dengan chainId 8453."
for a in "$INDEKS" "$PINTU"; do
  [ "$(cast code "$a" -r https://mainnet.base.org)" != "0x" ] || berhenti "tidak ada kontrak di $a di Base mainnet."
done

# --license-type MIT (sesi 7D): tanpa ini Basescan mencatat lisensi "-NA-" (No License), walaupun kode
# bertuliskan SPDX MIT. Kontrak 28 Nov 2026 diverifikasi TANPA tanda ini; berlaku untuk pemasangan berikutnya.
echo "Memverifikasi IndeksCuaca di $INDEKS ..."
forge verify-contract --chain 8453 --watch --license-type MIT --constructor-args "$ARGS_INDEKS" "$INDEKS" src/IndeksCuaca.sol:IndeksCuaca
echo "Memverifikasi PintuCuaca di $PINTU ..."
forge verify-contract --chain 8453 --watch --license-type MIT --constructor-args "$ARGS_PINTU" "$PINTU" src/PintuCuaca.sol:PintuCuaca
echo
echo "SELESAI. Periksa tanda centang hijau 'Contract Source Code Verified' di:"
echo "  https://basescan.org/address/$INDEKS#code"
echo "  https://basescan.org/address/$PINTU#code"
