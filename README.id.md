Catatan lama (24 Nov 2026), sebelum pemasangan ke mainnet. Keadaan terbaru ada di README.md (bahasa Inggris); ringkasannya di bawah.

## Masalahnya, singkat

Saham tokenisasi (misalnya `NVDAc`) adalah kuitansi on-chain untuk saham sungguhan yang disimpan kustodian. Kalau orang mulai ragu kuitansi itu bisa ditukar, biasanya muncul dua tanda: token diperdagangkan di bawah harga saham sungguhan di pool on-chain, atau token dijeda oleh penerbitnya. Custody Weather adalah "stasiun cuaca" publik untuk dua tanda itu, ditambah "penjaga pintu" yang bisa dipasang aplikasi di depan setoran.

Yang paling berkepentingan adalah pemasok USDC di pasar Aave v4 Mag-7, yang pinjamannya dijamin 7 dari 10 saham tokenisasi yang dipantau di sini; Custody Weather dibuat untuk memperingatkan mereka sebelum menambah setoran.

## Sebelum mencoba

- **Pakai jumlah kecil.** Kontraknya belum diaudit pihak luar.
- **Kontrak proyek tidak pernah memegang dana.** Setoran masuk ke pasar Mag-7 Aave v4 (reserve USDC di Mag-7 Spoke), jadi risiko dana adalah risiko pasar itu. Penarikan langsung ke Aave dan tidak pernah lewat pintu, tetapi penarikan tetap bisa gagal atau harus menunggu: misalnya kalau sebagian besar USDC di pasar sedang dipinjam, kalau Aave menjeda pasar, atau kalau hub menghentikan Spoke ini. Situs menampilkan berapa USDC yang bebas ditarik saat ini.
- **Periksa layar wallet.** Untuk setoran, situs meminta tepat tiga panggilan dalam satu paket atomik: `PintuCuaca.cek()`, `approve` USDC sejumlah setoran ke Aave Mag-7 Spoke, dan `supply`. Sebagian wallet menambahkan panggilannya sendiri untuk biaya jaringan. Contohnya Coinbase Wallet (Base Account) bisa menambahkan izin USDC supaya biaya jaringan dibayar dengan USDC; layar wallet lalu bisa menulis "Unlimited USDC". Izin itu untuk pembayaran biaya oleh wallet dan tidak berasal dari situs ini. Kalau wallet Anda membolehkan membayar biaya dengan ETH, Anda bisa memilih itu.
- **MetaMask:** kalau wallet melaporkan bahwa akun Anda harus di-upgrade (EIP-7702) sebelum bisa menjalankan paket, wallet akan meminta persetujuan upgrade itu lebih dulu. Dalam uji mainnet pemilik, MetaMask meng-upgrade akun menjadi smart account miliknya sendiri sebelum setoran. Upgrade itu ditawarkan dan dijalankan oleh wallet, bukan oleh situs ini, dan mengubah cara kerja akun Anda di blockchain. Bacalah penjelasan wallet sebelum memutuskan.
- **Kalau wallet menampilkan peringatan keamanan, berhenti** dan laporkan lewat [GitHub Issues](https://github.com/ardianreffa/custody-weather/issues).
- Custody Weather tidak menawarkan jual-beli saham tokenisasi; situs ini hanya menyetor USDC ke Aave. Menurut The Block, tujuh saham tokenisasi Coinbase yang menjadi jaminan di pasar ini hanya tersedia untuk pengguna non-AS yang memenuhi syarat di yurisdiksi yang diizinkan. Periksa aturan di tempat tinggal Anda. Sumber: [The Block, 25 Sep 2026](https://theblock.co/news/defi/2026-09-25-aave-v4-on-base-adds-coinbase-tokenized-stocks-as-collateral-for-usdc-loans-416372).

## Pembaruan singkat (30 Nov 2026)

- **Terpasang di Base mainnet** 28 Nov 2026: IndeksCuaca `0x36DbBf8e5D376A537d69Da99b076ABffb51A9151`, PintuCuaca `0x2cfa3a1202677aCf555F03a51A52fB2978D08c57`. Isi `src/` tetap sama dengan tanda `v1-dikunci`.
- **Update pertama oleh bot:** Senin 30 Nov 2026, blok 64.059.150 (01:30:05 UTC), tx [`0x0415059e…6a017cfb`](https://basescan.org/tx/0x0415059eee516135815d91da0d084f5a97bb6244b28c46ee9c4b7e5a6a017cfb), biaya ±0,000057 ETH.
- **Irama update:** bot proyek memanggil update() secara rutin, tiap 30 sampai 60 menit tergantung anggaran gas. Kontrak hanya mengizinkan paling banyak satu update per 30 menit. Kalau jaraknya lebih dari ±2 jam, indeks menjadi "Tidak diketahui" dan hitungan sirene mulai lagi dari nol.
- **Uji wallet di mainnet (oleh pemilik proyek, bukan pengguna):**

| Wallet | Hasil | Builder code |
|---|---|---|
| Coinbase Wallet (Base Account) | Berfungsi: setor dan tarik | **Menempel** (di ujung `callData` UserOp) |
| MetaMask | Berfungsi, lewat upgrade smart account milik MetaMask (EIP-7702). Setor [`0xe57ac05e…195cced8`](https://basescan.org/tx/0xe57ac05e242d648cd98172a2a62b100a157ad6ba7967e5f0a2d54d67195cced8), tarik [`0xd5a4bfb5…a07572aa`](https://basescan.org/tx/0xd5a4bfb5f0a16d43124f2a9d9d99d351dbbc58fa9adbb18d95f45f30a07572aa) | **Tidak menempel**: MetaMask mengabaikan permintaan `dataSuffix` yang opsional |
| Rabby | Tersambung; **setor diblokir sesuai desain** (Rabby tidak melapor dukungan paket atomik). Tidak ada transaksi | — |

- **Peringatan "Malicious site" (28–29 Nov 2026):** MetaMask sempat menampilkan peringatan "Malicious site" untuk domain situs ini. Sumbernya pemindaian Blockaid yang dipakai MetaMask. Pemilik melapor; Blockaid menjawab bahwa tanda itu berasal dari reputasi domain hosting `pages.dev`, bukan temuan bahwa aplikasi ini menguras wallet, dan memperbarui klasifikasinya pada 29 Nov 2026. Pemindaian MetaMask sekarang menulis `recommendedAction: NONE`. Ini bukan audit, dan proyek ini belum berstatus terverifikasi.

---

# Indeks Cuaca dan Pintu Cuaca — risiko kustodian saham tokenisasi Coinbase di Base

Status: **kedua kontrak DIKUNCI pada 24 November 2026 (tanda git `v1-dikunci`).** Belum dipasang ke mainnet. Belum diaudit pihak luar.
Setelah dikunci hanya boleh perbaikan bug yang terbukti; tidak ada perubahan rancangan.
Untuk melihat versi yang dikunci: `git show v1-dikunci` atau `git checkout v1-dikunci`.

## Isi folder
| File | Fungsi |
|---|---|
| `src/IndeksCuaca.sol` | Kontrak indeks (tanpa admin, tanpa upgrade, tidak punya cara menerima atau memindahkan dana) |
| `src/PintuCuaca.sol` | Kontrak pintu: pengecek sakelar Siaga + pernyataan paham risiko (tidak menyentuh dana) |
| `script/DaftarSaham.sol` | Daftar 10 saham (token, feed Chainlink, pool Aerodrome) yang dikunci saat pemasangan |
| `test/IndeksCuaca.t.sol` | 82 uji unit indeks dengan data tiruan |
| `test/IndeksFuzz.t.sol` | 3 uji acak (fuzz) untuk mesin sakelar Siaga |
| `test/PintuCuaca.t.sol` | 19 uji unit pintu dengan indeks tiruan |
| `test/audit/AuditSerangan.t.sol`, `AuditSerangan2.t.sol` | 27 uji serangan dari audit. Nama uji menyebut hasilnya: `GAGAL`, `LEBIH_MAHAL`, atau `MASIH_BERHASIL` |
| `test/audit/AuditEntryPoint.t.sol` | 5 uji fork jalur EntryPoint (ERC-4337) |
| `test/fork/IndeksFork.t.sol` | 6 uji fork: IndeksCuaca asli terhadap feed dan pool asli |
| `test/fork/PintuFork.t.sol` | 8 uji fork: + Coinbase Smart Wallet sungguhan dan Aave Mag-7 Spoke asli |
| `test/fork/ForkDasar.sol` | Dasar uji fork: blok dipatok (61.620.000), IndeksCuaca asli |
| `test/mocks/Tiruan.sol` | Feed, token, dan pool tiruan untuk uji |
| `script/uji-fork.sh` | Uji dengan data asli dan token asli di fork lokal memakai anvil (blok dipatok) |
| `script/PoolLens.sol`, `FeedLens.sol`, `RiwayatLens.sol` | Alat riset baca-saja (tidak pernah dipasang) |
| `lib/uniswap-v4-math/` | `TickMath` dan `FullMath` dari Uniswap v4-core (MIT, commit di `COMMIT`) |
| `rancangan-indeks.md` | Rancangan indeks dalam bahasa sederhana (rumus, alasan angka, kelemahan) |
| `rancangan-pintu.md` | Rancangan pintu dalam bahasa sederhana |
| `cek-teknis.md` | Laporan teknis. Yang berlaku sekarang: Bagian 13 |
| `audit-independen.md` | Laporan audit, dan tanggapan per temuan di Bagian 9 |
| `rencana-pindah.md` | Kapan dan bagaimana mengganti kontrak dengan versi baru, dan cara memberi tahu pengguna |

## Cara menjalankan uji
```bash
forge test                                   # 131 uji lokal (data tiruan); 3 kelompok uji fork tampil [SKIP]
FORK_BASE=true forge test                    # + 19 uji fork (butuh internet; pertama kali ±15 menit, lalu cepat)
./script/uji-fork.sh                         # anvil + token asli, blok dipatok (butuh internet)
BLOK=terbaru ./script/uji-fork.sh            # sama, dengan data saat ini
```
Uji fork di `forge test` mengganti kode 10 token saham dengan tiruan, karena token B20 adalah
precompile khusus Base yang tidak dikenali mesin `forge test`. Skrip `uji-fork.sh` memakai anvil,
yang bisa membaca token B20 asli.

## Syarat bagi aplikasi yang memakai pintu
`cek()` dan `nyatakanPahamRisiko()` harus dipanggil **langsung dari wallet pengguna** di dalam
paket atomiknya, **bukan** lewat perantara bersama seperti Multicall atau router.
Lihat `rancangan-pintu.md` Bagian 2.

## Untuk builder: memasang pintu

Aplikasi apa pun yang mengirim setoran dari smart wallet milik pengguna bisa memasang pintu di depannya. Proyek tidak memungut biaya (hanya gas). Kontraknya **belum diaudit pihak luar**.

| Kontrak (Base mainnet, jaringan 8453) | Alamat |
|---|---|
| IndeksCuaca (indeks) | `0x36DbBf8e5D376A537d69Da99b076ABffb51A9151` |
| PintuCuaca (pintu) | `0x2cfa3a1202677aCf555F03a51A52fB2978D08c57` |

**Fungsi baca** (nama persis di `src/`):

- `IndeksCuaca.siagaAktif() returns (bool)`: apakah sirene (sakelar Siaga) menyala?
- `PintuCuaca.bolehSetor(address pengguna) returns (bool boleh, bool siaga, bool pernyataanBerlaku)`: apakah `cek()` akan lolos untuk alamat ini sekarang (`boleh`), apakah sirene menyala, dan apakah alamat itu punya pernyataan paham risiko yang sudah aktif dan masih berlaku?
- `PintuCuaca.berlakuSampai(address pengguna) returns (uint64)` dan `PintuCuaca.pernyataan(address pengguna) returns (uint64 waktu, uint64 aktifMulai)`: kapan pernyataan terakhir berakhir, dan kapan dibuat / mulai aktif.

**Paket atomik** (EIP-5792 `wallet_sendCalls`): `PintuCuaca.cek()` lebih dulu, lalu panggilan setoran milik aplikasi. Ini ringkasan dari kode situs sendiri (`web/src/lib/setor.ts` `kirimPaketSetor`, panggilannya disusun di `web/src/lib/dompet.ts` `susunPaketSetor`), bukan pustaka yang diuji terpisah:

```ts
import { sendCalls } from '@wagmi/core'
import { encodeFunctionData, erc20Abi, parseAbi } from 'viem'

const PINTU = '0x2cfa3a1202677aCf555F03a51A52fB2978D08c57'
const pintuAbi = parseAbi(['function cek() view'])
// USDC, SPOKE, spokeAbi, amount, user, config: nilai milik aplikasi Anda sendiri.

const calls = [
  { to: PINTU, data: encodeFunctionData({ abi: pintuAbi, functionName: 'cek' }) }, // 1. pintu, selalu pertama
  // 2. lalu panggilan setoran milik aplikasi; situs memakai approve sejumlah pas + supply ke Aave Mag-7 Spoke:
  { to: USDC, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [SPOKE, amount] }) },
  { to: SPOKE, data: encodeFunctionData({ abi: spokeAbi, functionName: 'supply', args: [7n, amount, user] }) },
]

// `forceAtomic: true` di wagmi dikirim ke wallet sebagai `atomicRequired: true` di wallet_sendCalls.
const { id } = await sendCalls(config, { calls, chainId: 8453, forceAtomic: true })
```

Sebelum mengirim, situs menanyakan kemampuan EIP-5792 wallet dan hanya lanjut kalau `atomic` bernilai `"supported"` atau `"ready"` (`web/src/lib/atomik.ts`); selain itu tidak ada yang dikirim.

**Peringatan:**

- `cek()` memeriksa **`msg.sender`**. Ia harus dipanggil **langsung dari akun pengguna sendiri** di dalam paket pengguna, tidak lewat kontrak aplikasi, router, atau multicall bersama. Kalau lewat perantara, yang diperiksa adalah perantara itu, dan satu pernyataan oleh siapa pun lewat perantara itu berlaku untuk semua penggunanya.
- Paket **harus atomik**. Kalau panggilan dikirim satu per satu, penolakan `cek()` tidak menghentikan langkah setor.
- **Pernyataan paham risiko:** selama sirene menyala, pengguna memanggil `PintuCuaca.nyatakanPahamRisiko()` sebagai **transaksi tersendiri** (gagal kalau sirene padam). Pernyataan baru aktif sesudah **60 detik** (`JEDA_AKTIF`) dan berlaku **24 jam** sejak dibuat (`MASA_BERLAKU`). Memperbarui pernyataan yang belum kedaluwarsa tetap memakai waktu aktif yang lama.
- Lolos dari pintu bukan jaminan aman. Pintu hanya memeriksa sirene.
