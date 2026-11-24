#!/usr/bin/env bash
# SALINAN LOKAL (fork) Base mainnet untuk tampilan web. HANYA LOKAL.
# - Tidak ada transaksi sungguhan, tidak ada private key, tidak ada uang sungguhan.
# - anvil berjalan dengan --auto-impersonate: alamat mana pun bisa "mengirim" transaksi di fork
#   tanpa kunci. Ini hanya berlaku di komputer ini.
# - Yang dipasang di fork: IndeksCuaca dan PintuCuaca dari folder src/ (versi v1-dikunci),
#   Coinbase Smart Wallet uji (lewat pabrik resminya), dan 10.000 USDC uji untuk wallet itu.
# - Alamat yang dihasilkan selalu sama, dan harus cocok dengan web/src/konfigurasi.ts.
#
# Pemakaian:  ./web/scripts/fork-lokal.sh            (biarkan terminal ini terbuka)
#             BLOK=terbaru ./web/scripts/fork-lokal.sh
set -euo pipefail
export PATH="$PATH:$HOME/.foundry/bin"
cd "$(dirname "$0")/../.."

RPC_ASLI="https://mainnet.base.org"
PORT="${PORT:-8545}"
F="http://127.0.0.1:$PORT"
BLOK="${BLOK:-61620000}"
PEMASANG=0x000000000000000000000000000000000000De91          # alamat tanpa kunci, khusus fork
PEMILIK_UJI=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266       # akun uji anvil nomor 0 (khusus fork)
PABRIK_SW=0xBA5ED110eFDBa3D005bfC882d75358ACBbB85842          # Coinbase Smart Wallet Factory v1.1
USDC=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
INDEKS_HARUS=0xe7043B8095D51285734643E7a7811aDE60eF5F1D
PINTU_HARUS=0xEf4157E2F714616e49109928e18De834079f0Fc5
WALLET_HARUS=0x3Fb567EcF2dc0cBf475a0CB92685Bc0cD0D155BF

if ! git diff --quiet v1-dikunci -- src; then
  echo "BERHENTI: folder src/ berbeda dari tanda v1-dikunci." >&2; exit 1
fi

ARG_BLOK=()
if [ "$BLOK" != "terbaru" ]; then ARG_BLOK=(--fork-block-number "$BLOK"); fi
anvil --fork-url "$RPC_ASLI" "${ARG_BLOK[@]}" --port "$PORT" --auto-impersonate \
  --timeout 120000 --retries 10 --silent &
APID=$!
trap 'kill $APID 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do cast chain-id -r "$F" >/dev/null 2>&1 && break; sleep 1; done
echo "Fork lokal siap di $F (chainId $(cast chain-id -r "$F"), blok $(cast block-number -r "$F"))"

kirim() { cast send --unlocked --gas-limit 30000000 --timeout 900 -r "$F" --json "$@" >/dev/null; }
cast rpc anvil_setBalance "$PEMASANG" 0x8AC7230489E80000 -r "$F" >/dev/null
cast rpc anvil_setBalance "$PEMILIK_UJI" 0x8AC7230489E80000 -r "$F" >/dev/null

forge build --silent
DAFTAR=$(python3 -I - script/DaftarSaham.sol <<'PY'
import re,sys
s=open(sys.argv[1]).read()
rows=re.findall(r'IndeksCuaca\.Saham\(\s*(0x[0-9a-fA-F]{40}),\s*(0x[0-9a-fA-F]{40}),\s*(0x[0-9a-fA-F]{40})\s*\)',s)
print("["+",".join("(%s,%s,%s)"%r for r in rows)+"]")
PY
)
ARGS=$(cast abi-encode "c(address,(address,address,address)[])" "$USDC" "$DAFTAR")
kirim --from "$PEMASANG" --create "$(forge inspect src/IndeksCuaca.sol:IndeksCuaca bytecode)${ARGS:2}"
ARGS_PINTU=$(cast abi-encode "c(address)" "$INDEKS_HARUS")
kirim --from "$PEMASANG" --create "$(forge inspect src/PintuCuaca.sol:PintuCuaca bytecode)${ARGS_PINTU:2}"
[ "$(cast code "$INDEKS_HARUS" -r "$F")" != "0x" ] || { echo "Alamat indeks tidak cocok" >&2; exit 1; }
[ "$(cast call "$PINTU_HARUS" 'INDEKS()(address)' -r "$F")" = "$INDEKS_HARUS" ] || { echo "Alamat pintu tidak cocok" >&2; exit 1; }
echo "IndeksCuaca: $INDEKS_HARUS"
echo "PintuCuaca:  $PINTU_HARUS"

echo "update() pertama (bisa beberapa menit saat pertama kali, karena data diunduh dari Base)..."
kirim --from "$PEMASANG" "$INDEKS_HARUS" "update()"

PEMILIK_ENC=$(cast abi-encode "f(address)" "$PEMILIK_UJI")
kirim --from "$PEMILIK_UJI" "$PABRIK_SW" "createAccount(bytes[],uint256)" "[$PEMILIK_ENC]" 0
[ "$(cast code "$WALLET_HARUS" -r "$F")" != "0x" ] || { echo "Alamat smart wallet tidak cocok" >&2; exit 1; }
# 10.000 USDC uji: tulis langsung ke storage USDC (slot 9 = saldo, sudah dicek cocok dengan balanceOf).
SLOT=$(cast index address "$WALLET_HARUS" 9)
cast rpc anvil_setStorageAt "$USDC" "$SLOT" "$(cast to-uint256 10000000000)" -r "$F" >/dev/null
cast rpc anvil_setBalance "$WALLET_HARUS" 0x2386F26FC10000 -r "$F" >/dev/null
echo "Smart wallet uji: $WALLET_HARUS (USDC: $(cast call "$USDC" 'balanceOf(address)(uint256)' "$WALLET_HARUS" -r "$F" | cut -d' ' -f1))"
echo
echo "Ringkasan indeks: $(cast call "$INDEKS_HARUS" 'ringkasan()(uint8,uint8,uint64,uint8,uint8,uint32,uint32,bool,uint8,bool)' -r "$F" | tr '\n' ' ')"
echo

# "Foto" keadaan awal untuk tombol "Reset to initial state" di panel simulasi (khusus fork).
# Nomor foto + 1 dicatat di slot 0 alamat pencatat (alamat tanpa kode, hanya ada artinya di fork ini).
PENCATAT=0x000000000000000000000000000000000000De92
FOTO=$(cast rpc evm_snapshot -r "$F" | tr -d '"')
cast rpc anvil_setStorageAt "$PENCATAT" 0x0 "$(cast to-uint256 $((FOTO + 1)))" -r "$F" >/dev/null
echo "Foto keadaan awal: $FOTO (untuk tombol Reset di panel simulasi)"
echo
echo "SIAP. Jalankan tampilan web di terminal lain:  cd web && npm run dev"
echo "Tekan Ctrl+C untuk mematikan fork."
wait $APID
