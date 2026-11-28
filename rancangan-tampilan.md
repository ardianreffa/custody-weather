# Rancangan Tampilan Web

Tampilan web untuk IndeksCuaca dan PintuCuaca.
Versi: 24 November 2026. Status: rancangan disetujui; **sesi 1 dan 2 sudah dibangun di `web/`**. Perubahan sesudah persetujuan dicatat di Bagian 8.
**Sesi 7D (28 Nov 2026):** kontrak terpasang dan terverifikasi di Base mainnet; situs punya mode mainnet (`npm run dev:mainnet`) di samping fork lokal (bawaan). Situs belum dipasang di internet. Lihat `persiapan-deploy.md` bagian 11 dan `web/README.md`.

Kontrak sudah dikunci (tanda git `v1-dikunci`) dan **tidak diubah** oleh pekerjaan ini. Kode web nanti ditaruh di folder terpisah `web/`.

Dokumen terkait: `rancangan-indeks.md` (Bagian 8: kewajiban tampilan), `rancangan-pintu.md` (Bagian 2: syarat bagi aplikasi), `rencana-pindah.md`.

---

## 0. Gambaran besar: papan pengumuman di depan gedung

Kontrak indeks adalah stasiun cuaca, dan kontrak pintu adalah penjaga. Tampilan web adalah **papan pengumuman** di depan gedung:

- Ia **membacakan** apa yang dicatat stasiun cuaca, tanpa menambah atau mengurangi.
- Ia **menyiapkan formulir** setoran untuk pengguna. Pengguna sendiri yang menandatangani formulir itu di wallet-nya.
- Ia **tidak pernah memegang uang**, tidak punya server yang menyimpan data pengguna, dan tidak punya kunci wallet.

Kalau papan ini salah tulis, akibat terburuknya adalah paket setoran gagal atau pengguna melihat angka yang salah. Kontrak di blockchain tetap menjadi penentu terakhir: pintu tetap menolak setoran yang tidak memenuhi syarat, apa pun yang ditampilkan web.

---

## 1. Daftar layar dan isinya

Satu halaman dengan tiga bagian, ditambah bagian "Tentang". Bahasa utama Inggris, dengan tombol **EN / ID** di pojok kanan atas.

### Layar 1 — Papan cuaca (hanya membaca, tanpa perlu wallet)

**Kartu status besar di atas:**

| Isi | Sumber di kontrak | Catatan |
|---|---|---|
| Status: Clear / Watch / Alert / Unknown (Cerah / Waspada / Siaga / Tidak diketahui) | `ringkasan()` → `status_` | Warna dan ikon: hijau / kuning / merah / abu-abu. Selalu disertai tulisan, tidak hanya warna |
| **Jumlah "data pool lemah"**, tepat di samping status | `jumlahPoolLemah_` | **Wajib terlihat** (keputusan pemilik nomor 6). Ditampilkan walau nilainya 0 |
| Skor (0–100) | `skor_` | |
| Saham bermasalah / saham dihitung (misalnya "2 dari 9") | `jumlahBermasalah_`, `jumlahSegar_` | **Selalu terlihat**, termasuk saat sirene padam (keputusan pemilik nomor 5) |
| Pasar buka atau tutup | `pasarBuka_`, dan `bursaTutup(sekarang)` untuk akhir pekan | Dua alasan "tutup" dibedakan: "akhir pekan" dan "harga resmi tidak bergerak (mungkin hari libur)" |
| Waktu update terakhir, dan berapa menit yang lalu | `waktuUpdateTerakhir_` | Kalau lebih dari 2 jam, ditandai "basi" |
| Sakelar Siaga: menyala atau padam | `siagaAktif_` | Ditampilkan terpisah dari status, karena di akhir pekan status "Unknown" padahal sakelar bisa masih menyala |
| Hitungan menuju Siaga dan menuju padam (misalnya "2 dari 4") | `updateSkorTinggiBeruntun_`, `updateSkorRendahBeruntun_` | Supaya orang melihat sirene yang "hampir menyala" |

**"Cerah dengan pool lemah" harus tampak berbeda dari "Cerah" biasa.** Kalau status Cerah atau Waspada **dan** `jumlahPoolLemah` lebih dari 0:

- Kartu status diberi **garis putus-putus** dan pola arsir, bukan warna penuh.
- Label berubah menjadi "Clear — **with 2 weak pool readings**" ("Cerah — **dengan 2 data pool lemah**").
- Di bawahnya muncul kalimat: "Some markets could not be read reliably. A clear status does not mean those markets are healthy."

Analogi: ramalan "cerah" dari stasiun yang dua termometernya pecah tidak sama dengan "cerah" dari stasiun yang semua alatnya utuh. Papan harus jujur soal itu.

**Tabel rincian per saham** (10 baris):

| Kolom | Sumber | Catatan |
|---|---|---|
| Saham (ticker saja, misalnya AAPLc) | `semuaRincian()` → alamat token, dicocokkan dengan daftar | Tanpa logo perusahaan |
| Harga resmi | `hargaChainlink` (8 desimal) | |
| Harga pasar (30 menit) | `hargaTwap` | Kosong kalau data pool lemah atau tidak sah |
| Selisih (%) | dihitung di web: (pasar − resmi) ÷ resmi | Merah kalau ≤ −3% |
| Umur harga resmi | sekarang − `waktuChainlink` | Ditandai kalau lebih dari 12 jam |
| Kedalaman pool | `kedalamanPool` (USDC, 6 desimal) | |
| Tanda: dihitung / murah / **dijeda** / **data pool lemah** | `segar`, `murah`, `dijeda`, `poolLemah` | Tanda berupa tulisan pendek, bukan hanya ikon |
| Total pasokan | `totalPasokan` | Info saja |

Selisih yang ditampilkan dihitung ulang di web dari dua angka kontrak, sehingga bisa berbeda sedikit dari pembulatan kontrak. Yang menentukan "murah" tetap tanda `murah` dari kontrak.

**Tombol "Update now" (opsional, untuk siapa saja):** memanggil `update()` sebagai transaksi biasa. Tombol ini aktif hanya kalau sudah lewat 30 menit sejak update terakhir dan bukan akhir pekan. Dijelaskan bahwa ini membayar gas (±$0,10). Biasanya bot yang melakukannya. Ini **opsional**; kalau tidak disetujui, tombolnya dihapus.

### Layar 2 — Cuaca dompet (perlu wallet tersambung)

Ditampilkan **berdampingan** dengan kartu status indeks: kiri "cuaca pasar", kanan "posisi Anda".

| Isi | Sumber | Status sumber |
|---|---|---|
| Posisi USDC di Aave Mag-7 Spoke | `Spoke.getUserSuppliedAssets(7, wallet)` | Sudah dipakai di uji fork (`test/fork/PintuFork.t.sol`) dan cocok dengan repo resmi `aave/aave-v4` |
| Saldo USDC di wallet | `USDC.balanceOf(wallet)` | Standar ERC-20 |
| Sisa ruang setoran di Spoke | `Hub.getSpokeConfig(7, Spoke).addCap` dan `Hub.getSpokeAddedAssets(7, Spoke)` | Sudah dicek di `cek-teknis.md` Bagian 7 |
| Pernyataan paham risiko: belum ada / menunggu aktif (hitung mundur) / berlaku sampai … / kedaluwarsa | `Pintu.pernyataan(wallet)`, `Pintu.berlakuSampai(wallet)` | |
| "Boleh setor sekarang?" | `Pintu.bolehSetor(wallet)` | |

Kalimat penghubung yang jujur, misalnya: "The index currently shows **Alert**. You hold **1,000 USDC** in this market." Tidak ada kalimat yang menyuruh menarik atau menyetor.

~~Aplikasi **tidak** menampilkan tombol tarik dana (di luar daftar).~~ **Diubah pemilik di sesi 2:** ada tombol tarik dana langsung ke Aave Mag-7 Spoke, tanpa lewat pintu. Lihat Bagian 8.

### Layar 3 — Setor lewat pintu

Formulir jumlah USDC, lalu alur di Bagian 2. Tombol setor **tidak aktif** sampai semua pemeriksaan lolos. Alasannya selalu ditulis, misalnya: "Your wallet cannot run all steps together. Deposits are disabled for this wallet."

Di dekat tombol setor selalu terlihat (keputusan pemilik 5 dan 6): status, skor, jumlah saham bermasalah, dan jumlah data pool lemah. Kalimat tetap: "**Passing the gate is not a guarantee of safety.** The gate only checks the alert switch."

### Layar 4 — Tentang dan kelemahan

- Penjelasan singkat cara kerja indeks dan pintu, dengan analogi stasiun cuaca dan penjaga.
- **Daftar kelemahan:** ringkasan dari `rancangan-indeks.md` Bagian 6 dan `rancangan-pintu.md` Bagian 5, dengan tautan ke dokumen lengkapnya di repo.
- Alamat kedua kontrak, dengan tautan ke penjelajah blok.
- Tautan ke kode sumber dan tanda `v1-dikunci`.

### Yang selalu terlihat di setiap layar (kaki halaman)

- "**Not financial advice.** This is an experimental, unaudited project." / "**Bukan nasihat keuangan.** Ini proyek percobaan yang belum diaudit pihak luar."
- "**Independent project.** Not affiliated with, endorsed by, or sponsored by Coinbase, Base, Aave, Chainlink, Aerodrome, the token issuers, or any company whose stock is referenced."
- Tautan "Known weaknesses" ke Layar 4.

### Aturan kejujuran untuk semua teks

- Tidak memakai logo Coinbase, Base, Aave, Chainlink, Aerodrome, atau perusahaan yang sahamnya disebut. Nama mereka hanya muncul sebagai keterangan fakta (misalnya "price feed: Chainlink", "wallet: Base Account").
- Tidak ada kata "safe", "guaranteed", "protected", "official", atau "approved". Yang dipakai: "warning light", "signal", "not a guarantee".
- Saham hanya disebut dengan ticker token (AAPLc, NVDAc, …), bukan nama perusahaan sebagai merek.
- Status "Unknown" dijelaskan sebagai "the index cannot judge right now", bukan "everything is fine".
- Semua teks Inggris dan Indonesia ditulis berpasangan di satu file, supaya pemilik bisa memeriksa isinya kalimat demi kalimat.

---

## 2. Alur setor langkah demi langkah

Analogi: pengguna mengisi **satu formulir tiga baris** ("periksa penjaga", "izinkan Aave mengambil jumlah pas", "setor"). Formulir itu hanya sah kalau ketiga barisnya berhasil. Web memeriksa dulu semua yang bisa diperiksa sebelum formulir diserahkan, supaya pengguna tidak membayar gas untuk formulir yang pasti ditolak.

### Langkah 1 — Sambungkan wallet

- Pilihan utama: **Base Account** (konektor `baseAccount` dari wagmi, memakai paket `@base-org/account`).
- Pilihan kedua: wallet peramban lain (konektor `injected`), supaya pemeriksaan di Langkah 2 bisa menolaknya dengan jelas kalau tidak mendukung paket atomik.
- Jaringan harus Base (chainId 8453). Kalau bukan, web meminta pindah jaringan dan tidak melanjutkan.

### Langkah 2 — Periksa apakah wallet bisa menjalankan paket atomik

- Web memanggil `wallet_getCapabilities` (lewat `useCapabilities` di wagmi).
- Dilihat kemampuan `atomic` untuk chainId 8453:
  - `supported` → lanjut.
  - `ready` → lanjut. Menurut EIP-5792, wallet wajib meng-upgrade dirinya sebelum menjalankan paket dengan `atomicRequired: true`.
  - `unsupported`, tidak ada, atau panggilannya gagal → **DITOLAK.** Pesan: "This wallet cannot run the deposit steps as one package. To protect you, deposits are disabled for this wallet. Please use a wallet that supports atomic batches, such as Base Account." Tidak ada jalan pintas yang menjalankan langkah satu per satu.
- Dasar resminya: EIP-5792 (status Final) mendefinisikan `atomicRequired` dan kemampuan `atomic`. Dokumentasi Base (`sdks/base-earn/execute-calls`) menulis: "do not silently fall back to sequential transactions for an atomic plan".

### Langkah 3 — Pengguna mengisi jumlah, web memeriksa

Semuanya dibaca dari blockchain, tanpa transaksi:

1. Jumlah lebih dari 0 dan tidak melebihi saldo USDC wallet.
2. Jumlah tidak melebihi sisa ruang setoran di Spoke.
3. **`Pintu.bolehSetor(wallet)`**:
   - `boleh = true` → ke Langkah 5.
   - `boleh = false` (artinya sirene menyala) → ke Langkah 4.
4. Simulasi paket (`eth_call` dari alamat wallet) kalau wallet sudah berupa kontrak. Kalau simulasinya gagal, pesan errornya diterjemahkan (misalnya `SiagaBelumPahamRisiko`) dan tombol tidak aktif. Untuk Base Account yang belum pernah dipakai (wallet-nya belum dibuat di blockchain), simulasi ini tidak bisa dilakukan dan langkah ini dilewati.

### Langkah 4 — Kalau sirene menyala: pernyataan paham risiko

1. **Penjelasan risiko** yang jelas dan pendek, dalam bahasa yang dipilih:
   - apa arti Siaga (setengah pasar yang diamati menunjukkan tanda bahaya selama ±2 jam),
   - angka saat ini (skor, saham bermasalah, pool lemah),
   - bahwa sirene bisa salah ke dua arah,
   - bahwa pernyataan tercatat publik di blockchain dan berlaku 24 jam,
   - bahwa web ini bukan nasihat keuangan.
2. Kotak centang "I have read this", lalu tombol **"Record that I understand the risk"**.
3. Tombol ini mengirim `Pintu.nyatakanPahamRisiko()` sebagai **transaksi tersendiri** dari wallet pengguna, bukan bagian dari paket setoran.
4. Setelah transaksi terkonfirmasi, web membaca `Pintu.pernyataan(wallet)` → `aktifMulai`, lalu menampilkan **hitung mundur sampai `aktifMulai`** (biasanya 60 detik).
   - Hitung mundur memakai waktu dari blockchain (`aktifMulai` dan waktu blok terbaru), bukan jam komputer pengguna. Jam komputer bisa meleset.
   - Kalau pengguna memperbarui pernyataan yang masih berlaku, `aktifMulai` lama dipertahankan oleh kontrak, jadi hitung mundurnya bisa langsung nol. Web cukup membaca angkanya.
5. Setelah hitung mundur selesai, `bolehSetor` diperiksa ulang. Kalau `true`, lanjut ke Langkah 5.

### Langkah 5 — Kirim paket setoran

Satu permintaan `wallet_sendCalls` (lewat `useSendCalls` di wagmi) dengan:

| Isi | Nilai |
|---|---|
| `chainId` | 8453 (Base) |
| `atomicRequired` | `true` (di viem/wagmi: `forceAtomic: true`; fallback ke langkah satu per satu dimatikan) |
| Panggilan 1 | `to: PintuCuaca`, `data: cek()` |
| Panggilan 2 | `to: USDC`, `data: approve(Mag7Spoke, jumlah)`, jumlah **pas** |
| Panggilan 3 | `to: Mag7Spoke`, `data: supply(7, jumlah, wallet)` |
| `capabilities.dataSuffix` | Builder code (Bagian 4), `optional: true` |

Aturan penting:

- `cek()` dipanggil **langsung oleh wallet pengguna** sebagai panggilan pertama di paketnya. Web **tidak pernah** membungkus panggilan lewat Multicall, router, atau kontrak perantara apa pun (syarat di `rancangan-pintu.md` Bagian 2).
- Alamat Spoke, USDC, PintuCuaca, dan nomor reserve 7 **ditulis tetap di kode web**, tidak pernah diambil dari masukan pengguna atau URL.
- Wallet akan menampilkan ketiga panggilan. Web mengingatkan pengguna untuk memeriksa bahwa tujuannya sesuai dengan alamat yang tertulis di Layar 4.

### Langkah 6 — Tunggu hasil

- Web menunggu status paket (`useWaitForCallsStatus` / `wallet_getCallsStatus`).
- Berhasil → tampilkan posisi Aave yang baru dan tautan transaksi.
- Gagal → tampilkan alasannya. Jelaskan bahwa **tidak ada USDC yang berpindah** karena paket batal seluruhnya. Lewat Base Account, operasi yang gagal mungkin tetap membayar gas kecil (temuan audit R-4).
- Ditolak pengguna di wallet (kode `4001`) → kembali ke formulir tanpa pesan yang menakutkan.

### Hal-hal yang sengaja tidak dilakukan web

- Tidak meminta izin USDC "tak terbatas".
- Tidak menjalankan langkah satu per satu, dalam keadaan apa pun.
- Tidak menyimpan data pengguna di server. Pilihan bahasa disimpan di peramban saja.
- Tidak memanggil `update()` otomatis atas nama pengguna.

---

## 3. Pilihan teknologi dan sumber resminya

| Bagian | Pilihan | Versi terbaru (npm, 24 Nov 2026) | Sumber resmi | Status |
|---|---|---|---|---|
| Sambungan wallet, baca kontrak, kirim paket | **wagmi** (React) | 3.7.11 | `github.com/wevm/wagmi`; disarankan docs.base.org (`sdks/migrated-products`): "Build wallet connection, reads, and transactions directly with wagmi and viem" | Dipastikan |
| Pustaka Ethereum di bawahnya | **viem** | 2.58.6 | `github.com/wevm/viem`. Fungsi `sendCalls`, `getCapabilities`, `waitForCallsStatus` ada di `src/actions/wallet/` | Dipastikan |
| Konektor Base Account | `baseAccount` dari **`@wagmi/connectors`** | 8.2.4 | `packages/connectors/src/baseAccount.ts` di repo wagmi (id `baseAccount`, nama "Base Account") | Dipastikan |
| SDK Base Account | **`@base-org/account`** | 2.6.0 | docs.base.org (`sdks/migrated-products`): "The package is still `@base-org/account`, and Coinbase Developer Platform recommends it until the next-generation Coinbase Wallet SDK is ready." Repo: `github.com/base/account-sdk` | Dipastikan dari docs.base.org dan repo. **Halaman dokumentasi CDP (`docs.cdp.coinbase.com`) belum bisa dibuka dari komputer ini**, jadi isinya belum dibaca langsung |
| Builder code | **`ox`** (`Attribution.toDataSuffix` dari `ox/erc8021`) | 1.8.21 | docs.base.org `specifications/builder-codes/for-app-developers` | Dipastikan |
| Penyimpan data baca (dipakai wagmi) | `@tanstack/react-query` | 5.108.4 | Diwajibkan wagmi | Dipastikan |
| Kerangka halaman | **Vite + React + TypeScript**, situs statis tanpa server | Vite 8.3.8 | `github.com/vitejs/vite` | Pilihanku. Alasannya: tidak butuh server, jadi tidak ada data pengguna yang tersimpan, dan bisa dipasang di hosting statis mana pun |
| Dua bahasa | File teks sederhana `en.ts` dan `id.ts` dengan kunci yang sama, tanpa pustaka tambahan | — | — | Pilihanku. Pemeriksaan otomatis memastikan setiap kunci punya dua terjemahan |
| ABI kontrak | Dibuat dari `out/` hasil `forge build` atas tanda `v1-dikunci` | — | Repo ini | Dipastikan |

**Tidak dipakai:** OnchainKit. docs.base.org menyatakannya "Retired… no longer maintained", dan repo-nya diarsipkan.

**Belum dipastikan:**

1. Apakah Base Account melaporkan `atomic: supported` di Base mainnet. Kodenya mendukung, tetapi pernyataan resmi CDP belum terbaca. Ini akan terlihat saat pertama kali menyambungkan Base Account sungguhan.
2. Apakah Base Account mendukung kemampuan `dataSuffix`. Docs.base.org menulis bahwa wallet EIP-5792 "can use the `DataSuffixCapability`", tetapi tidak menyebut Base Account secara khusus. Karena itu dipasang dengan `optional: true`: kalau wallet tidak mendukung, paket tetap jalan tanpa builder code.
3. Tempat hosting web. Belum diputuskan.

---

## 4. Builder codes (cara resmi dari docs.base.org)

**Apa itu:** kode unik (contoh di dokumentasi: `bc_b7k3p9da`) yang ditempelkan di ujung data transaksi, supaya Base bisa mencatat bahwa transaksi itu datang dari aplikasi kita. Standarnya ERC-8021. Kontrak tidak perlu diubah: menurut dokumentasi, "Smart contracts execute normally and ignore the extra data".

Analogi: cap toko di bagian bawah struk. Isi belanjaannya tidak berubah, tetapi semua orang tahu struk itu dari toko mana.

**Langkah resmi:**

1. **Pemilik** mendaftarkan proyek di **Base Dashboard** (`dashboard.base.org`). Kode ada di **Settings → Project Settings → Builder Code**. Ini butuh akun pemilik, jadi **harus dilakukan pemilik**, bukan asisten.
2. Di web: `const DATA_SUFFIX = Attribution.toDataSuffix({ codes: ["<kode>"] })` dari `ox/erc8021`. Butuh viem 2.45.0 atau lebih baru.
3. Untuk paket setoran (`useSendCalls`): kirim lewat kemampuan `capabilities: { dataSuffix: { value: DATA_SUFFIX, optional: true } }`.
4. Untuk transaksi biasa (`nyatakanPahamRisiko()` dan tombol `update()`): kirim `dataSuffix: DATA_SUFFIX` di **setiap** panggilan. Dokumentasi memperingatkan bahwa `dataSuffix` di `createConfig` wagmi **tidak** ikut terkirim lewat wallet yang tersambung (wagmi issue #5248).
5. Periksa hasilnya: 16 byte terakhir data transaksi berisi `8021` berulang. Bisa juga dicek dengan alat resmi yang ditautkan dokumentasi, Builder Code Validation (`builder-code-checker.vercel.app`).

**Catatan dari dokumentasi resmi:**

- Builder code hanya untuk **pencatatan dan analitik**, bukan untuk pembagian uang. Pencetakan kode di registry on-chain sedang dijeda, dan itu tidak memengaruhi pencatatan.
- Builder code tidak membuka identitas pengguna.
- Biaya tambahannya sangat kecil (16 gas per byte).
- Selama kode belum ada, web berjalan tanpa builder code. Kode ditaruh di satu file pengaturan.

**Status (sesi 6A, 25 November 2026, cabang `persiapan-mainnet`):** kode proyek `bc_mbd243sv` terisi di `web/src/konfigurasi.ts`. Akhirannya `0x62635f6d626432343373760b0080218021802180218021802180218021`. Cara pemasangannya sudah ada sejak sesi 2 dan sama dengan dokumentasi: setoran lewat kemampuan `dataSuffix` (`optional: true`) di `wallet_sendCalls`; pernyataan, tarik, dan update lewat `dataSuffix` di setiap `writeContract`. Diuji di fork dengan wallet simulasi (`web/test/builder-code.test.tsx`): setoran berakhir dengan penanda `8021…` dan terbaca `bc_mbd243sv`. **Temuan:** untuk transaksi biasa yang dikirim lewat smart wallet, akhiran ikut terbungkus di dalam `execute(…)` dan diberi bantalan nol, sehingga transaksi di rantai tidak berakhir dengan penanda; untuk wallet biasa (EOA) penandanya tetap di paling akhir. Rincian dan pilihan perbaikan di `web/TODO-akhir.md`.

**Status (sesi 6B, 25 November 2026):** pemilik memilih "pilihan 2 dengan cadangan". Pernyataan, tarik, dan update sekarang dikirim sebagai paket `wallet_sendCalls` berisi SATU panggilan dengan kemampuan `dataSuffix` (`optional: true`) kalau wallet mendukung paket atomik; kalau tidak, `writeContract` dengan `dataSuffix`. Di fork dengan wallet simulasi, keempat jenis transaksi (setor, tarik, pernyataan, update) berakhir dengan penanda `8021…` DI RANTAI dan terbaca `bc_mbd243sv`; jalur cadangan dengan akun biasa juga. Tulisan di layar tidak berubah, kecuali tombol update yang kini menunggu transaksinya selesai. Bukti akhir dengan transaksi mainnet sungguhan masih menunggu.

---

## 5. Cara menguji di fork lokal

Semua uji berjalan di salinan lokal Base (anvil, blok dipatok seperti uji kontrak). Tidak ada transaksi sungguhan, tidak ada uang sungguhan. Akun uji bawaan anvil hanya dipakai di fork lokal.

### Catatan penting: kontrak belum ada di mainnet

IndeksCuaca dan PintuCuaca **belum dipasang di mainnet**. Jadi web untuk sementara hanya bisa menampilkan data dari **fork lokal**, tempat kedua kontrak dipasang oleh skrip uji. Untuk menampilkan data sungguhan kepada juri, kontrak harus dipasang di mainnet, dan itu keputusan terpisah (Bagian 7).

### Yang bisa diuji di lokal

| Uji | Cara |
|---|---|
| **Papan cuaca dengan data asli** | Anvil fork Base di blok patokan → pasang IndeksCuaca dengan `DaftarSaham.semua()` → panggil `update()` → web membaca dari anvil. Angkanya bisa dicocokkan dengan `script/uji-fork.sh` |
| **Semua keadaan tampilan** | Dengan token tiruan di fork (5 token dijeda, seperti uji fork), lalu memajukan waktu anvil: Cerah, Waspada, Siaga, Tidak diketahui (akhir pekan dan pasar tutup), dan **Cerah dengan pool lemah** |
| **Uji otomatis isi layar** | Uji komponen (Vitest) dengan hasil `ringkasan()` dan `semuaRincian()` yang dibuat-buat: memastikan jumlah pool lemah selalu tampil di samping status, "Cerah dengan pool lemah" memakai tampilan berbeda, dan footer selalu ada |
| **Cuaca dompet** | Coinbase Smart Wallet sungguhan dibuat di fork lewat pabrik resminya, diberi USDC uji, lalu posisinya di Aave Mag-7 Spoke dibaca |
| **Isi paket setoran** | Uji otomatis: paket yang disusun web harus persis `[cek(), approve(Spoke, jumlah), supply(7, jumlah, wallet)]`, dengan alamat yang tertulis tetap dan `atomicRequired: true`. Paket itu lalu dijalankan lewat `executeBatch` smart wallet di fork, seperti di `test/fork/PintuFork.t.sol` |
| **Penolakan wallet non-atomik** | Uji otomatis dengan konektor tiruan wagmi (`mock`) yang melaporkan `atomic: unsupported` (atau tidak melaporkan apa-apa): tombol setor harus mati, pesan penolakan harus muncul, dan **tidak ada** permintaan kirim apa pun |
| **Alur sirene menyala** | Di fork: sirene dinyalakan → `bolehSetor` salah → pernyataan dikirim → hitung mundur dibaca dari `aktifMulai` → setelah 60 detik waktu anvil, `bolehSetor` benar → paket berhasil |
| **Builder code** | Uji otomatis bahwa suffix ikut di setiap panggilan, dan diakhiri `8021…8021` |
| **Dua bahasa** | Uji otomatis bahwa setiap kunci teks punya versi Inggris dan Indonesia, dan teks wajib (bukan nasihat keuangan, tidak berafiliasi) ada di keduanya |
| **Kata terlarang** | Uji otomatis yang mencari "safe", "guaranteed", "official", dan sejenisnya di semua teks Inggris |

### Yang TIDAK bisa diuji di lokal

| Bagian | Kenapa |
|---|---|
| **Popup Base Account** (jendela `keys.coinbase.com`, passkey, tanda tangan sungguhan) | Popup itu dijalankan Coinbase di jaringan sungguhan dan butuh passkey pengguna. Fork lokal tidak bisa menirunya |
| **Jawaban `wallet_getCapabilities` dari Base Account sungguhan** | Hanya diketahui saat wallet sungguhan tersambung. Di lokal ditiru |
| **Apakah Base Account menempelkan builder code** (`dataSuffix`) | Hanya bisa dilihat di transaksi sungguhan |
| **Bundler dan paymaster Coinbase** | Layanan jaringan sungguhan. Jalur EntryPoint sudah diuji terpisah di `test/audit/AuditEntryPoint.t.sol`, tetapi dengan tanda tangan kunci uji, bukan passkey |
| **Tampilan di dalam aplikasi Coinbase Wallet** (peramban di dalam aplikasi) | Butuh ponsel dan aplikasi sungguhan |
| **Pencatatan builder code di Base Dashboard** | Butuh transaksi sungguhan dan akun pemilik |

Bagian-bagian ini hanya bisa diperiksa dengan uji kecil di mainnet memakai wallet dan uang sungguhan, setelah kontrak dipasang. Itu **di luar aturan saat ini** dan butuh keputusan pemilik.

---

## 6. Perkiraan lama pengerjaan

Perkiraan dalam "sesi kerja" seperti sesi-sesi sebelumnya (masing-masing beberapa jam), dengan pemeriksaan oleh pemilik di antaranya.

| Tahap | Isi | Perkiraan |
|---|---|---|
| 1 | Kerangka `web/`, pengaturan wagmi dan dua bahasa, ABI dari `v1-dikunci`, skrip fork lokal untuk web | 0,5 sesi |
| 2 | Layar 1 (papan cuaca) dan Layar 4 (tentang dan kelemahan), dengan uji tampilan semua keadaan | 1 sesi |
| 3 | Layar 2 (cuaca dompet) | 0,5 sesi |
| 4 | Layar 3 (alur setor): pemeriksaan atomik, `bolehSetor`, pernyataan, hitung mundur, paket, builder code, dengan uji di fork | 1,5 sesi |
| 5 | Teks Inggris dan Indonesia lengkap, pemeriksaan kata terlarang, aksesibilitas dasar (warna dan tulisan, tampilan ponsel) | 0,5 sesi |
| 6 | Uji ujung ke ujung di fork, perbaikan, dokumen `web/README.md` | 1 sesi |
| **Jumlah** | | **±5 sesi** |

Yang bisa memperlambat: dokumentasi CDP yang masih tidak bisa dibuka, perubahan di wagmi atau `@base-org/account`, dan pemeriksaan teks dua bahasa oleh pemilik.

---

## 7. Yang perlu kamu setujui sebelum aku membangun

1. **Rancangan layar** (Bagian 1), termasuk tampilan khusus "Cerah dengan pool lemah" (garis putus-putus + label tambahan).
2. **Tombol "Update now"** untuk siapa saja. Kalau tidak setuju, tombolnya dihapus dan hanya bot yang memanggil `update()`.
3. **Wallet yang didukung:** Base Account sebagai pilihan utama, ditambah wallet peramban lain yang akan ditolak kalau tidak mendukung paket atomik.
4. **Teknologi:** Vite + React + TypeScript + wagmi + viem + `@base-org/account` + `ox`, situs statis tanpa server.
5. **Builder code:** kamu perlu mendaftar di Base Dashboard dan memberiku kodenya. Sampai itu ada, web berjalan tanpa kode.
6. **Data untuk juri:** kontrak belum ada di mainnet, jadi web hanya bisa menampilkan data fork lokal. Pilihannya:
   - (a) demo dari fork lokal saja (rekaman layar atau dijalankan di komputer), atau
   - (b) pemasangan kontrak ke mainnet. Itu butuh keputusan terpisah, skrip pemasangan, dan wallet milikmu, dan saat ini dilarang aturan.
7. **Tidak ada tombol tarik dana.** Bagian dompet hanya menautkan ke aplikasi Aave.
8. **Perkiraan ±5 sesi.**

Aku berhenti di sini dan menunggu persetujuanmu sebelum membangun apa pun.

---

## 8. Perubahan di sesi 2 (24 November 2026)

### Keputusan baru dari pemilik

1. **Tombol tarik dana** (menggantikan keputusan nomor 7 di Bagian 7). Penarikan langsung ke Aave Mag-7 Spoke dengan fungsi resmi `withdraw(reserveId, amount, onBehalfOf)` dari `aave/aave-v4` (commit `4885a7a`), **tidak lewat pintu**. Di layar selalu tertulis bahwa penarikan bisa gagal, beserta jumlah USDC yang saat ini bebas ditarik di Hub (`getAssetLiquidity`). Jumlah yang melebihi angka itu tidak bisa dikirim. "Tarik semua" memakai angka maksimum: menurut dokumentasi resmi `ISpoke.withdraw`, "providing an amount greater than the maximum withdrawable value signals a full withdrawal".
2. **Panel "Simulation controls"**, khusus fork lokal, untuk latihan dan video demo. Tidak ada sama sekali di mode mainnet (diuji). Rinciannya, termasuk apa yang dipalsukan untuk membuat Siaga, ada di `web/README.md`.

### Tambahan pada alur setor (Bagian 2)

- Sebelum wallet diminta menandatangani, seluruh paket **disimulasikan** dari alamat wallet (`eth_simulateV1` lewat `simulateCalls` dari viem). Kalau simulasi menunjukkan paket akan gagal, tidak ada yang dikirim dan alasannya dijelaskan. **Dipastikan di sesi 7D (28 Nov 2026): RPC Base mainnet mendukung simulasi ini** (paket setor 1 USDC disimulasikan terhadap kontrak sungguhan, lolos). Kalau suatu saat tidak tersedia, langkah ini dilewati dengan catatan di layar.
- Jumlah hanya boleh ditulis dengan titik desimal. Koma ditolak, karena "1,000" berarti seribu dalam bahasa Inggris tetapi satu dalam bahasa Indonesia.

### Cacat yang ditemukan dan diperbaiki

1. **Waktu blok di layar tidak pernah maju.** Di wagmi, `useBlock({ watch: { pollingInterval } })` tanpa `enabled: true` di dalam `watch` berarti tidak memantau sama sekali (`wagmi/src/hooks/useBlock.ts`). Akibatnya "Update terakhir … menit lalu" dan hitung mundur pernyataan membeku. Sudah diperbaiki di `useIndeks.ts` dan `useDompet.ts`.
2. **Papan "berkedip" setiap blok baru.** Saat blok baru datang, data dibaca dengan kunci baru dan sempat kosong, sehingga seluruh bagian di bawah papan (termasuk formulir setor dan pesan hasilnya) dibangun ulang dan isinya hilang. Sekarang angka lama tetap tampil sampai angka baru terbaca (`keepPreviousData` dari `@tanstack/react-query`), dan untuk dompet hanya kalau wallet-nya sama.

### Perkiraan biaya "Update now"

Di fork, harga gas (±1 gwei) jauh di atas Base, sehingga perkiraan ±$16 menyesatkan. Di mode fork perkiraan itu sekarang diberi label "tidak mewakili Base", dan di sebelahnya ditampilkan hasil ukur untuk mainnet: ±$0,10 per update, ±$4,60 per hari bursa (sumber: `rancangan-indeks.md` Bagian 5 "Biaya").

---

## 9. Sesi visual (24 November 2026, cabang `sesi-visual`)

Tujuan: indeks bisa dipahami dalam 10 detik. Setiap gambar hanya memperlihatkan data kontrak. Rinciannya ada di `web/README.md` ("Visual yang menjelaskan").

- **Susunan baru:** tiga kelompok (Weather / Your position / About) dengan navigasi lengket. **Ini mengubah Bagian 1 Layar 2:** cuaca dompet tidak lagi berdampingan dengan kartu status, melainkan pindah ke kelompok "Your position" bersama setor dan tarik. Kotak ringkas di dekat tombol setor (status, skor, saham bermasalah, pool lemah) tetap ada.
- **Barometer, lampu, batang selisih, riwayat, cara kerja:** lihat `web/README.md`. Riwayat dibaca dari event `IndeksDiperbarui` dan `SiagaBerubah`; tidak ada data yang dikarang.
- Baris "Toward alert" / "Toward all-clear" di deretan angka diganti lampu (hitungan tetap tertulis).
- ~~**Belum dipastikan:** pembacaan riwayat di RPC publik Base mainnet (batas rentang `eth_getLogs`).~~ **Sesi 7D (28 Nov 2026):** RPC publik Base menolak semua `eth_getLogs`; riwayat dibaca dari PublicNode (≤ 49.999 blok per permintaan), mundur per potongan. Rincian di `web/README.md`.

---

## 10. Sesi poles tema Furrow (24 November 2026, cabang `poles-furrow`)

Tujuan: menghilangkan ciri "buatan mesin" tanpa mengubah isi, sambungan, atau kontrak (`src/` tidak disentuh). Rincian huruf, warna, dan permukaan ada di `web/README.md` ("Wajah tampilan").

- **Audit Hallmark sebelum poles** (pemeriksa statis): 10 gagal, 3 refleks, 9 peringatan. Sesudah: 1 gagal (tanda pisah di nama status, dipertahankan demi uji), 2 refleks (angka sumbu memakai huruf mono, memang angka), 1 peringatan.
- **Yang dihilangkan:** label kecil kapital di atas judul dan judul ganda; kotak bersudut bulat yang seragam; lencana pil; deretan kartu angka; kartu lampu dengan ruang kosong; tiga kartu "How it works" berpanah.
- **Perubahan susunan (mengubah Bagian 9):** lampu menuju sirene pindah ke dalam lembar status (status → lampu → empat sel angka). "Update terakhir" pindah ke kepala lembar. Judul kelompok "Weather" dan judul "Your position" yang ganda sekarang hanya untuk pembaca layar.
- **Yang tetap:** semua elemen kejujuran di `web/TODO-akhir.md` bagian 4, semua visual sesi visual beserta padanan teksnya, dua bahasa, mode gelap, "kurangi gerakan", semua `data-testid`.
- **Belum:** lihat daftar sisa di `web/TODO-akhir.md` bagian 4.

---

## 11. Sesi poles 2: aturan warna dan susunan per halaman (24 November 2026, cabang `poles-furrow`)

Rinciannya di `web/README.md` ("Aturan warna" dan "Susunan per halaman"). Kontrak tidak disentuh.

- **Aturan warna lima tingkat:** kertas (dominan), tinta (teks dan data), jingga (hanya ajakan dan merek, satu tombol per layar), warna status (hanya elemen status, dibuat lebih lembut), ungu (hanya simulasi).
- **Susunan (mengubah Bagian 9 dan 10):** lima halaman. Status menjadi judul halaman pembuka; lampu, skor, pasar, dan sakelar pindah ke kartu catatan yang mengapung di atas peta isobar. Bagian "Pool price vs reference price" dilebur ke dalam tabel saham (kolom "Difference"), dengan saringan All / Flagged / Weak pool / Not counted. Ringkasan cuaca di dekat setor pindah ke kolom kanan yang menempel. Panel simulasi menjadi tombol mengapung di pojok.
- **Keputusan yang perlu diketahui pemilik:** tombol ajakan di pembuka adalah "See the 10 stocks" (melihat data), bukan ajakan menyetor; "Connect wallet" di kepala menjadi tuts biasa supaya hanya ada satu tombol jingga per layar. Warna merah pada selisih sekarang hanya mengikuti tanda `murah` dari kontrak (dulu kolom angka memakai hitungan peramban ≤ −3%).
- **Sesi poles 3 (25 November 2026), hanya halaman pembuka:** penanda simulasi berganti dari ungu ke tinta; barometer pindah ke kolom kiri; garis isobar abstrak diganti peta cuaca stasiun Amerika Serikat (10 stasiun di kota kantor pusat, garis angin yang berpusar di stasiun bertanda, kaca pembesar, kartu catatan berhalaman). Rincian dan sumber data di `web/README.md` ("Ciri khas") dan `web/LISENSI-PETA.md`. Semua angka tetap dari `ringkasan()` dan `semuaRincian()`; lokasi hanya orientasi dan bukan bagian dari indeks.
- **Sesi poles 4 (25 November 2026):** kepala halaman satu baris yang menempel di semua halaman (logo tulisan "CustodyWeather", menu di tengah, ikon bahasa dan gelap/terang tanpa kotak, Connect wallet), dengan spanduk simulasi ikut menempel di fork; cap simulasi di baris menu dihapus; "Contracts: v1-locked" pindah ke kaki halaman dan About; tombol EN/ID diganti menu bahasa yang daftarnya otomatis dari berkas terjemahan yang lengkap; latar halaman pembuka menjadi garis angin tenang selebar layar yang bersambung dengan garis angin peta (tanpa pusaran). Rincian di `web/README.md` ("Kepala halaman dan latar halaman pembuka").
- **Sesi poles 5 (25 November 2026):** latar bagian "Score history" menjadi kertas milimeter selebar layar; bagian "About" mendapat blok jingga selebar layar (satu-satunya permukaan jingga, permukaan merek) yang berakhir tepat di tengah kartu "Contract addresses", dan seluruh isinya dipindah ke lima kartu catatan bergaya kartu "Market weather". Aturan warna diperbarui. `PetaIsobar.tsx` dan 8 tangkapan yang tidak sengaja terambil dihapus atas izin pemilik. Rincian di `web/README.md` ("Latar Score history dan About").
- **Sesi poles 5B (25 November 2026), mengubah sesi poles 5:** blok jingga About berakhir sedikit di bawah kartu "Full documents" (tidak lagi membelah kartu alamat). Penutup di atas kertas, tepat di atas garis kaki halaman: kalimat "Not financial advice…" ditulis besar di kiri (dipindah dari bawah garis ke atas garis; teks tidak berubah; tepat sekali di setiap halaman termasuk halaman dokumen), dan alamat kontrak sebagai teks biasa tanpa kartu di kanan, dengan versi kontrak di bawahnya. Rincian di `web/README.md` ("Penutup di atas garis kaki halaman").
- **Sesi poles 5C (25 November 2026), merapikan sesi 5B:** penutup bersusun "tangga" (kalimat besar 2 baris di baris atas rata kiri; alamat kontrak dua kolom di baris bawah rata kanan), dan garis kaki halaman membentang selebar layar penuh (kaki halaman dipindah ke luar wadah berlebar tetap). Skrip tangkapan `--bawah` sekarang mengukur dan menilai susunan ini. Rincian di `web/README.md`.
- **Sesi poles 5D (25 November 2026), merapikan sesi 5C:** kalimat penutup memakai token ukuran judul "About" (64 px di 1440 px; 3 baris EN, 2 baris ID); alamat kontrak tidak lagi rata kanan, melainkan dua kolom sama lebar dari tepi kiri yang sama dengan kalimat dan teks kaki halaman; "(local fork)" ditulis sekali di judul daftar alamat (khusus fork). Skrip tangkapan `--bawah` mengukur dan menilai kelima syaratnya. Rincian di `web/README.md`.
- **Sesi poles 5E (25 November 2026), mengubah sesi 5D:** kalimat penutup tidak lagi "baris seimbang"; di layar lebar rata kiri-kanan sehingga mentok ke tepi kanan isi halaman (ponsel tetap rata kiri). Kolom alamat kedua rata kanan di tepi kanan yang sama; kolom pertama tetap rata kiri. Celah antarkata yang melebar akibat rata kiri-kanan dilaporkan dan menunggu keputusan pemilik (lihat `web/TODO-akhir.md`). Rincian di `web/README.md`.
- **Sesi poles 5F (25 November 2026), keputusan pemilik yang MEMBATALKAN sebagian sesi 5 sampai 5E:** bagian bawah halaman terlalu ramai. Blok jingga About dan kartu-kartu catatannya dihapus (tidak ada lagi permukaan jingga di mana pun); About dan daftar alamat kembali ke susunan sesi poles 4 di atas kertas biasa, dengan "(local fork)" sekali di judul daftar alamat; kalimat penutup rata kiri di semua layar, tetap sebesar judul About, tetap tepat sekali di setiap halaman di atas garis kaki. Yang tetap dari sesi 5: kertas milimeter di Score history; dari 5C: garis kaki selebar layar. Rincian di `web/README.md`.
- **Sesi poles 5G (25 November 2026):** kertas milimeter yang sama dengan Score history dipasang juga di belakang kalimat penutup, selebar layar, dari tepi atas penutup sampai tepat di garis tinta kaki halaman (di bawah garis tetap kertas polos), di semua halaman termasuk halaman dokumen. Polanya satu aturan gaya bersama (bukan salinan); topeng "lebih samar di kolom kiri" tetap hanya milik Score history. Kertas milimeter jadi ada di TEPAT dua tempat; tidak ada di pembuka, tabel saham, Your position, dan About. Tidak ada warna baru; hiasan saja (`aria-hidden`). Rincian dan pengukuran di `web/README.md`.
- **Sesi 5H (25 November 2026):** perbaikan satu kesalahan sesi 5G: di layar ≤ 960 px topeng kertas milimeter Score history sekarang benar-benar mati, sehingga kedua kertas sama samarnya.
- **Sesi 5I (25 November 2026), bukan sesi poles:** tampilan dibekukan. Kalimat penutup di ponsel diputuskan TETAP sebesar judul About. Tangkapan `sesudah-5/` sampai `sesudah-5f/` dihapus dari folder kerja (masih di sejarah git, commit `cd70ae5`). Pemeriksaan menyeluruh pada enam lebar layar menghasilkan daftar temuan yang menunggu keputusan pemilik; daftarnya di `web/TODO-akhir.md`, tangkapannya di `web/tangkapan/arsip/periksa-5i/` (dipindah ke arsip di sesi 8C).
- **Sesi 5J (25 November 2026), tiga perbaikan dari pemeriksaan 5I:** (A) kepala halaman di layar sempit memakai susunan ringkas: satu tombol wallet pendek ("Connect"/"Sambungkan", atau alamat pendek yang menaut ke Your position); alamat lengkap, tombol putuskan, dan status paket atomik pindah ke bagian Your position dan tidak ikut menempel; batasnya 920 px (dua baris di 760 px ke bawah); desktop tidak berubah. (B) menu aktif dihitung ulang dari posisi semua bagian setiap kali halaman digulir atau isinya berubah (penyebab menu tersangkut di "About" terbukti lewat rekaman). (C) di layar sempit, Your position berurutan judul, kartu ringkasan cuaca, isi lain. Temuan 6, 7, 8 diputuskan pemilik untuk dibiarkan. Rincian di `web/README.md` dan `web/TODO-akhir.md`.
- **Uji:** dua uji disesuaikan karena batang pindah ke dalam baris tabel (tulisan "discounted ≥3%" dan "PAUSED" sekarang dicari di baris yang sama); dua uji baru untuk saringan. Tidak ada pemeriksaan yang dibuang.
