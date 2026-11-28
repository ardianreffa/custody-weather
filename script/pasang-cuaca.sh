#!/usr/bin/env bash
# PEMASANGAN IndeksCuaca + PintuCuaca untuk Base mainnet.
#
# TIGA MODE (dipilih dengan MODE=...):
#   gladi            (BAWAAN) latihan di fork lokal + ukur gas. Fork dikembalikan di akhir.
#   latihan-mainnet  alur hari-H yang SAMA PERSIS (pertanyaan "ya", pemeriksaan, berkas catatan), tetapi di
#                    fork lokal dan tanpa wallet peramban (pengirimnya alamat uji). Fork dikembalikan di akhir.
#   mainnet          SUNGGUHAN di Base mainnet. Tanda tangan lewat wallet peramban (cast send --browser).
#                    Hanya jalan kalau MODE=mainnet DAN PEMASANG=<alamat wallet> diisi DAN dijalankan langsung
#                    di Terminal (bukan dari skrip lain), dan setiap tanda tangan harus dijawab dengan "ya".
#
# Skrip ini TIDAK PERNAH membaca kunci wallet, frasa pemulihan, atau kunci API. Di mode mainnet, kunci
# tetap di wallet peramban; Terminal hanya menyiapkan transaksi.
#
# Pemakaian:
#   ./script/pasang-cuaca.sh                                        # gladi (fork di http://127.0.0.1:8545)
#   MODE=latihan-mainnet PEMASANG=0x... ./script/pasang-cuaca.sh    # latihan hari-H di fork
#   MODE=mainnet PEMASANG=0x... ./script/pasang-cuaca.sh            # HARI-H (butuh keputusan pemilik)
set -euo pipefail
export PATH="$PATH:$HOME/.foundry/bin"
cd "$(dirname "$0")/.."

MODE="${MODE:-gladi}"
RPC_MAINNET="https://mainnet.base.org"
FEED_ETH_USD=0x9dA00D23465282005DB222a441a663eE7B9dfCc8 # Chainlink ETH/USD (sama dengan situs)
ORACLE_L1=0x420000000000000000000000000000000000000F    # GasPriceOracle Base (biaya data L1)
USDC=$(grep -o 'USDC = 0x[0-9a-fA-F]\{40\}' script/DaftarSaham.sol | cut -d' ' -f3)
SIMBOL=(AAPLc AMZNc GOOGLc METAc MSFTc MSTRc NVDAc SNDKc SPCXc TSLAc)

berhenti() { echo "BERHENTI: $*" >&2; exit 1; }
kecil() { echo "$1" | tr 'A-F' 'a-f'; }

case "$MODE" in
  gladi|latihan-mainnet) RPC="${RPC:-http://127.0.0.1:8545}"
    case "$RPC" in http://127.0.0.1:*|http://localhost:*) ;; *) berhenti "mode $MODE hanya boleh ke fork lokal (localhost)." ;; esac ;;
  mainnet) RPC="$RPC_MAINNET"
    [ -t 0 ] || berhenti "mode mainnet harus dijalankan langsung di Terminal, supaya kamu sendiri yang mengetik \"ya\"." ;;
  *) berhenti "MODE tidak dikenal: $MODE (pilih gladi, latihan-mainnet, atau mainnet)." ;;
esac

# --- Pagar pengaman bersama -----------------------------------------------------------------------
git diff --quiet v1-dikunci -- src || berhenti "folder src/ berbeda dari tanda v1-dikunci."
CHAIN=$(cast chain-id -r "$RPC")
[ "$CHAIN" = "8453" ] || berhenti "jaringan tujuan bukan Base (chainId $CHAIN, harus 8453)."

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
data_pintu() { echo "$(forge inspect src/PintuCuaca.sol:PintuCuaca bytecode)$(cast abi-encode "c(address)" "$1" | cut -c3-)"; }

for a in "$USDC" $(echo "$DAFTAR" | grep -o '0x[0-9a-fA-F]\{40\}'); do
  [ "$(cast code "$a" -r "$RPC")" != "0x" ] || berhenti "tidak ada kode di $a"
done
echo "Pemeriksaan awal lulus: src/ = v1-dikunci, jaringan Base (chainId 8453), 31 alamat masukan berisi kode."

# Memeriksa kontrak yang sudah terpasang (dipakai gladi dan mainnet).
periksa_indeks() { # $1 = alamat
  [ "$(cast code "$1" -r "$RPC")" != "0x" ] || berhenti "tidak ada kode di alamat IndeksCuaca $1"
  [ "$(kecil "$(cast call "$1" 'USDC()(address)' -r "$RPC")")" = "$(kecil "$USDC")" ] || berhenti "USDC di indeks tidak cocok"
  [ "$(cast call "$1" 'jumlahSaham()(uint256)' -r "$RPC")" = "10" ] || berhenti "jumlah saham di indeks bukan 10"
  local i=0
  for baris in $(echo "$DAFTAR" | tr -d '[]' | sed 's/),(/) (/g' | tr -d '()'); do
    [ "$(kecil "$(cast call "$1" 'saham(uint256)((address,address,address))' "$i" -r "$RPC" | tr -d '() ')")" = "$(kecil "$baris")" ] \
      || berhenti "saham nomor $i di indeks tidak cocok"
    i=$((i + 1))
  done
}
periksa_pintu() { # $1 = pintu, $2 = indeks
  [ "$(kecil "$(cast call "$1" 'INDEKS()(address)' -r "$RPC")")" = "$(kecil "$2")" ] || berhenti "pintu tidak menunjuk indeks $2"
}
gas_dan_alamat() { python3 -I -c "import sys,json;d=json.load(sys.stdin);print(d['status'], int(d['gasUsed'],16), d.get('contractAddress') or '-', d['transactionHash'], int(d['blockNumber'],16), d['from'])"; }

# ==================================================================================================
# MODE GLADI: pasang + dua kali update, ukur gas, kembalikan fork.
# ==================================================================================================
if [ "$MODE" = "gladi" ]; then
  PENGIRIM=0x000000000000000000000000000000000000De93 # alamat tanpa kunci, hanya ada artinya di fork
  FOTO=$(cast rpc evm_snapshot -r "$RPC" | tr -d '"')
  trap '[ "${TINGGALKAN:-0}" = "1" ] || cast rpc evm_revert "$FOTO" -r "$RPC" >/dev/null' EXIT
  cast rpc anvil_setBalance "$PENGIRIM" 0x8AC7230489E80000 -r "$RPC" >/dev/null # 10 ETH palsu, lokal saja
  kirim() { cast send --from "$PENGIRIM" --unlocked --gas-limit 30000000 --timeout 900 -r "$RPC" --json "$@" | gas_dan_alamat; }

  HARUS=$(cast compute-address "$PENGIRIM" --nonce "$(cast nonce "$PENGIRIM" -r "$RPC")" | grep -o '0x[0-9a-fA-F]\{40\}')
  read -r ST G1 INDEKS _ <<<"$(kirim --create "$DATA_INDEKS")"
  [ "$ST" = "0x1" ] && [ "$(kecil "$INDEKS")" = "$(kecil "$HARUS")" ] || berhenti "pasang indeks gagal atau alamatnya tidak sesuai perkiraan"
  periksa_indeks "$INDEKS"
  echo "1. IndeksCuaca dipasang di $INDEKS   gas: $G1   (ukuran data: $(( (${#DATA_INDEKS}-2)/2 )) byte)"

  DATA_PINTU=$(data_pintu "$INDEKS")
  read -r ST G2 PINTU _ <<<"$(kirim --create "$DATA_PINTU")"
  [ "$ST" = "0x1" ] || berhenti "pasang pintu gagal"
  periksa_pintu "$PINTU" "$INDEKS"
  echo "2. PintuCuaca dipasang di $PINTU   gas: $G2   (ukuran data: $(( (${#DATA_PINTU}-2)/2 )) byte)"

  read -r _ G3 _ <<<"$(kirim "$INDEKS" "update()")"
  echo "3. update() pertama (boleh siapa saja; bukan syarat)   gas: $G3"
  cast rpc evm_increaseTime 1800 -r "$RPC" >/dev/null; cast rpc evm_mine -r "$RPC" >/dev/null
  read -r _ G4 _ <<<"$(kirim "$INDEKS" "update()")"
  echo "4. update() rutin 30 menit kemudian   gas: $G4"
  echo
  echo "GAS L2: IndeksCuaca=$G1 PintuCuaca=$G2 updatePertama=$G3 updateRutin=$G4"
  echo "keccak data pasang IndeksCuaca: $(cast keccak "$DATA_INDEKS")"
  [ "${TINGGALKAN:-0}" = "1" ] && echo "Keadaan fork DITINGGALKAN (TINGGALKAN=1)." || echo "Keadaan fork dikembalikan ke sebelum gladi."
  exit 0
fi

# ==================================================================================================
# MODE MAINNET dan LATIHAN-MAINNET: alur hari-H.
# ==================================================================================================
PEMASANG="${PEMASANG:-}"
[[ "$PEMASANG" =~ ^0x[0-9a-fA-F]{40}$ ]] || berhenti "isi PEMASANG=<alamat wallet deploy> (alamat publik 0x..., BUKAN kunci)."

if [ "$MODE" = "mainnet" ]; then
  CATATAN="catatan-deploy-mainnet.txt"
  NAMA_JARINGAN="BASE MAINNET (SUNGGUHAN, uang sungguhan)"
else
  CATATAN="out/catatan-latihan-mainnet.txt"
  NAMA_JARINGAN="fork lokal (LATIHAN, bukan sungguhan)"
  FOTO=$(cast rpc evm_snapshot -r "$RPC" | tr -d '"')
  trap 'cast rpc evm_revert "$FOTO" -r "$RPC" >/dev/null; echo "Keadaan fork dikembalikan ke sebelum latihan."' EXIT
  mkdir -p out; : > "$CATATAN" # berkas latihan di out/ (diabaikan git), dikosongkan supaya selalu mulai baru
  # 1 ETH palsu, lokal saja (harga gas di fork ±1 gwei buatan anvil, jauh di atas mainnet ±0,006 gwei)
  cast rpc anvil_setBalance "$PEMASANG" 0xDE0B6B3A7640000 -r "$RPC" >/dev/null
fi

ambil() { [ -f "$CATATAN" ] && grep "^$1=" "$CATATAN" | tail -1 | cut -d= -f2 || true; }
catat() { echo "$1=$2" >> "$CATATAN"; }

# Biaya: gas L2 x harga gas + biaya data L1, dalam ETH dan dolar (harga ETH dari Chainlink).
HARGA_GAS=$(cast gas-price -r "$RPC")
HARGA_ETH=$(cast call "$FEED_ETH_USD" 'latestRoundData()(uint80,int256,uint256,uint256,uint80)' -r "$RPC" | sed -n 2p | cut -d' ' -f1)
perkiraan() { # $1 = data transaksi, $2 = tujuan ('' untuk pasang kontrak) -> "gasLimit biayaWei teks"
  local est l1
  if [ -z "$2" ]; then est=$(cast estimate --from "$PEMASANG" -r "$RPC" --create "$1"); else est=$(cast estimate --from "$PEMASANG" -r "$RPC" "$2" "$1"); fi
  l1=$(cast call "$ORACLE_L1" 'getL1Fee(bytes)(uint256)' "$1" -r "$RPC" | cut -d' ' -f1)
  [[ "$est" =~ ^[0-9]+$ && "$l1" =~ ^[0-9]+$ && "$HARGA_GAS" =~ ^[0-9]+$ && "$HARGA_ETH" =~ ^[0-9]+$ ]] \
    || { echo "BERHENTI: perkiraan gas atau biaya gagal dibaca (transaksi mungkin akan gagal)." >&2; return 1; }
  python3 -I -c "
est,l1,gp,eth=$est,$l1,$HARGA_GAS,$HARGA_ETH/1e8
batas=est*12//10
wei=est*gp+l1; maks=batas*gp*5+l1*5
print(batas, wei, f'≈ {wei/1e18:.7f} ETH ≈ \${wei/1e18*eth:.3f} (kalau harga gas naik 5x: ≈ \${maks/1e18*eth:.2f}); batas gas {batas:,}'.replace(',', '.'))"
}

tanya_ya() {
  local j
  echo
  printf 'Ketik  ya  lalu Enter untuk membuka wallet dan menandatangani (yang lain = batal): '
  read -r j
  [ "$j" = "ya" ] || berhenti "dibatalkan olehmu. Tidak ada yang dikirim."
}

kirim_pasang() { # $1 = data, $2 = batas gas -> baris gas_dan_alamat
  if [ "$MODE" = "mainnet" ]; then
    # Peramban TIDAK dibuka otomatis (bisa terbuka di profil Chrome yang salah). Pemilik membuka sendiri
    # alamat di bawah, di profil Chrome yang hanya berisi wallet deploy.
    # HARUS 127.0.0.1, BUKAN localhost: halaman Foundry selalu memanggil server di http://127.0.0.1:<port>.
    # Dibuka lewat localhost, Chrome memblokirnya (CORS) dan halaman menulis "Session ended" (terjadi di
    # percobaan hari-H pertama, 28 Nov 2026; dibuktikan dengan Chromium di fork, sesi 7C-2).
    echo >&2
    echo ">>> Buka profil Chrome WALLET DEPLOY, lalu ketik di kolom alamat:  http://127.0.0.1:9545" >&2
    echo ">>>   (persis begitu, angka 127.0.0.1 — BUKAN localhost)" >&2
    echo ">>> Tulisan 'Opening browser...' di bawah ini boleh diabaikan: peramban tidak dibuka sendiri." >&2
    echo ">>> Tekan Connect Wallet, periksa jaringan = Base, lalu setujui. Terminal ini menunggu." >&2
    cast send --browser --browser-disable-open --browser-port 9545 --gas-limit "$2" --timeout 900 -r "$RPC" --json --create "$1" | gas_dan_alamat
  else
    cast send --from "$PEMASANG" --unlocked --gas-limit "$2" --timeout 900 -r "$RPC" --json --create "$1" | gas_dan_alamat
  fi
}

layar() { # $1 judul, $2 isi, $3 alamat perkiraan, $4 data, $5 teks biaya
  local saldo
  saldo=$(cast balance "$PEMASANG" -r "$RPC" --ether)
  echo
  echo "================================================================================"
  echo " TANDA TANGAN: $1"
  echo "================================================================================"
  echo " Jaringan tujuan : $NAMA_JARINGAN — chainId $(cast chain-id -r "$RPC") (Base = 8453)"
  echo " Wallet pemasang : $PEMASANG   (saldo: $saldo ETH)"
  echo " Yang dipasang   : $2"
  echo " Alamat kontrak  : $3   (perkiraan, dari nomor urut transaksi wallet)"
  echo " Sidik data      : $(cast keccak "$4")"
  echo " Perkiraan biaya : $5"
  echo " Di wallet nanti : jenis 'Contract deployment' / 'Deploy', jaringan Base, nilai kirim 0 ETH."
  echo "================================================================================"
}

cukup_saldo() { # $1 = biaya wei
  python3 -I -c "import sys; sys.exit(0 if $(cast balance "$PEMASANG" -r "$RPC") >= 3*$1 else 1)" \
    || berhenti "saldo ETH wallet kurang (butuh minimal 3x perkiraan biaya). Isi dulu wallet di jaringan Base."
}

INDEKS=$(ambil INDEKS)
PINTU=$(ambil PINTU)
[ -z "$PINTU" ] || berhenti "$CATATAN sudah mencatat PintuCuaca ($PINTU). Pemasangan sudah selesai; tidak memasang dua kali."

# --- Tanda tangan 1: IndeksCuaca ------------------------------------------------------------------
if [ -n "$INDEKS" ]; then
  echo "IndeksCuaca sudah tercatat di $CATATAN: $INDEKS. Memeriksa, lalu lanjut ke PintuCuaca."
  periksa_indeks "$INDEKS"
else
  HARUS=$(cast compute-address "$PEMASANG" --nonce "$(cast nonce "$PEMASANG" -r "$RPC")" | grep -o '0x[0-9a-fA-F]\{40\}')
  P=$(perkiraan "$DATA_INDEKS" '') || exit 1
  read -r BATAS WEI TEKS <<<"$P"
  cukup_saldo "$WEI"
  layar "1 dari 2 — pasang IndeksCuaca" "IndeksCuaca (v1-dikunci): USDC + 10 saham ${SIMBOL[*]}" "$HARUS" "$DATA_INDEKS" "$TEKS"
  tanya_ya
  read -r ST G INDEKS TX BLOK DARI <<<"$(kirim_pasang "$DATA_INDEKS" "$BATAS")"
  [ "$ST" = "0x1" ] || berhenti "transaksi pasang IndeksCuaca GAGAL (tx $TX). Jangan ulangi sebelum diperiksa."
  [ "$(kecil "$DARI")" = "$(kecil "$PEMASANG")" ] || echo "PERINGATAN: transaksi dikirim dari $DARI, bukan $PEMASANG." >&2
  catat INDEKS "$INDEKS"; catat INDEKS_TX "$TX"; catat INDEKS_BLOK "$BLOK"; catat INDEKS_GAS "$G"; catat PEMASANG "$DARI"
  periksa_indeks "$INDEKS"
  echo "IndeksCuaca TERPASANG di $INDEKS (blok $BLOK, tx $TX). Diperiksa: USDC dan 10 saham cocok."
fi

# --- Tanda tangan 2: PintuCuaca -------------------------------------------------------------------
DATA_PINTU=$(data_pintu "$INDEKS")
HARUS=$(cast compute-address "$PEMASANG" --nonce "$(cast nonce "$PEMASANG" -r "$RPC")" | grep -o '0x[0-9a-fA-F]\{40\}')
P=$(perkiraan "$DATA_PINTU" '') || exit 1
read -r BATAS WEI TEKS <<<"$P"
cukup_saldo "$WEI"
layar "2 dari 2 — pasang PintuCuaca" "PintuCuaca (v1-dikunci), membaca IndeksCuaca $INDEKS" "$HARUS" "$DATA_PINTU" "$TEKS"
tanya_ya
read -r ST G PINTU TX BLOK _ <<<"$(kirim_pasang "$DATA_PINTU" "$BATAS")"
[ "$ST" = "0x1" ] || berhenti "transaksi pasang PintuCuaca GAGAL (tx $TX). Jangan ulangi sebelum diperiksa."
periksa_pintu "$PINTU" "$INDEKS"
catat PINTU "$PINTU"; catat PINTU_TX "$TX"; catat PINTU_BLOK "$BLOK"; catat PINTU_GAS "$G"
echo "PintuCuaca TERPASANG di $PINTU (blok $BLOK, tx $TX). Diperiksa: menunjuk IndeksCuaca yang benar."

echo
echo "SELESAI ($NAMA_JARINGAN)"
echo "  IndeksCuaca : $INDEKS"
echo "  PintuCuaca  : $PINTU"
echo "  blokAwalLog : $(ambil INDEKS_BLOK)"
echo "  Semua tercatat di: $CATATAN"
echo "Berikutnya: ./script/verifikasi-cuaca.sh (Basescan), isi web/src/konfigurasi.ts, nyalakan penjaga."
