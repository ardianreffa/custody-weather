# Tampilan web — Custody Weather / Cuaca Kustodian

Situs statis (tanpa server, tanpa rahasia) untuk IndeksCuaca dan PintuCuaca.
Rancangan: `../rancangan-tampilan.md`. Kontrak yang dibaca: versi dikunci `v1-dikunci` (folder `../src/` tidak diubah).

**Status: dalam pengerjaan.** Hanya terhubung ke fork lokal. Pemasangan ke mainnet belum diizinkan.

## Menjalankan (fork lokal)

```bash
# terminal 1 — salinan lokal Base di komputer ini (biarkan terbuka)
./web/scripts/fork-lokal.sh

# terminal 2 — tampilan web
cd web
npm install
npm run dev        # buka alamat yang ditampilkan (biasanya http://localhost:5173)
```

Saat terhubung ke fork, halaman menampilkan spanduk ungu **"SIMULATION / LOCAL FORK"**, dan hanya wallet simulasi yang ditawarkan. Base Account dan wallet peramban sengaja tidak ditawarkan di fork, karena fork memakai nomor jaringan yang sama dengan Base sungguhan (8453), sehingga wallet sungguhan bisa mengirim transaksi sungguhan.

## Uji

```bash
cd web
npm test           # uji otomatis; uji fork dilewati (skipped) kalau fork lokal tidak berjalan
npm run periksa    # pemeriksaan tipe TypeScript
npm run build      # membuat situs statis di web/dist/
npm run abi        # membuat ulang ABI dari kontrak yang dikunci (menolak kalau src/ berubah)
```

## Satu file konfigurasi

Semua yang bisa diganti ada di `src/konfigurasi.ts`:

- `JARINGAN_AKTIF`: `'fork-lokal'` atau `'base-mainnet'`
- alamat IndeksCuaca dan PintuCuaca per jaringan (mainnet masih `null`: belum dipasang)
- `BUILDER_CODE`: kode dari Base Dashboard (masih `null`)

## Wajah tampilan: huruf, warna, susunan

**Huruf** (dua saja, keduanya SIL Open Font License 1.1, dipasang di dalam situs lewat paket `@fontsource-variable`, tidak dimuat dari server luar):

| Untuk | Huruf | Alasan |
|---|---|---|
| Teks | Atkinson Hyperlegible Next | Dibuat Braille Institute supaya huruf yang mirip (I, l, 1, O, 0) mudah dibedakan. Cocok untuk peringatan dan untuk pembaca yang bukan penutur asli. |
| Angka dan alamat | JetBrains Mono | Setiap digit sama lebar, sehingga kolom angka rapi. Angka 0 bergaris, sehingga alamat mudah dibaca. |

Skala huruf: status cuaca besar (±2–3 rem), judul bagian (1,25 rem), isi (1 rem), keterangan (0,85 rem), label bagian kecil berhuruf kapital.

**Warna** (milik sendiri, bertema cuaca; bukan warna proyek lain):

| Peran | Terang | Gelap | Makna |
|---|---|---|---|
| Aksen | `#0b6b66` hijau-biru laut | `#5ccabe` | Tombol utama, tautan, logo |
| Cerah | `#1d6b3a` di atas `#e2f1e6` | `#7ad6a0` di atas `#15291d` | Daun hijau |
| Waspada | `#7a4a00` di atas `#fcefcc` | `#f0c25e` di atas `#33270c` | Amber, langit sore |
| Siaga | `#a3211a` di atas `#fbe3e0` | `#ff958a` di atas `#3a1714` | Merah bata |
| Tidak diketahui | abu-abu kabut | abu-abu kabut | Bingkai bertitik |
| Simulasi | ungu `#5b2a86` | `#cfa8f2` | Sengaja berbeda dari semua warna status |

Semua pasangan teks/latar dicek kontrasnya: minimal 5,5 : 1 di kedua mode (standar WCAG AA 4,5 : 1). Warna tidak pernah menjadi satu-satunya tanda: setiap status punya nama (teks) dan ikon cuaca. "Cerah dengan pool lemah" juga punya bingkai putus-putus dan arsir.

**Susunan pola F:** kiri atas = status besar + ikon + jumlah pool lemah tepat di sebelahnya; baris kedua = angka-angka kunci berderet; di bawahnya = tabel dengan nama saham di kolom paling kiri.

**Logo:** buatan sendiri (`public/logo.svg`): piringan barometer dengan jarum dan awan kecil. Logo Base Account hanya muncul lewat tombol resmi `SignInWithBaseButton` dari paket `@base-org/account-ui` (repo resmi `github.com/base/account-sdk`), di mode mainnet saja. docs.base.org tidak memuat halaman pedoman merek, jadi tombol resmi itu dipakai apa adanya tanpa diubah.

## Dokumen untuk juri

`src/dokumen/known-weaknesses.md` dan `src/dokumen/audit-summary.md` adalah terjemahan bahasa Inggris yang setia dari dokumen asli berbahasa Indonesia (`rancangan-indeks.md` Bagian 6, `rancangan-pintu.md` Bagian 5, `audit-independen.md`).

Keduanya tampil sebagai **halaman di dalam situs** (`#/docs/known-weaknesses` dan `#/docs/audit-summary`), dengan huruf, warna, dan mode gelap/terang yang sama. Dulu keduanya disajikan sebagai file `.md` mentah, dan peramban menebak penyandiannya keliru sehingga tanda pisah tampil sebagai "â€”". Sekarang isinya dimasukkan ke dalam kode situs saat dibangun (UTF-8) dan diubah menjadi HTML dengan paket `marked` 18.1.3 (repo resmi `github.com/markedjs/marked`). Uji `test/dokumen.test.tsx` memastikan halaman itu tidak memuat "â€".

## Alur yang ada di layar

| Bagian | Isi | File |
|---|---|---|
| Cuaca pasar \| Posisi Anda | Status indeks di kiri; di kanan posisi USDC di Aave Mag-7 Spoke, saldo USDC, sisa ruang setoran, pernyataan paham risiko, dan jawaban `bolehSetor()` | `PapanCuaca.tsx`, `CuacaDompet.tsx`, `lib/useDompet.ts` |
| Setor lewat pintu | Paket `[cek(), approve pas, supply(7, jumlah, pengguna)]` lewat `wallet_sendCalls` dengan `atomicRequired: true`. Wallet tanpa paket atomik ditolak sejak awal. `bolehSetor()` dibaca ulang, lalu seluruh paket disimulasikan (tanpa mengirim apa pun) sebelum wallet diminta menandatangani | `Setor.tsx`, `lib/dompet.ts`, `lib/setor.ts` |
| Sirene menyala | Penjelasan risiko, kotak centang, `nyatakanPahamRisiko()` sebagai transaksi tersendiri, hitung mundur 60 detik menurut waktu blok terbaru (bukan jam komputer) | `Setor.tsx` (`PanelRisiko`) |
| Tarik dari Aave | `Spoke.withdraw(7, jumlah, pengguna)` langsung ke Aave, **tidak lewat pintu**. "Tarik semua" memakai angka maksimum, sesuai dokumentasi resmi `ISpoke.withdraw`. Selalu ditulis bahwa penarikan bisa gagal (misalnya likuiditas Aave sedang dipinjamkan), dengan angka likuiditas saat ini | `Tarik.tsx` |
| Simulation controls | **Khusus fork lokal** (lihat di bawah) | `PanelSimulasi.tsx`, `simulasi/kendali.ts` |

Sumber fungsi Aave: repo resmi `github.com/aave/aave-v4`, commit `4885a7a` (`ISpoke.sol`, `Spoke.sol`, `Hub.sol`). `withdraw` mengirim USDC ke pemanggil; gagal dengan `InsufficientLiquidity` kalau USDC bebas di Hub tidak cukup, dan `ReservePaused` kalau Aave menjeda pasar.

**Belum dipastikan:** apakah RPC Base mainnet (`mainnet.base.org`) menjawab simulasi paket (`eth_simulateV1`). Di fork lokal berjalan. Kalau tidak tersedia, langkah simulasi dilewati dengan catatan di layar, dan wallet tetap memeriksa paketnya.

## Visual yang menjelaskan (sesi visual)

Halaman dibagi tiga kelompok dengan navigasi lengket di atas: **Weather** (`#cuaca`), **Your position** (`#posisi`), **About** (`#tentang`). Hanya tautan pagar biasa; situs tetap statis dan `#/docs/...` tetap bekerja. Di fork, tanda SIMULATION ikut menempel di navigasi.

| Visual | Data dari kontrak | File |
|---|---|---|
| Barometer skor 0–100, batas 25 dan 50 bertulisan. Unknown: jarum redup putus-putus + "Not judging now" | `ringkasan()` | `Barometer.tsx` |
| Lampu "Toward alert" (4); saat sirene menyala diganti "Toward all-clear". Hitungan dibekukan: ikon jam + batas waktunya | `ringkasan()` + `waktuNilaiTerakhir()` | `LampuSirene.tsx` |
| Batang selisih per saham dengan garis −3%. Merah = tanda `murah` kontrak. "Not counted" dan "pool lemah": tanpa batang, jalur diarsir + keterangan | `semuaRincian()` | `BatangSelisih.tsx` |
| Riwayat skor (32 update terakhir), pita 25/50, penanda sakelar Siaga, celah berarsir untuk akhir pekan, jeda > 2 jam, dan status Unknown; tabel teks lengkap | event `IndeksDiperbarui` dan `SiagaBerubah` | `RiwayatSkor.tsx`, `lib/useRiwayat.ts` |
| "How it works" 3 langkah bergambar | teks rancangan | `CaraKerja.tsx` |

Perhitungan ada di `src/lib/visual.ts` (fungsi murni, diuji di `test/visual.test.tsx`; uji di fork: `test/visual-fork.test.tsx`).

**Hitungan "dibekukan"** dikenali dari fungsi baca `waktuNilaiTerakhir()`: kalau lebih lama dari waktu update terakhir, update terakhir tidak bisa dinilai (aturan `_majukanHitungan` di kontrak).

**Gerak:** jarum bergerak ke skor baru, lampu yang baru menyala menyala satu per satu, kartu status disorot sebentar saat status berubah (plus pengumuman untuk pembaca layar). Semua gerak mati kalau pengaturan "kurangi gerakan" aktif (diperiksa lewat `matchMedia`, ditambah aturan CSS `prefers-reduced-motion`).

**Tangkapan layar** (`web/tangkapan/`, keadaan Clear dan Alert, terang dan gelap, desktop 1280 px dan ponsel 390 px):

```bash
cd web
node scripts/tangkap-layar.mjs clear               # keadaan fork sekarang
node scripts/tangkap-layar.mjs alert --buat-siaga  # klik "Create Alert state" di panel simulasi, lalu tangkap
```

Memakai `playwright` 1.65.0 (devDependency, versi pasti) dengan Chromium tanpa layar milik Playwright sendiri (`npx playwright install chromium-headless-shell`). Peramban ini bukan Chrome pengguna dan selalu mulai dengan profil kosong (tanpa ekstensi, login, atau wallet). Skrip membatalkan setiap permintaan yang bukan ke `127.0.0.1`/`localhost`, lalu melaporkan permintaan yang dibatalkan, galat konsol, dan apakah isi halaman meluber ke samping.

**Belum dipastikan:** riwayat di mainnet. `blokAwalLog` mainnet masih `null` (kontrak belum dipasang), dan belum diketahui berapa rentang blok yang boleh diminta sekaligus dari RPC publik Base (`eth_getLogs`). Mungkin perlu dibaca bertahap. Sampai itu diatur, layar menulis "History is not available".

## Panel "Simulation controls" (KHUSUS fork lokal)

Untuk latihan dan video demo. Tombol: majukan waktu 30 menit, majukan waktu 60 detik, panggil `update()`, buat keadaan Siaga, kembalikan ke keadaan awal.

- **Tidak ada sama sekali di mode mainnet.** Komponennya tidak merender apa pun kalau konfigurasi bukan simulasi. Dibuktikan `test/mainnet.test.tsx`, yang memuat seluruh aplikasi dalam mode mainnet, termasuk saat papan cuaca tampil penuh.
- **Tidak pernah menyentuh jaringan sungguhan.** Setiap permintaan lewat `src/simulasi/kendali.ts`, yang menolak sebelum mengirim apa pun kalau konfigurasi bukan simulasi atau alamat RPC bukan komputer ini (`127.0.0.1` / `localhost`). Juga diuji.
- **Apa yang dipalsukan untuk membuat Siaga (ditulis juga di layar):** hanya *siapa* yang menjeda token. Token saham B20 dijalankan anvil dengan aturan aslinya; fungsi jeda resminya (`pause`, dari `github.com/base/base-std` `src/interfaces/IB20.sol`, commit `b97145b`) hanya boleh dipanggil pemegang `PAUSE_ROLE`. Di fork, akun pemegang `DEFAULT_ADMIN_ROLE` kelima token (`0x38467bE0…72B1`, ditemukan di log publik `RoleGranted` saat AMZNc dibuat, blok 49.145.336) **dipinjam tanpa kunci** (anvil `--auto-impersonate`) untuk memberi `PAUSE_ROLE` ke alamat khusus fork, lalu alamat itu menjeda TRANSFER pada AAPLc, AMZNc, GOOGLc, METAc, MSFTc. Lalu 4 kali: waktu dimajukan 30 menit dan `update()` dipanggil. Kontrak indeks yang dikunci menilai sendiri dan menyalakan sirene. Di mainnet hal ini mustahil.
- **Yang asli:** kontrak IndeksCuaca dan PintuCuaca yang dikunci, token B20, feed Chainlink, pool Aerodrome, Aave, dan Coinbase Smart Wallet seperti pada blok patokan. Harga tidak bergerak di fork; setelah waktu dimajukan berjam-jam, harga resmi tampak beku dan indeks bisa menjawab "Unknown".
- **Kembali ke keadaan awal:** `fork-lokal.sh` mengambil "foto" keadaan (`evm_snapshot`) di akhir dan mencatat nomornya di slot 0 alamat `0x…de92` (hanya di fork). Tombol Reset kembali ke foto itu, langsung membuat foto baru, lalu memuat ulang halaman.
- Catatan: anvil 1.10 ternyata menjalankan token B20 asli. Komentar di `test/fork/ForkDasar.sol` ("precompile … tidak dikenali") berlaku untuk mesin `forge test`, bukan untuk anvil.

## Biaya `update()` di layar

Di fork lokal, harga gas adalah angka bawaan simulator (±1 gwei), sehingga perkiraan biaya sekitar $16. Itu **tidak mewakili Base**, dan di layar diberi label begitu. Di sebelahnya ditampilkan hasil ukur untuk Base mainnet: **±$0,10 per update, ±$4,60 per hari bursa** (48 update). Sumber: `rancangan-indeks.md` Bagian 5 "Biaya" (diukur di fork dengan token asli, harga gas 0,006 gwei, ETH $1.681,67, 24 November 2026), dan `cek-teknis.md` 13.6.

## Isi folder

| File | Isi |
|---|---|
| `src/konfigurasi.ts` | Satu-satunya file konfigurasi |
| `src/teks/en.ts`, `src/teks/id.ts` | Semua teks, Inggris dan Indonesia |
| `src/lib/indeks.ts` | Penafsiran data indeks (fungsi murni, diuji) |
| `src/lib/useIndeks.ts` | Membaca `ringkasan()`, `semuaRincian()`, `bursaTutup()` |
| `src/lib/useDompet.ts`, `src/lib/dompet.ts` | Cuaca dompet; pemeriksaan jumlah, paket setoran, dan penjelasan kegagalan (fungsi murni, diuji) |
| `src/lib/setor.ts` | Mengirim ke wallet: paket setoran, pernyataan paham risiko, penarikan |
| `src/simulasi/kendali.ts` | **Khusus fork lokal**: majukan waktu, update, Siaga, reset (dengan penjaga) |
| `src/dokumen/` | Dokumen bahasa Inggris untuk juri, tampil sebagai halaman |
| `src/lib/wagmi.ts` | Sambungan wallet dan builder code |
| `src/lib/walletSimulasi.ts` | Wallet simulasi **khusus fork lokal** (Coinbase Smart Wallet sungguhan di fork, `executeBatch`) |
| `src/komponen/` | Layar: kepala, papan cuaca, tabel saham, lanjutan (update), tentang dan kaki |
| `src/abi/` | ABI: `IndeksCuaca.ts` dan `PintuCuaca.ts` dibuat otomatis; `luar.ts` dari sumber resmi Aave V4 |
| `scripts/fork-lokal.sh` | Fork lokal: memasang kontrak, smart wallet uji, 10.000 USDC uji, dan "foto" keadaan awal |
| `test/` | Uji otomatis |
