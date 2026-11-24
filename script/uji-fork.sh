#!/usr/bin/env bash
# Uji IndeksCuaca di SALINAN LOKAL (fork) Base mainnet memakai anvil.
# - Fork DIPATOK ke satu nomor blok supaya hasilnya sama setiap kali dijalankan.
#   Untuk memakai data saat ini:  BLOK=terbaru ./script/uji-fork.sh
# - Tidak ada transaksi sungguhan, tidak ada private key, tidak ada uang.
# - Kontrak dipasang hanya ke anvil di komputer ini (akun uji anvil, mode --auto-impersonate).
# Kenapa anvil, bukan `forge test`? Token B20 adalah precompile khusus Base; mesin `forge test`
# tidak mengenalnya (OpcodeNotFound), sedangkan anvil bisa membacanya.
set -euo pipefail
export PATH="$PATH:$HOME/.foundry/bin"
cd "$(dirname "$0")/.."

RPC_ASLI="https://mainnet.base.org"
PORT=8549
F="http://127.0.0.1:$PORT"
PENGUJI=0x00000000000000000000000000000000000A11CE
BLOK="${BLOK:-61620000}" # Selasa 24 Nov 2026 09:59:35 UTC (sama dengan uji fork di test/fork/)
ARG_BLOK=()
if [ "$BLOK" != "terbaru" ]; then ARG_BLOK=(--fork-block-number "$BLOK"); fi

anvil --fork-url "$RPC_ASLI" "${ARG_BLOK[@]}" --port "$PORT" --auto-impersonate --timeout 120000 --retries 10 --silent &
APID=$!
TMPF=$(mktemp)
trap 'kill $APID 2>/dev/null || true; rm -f "$TMPF"' EXIT
for _ in $(seq 1 60); do cast chain-id -r "$F" >/dev/null 2>&1 && break; sleep 1; done
cast rpc anvil_setBalance "$PENGUJI" 0x8AC7230489E80000 -r "$F" >/dev/null # 10 ETH palsu, lokal saja

forge build --silent
BYTECODE=$(forge inspect src/IndeksCuaca.sol:IndeksCuaca bytecode)

# Daftar saham dibaca dari script/DaftarSaham.sol supaya tidak ada salah salin.
DAFTAR=$(python3 -I - script/DaftarSaham.sol <<'EOF'
import re,sys
s=open(sys.argv[1]).read()
rows=re.findall(r'IndeksCuaca\.Saham\(\s*(0x[0-9a-fA-F]{40}),\s*(0x[0-9a-fA-F]{40}),\s*(0x[0-9a-fA-F]{40})\s*\)',s)
print("["+",".join("(%s,%s,%s)"%r for r in rows)+"]")
EOF
)
USDC=$(grep -o 'USDC = 0x[0-9a-fA-F]\{40\}' script/DaftarSaham.sol | cut -d' ' -f3)
ARGS=$(cast abi-encode "c(address,(address,address,address)[])" "$USDC" "$DAFTAR")

echo "Blok fork: $(cast block-number -r "$F")   waktu blok: $(date -u -r "$(cast block latest -f timestamp -r "$F")")"
ALAMAT=$(cast send --from "$PENGUJI" --unlocked -r "$F" --json --create "${BYTECODE}${ARGS:2}" | python3 -I -c "import sys,json;print(json.load(sys.stdin)['contractAddress'])")
echo "IndeksCuaca dipasang di anvil LOKAL: $ALAMAT"

GAS=$(cast send --from "$PENGUJI" --unlocked --gas-limit 30000000 --timeout 600 "$ALAMAT" "update()" -r "$F" --json | python3 -I -c "import sys,json;print(int(json.load(sys.stdin)['gasUsed'],16))")
echo "update() pertama berhasil. Gas: $GAS"

cast call "$ALAMAT" "semuaRincian()((address,address,address)[],(int256,uint64,uint256,uint256,uint256,bool,bool,bool,bool,bool)[])" -r "$F" --rpc-timeout 600 --json > "$TMPF"
NOW=$(cast block latest -f timestamp -r "$F")
python3 -I - "$TMPF" "$NOW" <<'EOF'
import json,sys
d=json.load(open(sys.argv[1])); now=int(sys.argv[2])
sym=["AAPLc","AMZNc","GOOGLc","METAc","MSFTc","MSTRc","NVDAc","SNDKc","SPCXc","TSLAc"]
print(f"{'Saham':7} {'Chainlink':>10} {'Pool30m':>10} {'Selisih':>8} {'Umur feed':>10} {'Kedalaman':>11}  Dihitung Murah Jeda  PoolLemah  Total pasokan")
for s,(cl,w,tw,np_,ts,segar,murah,jeda,bm,lemah) in zip(sym,d[1]):
    cl=int(cl);tw=int(tw);w=int(w)
    sel=(tw-cl)/cl*100 if cl>0 else 0
    print(f"{s:7} {cl/1e8:>10.2f} {tw/1e8:>10.2f} {sel:>7.2f}% {(now-w)/3600:>8.1f} j ${int(np_)/1e6:>10,.0f}  {str(segar):8} {str(murah):5} {str(jeda):5} {str(lemah):9} {int(ts)/1e8:>14,.2f}")
EOF

echo "Ringkasan (skor, status[0=Tidak diketahui,1=Cerah,2=Waspada,3=Siaga], waktu, bermasalah, dihitung, hitungan Siaga, hitungan padam, sakelar Siaga, pool lemah, pasar buka):"
cast call "$ALAMAT" "ringkasan()(uint8,uint8,uint64,uint8,uint8,uint32,uint32,bool,uint8,bool)" -r "$F" | tr '\n' ' '; echo

echo "Bursa tutup menurut kalender kontrak saat ini? $(cast call "$ALAMAT" "bursaTutup(uint256)(bool)" "$NOW" -r "$F")"
echo "Update kedua langsung (harus DITOLAK karena belum 30 menit) — simulasi:"
cast call --from "$PENGUJI" "$ALAMAT" "update()" -r "$F" --rpc-timeout 600 2>&1 | grep -o 'TerlaluCepat([^)]*)\|custom error [^,]*' | head -1 || true
echo "Maju 30 menit di fork, lalu update lagi (harus BOLEH):"
cast rpc evm_increaseTime 1800 -r "$F" >/dev/null; cast rpc evm_mine -r "$F" >/dev/null
cast send --from "$PENGUJI" --unlocked --gas-limit 30000000 --timeout 600 "$ALAMAT" "update()" -r "$F" --json | python3 -I -c "import sys,json;d=json.load(sys.stdin);print('  status:', 'BERHASIL' if d['status']=='0x1' else 'GAGAL', '| gas update kedua:', int(d['gasUsed'],16))"
echo "  nomorUpdate: $(cast call "$ALAMAT" "nomorUpdate()(uint32)" -r "$F")"

echo
echo "=== PINTU tersambung ke IndeksCuaca asli (di anvil lokal) ==="
BYTECODE_PINTU=$(forge inspect src/PintuCuaca.sol:PintuCuaca bytecode)
ARGS_PINTU=$(cast abi-encode "c(address)" "$ALAMAT")
PINTU=$(cast send --from "$PENGUJI" --unlocked -r "$F" --json --create "${BYTECODE_PINTU}${ARGS_PINTU:2}" | python3 -I -c "import sys,json;print(json.load(sys.stdin)['contractAddress'])")
echo "PintuCuaca dipasang di anvil LOKAL: $PINTU"
echo "  INDEKS yang dikunci di pintu: $(cast call "$PINTU" "INDEKS()(address)" -r "$F")"
echo "  sakelar Siaga di indeks: $(cast call "$ALAMAT" "siagaAktif()(bool)" -r "$F")"
echo "  bolehSetor(penguji) -> (boleh, siaga, pernyataanBerlaku): $(cast call "$PINTU" "bolehSetor(address)(bool,bool,bool)" "$PENGUJI" -r "$F" | tr '\n' ' ')"
if cast call --from "$PENGUJI" "$PINTU" "cek()" -r "$F" >/dev/null 2>&1; then echo "  cek(): LOLOS"; else echo "  cek(): DITOLAK"; fi
echo "  nyatakanPahamRisiko() saat sakelar padam (harus ditolak): $(cast call --from "$PENGUJI" "$PINTU" "nyatakanPahamRisiko()" -r "$F" 2>&1 | grep -o 'SiagaTidakMenyala' | head -1)"
echo "  saldo USDC pintu: $(cast call "$USDC" "balanceOf(address)(uint256)" "$PINTU" -r "$F" | cut -d' ' -f1)"
