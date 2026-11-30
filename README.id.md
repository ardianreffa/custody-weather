Catatan lama (24 Nov 2026), sebelum pemasangan ke mainnet. Keadaan terbaru ada di README.md (bahasa Inggris); ringkasannya di bawah.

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

- **Peringatan "Malicious site" (28–29 Nov 2026):** MetaMask sempat menampilkan peringatan "Malicious site" untuk domain situs ini. Sumbernya pemindaian Blockaid yang dipakai MetaMask. Pemilik melapor; Blockaid menjawab bahwa tanda itu berasal dari reputasi domain hosting `pages.dev`, bukan temuan bahwa aplikasi ini menguras wallet, dan memperbarui klasifikasinya pada 29 Nov 2026. Pemindaian MetaMask sekarang menulis `recommendedAction: NONE`. Ini tidak berarti proyek ini sudah diperiksa atau diverifikasi siapa pun.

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
