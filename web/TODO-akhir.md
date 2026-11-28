# Pekerjaan tahap akhir (BELUM dikerjakan)

Dicatat 24 November 2026, setelah sesi 2 tampilan web digabung ke `main`.
Semua aturan kerja tetap berlaku: kontrak dikunci (`v1-dikunci`, folder `src/` tidak diubah), tidak ada deploy atau transaksi sungguhan tanpa keputusan pemilik, file ditulis dengan Write/Edit, nama fungsi/paket/alamat hanya dari sumber resmi (kalau tidak bisa dipastikan, tulis "belum dipastikan").

## 1. Klaim tentang Base Account yang BELUM dipastikan

Teks di layar sekarang memuat dua klaim yang belum dipastikan dari sumber resmi untuk mainnet:

| Klaim | Tempat (kunci teks di `src/teks/en.ts` dan `id.ts`) |
|---|---|
| Base Account mendukung paket atomik (dipakai sebagai contoh) | `wallet.baseAccountCatatan`, `setor.ditolakAtomik` ("such as Base Account") |
| Paket yang gagal di Base Account tetap membayar gas | `setor.catatanR4` ("for example Base Account") |

Yang harus dilakukan: pastikan keduanya dari dokumentasi resmi (docs.base.org / dokumentasi Base Account / CDP). Kalau tidak bisa dipastikan, ubah kalimatnya supaya tidak mengklaim (misalnya "a wallet that reports atomic batch support"). Ubah versi Inggris dan Indonesia bersamaan, lalu sesuaikan ujinya.

Catatan: klaim gas pada paket gagal berasal dari temuan audit R-4 (`audit-independen.md`), yang diuji lewat EntryPoint dengan kunci uji, bukan dengan Base Account sungguhan.

## 1b. Builder code (sesi 6A, 25 November 2026, cabang `persiapan-mainnet`)

**TERBUKTI di mainnet dengan Base Account (sesi 7F, 28 November 2026):** setor dan tarik lewat situs keduanya membawa cap. Di kedua transaksi, `callData` UserOp berakhir dengan `…62635f6d626432343373760b0080218021802180218021802180218021` dan `Attribution.fromData` membaca `{ codes: ["bc_mbd243sv"], id: 0 }`. Setor: tx `0xd5f8e71843949b9c130dd67d1a699d233251b1ba6854296570882088cc4124ee`, UserOp `0x556716176d83503fd06346c9fefe6ba2d390b8634daaa8604ff0f193f6a5362a`. Tarik: tx `0x1c65fef9bc2d25b1df90309540e798cd5a540e4ea70a657694a14e24efc3cc76`, UserOp `0xd956beecef2aa1c6cb4791765776e9e02650de5fe79355a159389c973676a998`. Catatan: data transaksi luar (`handleOps` dari bundler ke EntryPoint `0x5FF1…2789`) TIDAK terbaca sebagai cap; ini wajar untuk ERC-4337, cap ada di UserOp. Base Dashboard (apakah aktivitas tercatat) belum diperiksa; hanya pemilik yang bisa membukanya. Rincian di bagian 1c.

Kode proyek `bc_mbd243sv` terisi (`src/konfigurasi.ts`). Akhiran ERC-8021: `0x62635f6d626432343373760b0080218021802180218021802180218021` (kode ASCII, panjang 0x0b, skema 0x00, lalu 16 byte penanda `8021` berulang).

**Sesi 6B (25 November 2026): keputusan pemilik "pilihan 2 dengan cadangan" SUDAH DIKERJAKAN.** Temuan di bawah SELESAI untuk wallet yang mendukung paket; bukti akhir dengan transaksi mainnet sungguhan (terutama Base Account) MASIH MENUNGGU.

| Transaksi | Wallet mendukung paket (atomik "supported"/"ready") | Wallet tanpa paket (cadangan) |
|---|---|---|
| Setor | paket 3 panggilan, kemampuan `dataSuffix: { value, optional: true }` | ditolak (sejak awal; setoran wajib paket atomik) |
| Pernyataan paham risiko | paket SATU panggilan, kemampuan `dataSuffix` | `writeContract` dengan `dataSuffix` (lewat layar tidak terjadi: panel risiko hanya tampil untuk wallet yang mendukung paket) |
| Tarik | paket SATU panggilan, kemampuan `dataSuffix` | `writeContract` dengan `dataSuffix` |
| Update indeks (menu Lanjutan) | paket SATU panggilan, kemampuan `dataSuffix` | `writeContract` dengan `dataSuffix` |

Hasil di fork (`test/builder-code.test.tsx`): lewat wallet simulasi (smart wallet yang mendukung paket), untuk setor, tarik, pernyataan (saat Siaga), dan update, **16 byte terakhir transaksi DI RANTAI = `8021` berulang dan `Attribution.fromData` membaca `bc_mbd243sv`**. Jalur cadangan dengan wallet tiruan tanpa paket (akun biasa): update lewat layar menjadi transaksi biasa yang juga berakhir dengan penanda di rantai. Jalur cadangan yang dipaksa lewat smart wallet: akhiran ada di ujung data dari situs tetapi terkubur di rantai (alasan jalur paket dipilih).
- "Mendukung paket" diukur dengan pemeriksaan yang sama dengan setoran (wallet melaporkan paket atomik "supported" atau "ready"), bukan sekadar "menerima wallet_sendCalls": wallet tiruan wagmi menerima wallet_sendCalls tetapi mengirim panggilan satu per satu dan membuang kemampuan `dataSuffix`, sehingga transaksinya malah tanpa cap.
- Selama pemeriksaan paket masih berjalan ("memeriksa"), jalur cadangan yang dipakai.
- Satu perbedaan kecil di layar: tombol update sekarang menunggu transaksinya selesai sebelum menulis "Update sent." (dulu sesudah wallet mengirim), dan kalau transaksinya batal di rantai, ditulis pesan galat umum yang sudah ada ("The request failed for a reason this page could not identify."). Teks lain tidak berubah.
- Yang belum dipastikan: apakah Base Account dan wallet sungguhan lain menempelkan kemampuan `dataSuffix` (dokumentasi wallet tidak menyebut apa yang terjadi kalau wallet tidak mendukungnya; dengan `optional: true` transaksi tetap jalan, mungkin tanpa cap). Hanya bisa dipastikan dengan transaksi mainnet sungguhan.

**Catatan sesi 6A (sebelum keputusan 6B), untuk sejarah:**

| Transaksi | Cara menandai | Hasil di fork (wallet simulasi = smart wallet) |
|---|---|---|
| Setor (paket atomik) | kemampuan `dataSuffix: { value, optional: true }` di tingkat atas `wallet_sendCalls`; wallet yang menempelkan | 16 byte terakhir transaksi di rantai = `8021` berulang; terbaca `bc_mbd243sv` |
| Pernyataan paham risiko | `dataSuffix` di `writeContract` | data yang dikirim situs ke wallet berakhir dengan akhiran; transaksi di rantai TIDAK |
| Tarik | `dataSuffix` di `writeContract` | sama seperti di atas |
| Update indeks (menu Lanjutan) | `dataSuffix` di `writeContract` | sama seperti di atas |

**TEMUAN sesi 6A (diputuskan di sesi 6B: pilihan 2):** untuk transaksi biasa, smart wallet membungkus data dari situs di dalam `execute(tujuan, nilai, data)`. Data itu disimpan sebagai `bytes` dan diberi bantalan nol sampai kelipatan 32 byte, sehingga penanda `8021` tidak lagi di paling akhir transaksi (terbukti di fork dengan wallet simulasi, dan dengan pembungkusan yang sama di luar fork; pembaca resmi `Attribution.fromData` tidak menemukan kode di transaksi luar). Wallet biasa (EOA, termasuk EOA dengan EIP-7702 yang mengirim transaksi biasa) mengirim data situs apa adanya, jadi di sana penandanya tetap di paling akhir. Apakah Base Account (smart wallet ERC-4337) menempelkan akhiran dengan benar untuk `eth_sendTransaction` BELUM dipastikan; dokumentasi hanya menjelaskan penempelan oleh wallet lewat kemampuan `dataSuffix`. Pilihan:
1. Biarkan (sesuai dokumentasi untuk transaksi biasa; tepat untuk EOA).
2. Kirim juga pernyataan, tarik, dan update lewat `wallet_sendCalls` berisi satu panggilan dengan kemampuan `dataSuffix`, sehingga wallet yang menempelkan akhiran di ujung (untuk smart wallet: di ujung `callData` UserOp). Ini mengubah alur dan ujinya.
3. Pastikan dulu dengan satu transaksi sungguhan di mainnet (butuh keputusan pemilik soal mainnet).

## 1c. Uji sesudah deploy dengan wallet sungguhan (rencana sesi 7C-1, 28 November 2026)

**HASIL Uji A: TERBUKTI (sesi 7F, 28 November 2026).** Ditandatangani pemilik lewat situs mode mainnet dengan Base Account `0x79ac…9eb5`. Diperiksa Claude hanya dengan membaca (PublicNode).

| | Setor 1 USDC | Tarik semuanya |
|---|---|---|
| Tx | `0xd5f8e71843949b9c130dd67d1a699d233251b1ba6854296570882088cc4124ee` (blok 63.330.443, sukses) | `0x1c65fef9bc2d25b1df90309540e798cd5a540e4ea70a657694a14e24efc3cc76` (blok 63.331.939, sukses) |
| UserOp | `0x556716176d83503fd06346c9fefe6ba2d390b8634daaa8604ff0f193f6a5362a` (cocok dengan `UserOperationEvent`, sukses) | `0xd956beecef2aa1c6cb4791765776e9e02650de5fe79355a159389c973676a998` (cocok, sukses) |
| Isi paket (`executeBatch`) | 4 panggilan dalam SATU paket atomik: (1) `USDC.approve(paymaster Coinbase 0x2FAE…FD4c, 5 USDC)` — ditambahkan wallet sendiri, bukan dari situs; (2) `PintuCuaca.cek()`; (3) `USDC.approve(Mag7 Spoke, 1 USDC)`; (4) `Spoke.supply(…)` | 1 panggilan: `Spoke.withdraw(…)` langsung ke Spoke |
| Cap `bc_mbd243sv` di ujung `callData` UserOp | **ya** | **ya** |
| Biaya | 0,00468 USDC (dibayar lewat paymaster Coinbase) | 0,0000017559 ETH (tanpa paymaster) |
| USDC bergerak | 1 USDC ke Hub `0xa4d5…864E` | 0,999999 USDC kembali dari Hub |

**Sisa izin USDC dari `0x79ac…` (blok 63.332.638):** ke paymaster Coinbase **4,99532 USDC** (5 USDC dikurangi biaya 0,00468; jadi di rantai BUKAN tak terbatas, walaupun layar wallet menulis "Unlimited USDC"); ke Mag7 Spoke **0**; ke PintuCuaca **0**. Saldo USDC akun 4,989518. Izin paymaster itu milik wallet, bukan situs; pemilik bisa mencabutnya sendiri kalau mau (misalnya lewat revoke.cash), tidak wajib.

Uji B (Rabby) belum dijalankan.

Tujuan: membuktikan dengan transaksi mainnet sungguhan bahwa (a) setor dan tarik lewat situs berjalan, dan (b) cap builder code `bc_mbd243sv` ikut terbawa, terutama di Base Account (bagian 1b, "belum dipastikan"). Syarat: kedua kontrak sudah dipasang, `src/konfigurasi.ts` sudah diarahkan ke mainnet, sirene padam, dan pemilik memutuskan harinya. Pemilik sendiri yang menandatangani. Claude hanya membaca hasilnya lewat RPC publik.

Saldo terbaca 28 Nov 2026 (blok 63.304.066):

| Wallet | Jenis | ETH | USDC (`0x8335…2913`) | Cukup untuk uji? |
|---|---|---|---|---|
| Base Account `0x79ac7ef6cae94f9816d4a6d2031f5a00fec49eb5` | smart wallet (ada kode 61 byte) | 0,00212 | 4,994 | **ya**: biaya setor/tarik beberapa sen |
| Rabby `0xbb33c7a9aFc3BBe085b86E590Fc2d0a738125963` | akun biasa | 0,0000004 | 0 | **tidak**: perlu ±1 USDC dan ±0,0001 ETH dulu |

**Uji A — Base Account (wajib, bukti bagian 1b):**
1. Buka situs mainnet, sambungkan Base Account.
2. Setor **1 USDC**. Wallet menampilkan satu paket (setujui pemakaian USDC, lalu setor). Catat hash transaksi atau hash operasinya.
3. Periksa di layar: "Your position" ±1 USDC.
4. Tarik semuanya. Catat hashnya.
5. Kirim kedua hash ke Claude. Claude membaca transaksinya (hanya membaca) dan memeriksa apakah `callData` operasi berakhir dengan `…0b0080218021802180218021802180218021` dan terbaca `bc_mbd243sv` (`Attribution.fromData`). Periksa juga Base Dashboard (Builder Code): apakah aktivitasnya tercatat.
6. Catat hasilnya di bagian 1b: "terbukti" atau "tidak tertempel", beserta hash. Kalau tidak tertempel: catat saja, jangan langsung mengubah kode; putuskan dulu bersama pemilik.

**Uji B — Rabby (hanya kalau sudah diisi ±1 USDC + ±0,0001 ETH):**
- Setoran harus **DITOLAK** situs dengan pesan bahwa wallet tidak mendukung paket atomik, kecuali Rabby melaporkan paket "supported"/"ready". Catat mana yang terjadi.
- Kalau setoran berhasil lewat paket, ulangi langkah 2–5 Uji A untuk Rabby. Di wallet biasa, penanda harus berada di paling akhir data transaksi.
- Tarik hanya bisa diuji kalau setoran berhasil.

Batas: uji ini memakai uang sungguhan dalam jumlah kecil (biaya ±$0,01–0,05 per transaksi). USDC kembali utuh sesudah tarik, dikurangi pembulatan Aave (beberapa satuan terkecil).

## 2. Simulasi paket di RPC Base mainnet

**SELESAI (sesi 7D, 28 Nov 2026): didukung.** `eth_simulateV1` di `https://mainnet.base.org` menjawab, dan simulasi paket setor 1 USDC dari Base Account `0x79ac…9eb5` terhadap PintuCuaca dan Aave sungguhan lolos ketiga langkah (hanya membaca). Rincian di `web/README.md` ("Alur yang ada di layar").

Catatan lama: Pastikan apakah RPC Base mainnet (`https://mainnet.base.org`) mendukung `eth_simulateV1`, yang dipakai `simulateCalls` dari viem di `src/lib/setor.ts`.

## 3. Bagian cerita di situs

- **"Under the hood":** cara kerja indeks dan pintu, dengan tautan Basescan ke kedua kontrak dan ke kontrak pihak lain yang dibaca.
- **"Fair questions":** pertanyaan jujur yang mungkin diajukan juri atau pengguna, misalnya "kenapa tidak diaudit pihak luar?", "apa yang terjadi kalau sumber data mati?", dan "siapa yang memanggil update()?". Setiap jawaban berpasangan Inggris/Indonesia.
- **"Proof":** transaksi nyata di Basescan. **SELESAI (sesi 8E, 28 Nov 2026)**, lihat di bawah.

**Sesi 8E: bagian "Proof on Base mainnet" / "Bukti di Base mainnet".** Letak: di About, tepat sesudah "Contract addresses" (`#bukti`), tanpa menu baru (kepala halaman di ponsel sudah sempit, temuan 5I/5J; dan alamat yang dibuktikan ada persis di atasnya). Data di SATU berkas `src/data/bukti.ts`; komponen `src/komponen/Bukti.tsx`; teks `bukti.*` di `en.ts`/`id.ts`; uji `test/bukti-8e.test.tsx`; tangkapan `tangkapan/sesi-8e/` (`node scripts/tangkap-8e.mjs` dengan `npx vite --mode mainnet --port 5174`). Isi: (1) kedua kontrak: alamat, tx pasang, blok, waktu UTC, Basescan `#code` (Exact Match) dan Sourcify, wallet pemasang, "tanpa pemilik/admin"; (2) setor/tarik Base Account dengan label "Test by the project owner, not by a user", hash UserOp, akhiran, cara memeriksa sendiri, dan alat Builder Code Validation (`builder-code-checker.vercel.app`, DITAUTKAN dokumentasi resmi Base bagian "Verify Attribution"; alat pihak lain, situsnya sendiri tidak dibuka); (3) wallet bot `0x508f…DDCD`, transaksi proyek sendiri tanpa builder code; (4) angka hidup `nomorUpdate` dan `waktuUpdateTerakhir` (satu multicall tiap 60 detik, tanpa `eth_getLogs`). Di fork: hanya satu kalimat "bukti hanya ada di mainnet", tanpa tautan.

Pemeriksaan mainnet (hanya membaca, PublicNode, sampai blok 63.428.064): kedua tx pasang sukses dari `0x2F8a…6cf4` dan menciptakan alamat yang benar (07:58:55 dan 07:59:48 UTC); setor/tarik sukses, ke EntryPoint v0.6, `UserOperationEvent` cocok, sender = Base Account, `Attribution.fromData` = `bc_mbd243sv`; `owner()` tidak ada di kedua kontrak; Basescan "Source Code Verified" + "Exact Match" dan Sourcify `exact_match` untuk keduanya. **Temuan:** wallet bot sudah punya 1 transaksi (nonce 1): kiriman 0,0036 ETH ke Rabby pemilik `0xbb33…5963` pada 07:15:49 UTC (tx `0x9f5b8bb2232dcbb18be046873a7e85cdbeaba07d80b851a805100fb03d3980b7`), bukan update; di situs ditulis "plain ETH transfer made while setting up the wallet". `nomorUpdate` = 0 saat diperiksa.

Catatan: "Proof" dan tautan Basescan butuh kontrak yang sudah dipasang di mainnet. **Sejak 28 Nov 2026 kontrak sudah terpasang dan terverifikasi**, jadi bagian ini sekarang bisa dikerjakan (belum dikerjakan; tunggu keputusan pemilik). Transaksi nyata pertama untuk "Proof": dua transaksi pasang, lalu `update()` pertama dan uji setor/tarik (bagian 1c).

## 3b. Riwayat skor di mainnet (dari sesi visual)

**SELESAI (sesi 7D, 28 Nov 2026).** `blokAwalLog` = 63.311.800. RPC publik Base menolak SEMUA `eth_getLogs` (HTTP 429), jadi riwayat dibaca dari PublicNode (`rpcLog`, batas 49.999 blok), mundur per potongan sampai 32 update. Rincian dan kelemahan di `web/README.md` ("Riwayat di mainnet"). Sisa: riwayat bergantung pada satu layanan pihak ketiga; kalau kelak dipasang di internet, pertimbangkan RPC berbayar dengan kunci khusus situs.

Catatan lama: Isi `blokAwalLog` mainnet di `src/konfigurasi.ts` setelah kontrak dipasang, lalu pastikan batas rentang `eth_getLogs` di RPC publik Base.

## 4. Poles tampilan dengan skill Hallmark

**Status (25 November 2026): SELESAI. Cabang `poles-furrow` sudah digabung ke `main` (commit penggabungan `99164b5`, tag `tampilan-v1`).** Rincian di `web/README.md` ("Wajah tampilan") dan `rancangan-tampilan.md` Bagian 10. Sisa yang belum:

- Pemeriksa Hallmark masih mencatat 1 "gagal": tanda pisah di nama status ("Clear — with 2 weak pool readings"). Sengaja dipertahankan karena kalimat itu diperiksa uji; di layar tanda pisahnya tidak digambar.
- Batang selisih masih bergerak lewat `left`/`width` (Hallmark meminta `transform`). Gerak ini diperiksa uji, jadi belum diubah.
- Hallmark menyarankan paling banyak ±80 kata per layar. Teks kejujuran (kelemahan, peringatan) sengaja tidak dipangkas.
- **Sesi poles 2 (aturan warna + susunan per halaman) sudah dikerjakan di cabang yang sama.** Sisa dari sesi itu: halaman "Per-stock details" sedikit lebih tinggi dari satu layar kalau ada baris dengan keterangan panjang; halaman About memang panjang (±2 layar); di ponsel tabel digulir ke samping; grafik riwayat tingginya tetap 210 px.
- **Sesi poles 3 (halaman pembuka: peta cuaca stasiun) sudah dikerjakan di cabang yang sama.** Sisa dari sesi itu: kartu catatan menutupi sebagian utara peta (Montana sampai Maine; tidak ada stasiun di sana); pusaran di pantai barat agak kecil karena berada di tepi kiri peta; di dalam kaca pembesar label kota yang sangat berdekatan (Cupertino dan Santa Clara) bisa bersinggungan; koordinat kota adalah pusat kota dari pengetahuan umum, belum dicocokkan dengan sumber resmi koordinat; `PetaIsobar.tsx` sudah dihapus di sesi poles 5 atas izin pemilik.
- **Sesi poles 5 (kertas milimeter di riwayat, blok jingga dan kartu catatan di About) sudah dikerjakan di cabang yang sama.** Sisa dari sesi itu: judul "About" menempel di kiri hanya selama blok jingga pertama terlihat (lepas saat kartu alamat muncul); tombol simulasi yang mengapung menutupi sedikit sudut kartu saat digulir (hanya di fork); pemeriksa statis Hallmark tidak bisa melihat tiga id yang sekarang diberikan lewat komponen kartu (ketiganya ada dan diuji).
- **Sesi poles 4 (kepala halaman yang menempel, menu bahasa, latar garis angin di halaman pembuka) sudah dikerjakan di cabang yang sama.** Sisa dari sesi itu: di ponsel garis latar tidak digambar; kepala halaman dengan wallet TERSAMBUNG di ponsel (alamat + tombol Disconnect + baris status paket atomik) belum dilihat di layar dan mungkin lebih tinggi dari 120 px; keterangan ikon saat diarahkan memakai `title` bawaan peramban (muncul setelah jeda singkat).
- **Sesi poles 5B (penutup halaman About) sudah dikerjakan di cabang yang sama.** Blok jingga sekarang berakhir di bawah kartu "Full documents"; kalimat "Not financial advice…" ditulis besar di atas garis kaki halaman; alamat kontrak menjadi teks biasa di sebelah kanannya. Sisa: daftar alamat sekarang berada di kaki halaman (elemen `<footer>`), bukan di dalam elemen bagian About, walaupun letaknya tepat di bawah blok jingga About; di jaringan yang punya penjelajah (mainnet) alamat menjadi tautan dan belum dilihat di layar.
- **Sesi poles 5C (merapikan penutup) sudah dikerjakan di cabang yang sama.** Susunan "tangga" dan garis kaki selebar layar; terukur lulus. Sisa: di kepala halaman ponsel versi Bahasa Indonesia, logo dan ikon bola dunia hampir bersentuhan karena tombol "Sambungkan wallet" lebih panjang (tidak meluber, tetapi sempit); pengukuran 2 baris hanya dilakukan pada lebar 1440 px, belum pada lebar desktop lain (misalnya 1280 atau 1920).
- **Sesi poles 5D (kalimat penutup sebesar judul "About"; alamat satu tepi kiri) sudah dikerjakan di cabang yang sama.** Terukur lulus. Sisa: di ponsel kalimat menjadi 6 baris (EN) atau 5 baris (ID) karena ikut ukuran judul About di ponsel (40 px), sehingga hampir memenuhi satu layar; karena baris dibuat seimbang, di desktop kalimat tidak memakai seluruh lebar walaupun lebar maksimumnya penuh; pengukuran hanya pada 1440 px dan 390 px.
- **Sesi poles 5E (kalimat penutup mentok kanan; alamat rata kiri dan rata kanan) sudah dikerjakan, lalu DIGANTI di sesi 5F.** Rata kiri-kanan membuat celah antarkata lebar di 1440 px (EN baris 2 = 3,4× spasi biasa, ID baris 1 = 6,9×); hal itu dilaporkan ke pemilik.
- **Sesi poles 5F: KEPUTUSAN PEMILIK (25 November 2026).** Bagian bawah halaman terlalu ramai, jadi: (1) blok jingga About dihapus seluruhnya, beserta token, garis angin, dan kartu-kartunya; (2) About dan daftar alamat kembali ke susunan sesi poles 4 (commit `8a40f01`), dengan satu perbedaan: "(local fork)" sekali di judul daftar alamat; (3) kalimat penutup rata kiri di semua layar (tidak ada rata kiri-kanan), tetap sebesar judul About dan tetap di atas garis kaki halaman. Catatan sesi 5, 5B, 5C, 5D, dan 5E di atas tentang blok jingga, kartu, dan susunan alamat di penutup TIDAK berlaku lagi; yang tetap berlaku dari sesi 5 hanyalah kertas milimeter di Score history, dan dari 5C garis kaki selebar layar. Sisa: di ponsel kalimat tetap 6 baris (EN) atau 5 baris (ID) karena ikut ukuran judul About di ponsel (40 px); pengukuran hanya pada 1440 px dan 390 px.
- **Sesi poles 5G (25 November 2026): kertas milimeter di belakang kalimat penutup.** Pola yang sama dengan Score history (satu aturan gaya bersama `.kertas-milimeter`, bukan salinan), selebar layar, dari tepi atas penutup sampai tepat di garis kaki; di bawah garis tetap kertas polos; ada juga di halaman dokumen. Kertas milimeter sekarang di TEPAT dua tempat (riwayat dan penutup). Komentar Hallmark yang usang di kepala `gaya.css` dirapikan. Sisa dan kelemahan: (1) kesejajaran pola diukur hanya pada 1440 px dan 390 px; (2) pada layar yang lebih lebar dari 6000 px kertas tidak lagi sampai ke tepi (batas teknik rentang 3000 px, sama seperti Score history sejak sesi 5); (3) kedua kertas tidak bersambung secara tegak: garis mendatar masing-masing mulai dari tepi atas bagiannya sendiri (hanya garis tegak yang sejajar); (4) pada satu kali jalan `npm test`, dua uji fork macet lalu gagal karena fork lokal lambat menjawab; diulang langsung lulus (222/222). Kalau terulang, hidupkan ulang fork.
- **Sesi poles 5H (25 November 2026): perbaikan kertas milimeter Score history di layar sempit.** Kesalahan dari sesi 5G: topeng "lebih samar di kolom kiri" pindah ke selektor dua kelas, sehingga aturan layar sempit yang satu kelas kalah kuat dan topeng tetap aktif di ponsel (terukur: `mask-image` masih gradien; kisi Score history kira-kira 0,27, kisi penutup 0,6). Diperbaiki dengan aturan sekuat aturan topengnya di blok ≤ 960 px, tanpa `!important`; sekarang di ponsel `mask-image: none` dan kedua kertas `opacity` 0,6. Desktop tidak berubah. Dijaga oleh satu uji gaya baru dan syarat ukur (10) di `scripts/tangkap-halaman.mjs --bawah`. Sisa: diukur hanya pada 390 px dan 1440 px (tidak pada lebar di antara, misalnya tepat 960 px); uji gaya membaca teks `gaya.css`, jadi yang benar-benar membuktikan hasil di layar adalah skrip ukurnya.
- **KEPUTUSAN PEMILIK (25 November 2026, sesi 5I): kalimat penutup di ponsel TETAP sebesar judul About** (40 px; 6 baris EN, 5 baris ID). Hal ini bukan lagi "sisa" yang perlu dikerjakan; catatan "Sisa: di ponsel kalimat 6 baris…" di butir sesi 5D dan 5F di atas sudah diputuskan dan tidak perlu ditindaklanjuti.
- **Sesi 5I (25 November 2026): pemeriksaan menyeluruh dan bersih-bersih; TAMPILAN TIDAK DIUBAH.** Folder `tangkapan/sesudah-5/` sampai `sesudah-5f/` dihapus (76 berkas; masih ada di sejarah git, terakhir di commit `cd70ae5`). Skrip baru `scripts/periksa-menyeluruh.mjs`; hasil di `tangkapan/arsip/periksa-5i/` (dipindah di sesi 8C). Yang terukur bersih di semua tangkapan (10 halaman utama, 8 halaman dokumen, 8 dengan wallet simulasi): tidak ada isi meluber ke samping, tidak ada galat konsol, tidak ada permintaan ke luar localhost; judul About menempel (di 1440 px judul tetap di y 117 sementara isi bergeser 497 px). Jumlah baris kalimat penutup (EN): 6 di 390; 3 di 768, 960, 1280, 1440, 1920; (ID): 5 di 390, 2 di 1440. **TEMUAN, menunggu keputusan pemilik (belum diperbaiki):**
  1. **Ponsel, wallet tersambung: ikon bola dunia dan ikon tema menimpa tulisan logo** (EN tumpang 83,7 px; ID 69,4 px). Tangkapan: `4-kepala-tersambung-id-390.png`, `4-kepala-tersambung-en-390.png`.
  2. **Layar tinggi (1920×1080): menu kadang menandai "About" sebagai aktif saat halaman baru dibuka** (5 dari 10 kali buka; di 1440×900 0 dari 10). Tangkapan: `tangkapan/arsip/periksa-5i/menu-aktif-salah-1920-percobaan-2.png` dan empat lainnya di folder yang sama (masih ada).
  3. **Ponsel, wallet tersambung: bagian yang menempel di atas setinggi 137,6 px** (patokan pemilik sekitar 120 px); tanpa wallet 109,6 px. Desktop: 84,8 px tanpa wallet, 100,9 px tersambung. Tangkapan: `4-posisi-layar-clear-id-390.png`.
  4. **Ponsel ID, wallet belum tersambung: kotak logo dan ikon bola dunia bertumpang 4,7 px** (tampak hampir bersentuhan; tidak ada yang terpotong). Tangkapan: `4-kepala-belum-tersambung-id-390.png`.
  5. **Layar sempit (≤ 960 px): di bagian Your position, kartu "Market weather" muncul DI ATAS judul "Your position"**, sehingga tampak seperti milik bagian sebelumnya. Tangkapan: `4-posisi-clear-id-390.png`, `1-utama-en-terang-960.png`.
  6. **Tabel saham perlu digulir ke samping juga di 768 dan 960 px** (lebar isi 998 px; kolom "Flags" terpotong sampai digulir); di ponsel baris saringan juga bergulir ke samping (EN 374 px, ID 425 px dalam wadah 358 px). Tangkapan: `1-utama-en-terang-960.png`, `1-utama-id-terang-390.png`.
  7. **Tombol "Simulation controls" yang mengapung menutupi isi** (khusus fork; tidak ada di mainnet). Tangkapan: `1-utama-en-terang-960-layar-pertama.png`, `5-about-menempel-1440-tengah.png`.
  8. **1920 px: di bawah isi halaman pembuka ada ruang kosong besar, dan bagian Score history sangat lapang.** Tangkapan: `1-utama-en-terang-1920.png`.
  Batas pemeriksaan: hanya Chromium Playwright (bukan Safari atau Firefox, bukan ponsel sungguhan); mode gelap hanya pada 390 dan 1440 px; mode mainnet tidak dipotret; wallet hanya wallet simulasi (alur setor/tarik sampai selesai tidak dijalankan di sesi ini).
- **Sesi 5J (25 November 2026): tiga perbaikan dari pemeriksaan 5I, dan keputusan pemilik untuk sisanya.**
  - Temuan 1 (ikon menimpa logo di ponsel saat wallet tersambung): **SELESAI.** 390 px: tumpang 83,7 px (EN) dan 69,4 px (ID) → tidak ada yang bertumpang; celah logo ke ikon 27,4 px.
  - Temuan 2 (menu kadang menandai "About" saat dibuka di 1920×1080): **SELESAI.** Penyebabnya TERBUKTI lewat rekaman (menu hanya membaca laporan "bagian baru masuk" dan tidak menghitung ulang). Sebelum: 5 dari 10 (sesi 5I) dan 3 dari 10 (diukur ulang); sesudah: 0 dari 10 di 1920 dan 1440.
  - Temuan 3 (bagian menempel 137,6 px di ponsel saat wallet tersambung): **SELESAI.** Sekarang 109,6 px (patokan 120 px).
  - Temuan 4 (ponsel ID tanpa wallet: logo dan bola dunia bertumpang 4,7 px): **SELESAI di 390 px** (celah 36 px).
  - Temuan 5 (kartu ringkasan di atas judul "Your position" pada layar sempit): **SELESAI.** Urutan sekarang judul, kartu, isi lain (dinilai di 390, 920, 960 px).
  - Temuan 6 (tabel saham dan saringan perlu digeser ke samping di tablet dan ponsel): **KEPUTUSAN PEMILIK: dibiarkan.**
  - Temuan 7 (tombol "Simulation controls" menutupi sedikit isi, hanya di fork): **KEPUTUSAN PEMILIK: dibiarkan.**
  - Temuan 8 (ruang kosong di monitor 1920 px): **KEPUTUSAN PEMILIK: dibiarkan.**
  - Batas lebar susunan ringkas kepala halaman: ringkas di ≤ 920 px (dua baris di ≤ 760 px), lengkap mulai 921 px.
  - **SISA:** (a) di 360 px (ponsel kecil) dengan wallet tersambung, kotak logo dan kotak ikon bola dunia masih bertumpang 2,6 px (gambar ikonnya tidak menyentuh logo), dan versi Indonesia tanpa wallet celahnya 6 px, di bawah patokan 8 px: **KEPUTUSAN PEMILIK (sesi 5K, 25 November 2026): dibiarkan.** Butir (b) sampai (e) belum diputuskan: (b) di layar sempit, dari halaman dokumen wallet hanya bisa diputus dengan pindah dulu ke Your position (tautan alamat pendek membawa ke sana); (c) di 921 sampai sekitar 1000 px bagian yang menempel dengan wallet tersambung 103,5 px (di ≥ 1024 px 100,9 px), sudah begitu sebelum sesi ini; (d) urutan baca pembaca layar di Your position pada layar sempit tetap judul, isi, lalu kartu (urutan di layar diatur gaya); (e) pembagian jarak tegak di Your position pada layar sempit sedikit berubah karena susunannya sekarang satu kolom berurutan.
  - Belum diperiksa: peramban selain Chromium, ponsel sungguhan, mode mainnet di layar, mode gelap untuk susunan ringkas, lebar di antara titik ukur.
- Belum ada gambar utama (tempatnya sudah ada: `GAMBAR_UTAMA`).
- **Uji coba pemilik (25 November 2026):** pemilik mencoba sendiri situs di fork lokal, dengan peramban tanpa ekstensi wallet: halaman pembuka dan peta, gulir dan menu aktif, klik menu, bahasa dan tema, lebar jendela, wallet SIMULASI (setor dan tarik), simulasi Alert lalu Reset, halaman dokumen, dan putuskan wallet. Semuanya OK. **Dengan wallet sungguhan di mainnet: BELUM dicoba.**
- **Sesi 5K (25 November 2026): penutup tampilan.** Folder `tangkapan/sebelum-5j/` (66 berkas: kepala halaman sebelum perbaikan 5J dan rekaman penyebab menu) dan tiga berkas `tangkapan/sesudah-5j/menu-aktif-salah-1920-percobaan-1.png` sampai `-3.png` dihapus; semuanya masih ada di sejarah git, terakhir di commit `ba7796f`. (Laporan sesi 5J menyebut lima berkas; yang benar tiga, karena jalan kedua skrip menimpa nomor 2 dan 3.) Cabang `poles-furrow` digabung ke `main` dengan commit penggabungan, diberi tag `tampilan-v1`.
- **PELAJARAN SESI 5K: periksa keadaan fork sebelum menjalankan uji.** Pada jalan uji pertama sesi 5K, 3 uji di `test/alur.test.tsx` gagal karena fork tidak dalam keadaan awal, walaupun sirene padam ("Clear"): saldo wallet uji terbaca 9.999 USDC (seharusnya 10.000) dan nomor blok sudah maju satu (61620005, seharusnya 61620004). Kemungkinan besar itu sisa uji coba manual pemilik (setor/tarik dengan wallet simulasi) yang dilakukan SESUDAH tombol Reset terakhir; urutan persisnya tidak bisa dipastikan lagi.
  - **Tentang tombol Reset** (panel simulasi, fungsi `kembalikanAwal` di `src/simulasi/kendali.ts`): ia mengembalikan SELURUH fork ke "foto" awal (saldo, posisi Aave, nomor blok, sirene, jeda token), bukan hanya sirene. Tetapi apa pun yang dilakukan SESUDAH Reset (setor, tarik, maju waktu) tetap tertinggal sampai Reset ditekan lagi.
  - **Sebelum menjalankan uji, periksa empat hal** (hanya membaca, dari folder `web/`): saldo USDC wallet uji `0x3Fb567EcF2dc0cBf475a0CB92685Bc0cD0D155BF` = 10000000000 (10.000 USDC); posisi Aave wallet itu (`getUserSuppliedAssets(7, wallet)` di Mag-7 Spoke) = 0; nomor blok = 61620004 (keadaan awal fork yang sedang berjalan; berubah kalau fork dihidupkan ulang); sirene padam (`siagaAktif` = false). Kalau salah satu berbeda: tekan Reset di panel simulasi (atau hidupkan ulang fork), lalu periksa lagi.
  - Pemeriksaan "Clear" saja tidak cukup: sirene tidak melihat saldo maupun nomor blok.
- Tangkapan lama dari sesi visual (dulu `web/tangkapan/*.png`) dipindah ke `web/tangkapan/arsip/` di sesi 8C (keputusan pemilik: diarsip, tidak dihapus).

Catatan lama:

- Elemen visual dari sesi visual (barometer, lampu, batang, riwayat, cara kerja, navigasi) juga wajib dipertahankan, beserta padanan teksnya.

Sumber: `github.com/Nutlope/hallmark`. Isi dan cara pakainya belum dibaca, jadi **belum dipastikan**.

- Kerjakan di **cabang terpisah**.
- Audit dulu, dan laporkan hasilnya sebelum mengubah apa pun.
- Pakai mode custom bertema cuaca (warna, huruf, dan logo yang sudah ada di `web/README.md` sebagai titik awal).
- **Semua uji wajib lulus** (uji web dan uji kontrak).
- **Elemen kejujuran tetap ada:**
  - spanduk simulasi;
  - jumlah data pool lemah di samping status;
  - tampilan khusus "Cerah dengan pool lemah";
  - skor dan jumlah saham bermasalah selalu terlihat;
  - "Not financial advice" dan pernyataan tidak berafiliasi di kaki halaman;
  - kalimat "Passing the gate is not a guarantee of safety";
  - peringatan bahwa penarikan bisa gagal;
  - status selalu ditulis dengan teks dan ikon, bukan hanya warna;
  - tidak memakai logo pihak lain dan tidak memakai kata terlarang.

## 5. DAFTAR POLES dari uji mainnet sungguhan (sesi 7F, 28 November 2026) — DIKERJAKAN di sesi 8A

**Sesi 8A (28 November 2026), cabang `persiapan-mainnet`:** keenam butir di bawah dikerjakan; kontrak tidak disentuh (`git diff v1-dikunci -- src/` kosong). Uji: `test/poles-8a.test.tsx` (20 uji). Tangkapan: `tangkapan/arsip/sesi-8a/` (dipindah di sesi 8C; skrip `scripts/tangkap-8a.mjs --fork` dan `--mainnet`).
1. Tombol Deposit: jingga penuh saat jumlah valid (seperti sebelumnya); saat mati sekarang bergaris tinta 2 px, tulisan tebal, lebih lebar (dulu di mode gelap hanya garis tipis). Kalau wallet tersambung, tombol jingga di halaman pembuka menjadi "Your position" (`#posisi`) dan "See the 10 stocks" menjadi tombol biasa; tetap satu tombol jingga.
2. Catatan "If your wallet says “Unlimited USDC”" tepat di bawah formulir setor (teks `setor.izinWallet*`); kalimat alamat diubah dari "Your wallet will show three calls" menjadi "This site sends three calls … Some wallets add a call of their own" karena Base Account terbukti menambah panggilan keempat.
3. Nama: sumber resmi yang terbaca (docs.base.org, "Migrated and Deprecated Products") menulis Base App "Renamed to Coinbase Wallet" dan "Base Account SDK and Smart Wallet" pindah ke "Coinbase Wallet SDK"; paket tetap `@base-org/account`. Tidak tertulis bahwa wallet "Base Account" sendiri berganti nama, dan halaman CDP serta help.coinbase.com gagal dibuka. Jadi tulisan lama TIDAK diubah; hanya catatan baru menulis "Coinbase Wallet / Base Account". Menunggu keputusan pemilik.
4. Tarik: posisi dan saldo ditulis teliti (sampai 6 desimal, `formatUsdcTeliti`); saran "Tarik semuanya" kalau jumlah = posisi atau di atasnya ≤ 0,01 USDC (`saranTarikSemua`), dengan tombol yang mencentangnya; saat dicentang kotak angka bertuliskan "Everything + interest" dan di bawahnya penjelasan posisi + bunga.
5. Sebelum update pertama (`waktuUpdateTerakhir = 0`) alasan per saham "Not measured yet: there has been no update since the contract was deployed."; alasan lama tetap untuk keadaan lain.
6. Score history tanpa grafik (kosong, tidak tersedia, gagal) tidak lagi setinggi satu layar di desktop (1440 px: dari ±815 px menjadi 316 px). Selama memuat tingginya tetap, supaya halaman tidak melompat.

**Daftar asli sesi 7F** (sebelum dikerjakan). Dicatat dari uji setor/tarik pemilik dengan Base Account (bagian 1c). Urut dari yang paling penting untuk pengguna. Tidak ada yang menyentuh kontrak (`src/` tetap dikunci).

1. **Tombol Deposit kurang menonjol.** Di mode gelap hanya berupa garis tipis, dan dari atas halaman jalan ke bagian setor kurang jelas.
2. **Wallet menulis "Unlimited USDC / This app can withdraw all your USDC".** Penyebabnya izin biaya jaringan milik wallet sendiri (`approve` ke paymaster Coinbase `0x2FAE…FD4c` yang ditambahkan wallet ke dalam paket setor), bukan dari situs. Di rantai izinnya 5 USDC, bukan tak terbatas (bagian 1c). Situs perlu penjelasan jujur di dekat tombol setor, atau saran memilih ETH sebagai pembayar biaya.
3. **"Base Account" sekarang disebut "Coinbase Wallet" oleh wallet** ("Base Account is now Coinbase Wallet"). Periksa tulisan di situs (misalnya `wallet.baseAccountCatatan`, `setor.ditolakAtomik`, `setor.catatanR4` di `src/teks/en.ts` dan `id.ts`), dan pastikan nama resminya dulu dari sumber resmi.
4. **Tarik: angka "1" ditolak** karena posisi sebenarnya 0,999999 tetapi tampil "1.00". Saat "Withdraw everything" dicentang, kotak angka kosong tanpa penjelasan.
5. **Tabel per saham sebelum update pertama** menulis alasan "reference price too old, or pause status unreadable" (`tidakDihitung`), padahal sebabnya belum pernah ada update.
6. **Ruang kosong besar di atas "Score history"** saat riwayat masih kosong.

**Temuan sesi 8A (belum diputuskan):** di mode mainnet, SDK Base Account (`@base-org/account`) mencoba mengirim data analitik ke `cca-lite.coinbase.com` saat halaman dibuka, juga TANPA wallet tersambung. Di tangkapan permintaan itu diblokir. Bukan akibat perubahan sesi ini. **→ Diselesaikan di sesi 8B** (bagian 6): dimatikan dengan opsi resmi `preference.telemetry: false`.

## 6. Sesi 8B (28 November 2026): meja kasir, nama wallet, analitik SDK, tabel saham — DIKERJAKAN

Kontrak tidak disentuh (`git diff v1-dikunci -- src/` kosong). Rincian ada di `README.md` ("Meja kasir", "Analitik SDK dimatikan", aturan warna butir 3). Uji: `test/poles-8b.test.tsx`. Tangkapan: `tangkapan/sesi-8b/`.

- **A. Nama wallet:** "Base Account" → "Coinbase Wallet (Base Account)" di semua teks situs (EN/ID). Tombol resmi "Sign in with Base" tidak diubah.
- **B. Analitik SDK:** opsi resmi ada (`preference.telemetry`, bawaan `true`). Dimatikan; dibuktikan dengan Playwright (0 permintaan ke `cca-lite.coinbase.com`; pembanding dengan pengaturan bawaan: ada permintaan). Tidak perlu kalimat di About.
- **C. Tombol jingga "Your position" di pembuka:** tetap (keputusan pemilik).
- **Meja kasir:** satu panel, angka besar, cuaca + gerbang, tab Deposit | Withdraw, satu tombol jingga per tab (pudar + alasan / penuh), langkah 1→2→3, kartu hasil, peringatan inti selalu terlihat, rincian teknis dilipat.
- **Tabel per saham:** pesan kosong sebelum update pertama; penanda status sama dengan peta.

**Keputusan pemilik (diputuskan di sesi 8C, 28 November 2026):**
1. **Tombol "Record that I understand the risk" saat Siaga TETAP bergaris tinta tebal, bukan jingga.** Alasannya: saat sirene menyala, situs tidak boleh mendorong orang melewati peringatannya sendiri; gesekan kecil ini disengaja. Dicatat juga di `README.md` (aturan warna, "Perubahan sesi 8B"). Kode tidak diubah (sudah begitu sejak 8B).
2. **Gambar lama DIPINDAH ke `tangkapan/arsip/`** dengan `git mv` (tidak ada yang dihapus), sesuai kolom "Usulan" di tabel bawah. Tetap di tempat: `sesudah-5g/`, `sesudah-5h/`, `sesi-8b/`.

Jalur yang diperbarui di sesi 8C: `README.md` (bagian tangkapan, pemeriksaan menyeluruh, poles 8A), bagian 4 dan 5 berkas ini, skrip `tangkap-layar.mjs` (tanpa `--ke` → `arsip/`), `tangkap-halaman.mjs` (bawaan `arsip/sesudah-2`), `periksa-menyeluruh.mjs` (bawaan `arsip/periksa-5i`), `tangkap-8a.mjs` (`arsip/sesi-8a`), dan komentar di `test/kepala.test.tsx`. `--ke=` di skrip sekarang menerima awalan `arsip/`. Sesi 8C juga mengembalikan daftar asli sesi 7F (enam butir) yang tersasar ke bawah bagian ini ke bagian 5.

**Gambar lama di `web/tangkapan/` (keadaan sebelum sesi 8C; yang bertanda "arsip" sekarang ada di `tangkapan/arsip/`):**

| Berkas/folder | Isi | Usulan |
|---|---|---|
| 8 berkas di akar `tangkapan/` (`alert-*`, `clear-*`, desktop/ponsel) | Sebelum sesi poles Furrow (tampilan pertama) | arsip |
| `sebelum/` (8) | Sebelum sesi poles Furrow | arsip |
| `sesudah/` (8) | Sesudah sesi poles Furrow | arsip |
| `sesudah-2/` (24) | Sesi poles 2, susunan per halaman | arsip |
| `sesudah-3/` (9) | Sesi poles 3, peta stasiun pertama | arsip |
| `sesudah-4/` (11) | Sesi poles 4, kepala halaman dan latar pembuka | arsip |
| `sesudah-5g/` (20) | Bagian bawah dan About; dirujuk README sebagai "yang berlaku" | tetap (atau arsip sesudah README diubah) |
| `sesudah-5h/` | Score history; dirujuk README | tetap (sama) |
| `periksa-5i/` (±60, 39 MB) | Pemeriksaan menyeluruh sesi 5I, termasuk gejala menu salah | arsip |
| `sesudah-5j/` (49 MB) | Kepala ringkas dan Your position sebelum meja kasir | arsip |
| `sesi-8a/` | Poles 8A; formulir setor/tarik versi lama | arsip (tabel/riwayat masih berlaku untuk Score history) |
| `sesi-8b/` | Sesi ini | tetap |

Catatan: memindah folder = mengubah jalur yang disebut di `README.md` (beberapa tempat) dan di skrip `periksa-menyeluruh.mjs`/`tangkap-*.mjs` (folder tujuan bawaan). Semua gambar tetap ada di sejarah git.
