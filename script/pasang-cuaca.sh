#!/usr/bin/env bash
# PEMASANGAN IndeksCuaca + PintuCuaca untuk Base mainnet — SAAT INI HANYA MODE GLADI BERSIH.
#
# Ibarat latihan upacara: semua langkah dijalankan persis seperti hari-H, tetapi di lapangan latihan
# (fork lokal di komputer ini). Tidak ada yang dikirim ke Base sungguhan.
#
# - Isi yang dipasang = isi untuk MAINNET: USDC dan 10 saham dari script/DaftarSaham.sol, kontrak dari
#   src/ versi v1-dikunci (skrip berhenti kalau src/ berbeda).
# - Mode gladi: RPC HARUS localhost. Pengirimnya alamat tanpa kunci di fork (anvil --auto-impersonate).
#   Keadaan fork dikembalikan otomatis di akhir (evm_snapshot / evm_revert), kecuali TINGGALKAN=1.
# - Mode mainnet BELUM ADA: cara menandatangani (wallet peramban pemilik) menunggu keputusan pemilik.
#   Skrip ini tidak pernah membaca kunci, frasa pemulihan, atau berkas rahasia.
#
# Pemakaian (fork lokal harus sudah berjalan, misalnya ./web/scripts/fork-lokal.sh):
#   ./script/pasang-cuaca.sh                 # gladi di http://127.0.0.1:8545
#   RPC=http://127.0.0.1:8549 ./script/pasang-cuaca.sh
set -euo pipefail
export PATH="$PATH:$HOME/.foundry/bin"
cd "$(dirname "$0")/.."

RPC="${RPC:-http://127.0.0.1:8545}"
PENGIRIM=0x000000000000000000000000000000000000De93 # alamat tanpa kunci, hanya ada artinya di fork
USDC=$(grep -o 'USDC = 0x[0-9a-fA-F]\{40\}' script/DaftarSaham.sol | cut -d' ' -f3)

# --- Pagar pengaman -------------------------------------------------------------------------------
case "$RPC" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "BERHENTI: mode gladi hanya boleh ke localhost. Mode mainnet belum dibuat." >&2; exit 1 ;;
esac
if ! git diff --quiet v1-dikunci -- src; then
  echo "BERHENTI: folder src/ berbeda dari tanda v1-dikunci." >&2; exit 1
fi
[ "$(cast chain-id -r "$RPC")" = "8453" ] || { echo "BERHENTI: chainId bukan 8453 (Base)." >&2; exit 1; }

# --- Bahan pemasangan -----------------------------------------------------------------------------
forge build --silent
DAFTAR=$(python3 -I - script/DaftarSaham.sol <<'PY'
import re,sys
s=open(sys.argv[1]).read()
rows=re.findall(r'IndeksCuaca\.Saham\(\s*(0x[0-9a-fA-F]{40}),\s*(0x[0-9a-fA-F]{40}),\s*(0x[0-9a-fA-F]{40})\s*\)',s)
assert len(rows)==10, "daftar saham harus 10"
print("["+",".join("(%s,%s,%s)"%r for r in rows)+"]")
PY
)
ARGS_INDEKS=$(cast abi-encode "c(address,(address,address,address)[])" "$USDC" "$DAFTAR")
DATA_INDEKS="$(forge inspect src/IndeksCuaca.sol:IndeksCuaca bytecode)${ARGS_INDEKS:2}"

# Setiap alamat masukan harus berisi kode di jaringan tujuan.
for a in "$USDC" $(echo "$DAFTAR" | grep -o '0x[0-9a-fA-F]\{40\}'); do
  [ "$(cast code "$a" -r "$RPC")" != "0x" ] || { echo "BERHENTI: tidak ada kode di $a" >&2; exit 1; }
done
echo "Pemeriksaan awal lulus: src/ = v1-dikunci, chainId 8453, 31 alamat masukan berisi kode."

# --- Gladi ----------------------------------------------------------------------------------------
FOTO=$(cast rpc evm_snapshot -r "$RPC" | tr -d '"')
kembalikan() { [ "${TINGGALKAN:-0}" = "1" ] || cast rpc evm_revert "$FOTO" -r "$RPC" >/dev/null; }
trap kembalikan EXIT
cast rpc anvil_setBalance "$PENGIRIM" 0x8AC7230489E80000 -r "$RPC" >/dev/null # 10 ETH palsu, lokal saja

kirim() { cast send --from "$PENGIRIM" --unlocked --gas-limit 30000000 --timeout 900 -r "$RPC" --json "$@"; }
gas() { python3 -I -c "import sys,json;d=json.load(sys.stdin);assert d['status']=='0x1','transaksi gagal';print(int(d['gasUsed'],16), d.get('contractAddress') or '')"; }

N0=$(cast nonce "$PENGIRIM" -r "$RPC")
HARUS_INDEKS=$(cast compute-address "$PENGIRIM" --nonce "$N0" | grep -o '0x[0-9a-fA-F]\{40\}')

read -r G1 INDEKS <<<"$(kirim --create "$DATA_INDEKS" | gas)"
kecil() { echo "$1" | tr 'A-F' 'a-f'; }
[ "$(kecil "$INDEKS")" = "$(kecil "$HARUS_INDEKS")" ] || { echo "BERHENTI: alamat indeks tidak sesuai perkiraan" >&2; exit 1; }
echo "1. IndeksCuaca dipasang di $INDEKS   gas: $G1   (ukuran data: $(( (${#DATA_INDEKS}-2)/2 )) byte)"

ARGS_PINTU=$(cast abi-encode "c(address)" "$INDEKS")
DATA_PINTU="$(forge inspect src/PintuCuaca.sol:PintuCuaca bytecode)${ARGS_PINTU:2}"
read -r G2 PINTU <<<"$(kirim --create "$DATA_PINTU" | gas)"
[ "$(kecil "$(cast call "$PINTU" 'INDEKS()(address)' -r "$RPC")")" = "$(kecil "$INDEKS")" ] || { echo "BERHENTI: pintu tidak menunjuk indeks" >&2; exit 1; }
echo "2. PintuCuaca dipasang di $PINTU   gas: $G2   (ukuran data: $(( (${#DATA_PINTU}-2)/2 )) byte)"

read -r G3 _ <<<"$(kirim "$INDEKS" "update()" | gas)"
echo "3. update() pertama (boleh siapa saja; bukan syarat)   gas: $G3"
echo "   ringkasan: $(cast call "$INDEKS" 'ringkasan()(uint8,uint8,uint64,uint8,uint8,uint32,uint32,bool,uint8,bool)' -r "$RPC" | tr '\n' ' ')"

# Update berikutnya (setelah 30 menit) — biaya rutin penjaga.
cast rpc evm_increaseTime 1800 -r "$RPC" >/dev/null; cast rpc evm_mine -r "$RPC" >/dev/null
read -r G4 _ <<<"$(kirim "$INDEKS" "update()" | gas)"
echo "4. update() rutin 30 menit kemudian   gas: $G4"

echo
echo "GAS L2: IndeksCuaca=$G1 PintuCuaca=$G2 updatePertama=$G3 updateRutin=$G4"
echo "keccak data pasang IndeksCuaca: $(cast keccak "$DATA_INDEKS")"
echo "keccak data pasang PintuCuaca:  $(cast keccak "$DATA_PINTU")"
[ "${TINGGALKAN:-0}" = "1" ] && echo "Keadaan fork DITINGGALKAN (TINGGALKAN=1)." || echo "Keadaan fork dikembalikan ke sebelum gladi."
