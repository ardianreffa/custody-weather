# Persiapan Deploy ke Base Mainnet

Tanggal: 28 November 2026. Cabang `persiapan-mainnet`. Kontrak: `v1-dikunci` (`git diff v1-dikunci -- src/` kosong).
Status: **TERPASANG dan TERVERIFIKASI di Base mainnet (28 Nov 2026).** IndeksCuaca `0x36DbBf8e5D376A537d69Da99b076ABffb51A9151`, PintuCuaca `0x2cfa3a1202677aCf555F03a51A52fB2978D08c57`. Hasil dan pemeriksaan: bagian 11. Bagian 1–10 di bawah adalah catatan persiapan (sesi 7A–7C) dan dibiarkan apa adanya.

## 1. Skrip

`script/pasang-cuaca.sh`. Sebelumnya belum ada skrip pemasangan untuk mainnet.

- Memakai `cast`, bukan `forge script`: mesin `forge` tidak mengenal token B20 (konstruktor IndeksCuaca membaca `decimals()` token B20), lihat `script/uji-fork.sh`.
- Isinya isi mainnet: USDC dan 10 saham dari `script/DaftarSaham.sol`, kontrak dari `src/`.
- Pagar: berhenti kalau `src/` berbeda dari `v1-dikunci`, kalau chainId bukan 8453, kalau ada alamat masukan tanpa kode, kalau alamat hasil tidak sesuai perkiraan, atau kalau pintu tidak menunjuk indeks.
- Sejak sesi 7B ada tiga mode: `gladi` (bawaan), `latihan-mainnet`, dan `mainnet` (lihat bagian 6). Verifikasi: `script/verifikasi-cuaca.sh`. Bot penjaga: `penjaga/`.
- Keadaan fork dikembalikan otomatis di akhir (`evm_snapshot` / `evm_revert`).

## 2. Hasil gladi bersih (fork lokal, blok 61.620.004)

| Langkah | Gas L2 | Ukuran data |
|---|---|---|
| 1. Pasang IndeksCuaca | 3.464.713 | 13.622 byte |
| 2. Pasang PintuCuaca | 448.548 | 2.178 byte |
| 3. `update()` pertama (tidak wajib, boleh siapa saja) | 9.556.487 | — |
| 4. `update()` rutin 30 menit kemudian (pool sepi di fork) | 2.293.219 | — |

Sidik data pasang (keccak): IndeksCuaca `0x7e2c5dbd…1e4d68e9`, PintuCuaca `0x1fac7100…a261956a` (PintuCuaca bergantung pada alamat indeks, jadi sidiknya berubah di mainnet).

## 3. Biaya (dibaca dari Base mainnet 28 Nov 2026, blok ±63.283.236)

Harga gas 0,006 gwei (base fee 0,005 + tip 0,001). ETH $1.656,54 (Chainlink ETH/USD `0x9dA0…fCc8`, feed yang dipakai situs). Biaya data L1 dibaca dari `GasPriceOracle.getL1Fee` (`0x4200…000F`). Kolom 5× melipatgandakan semuanya.

| Langkah | Normal | 5× |
|---|---|---|
| IndeksCuaca | 0,0000208 ETH ≈ $0,035 | ≈ $0,17 |
| PintuCuaca | 0,0000027 ETH ≈ $0,005 | ≈ $0,02 |
| `update()` pertama | 0,0000573 ETH ≈ $0,095 | ≈ $0,47 |
| **Total** | **0,0000809 ETH ≈ $0,13** | **0,000404 ETH ≈ $0,67** |

### Penjaga `update()` (anggaran memakai pool ramai, ±9,5 juta gas; pool sepi ±2,3 juta gas)

"Hari bursa" = Senin–Jumat (kontrak menolak update Sabtu 00:00 – Senin 01:30 UTC). Sampai 12 Desember (Sabtu) = 10 hari bursa, 30 Nov – 11 Des.

| | Satu update | Per hari bursa, 30 menit (48×) | Per hari, 60 menit (24×) | Sampai 12 Des, 30 menit | Sampai 12 Des, 60 menit |
|---|---|---|---|---|---|
| Normal, ramai | $0,094 | $4,53 | $2,27 | $45 | $23 |
| Normal, sepi | $0,023 | $1,10 | $0,55 | $11 | $5,5 |
| 5×, ramai | $0,47 | $22,66 | $11,33 | $227 | $113 |

**Akibat update tiap 60 menit:** sirene butuh 4 update "Bahaya" berturut-turut, jadi menyala ±3–4 jam setelah masalah mulai (bukan ±1,5–2 jam), dan padam juga ±4 jam setelah normal. Indeks dianggap basi setelah 2 jam: dengan jeda 60 menit, **satu update yang terlewat** langsung membuat status "Tidak diketahui".

## 4. Daftar periksa

### 4a. Masukan saat deploy (semua dicek berisi kode di mainnet, 28 Nov 2026)

| Masukan | Alamat | Sumber resmi | Cek mainnet |
|---|---|---|---|
| USDC | `0x8335…2913` | docs.base.org | kode ada, simbol USDC, 6 desimal |
| 10 token saham (B20) | `script/DaftarSaham.sol` | docs.base.org, "list-tokenized-stocks" | kode ada (penanda B20, 1 byte), simbol cocok |
| 10 feed harga | `script/DaftarSaham.sol` | tabel Chainlink di halaman yang sama | kode ada, `description()` = "Coinbase <SAHAM>", diperbarui 10–15 jam lalu (Sabtu) |
| 10 pool | `script/DaftarSaham.sol` | Aerodrome CLFactory `getPool` (`0xf8f2…61Ef`) | kode ada, token0/token1 = saham + USDC |
| Mag-7 Spoke, Equities Hub (hanya web, bukan masukan kontrak) | `web/src/konfigurasi.ts` | aave-address-book `AaveV4Base.sol` | kode ada; reserve 7 = USDC di hub yang sama |
| Feed ETH/USD (hanya web) | `0x9dA0…fCc8` | aave-address-book `AaveV3Base.sol` | kode ada, "ETH / USD" |

Kontrak juga memeriksa sendiri di konstruktor: pasangan pool, desimal, tidak ada dobel.

### 4b. Urutan deploy

1. IndeksCuaca(USDC, 10 saham) — tidak butuh kontrak kita yang lain.
2. PintuCuaca(alamat IndeksCuaca) — konstruktor menolak kalau alamat itu tidak berisi indeks.
3. (Pilihan) `update()` pertama — hanya bisa Senin 01:30 UTC sampai Jumat 23:59 UTC.

### 4c. Pemilik / admin

Tidak ada, di kedua kontrak. Alamat pemasang tidak mendapat hak apa pun sesudah deploy. Tidak ada upgrade, jeda, atau ubah angka. Akibatnya: kesalahan masukan tidak bisa diperbaiki, hanya dengan memasang ulang (`rencana-pindah.md`).

### 4d. Sesudah deploy

1. Cek di mainnet: `INDEKS()` di pintu = alamat indeks; `ringkasan()` terbaca.
2. Verifikasi kode di Basescan (perlu keputusan: lihat Bagian 5).
3. Isi `web/src/konfigurasi.ts` bagian `base-mainnet`: `indeks`, `pintu`, `blokAwalLog` = nomor blok transaksi pasang IndeksCuaca; lalu `JARINGAN_AKTIF = 'base-mainnet'`.
4. Pastikan batas `eth_getLogs` dan `eth_simulateV1` di RPC publik (`web/TODO-akhir.md` bagian 2 dan 3b).
5. Mulai penjaga `update()`.

### 4e. Tanda tangan di wallet

| # | Untuk apa | Wajib? |
|---|---|---|
| 1 | Pasang IndeksCuaca | wajib |
| 2 | Pasang PintuCuaca | wajib |
| 3 | `update()` pertama | tidak (bisa dari situs atau penjaga) |

Wallet harus akun biasa (ekstensi peramban seperti Rabby atau MetaMask), **bukan** smart wallet (Base Account): smart wallet tidak bisa mengirim transaksi pasang kontrak secara langsung. Saldo yang disarankan: ±0,001 ETH di Base (biaya normal ±0,0001 ETH).

## 5. Keputusan pemilik (sesi 7B, 28 Nov 2026)

1. Tanda tangan: **pilihan A**, wallet peramban bawaan Foundry (`cast send --browser`). Wallet deploy = wallet ekstensi biasa (MetaMask/Rabby), bukan Base Account.
2. Verifikasi: **Basescan dengan kunci API gratis.**
3. Penjaga: **bot otomatis tiap 30 menit**, wallet bot terpisah berisi sedikit ETH. Kode dan petunjuk: `penjaga/README.md`.
4. Hari deploy: belum ditentukan. Tidak ada transaksi sungguhan sebelum pemilik memutuskan.

## 6. Mode skrip pasang (sesi 7B)

| Mode | Ke mana | Tanda tangan | Catatan |
|---|---|---|---|
| `gladi` (bawaan) | fork lokal | tidak ada (alamat uji) | mengukur gas; fork dikembalikan |
| `latihan-mainnet` | fork lokal | tidak ada (alamat uji) | alur hari-H yang SAMA (layar ringkasan, "ya", pemeriksaan, berkas catatan `out/catatan-latihan-mainnet.txt`); fork dikembalikan |
| `mainnet` | Base mainnet | wallet peramban | hanya kalau `MODE=mainnet`, `PEMASANG=<alamat>`, dan dijalankan langsung di Terminal |

Pagar mode mainnet: `src/` = `v1-dikunci`; chainId 8453; 31 alamat masukan berisi kode; perkiraan gas lewat `eth_estimateGas` (kalau ditolak, berhenti); saldo ≥ 3× perkiraan biaya; layar ringkasan dan jawaban "ya" sebelum **setiap** tanda tangan; sesudah pasang, isi kontrak dibaca ulang (USDC, 10 saham, `INDEKS()`); alamat, tx, dan blok ditulis ke `catatan-deploy-mainnet.txt` (bukan rahasia, boleh masuk git). Kalau IndeksCuaca sudah tercatat, skrip melanjutkan ke PintuCuaca saja. Kalau keduanya sudah tercatat, skrip menolak memasang lagi.

Catatan jujur: Foundry sendiri menulis "Browser wallet is still in early development. Use with caution!". Halamannya (`http://127.0.0.1:9545`; **bukan** `localhost`, lihat bagian 10) memakai viem, yang menolak mengirim kalau jaringan wallet berbeda (terlihat di kode halaman). Alur dengan wallet sungguhan **belum pernah dicoba**, karena mencobanya di fork tidak aman (fork memakai chainId yang sama dengan mainnet).

## 7. Verifikasi Basescan: cara mengisi kunci API sendiri

Kunci API Basescan **bukan** kunci wallet: kunci ini hanya izin memakai layanan Basescan, tidak bisa memindahkan uang. Tetap jangan dibagikan.

1. Buka **etherscan.io** di peramban, lalu daftar atau masuk. Sejak Etherscan API V2, satu kunci dari etherscan.io berlaku untuk Base juga. Menurut Etherscan, verifikasi kontrak tetap tersedia di paket gratis.
2. Klik nama akun → **API Dashboard** (atau "API Keys") → **Add**, beri nama misalnya `cuaca`, lalu salin kuncinya.
3. Di Terminal (folder proyek), ketik `read -rs ETHERSCAN_API_KEY` lalu Enter. Tempel kunci (tidak terlihat), lalu Enter.
4. Ketik `export ETHERSCAN_API_KEY` lalu Enter.
5. Jalankan `./script/verifikasi-cuaca.sh`. Tunggu sampai kedua kontrak tertulis "Pass - Verified".
6. Tutup jendela Terminal itu: kuncinya ikut hilang dari ingatan komputer. Tidak ada berkas yang menyimpannya.

Uji tanpa kunci (sesi 7B): `PERIKSA_SAJA=1 CATATAN=out/catatan-latihan-mainnet.txt ./script/verifikasi-cuaca.sh` menyiapkan bahan verifikasi kedua kontrak (kompiler 0.8.28, pengoptimal 200). Pengiriman sungguhan ke Basescan baru bisa diuji sesudah deploy.

## 8. Hari-H: yang dilakukan pemilik, langkah demi langkah

**Sebelum hari-H**
1. Buat **wallet deploy baru** di MetaMask atau Rabby, lalu tulis frasa pemulihannya di kertas (jangan difoto atau diketik). Catat alamatnya (0x…).
2. Buat **wallet bot** terpisah (akun lain). Kunci privatnya nanti hanya ditempel di VPS lewat `isi-rahasia.sh`.
3. Kirim ±0,002 ETH ke wallet deploy dan ±0,03 ETH ke wallet bot. **Pilih jaringan Base** saat mengirim dari bursa atau wallet lain.
4. Buat kunci API di etherscan.io (bagian 7, langkah 1–2).
5. Pasang bot di VPS sampai langkah 5 di `penjaga/README.md` (tanpa cron dulu).

**Hari-H (di laptop), versi persis (sesi 7C-1)**

Wallet deploy: `0x2F8aE8B3ed3A93D63b070815BFC7b37233F56cf4`. Nonce di mainnet 28 Nov 2026 = **1**, jadi wallet ini sudah pernah mengirim satu transaksi. Dengan nonce 1, alamat kontrak nanti:
- IndeksCuaca = `0x36DbBf8e5D376A537d69Da99b076ABffb51A9151`
- PintuCuaca = `0x2cfa3a1202677aCf555F03a51A52fB2978D08c57`

Kalau wallet mengirim transaksi lain sebelum hari-H, kedua alamat itu berubah (tidak berbahaya, tetapi layar akan menunjukkan alamat lain).

Biaya nyata (harga 28 Nov): IndeksCuaca ±$0,035, PintuCuaca ±$0,005. Layar latihan di fork menunjukkan angka lebih besar karena harga gas buatan anvil; itu bukan biaya mainnet.

1. Buka aplikasi **Terminal** sendiri (jendela kedua, **bukan** Claude Code). Ketik baris demi baris, masing-masing diakhiri Enter:
   ```
   cd ~/stocksmaxxing
   git branch --show-current
   git status --short
   export PATH="$PATH:$HOME/.foundry/bin"
   MODE=mainnet PEMASANG=0x2F8aE8B3ed3A93D63b070815BFC7b37233F56cf4 ./script/pasang-cuaca.sh
   ```
   Baris kedua harus menjawab `persiapan-mainnet`. Baris ketiga harus tidak menjawab apa-apa (kosong). Kalau tidak begitu, berhenti dan tanya Claude.
2. Tunggu ±1 menit. Muncul "Pemeriksaan awal lulus…", lalu kotak **"TANDA TANGAN: 1 dari 2 — pasang IndeksCuaca"**. Periksa:
   - Jaringan tujuan: `BASE MAINNET … chainId 8453`
   - Wallet pemasang: `0x2F8a…6cf4`, saldo ±0,0012 ETH
   - Alamat kontrak: `0x36DbBf8e…51A9151`
   - Sidik data: `0x7e2c5dbd…1e4d68e9`
   - Perkiraan biaya: beberapa sen

   Kalau ada yang tidak cocok, ketik `tidak` lalu Enter (tidak ada yang dikirim).
3. Kalau semua cocok, ketik `ya` lalu Enter. Terminal menulis `>>> Buka profil Chrome WALLET DEPLOY, lalu ketik di kolom alamat: http://127.0.0.1:9545` dan menunggu. Tulisan "Opening browser for wallet connection..." boleh diabaikan: peramban tidak dibuka sendiri.
4. **Membuka di profil Chrome yang benar** (skrip sengaja tidak membuka peramban sendiri, supaya tidak terbuka di profil lain):
   1. Di Chrome, klik ikon profil di kanan atas, lalu pilih profil wallet deploy. Jendela baru terbuka.
   2. Pastikan ikon ekstensi wallet ada di jendela itu.
   3. Ketik `http://127.0.0.1:9545` (persis begitu, **bukan** `localhost`) di kolom alamat **jendela itu**, lalu Enter. Halaman Foundry muncul dengan tombol **Connect Wallet**. Kalau yang muncul "Session ended", periksa alamatnya: hampir pasti tertulis `localhost`.
   4. Tekan tombol sambung (Connect) dan pilih wallet. Kalau wallet meminta pindah ke jaringan Base, setujui.
5. **Di jendela wallet, periksa sebelum menyetujui:**
   - akun: `0x2F8a…6cf4`;
   - jaringan: **Base**;
   - jenis: "Deploy contract" / "Contract creation";
   - jumlah dikirim: **0 ETH**;
   - biaya jaringan: kurang dari $0,10.

   Kalau jaringan Ethereum atau yang lain, atau biayanya dolaran, tekan **Reject**. Kalau semua cocok, tekan **Confirm**.
6. Kembali ke Terminal. Dalam ±10–30 detik muncul `IndeksCuaca TERPASANG di 0x36db… Diperiksa: USDC dan 10 saham cocok.`
7. Muncul kotak **"TANDA TANGAN: 2 dari 2 — pasang PintuCuaca"** dengan alamat `0x2cfa3a12…D08c57`. Di tab Chrome tadi halaman sekarang menulis "Session ended"; itu wajar, karena sesi tanda tangan pertama sudah selesai. Ketik `ya` di Terminal **dulu**, baru **muat ulang** halaman `http://127.0.0.1:9545` (tekan Cmd+R). Setiap tanda tangan punya token sesi baru, jadi urutannya penting: Terminal dulu, lalu muat ulang. Sambungkan lagi kalau diminta, periksa seperti langkah 5, lalu Confirm.
8. Terminal menulis `PintuCuaca TERPASANG …`, lalu `SELESAI` beserta kedua alamat dan `blokAwalLog`.
9. Ketik `cat catatan-deploy-mainnet.txt` lalu Enter. **Salin seluruh isinya dan kirim ke Claude.** Isinya hanya alamat, nomor transaksi, dan nomor blok, bukan rahasia.
10. Verifikasi Basescan (bagian 7, langkah 3–6) di Terminal yang sama. Kirim ke Claude beberapa baris terakhir hasilnya (yang memuat "Pass - Verified" atau pesan galat). **Jangan kirim kuncinya.**

**Kalau ada yang macet:**
- Kalau kamu belum menekan Confirm: tekan Ctrl+C di Terminal. Tidak ada yang terkirim.
- Kalau sudah Confirm tetapi Terminal tidak menulis "TERPASANG": **jangan menjalankan skrip lagi**. Buka `https://basescan.org/address/0x2F8aE8B3ed3A93D63b070815BFC7b37233F56cf4`, lalu kirim ke Claude apa yang terlihat (transaksi terakhir dan statusnya). Kalau skrip dijalankan ulang tanpa catatan, kontrak bisa terpasang dua kali (rugi beberapa sen, dan alamatnya membingungkan).
**Sesudah itu**
1. Buka `https://basescan.org/address/<alamat>` untuk kedua alamat: harus ada centang hijau dan kode sumbernya.
2. Claude mengisi `web/src/konfigurasi.ts` (alamat, `blokAwalLog` = `INDEKS_BLOK` di catatan).
3. Di VPS: isi `PENJAGA_INDEKS`, jalankan `./jalankan.sh` sekali, lalu pasang cron (README langkah 7–8). Update pertama terjadi di hari bursa (Senin 01:30 UTC sampai Jumat).
4. Uji setor dan tarik dengan wallet sungguhan: `web/TODO-akhir.md` bagian 1c.

**Saldo wallet (28 Nov 2026, blok 63.304.066):** wallet deploy 0,00124 ETH (±$2,05; butuh ±0,000024 ETH, jadi ±50× cukup). Wallet bot 0,0182 ETH (±$30). Ambang bot 0,002 ETH tetap wajar (±11% isi, setara ±20 update termahal). Kebutuhan terburuk tanpa mode hemat sampai 12 Desember ±0,027 ETH, jadi pantau log; kemungkinan besar perlu diisi lagi kalau pool ramai.

**Cara memastikan menandatangani di Base:** ada empat tanda.
- Terminal: baris "chainId 8453".
- Wallet: nama jaringan **Base**.
- Biayanya beberapa sen (di Ethereum, transaksi yang sama berharga puluhan dolar).
- Sesudahnya, alamatnya terlihat di **basescan.org**, bukan di etherscan.io.

## 9. Gladi ulang (sesi 7B, fork lokal blok 61.620.004)

- `gladi`: gas sama persis dengan sesi 7A (3.464.713 / 448.548 / 9.556.487 / 2.293.219).
- `latihan-mainnet`: dua layar ringkasan, dua kali "ya", kedua kontrak terpasang dan diperiksa, berkas catatan tertulis. Jawaban selain "ya" membatalkan tanpa mengirim. `MODE=mainnet` tanpa Terminal langsung ditolak. Mode latihan ke RPC bukan localhost juga ditolak.
- Bot: 14 skenario lulus (`penjaga/README.md`, bagian uji).
- Fork sebelum dan sesudah: blok 61.620.004, USDC wallet uji 10.000, Aave 0, sirene padam.

## 10. Percobaan hari-H pertama gagal tersambung (28 Nov 2026), penyebab dan perbaikan (sesi 7C-2)

**Kejadian:** halaman tanda tangan dibuka di `http://localhost:9545` dan menulis "Session ended. The script has finished or the server is no longer reachable." Pemilik membatalkan dengan Ctrl+C.

**Dipastikan tidak ada yang terkirim:**
- nonce wallet deploy di mainnet tetap 1;
- tidak ada kode di kedua alamat perkiraan;
- `catatan-deploy-mainnet.txt` tidak ada.

**Penyebab (dibuktikan):** halaman Foundry (Foundry 1.10.0) selalu memanggil server di `http://127.0.0.1:<port>` (alamat itu tertulis di program `cast`). Kalau halaman dibuka lewat `localhost`, bagi Chrome itu "asal" yang berbeda, sehingga panggilan diblokir aturan CORS dan halaman mengira sesi sudah berakhir. Ibaratnya: rumah yang sama, tetapi satpam hanya mengenali nama jalan resminya.

**Bukti dengan Chromium (Playwright) di fork, tanpa wallet:**
- `http://localhost:9545`: "Session ended", galat konsol "blocked by CORS policy".
- `http://127.0.0.1:9545`: tombol **Connect Wallet** muncul, tanpa galat.

**Fakta lain:**
- Token sesi disisipkan server di `main.js`, tidak disimpan di cache, dan berganti setiap kali skrip memulai tanda tangan. Karena itu, untuk tanda tangan ke-2, ketik `ya` dulu, baru muat ulang halaman.
- Port 9545 sudah benar.

**Perbaikan:** petunjuk di skrip dan di bagian 8 sekarang memakai `http://127.0.0.1:9545`. Kesalahan ada di petunjuk sesi 7C-1 (menulis `localhost`), bukan di Foundry atau wallet.

## 11. HASIL DEPLOY: TERPASANG dan TERVERIFIKASI (28 Nov 2026, sesi 7D)

Ditandatangani pemilik sendiri lewat Rabby (`pasang-cuaca.sh` mode `mainnet`). Catatan mentah: `catatan-deploy-mainnet.txt`.

| | IndeksCuaca | PintuCuaca |
|---|---|---|
| Alamat | `0x36DbBf8e5D376A537d69Da99b076ABffb51A9151` | `0x2cfa3a1202677aCf555F03a51A52fB2978D08c57` |
| Transaksi | `0xba3c6bd2b0b768bd0ad37feba7f3f072084cc4ff5ad490167a55663803848be8` | `0x7374998313a701108e85ae400bdd30e1ed9ca499c266b398f36949628e4c76e3` |
| Blok | 63.311.800 | 63.312.064 |
| Gas L2 | 3.464.713 (sama persis dengan gladi) | 448.560 (gladi 448.548; selisih 12 karena alamat indeks berbeda) |
| Harga gas | 0,008373 gwei | 0,01 gwei |
| Biaya data L1 | 0,000000036 ETH | 0,0000000053 ETH |
| **Biaya nyata** | **0,00002905 ETH ≈ $0,048** | **0,00000449 ETH ≈ $0,0074** |

Total **0,0000335 ETH ≈ $0,056** (ETH $1.656,54, harga yang sama dengan bagian 3). Perkiraan bagian 3 ($0,04) sedikit di bawah karena harga gas saat deploy lebih tinggi (0,008–0,01 gwei, bukan 0,006).

**Pemeriksaan sesi 7D (hanya membaca, RPC publik, blok ±63.314.600):**
- kedua alamat berisi kode (IndeksCuaca 10.377 byte, PintuCuaca 1.782 byte);
- `PintuCuaca.INDEKS()` = IndeksCuaca;
- `IndeksCuaca.USDC()` = `0x8335…2913`; `jumlahSaham()` = 10; ke-10 (token, feed, pool) sama persis dengan `script/DaftarSaham.sol`;
- kedua transaksi status 1 (sukses), dikirim dari `0x2F8aE8B3ed3A93D63b070815BFC7b37233F56cf4`;
- nonce wallet deploy = 3; saldo tersisa 0,001208 ETH;
- belum ada `update()` (status di situs "Unknown"; update pertama baru bisa Senin 01:30 UTC).

**Verifikasi (dijalankan pemilik):** kedua kontrak "Pass - Verified", Basescan "Source Code Verified — Exact Match", juga dikirim ke Sourcify.

### 11a. Tanda ⚠ di sebelah kompiler v0.8.28 di Basescan

Basescan menandai versi kompiler yang punya bug yang sudah diketahui. Daftar resmi Solidity (`docs/bugs_by_version.json` dan `docs/bugs.json` di repo `ethereum/solidity`, dibaca 28 Nov 2026) mencatat 10 bug untuk 0.8.28. Pengaturan kompilasi kontrak: pengoptimal menyala (200), **tanpa via-IR**, evm `prague`, ABI coder v2 (bawaan 0.8).

| Bug (tingkat) | Syarat | Kena IndeksCuaca/PintuCuaca? |
|---|---|---|
| TransientStorageClearingHelperCollision (tinggi) | via-IR | tidak (tanpa via-IR; juga tidak ada transient storage) |
| UnsoundSpillInMutualRecursion (sedang) | via-IR | tidak |
| SpillSlotCollisionAcrossMutualRecursion (rendah/sedang) | via-IR | tidak |
| OverlappingRecursiveStorageStructCopyCorruptionViaIR (sedang) | via-IR | tidak |
| MisorderedNamedParametersInRequireWithCustomErrors (sangat rendah) | via-IR | tidak |
| OverlappingRecursiveStorageStructCopyCorruption (sedang) | struct rekursif (struct berisi larik dirinya sendiri) | tidak: struct `Saham`, `Rincian`, `Pernyataan` tidak rekursif |
| MemoryByteArrayElementDeleteClearsWholeWord (rendah/sedang) | `delete` pada satu elemen `bytes` di memori | tidak: tidak ada `delete` di `src/` |
| ABIDecodeStaticArrayMemoryAliasing (sangat rendah) | ABI coder v1 | tidak (v2) |
| LostStorageArrayWriteOnSlotOverflow (rendah) | larik storage yang melintasi ujung storage (slot 2²⁵⁶) | tidak: tidak ada perakitan yang mengatur letak storage |
| YulOptimizerKnowledgeBaseStaleBookkeeping (rendah) | pengoptimal Yul; tanpa via-IR hanya pada perakitan yang **tidak** menyebut variabel Solidity, dan fungsi bantu Yul buatan kompiler | perakitan kita (`_baca`, `_kata`) menyebut variabel Solidity, jadi tidak kena. Fungsi bantu buatan kompiler (misalnya pengodean ABI) **tidak bisa dibuktikan 100% bebas**; bug ini juga butuh dua alamat yang kebetulan sama saat berjalan. Kemungkinan sangat kecil; kode yang terpasang adalah kode yang sama persis dengan yang diuji (Exact Match) |

Kesimpulan: 9 dari 10 tidak berlaku; 1 (tingkat rendah) tidak bisa dikesampingkan sepenuhnya, tanpa tanda masalah di semua uji. Tidak ada tindakan yang mungkin tanpa memasang ulang, dan memasang ulang tidak diperlukan.

### 11b. Kolom License "-NA-"

Penyebab: `forge verify-contract` dijalankan tanpa `--license-type`, sehingga Basescan mencatat jenis lisensi bawaannya ("No License"). Kode sumber yang tampil di Basescan tetap memuat baris `SPDX-License-Identifier: MIT`, dan itulah yang berlaku. Kolom ini hanya label tampilan; tidak memengaruhi kontrak, uang, atau verifikasi. `script/verifikasi-cuaca.sh` sekarang mengirim `--license-type MIT` (untuk pemasangan berikutnya). Untuk kontrak yang sudah terverifikasi, verifikasi ulang biasanya ditolak ("already verified"); mengubah label hanya mungkin lewat permintaan ke Basescan (belum dipastikan apakah mereka melayani). **Tidak perlu diperbaiki.**

### 11c. Situs

`web/src/konfigurasi.ts` berisi alamat dan `blokAwalLog` 63.311.800. Mode mainnet: `cd web && npm run dev:mainnet`. Fork tetap bawaan. RPC `eth_simulateV1` dan `eth_getLogs`: `web/README.md`.

### 11d. Uji setor/tarik dengan wallet sungguhan: LULUS (sesi 7F, 28 Nov 2026)

Pemilik menyetor 1 USDC lalu menarik semuanya lewat situs mode mainnet dengan Base Account `0x79ac…9eb5`. Setor: tx `0xd5f8e718…cc4124ee` (blok 63.330.443). Tarik: tx `0x1c65fef9…3cc76` (blok 63.331.939), kembali 0,999999 USDC. Keduanya sukses, dan cap builder code `bc_mbd243sv` terbukti ada di ujung `callData` UserOp. Bot penjaga sudah berjalan di VPS tiap 5 menit (akhir pekan: "LEWATI"). Rincian, sisa izin USDC, dan daftar poles: `web/TODO-akhir.md` bagian 1b, 1c, dan 5.

## 12. Usulan memasang situs di internet (BELUM dikerjakan, sesi 7D)

Situs ini statis (`npm run build:mainnet` → folder `web/dist/`, ±beberapa MB, tanpa server dan tanpa rahasia), jadi cukup hosting statis. Harga dan syarat di bawah dari pengetahuan umum, **belum dicek ulang hari ini**; periksa halaman harga resmi sebelum memilih.

| Pilihan | Biaya | Kelebihan | Risiko / kekurangan |
|---|---|---|---|
| **Cloudflare Pages** (disarankan) | gratis | bandwidth tanpa batas di paket gratis; bisa unggah folder `dist` langsung tanpa GitHub; HTTPS otomatis; alamat `*.pages.dev` | akun Cloudflare harus dijaga (2FA) |
| **Vercel** | gratis (Hobby) | paling mudah kalau repo di GitHub: tiap push dibangun otomatis; alamat `*.vercel.app` | paket Hobby hanya untuk pemakaian non-komersial; butuh repo di GitHub (berarti push, keputusan pemilik) |
| Netlify | gratis dengan batas | "Netlify Drop": seret folder `dist` ke halaman | sejak 2025 memakai sistem kredit; batasnya perlu dicek |
| GitHub Pages | gratis untuk repo publik | sederhana | repo harus publik; pengaturan sub-folder sedikit lebih rumit |

Opsional: nama domain sendiri ±$10–15/tahun (misalnya lewat Cloudflare Registrar).

**Risiko yang sama untuk semua pilihan:**
- Situs jadi bisa dibuka siapa saja, dan tombolnya memindahkan uang sungguhan. Kelemahan di `rancangan-indeks.md` bagian 6 berlaku untuk pengguna sungguhan.
- RPC gratis: `mainnet.base.org` membatasi ±5 permintaan/detik per alamat IP pengunjung (cukup untuk satu tab); riwayat bergantung pada PublicNode. Untuk pengunjung banyak, pertimbangkan RPC berbayar dengan kunci khusus situs (kunci itu akan terlihat publik, jadi harus dibatasi ke domain situs).
- Akun hosting yang dibobol bisa mengganti situs dengan situs penipu. Pakai 2FA, jangan bagikan akses.
- Penipu bisa membuat salinan situs; kontrak tetap aman, tetapi pengguna bisa tertipu. Tulis alamat resmi di README/media sosial.

**Yang harus dilakukan pemilik sendiri (contoh Cloudflare Pages, unggah langsung):**
1. Daftar di dash.cloudflare.com, aktifkan 2FA.
2. Di Terminal: `cd ~/stocksmaxxing/web && npm run build:mainnet`.
3. Workers & Pages → Create → Pages → Upload assets → beri nama proyek → seret folder `web/dist`.
4. Buka alamat `*.pages.dev`, periksa: tidak ada spanduk SIMULATION, alamat kontrak benar, status terbaca.
5. Setiap ada perubahan: ulangi langkah 2–3.
Claude bisa menyiapkan dan memeriksa hasil build, tetapi tidak bisa (dan tidak boleh) masuk ke akun hosting pemilik.
