# Tampilan web — Custody Weather / Cuaca Kustodian

Situs statis (tanpa server, tanpa rahasia) untuk IndeksCuaca dan PintuCuaca.
Rancangan: `../rancangan-tampilan.md`. Kontrak yang dibaca: versi dikunci `v1-dikunci` (folder `../src/` tidak diubah).

**Status (sesi 7D, 28 Nov 2026):** kontrak TERPASANG dan TERVERIFIKASI di Base mainnet (`../persiapan-deploy.md` bagian 11). Situs punya dua mode: fork lokal (bawaan, juga untuk semua uji) dan mainnet (`npm run dev:mainnet`). Situs belum dipasang di internet.

## Menjalankan (mode mainnet, hanya untuk melihat)

```bash
cd web
npm run dev:mainnet   # buka http://localhost:5173
```

Membaca kontrak sungguhan di Base mainnet. Fork lokal tidak perlu berjalan. Tidak ada spanduk SIMULATION dan tidak ada panel simulasi. Wallet yang ditawarkan wallet SUNGGUHAN (Base Account dan wallet peramban): tombol setor, tarik, dan update di mode ini mengirim transaksi sungguhan. Situs statis untuk mainnet: `npm run build:mainnet` (hasil di `web/dist/`).

RPC mainnet: `https://mainnet.base.org` untuk semua bacaan biasa; `https://base-rpc.publicnode.com` hanya untuk riwayat skor (event), karena RPC publik Base menolak semua `eth_getLogs` (lihat "Visual yang menjelaskan").

## Menjalankan (fork lokal)

```bash
# terminal 1 — salinan lokal Base di komputer ini (biarkan terbuka)
./web/scripts/fork-lokal.sh

# terminal 2 — tampilan web
cd web
npm install
npm run dev        # buka alamat yang ditampilkan (biasanya http://localhost:5173)
```

Saat terhubung ke fork, halaman menampilkan spanduk berlatar tinta dengan tulisan besar **"SIMULATION · local fork of Base, not mainnet"** (Indonesia: "SIMULASI · salinan lokal Base, bukan mainnet"; sejak sesi 9G, sebelumnya "SIMULATION / LOCAL FORK"), dan hanya wallet simulasi yang ditawarkan. Base Account dan wallet peramban sengaja tidak ditawarkan di fork, karena fork memakai nomor jaringan yang sama dengan Base sungguhan (8453), sehingga wallet sungguhan bisa mengirim transaksi sungguhan.

## Simulasi sirene untuk video demo (sesi 9G, khusus fork lokal)

Panduan lengkap untuk pemilik: `../video/cara-rekam-simulasi.md`. Ringkasnya, dengan fork dan situs menyala:

```bash
cd web
npm run sim:status   # hanya membaca: tabel saham, skor, lampu, sirene
npm run sim:dorong   # jual 6 saham ke pool Aerodrome sampai 4% di bawah Chainlink, maju 30 menit, update #1
npm run sim:update   # maju 30 menit + update (ulangi 3 kali; sirene menyala di update ke-4)
npm run sim:maju60   # maju 60 detik (masa tunggu pernyataan paham risiko)
npm run sim:reset    # kembali ke keadaan awal
```

- Skrip: `scripts/simulasi-sirene.mjs`. Alamat RPC dikunci ke `http://127.0.0.1:<PORT>`, dan skrip berhenti kalau yang menjawab bukan anvil buatan `fork-lokal.sh`. Tidak ada kunci.
- Cara harga turun: **penjualan sungguhan ke pool Aerodrome asli di fork** (fungsi `swap` pool), lewat kontrak pembantu khusus fork `../script/PenjualFork.sol`. Feed Chainlink tidak disentuh. Yang dipinjam: token yang dijual berasal dari saldo Hub Aave, yang di fork dipakai tanpa kunci (mustahil di mainnet); sisanya dikembalikan.
- Spanduk simulasi tidak dirender di mode mainnet (`test/mainnet.test.tsx`, `test/sesi-9g.test.tsx`), dan kalimatnya tidak ikut ke hasil build mainnet: `npm run build:mainnet && node scripts/cek-build-mainnet.mjs`.
- Uji tampilan lengkap: `node scripts/tangkap-9g.mjs` (hasil di `tangkapan/sesi-9g/`, 28 pemeriksaan).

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

- `JARINGAN_AKTIF`: dipilih otomatis. `'base-mainnet'` hanya kalau Vite berjalan dengan `--mode mainnet` (`npm run dev:mainnet`, `npm run build:mainnet`); selain itu `'fork-lokal'`
- alamat IndeksCuaca dan PintuCuaca per jaringan (mainnet: `0x36Db…9151` dan `0x2cfa…8c57`, `blokAwalLog` 63.311.800), RPC event (`rpcLog`) dan rentang blok per permintaan (`rentangLog`)
- `BUILDER_CODE`: kode dari Base Dashboard, `bc_mbd243sv` (sejak sesi 6A). Ditempel di setiap transaksi situs (`src/lib/setor.ts`). Setoran selalu paket (`wallet_sendCalls`) dengan kemampuan `dataSuffix` (`optional: true`). Pernyataan, tarik, dan update (sejak sesi 6B): kalau wallet mendukung paket atomik, dikirim sebagai paket berisi SATU panggilan dengan kemampuan yang sama (wallet menempelkan cap di ujung transaksi, juga untuk smart wallet); kalau tidak, `writeContract` dengan `dataSuffix`. Diuji di `test/builder-code.test.tsx`: di fork, 16 byte terakhir transaksi di rantai = `8021` berulang dan terbaca `bc_mbd243sv`. **Terbukti di mainnet (sesi 7F, 28 Nov 2026):** setor (tx `0xd5f8e718…cc4124ee`) dan tarik (tx `0x1c65fef9…3cc76`) dari Base Account membawa cap di ujung `callData` UserOp, terbaca `bc_mbd243sv`. Rincian di `TODO-akhir.md` bagian 1c.

## Wajah tampilan: huruf, warna, susunan

Sejak sesi poles (cabang `poles-furrow`) tampilan memakai **tema Furrow** dari skill Hallmark (`github.com/Nutlope/hallmark`, lisensi MIT, commit `04977e1`), dibuat khas sebagai **buku catatan petugas stasiun cuaca**: kertas manila hangat, garis tinta, lembar catatan untuk status, dan peta isobar di belakang barometer.

**Huruf** (tiga, semuanya SIL Open Font License 1.1, dipasang di dalam situs lewat paket `@fontsource-variable` versi 5.3.0, tidak dimuat dari server luar):

| Untuk | Huruf |
|---|---|
| Judul dan status besar | Red Hat Display, tebal 600, huruf rapat |
| Isi, label, tombol | Red Hat Text, 400 dan 500 |
| Hanya angka dan alamat | Red Hat Mono (digit sama lebar, 0 bergaris) |

Skala huruf: status cuaca paling besar (3,25–6 rem), judul kelompok (2,25–3,5 rem), judul bagian (1,5–1,9 rem), isi (1 rem), keterangan (0,875 rem). Tidak ada label kecil berhuruf kapital di atas judul.

### Aturan warna (sesi poles 2)

Ibarat gedung: **kertas** adalah dindingnya, **tinta** adalah tulisan di dinding, **jingga** adalah satu-satunya pintu yang dicat mencolok, dan **warna status** adalah lampu lalu lintas yang hanya ada di persimpangan.

| Tingkat | Warna | Boleh dipakai untuk | Tidak boleh |
|---|---|---|---|
| 1. Primer (dominan) | Kertas manila dan variannya: `--latar`, `--kartu`, `--latar-3`, `--kisi`, `--garis`, `--kontur` (garis peta) | Latar halaman, lembar, panel, garis halus, garis isobar | |
| 2. Tinta | `--teks`, `--teks-2`, `--redup` | Teks, garis, struktur tabel dan data (termasuk batang "not discounted", garis grafik, tuts terpilih) | |
| 3. Sekunder | Jingga: `--aksen`, `--aksen-pudar` (sesi 8B), `--fokus` | **Hanya** ajakan dan merek: tombol utama, garis penanda menu aktif, cincin fokus, jarum logo, dan (sejak sesi poles 3) **cincin** penanda stasiun yang sedang dipilih di peta. Paling banyak satu tombol jingga per layar. **Sejak sesi 8B:** tombol aksi meja kasir (Deposit, Withdraw, Connect wallet; satu per tab) yang BELUM bisa dipakai berwarna jingga **pudar** (`--aksen-pudar`, garis putus-putus jingga, alasan selalu tertulis di bawahnya); jingga **penuh** = bisa diklik sekarang | Teks, status, angka, data, isian stasiun. **Tidak ada permukaan jingga di mana pun**: jingga tidak pernah menjadi latar bagian apa pun. Blok jingga di About (sesi poles 5) dihapus di sesi poles 5F beserta tokennya (diuji: `--aksen` hanya dipakai di lima aturan ajakan dan merek, dan sebagai latar hanya di tombol utama) |
| 4. Tersier | Status: `--cerah`, `--waspada`, `--siaga`, `--abu` dan latar lembutnya | **Hanya** elemen status: cap status, ikon status, lampu, zona barometer, pita dan titik riwayat, batang/angka/baris/tanda yang ditandai kontrak, garis −3%, sakelar "ON", "Deposits allowed: no", panel risiko saat Siaga | Hiasan, tombol, pesan galat biasa |
| 5. Simulasi = tinta | `--teks` di atas `--latar` (ungu dihapus di sesi poles 3) | Spanduk simulasi berlatar tinta dengan tulisan kertas (di mode gelap otomatis terbalik); cap di navigasi, tombol panel simulasi, dan catatan biaya fork bergaris tinta. Yang membuatnya jelas sebagai simulasi adalah tulisannya ("SIMULATION · local fork of Base, not mainnet", besar sejak sesi 9G) dan garis putus-putus, bukan warna | Apa pun di mainnet |

**Perubahan sesi 8B (jingga pudar), dan alasannya.** Sampai sesi 8A, tombol Deposit yang belum bisa dipakai tidak jingga sama sekali (garis tinta). Di meja kasir, pemilik ingin orang langsung tahu *tombol mana* yang akan dipakai, bahkan sebelum jumlahnya valid. Ibarat lampu tombol lift: pintunya sudah ditandai sejak awal, lampunya baru menyala penuh saat lift siap. Jadi tombol aksi yang mati sekarang jingga pudar, dan bedanya dengan yang aktif bukan hanya warna: garis putus-putus, kursor "tidak boleh", dan alasan tertulis. Aturan "paling banyak satu tombol jingga" tetap: di tiap tab hanya satu (diuji di `test/poles-8b.test.tsx` dan diukur di tangkapan). Karena itu tombol "Record that I understand the risk" di panel risiko sekarang bergaris tinta tebal (`.tombol-tebal`), bukan jingga. **Keputusan pemilik (sesi 8C): tetap tinta tebal, juga saat Siaga, walaupun saat itu pernyataan itulah langkah berikutnya.** Alasannya: saat sirene menyala, situs tidak boleh mendorong orang melewati peringatannya sendiri. Gesekan kecil ini disengaja: tombol pernyataan tidak boleh menjadi "pintu yang dicat mencolok". Jangan diganti jingga tanpa keputusan baru pemilik. Kontras tulisan di atas jingga pudar: 11,0 : 1 (terang), 8,1 : 1 (gelap). Token `--aksen-pudar` hanya dipakai di satu aturan (diuji di `test/latar.test.tsx`).

Akibatnya: tombol "Connect wallet" di kepala sekarang tuts biasa (bukan jingga), pesan hasil kirim dan peringatan tarik memakai kertas dan tinta (bedanya pada tulisan dan tebal garis), dan gambar "How it works" tidak lagi memakai merah. Warna status dibuat lebih lembut (kroma diturunkan) supaya menyatu dengan kertas. Warna tetap tidak pernah menjadi satu-satunya tanda.

**Pengecualian yang diketahui:** tidak ada pemakaian jingga atau warna status di luar perannya. Dua hal yang perlu diketahui: (1) `--kontur` (cokelat garis peta) dipakai untuk garis angin yang tenang dan sebagai aksen kecil di gambar "How it works"; ia termasuk keluarga kertas, bukan warna status. (2) Garis angin yang tertangkap pusaran dan lingkaran mata pusaran berwarna merah bata: itu gambar ulang dari tanda kontrak (elemen status), bukan hiasan.

**Nilai warna** (ditulis sebagai `oklch()` di blok token paling atas `src/gaya.css`; tidak ada warna di luar blok itu):

| Peran | Terang | Gelap ("jaga malam") |
|---|---|---|
| Kertas / lembar / panel | manila `oklch(96% 0.011 85)` / hampir putih / manila tua | cokelat-hitam hangat `oklch(19% 0.008 70)` |
| Tinta (teks, garis, batang, tautan) | `oklch(18% 0.006 60)` | `oklch(94% 0.012 85)` |
| Jingga sinyal | `oklch(70% 0.19 40)`: **hanya isian** tombol utama dan jarum logo, tidak pernah warna tulisan | `oklch(72% 0.17 45)` |
| Cerah / Waspada / Siaga / Tidak diketahui | hijau / kuning tua / merah bata / abu kabut, masing-masing dengan latar lembutnya | versi terang di atas latar gelap |
| Simulasi | tinta (latar tinta, tulisan kertas) | terbalik otomatis (latar terang, tulisan gelap) |

Tema Furrow aslinya hanya punya mode terang; mode gelap dibuat sendiri mengikuti bahan yang sama. Kontras dihitung dengan `node scripts/cek-kontras.mjs` (membaca token dari `gaya.css`): 33 pasangan teks/latar di tiap mode, semuanya minimal 4,5 : 1. Warna tidak pernah menjadi satu-satunya tanda: setiap status punya nama (teks) dan ikon cuaca. "Cerah dengan pool lemah" juga punya garis putus-putus dan arsir; "Tidak diketahui" punya garis bertitik.

**Permukaan** (sengaja tidak seragam): hanya *lembar catatan status*, jendela wallet, dan (sejak sesi 8B) **meja kasir** yang "terangkat" (cincin tinta + bayangan; meja kasir bergaris tinta 2 px dengan kepala bertinta, karena hanya di sana uang bergerak); panel barometer berupa kertas tua dengan garis isobar; tabel berada di "lembar putih" bersudut 3 px; sisanya daftar bergaris langsung di atas kertas (garis tinta di atas, garis halus antar baris). Tanda persegi kecil hanya untuk hal yang menyimpang (paused, discounted, weak pool, stale, not counted); "counted" cukup tulisan.

**Ciri khas (sesi poles 3): peta cuaca stasiun** (`PetaStasiun.tsx`, hitungan di `lib/peta.ts`, uji di `test/peta.test.tsx`). Menggantikan garis isobar abstrak (`PetaIsobar.tsx` sudah dihapus di sesi poles 5).

- **Peta Amerika Serikat** (48 negara bagian daratan), garis tinta tipis. Data: Natural Earth 1:10m (domain publik) lewat paket `world-atlas` 2.0.2 (ISC, devDependency). `npm run peta` membuat `src/data/peta-as.ts`; peta tersimpan di dalam situs. Lisensi: `LISENSI-PETA.md`.
- **10 stasiun**, satu per saham, di kota kantor pusat perusahaannya (`src/data/kantor-pusat.ts`, dengan tautan laporan resmi SEC tiap perusahaan). Hanya untuk orientasi: lokasi bukan bagian dari indeks, dan itu tertulis di peta. Lima kota di sekitar Teluk San Francisco dan dua di sekitar Seattle hampir berimpit, jadi tombolnya dideretkan di sebelah barat dengan garis penunjuk.
- **Tiap stasiun adalah tombol** (kursor, klik, sentuh, Tab) berlabel, misalnya "NVDAc +0.87%". Tiga keadaan dari tanda kontrak, dibedakan bentuk + warna + tulisan: segitiga merah bata = ditandai kontrak; lingkaran hijau = dihitung dan tidak bermasalah; lingkaran putus-putus abu = tidak dihitung atau pool lemah (tidak pernah hijau).
- **Garis angin** tenang kalau tidak ada tanda, dan berpusar di sekitar stasiun yang ditandai kontrak. Ini gambar ulang dari tanda yang sama, bukan data pasar (tertulis di peta). Bergerak perlahan; diam saat "kurangi gerakan" dan saat peta tidak terlihat di layar.
- **Kaca pembesar** memperbesar peta di sekitar stasiun aktif (21× di gugus kota yang berimpit, 7× di kota lain) dan berpindah halus. Stasiun aktif diberi cincin jingga.
- **Kartu catatan** mengapung di kanan atas peta: halaman pertama = ringkasan "Market weather"; saat stasiun diarahkan atau dipilih, berganti ke rincian saham itu (harga resmi, harga pool, selisih, kedalaman pool, tanda, kota). Tombol ‹ › berpindah antar stasiun dan kembali ke ringkasan. Uji memastikan tidak ada stasiun di daerah yang ditutup kartu.
- **Ponsel:** tanpa kaca pembesar; stasiun menjadi daftar tombol dua kolom di bawah peta (ketuk stasiun, kartu berganti).
- Seluruh gambar SVG disembunyikan dari pembaca layar; tiap tombol stasiun punya label lengkap, dan tabel di halaman 2 adalah padanan teks lengkapnya.

**Susunan per halaman (sesi poles 2):** tiap bagian utama terasa seperti satu halaman buku catatan: di desktop kira-kira setinggi satu layar, judul besar rata kiri, visual di kanan, satu titik perhatian. Tidak ada gulir yang dipaksa melompat.

| Halaman | Kiri | Kanan |
|---|---|---|
| 1. Pembuka (`#cuaca`) | Cap status, status sebagai judul sangat besar ("Clear."), jumlah pool lemah tepat di sampingnya, satu kalimat, tombol "See the 10 stocks" (jingga) dan "How it works", kalimat tentang proyek, lalu barometer skor | Peta cuaca stasiun dengan kartu catatan mengapung: ringkasan (skor, saham bermasalah, pasar, sakelar, lampu menuju sirene) atau rincian stasiun yang dipilih |
| 2. Buku saham (`#saham`) | Judul dan penjelasan batang | Saringan All / Flagged / Weak pool / Not counted (dengan jumlahnya). Di bawahnya tabel 10 saham di lembar putih; batang selisih ada di dalam baris (kolom "Difference") |
| 3. Riwayat (`#riwayat`) | Judul, keterangan, legenda, tabel teks | Grafik garis waktu. Latar seluruh bagian: **kertas milimeter** selebar layar (sesi poles 5) |
| 4. Your position (`#posisi`) | **Meja kasir** (sesi 8B): angka, lalu tab Deposit \| Withdraw | Ringkasan cuaca yang ikut menempel saat menggulir (status, skor, saham bermasalah, pool lemah) |
| 5. About (`#tentang`) | Judul "About" (menempel saat digulir) | Di atas kertas biasa, pada lebar baca: cara kerja, tentang, kelemahan, dokumen lengkap, alamat kontrak, versi kontrak. Tanpa kartu dan tanpa latar jingga (sesi poles 5F). Sesudahnya: kalimat penutup, lalu garis kaki halaman |

### Latar "Score history" dan "About" (sesi poles 5)

Uji: `test/latar.test.tsx`. Tangkapan yang berlaku: `tangkapan/sesudah-5g/` (bagian bawah halaman dan About) dan `tangkapan/sesudah-5h/` (bagian Score history). Folder `tangkapan/sesudah-5/`, `sesudah-5b/`, `sesudah-5c/`, `sesudah-5d/`, `sesudah-5e/`, dan `sesudah-5f/` sudah dihapus di sesi 5I (memperlihatkan susunan yang sudah ditinggalkan); semuanya masih ada di sejarah git, terakhir di commit `cd70ae5` (lihat dengan `git show cd70ae5 --stat -- web/tangkapan/sesudah-5f`, atau ambil satu gambar dengan `git show cd70ae5:web/tangkapan/sesudah-5f/<nama berkas> > gambar.png`).

**Kertas milimeter (TEPAT dua tempat: bagian riwayat dan penutup; sejak sesi poles 5G).** Elemen hiasan `.kertas-milimeter` (`aria-hidden`), selebar layar penuh: garis halus tiap 8 px (`--kisi`) dan garis lebih tegas tiap 5 kotak = 40 px (`--garis`), keduanya keluarga kertas; tidak ada warna baru. Pita 25/50 tetap tembus pandang di atas kisi, dan arsiran "tidak ada bacaan" tetap miring sehingga berbeda dari kisi yang tegak lurus. Warna teks tidak berubah.

- **Satu aturan gaya bersama, bukan salinan.** Polanya ditulis sekali di aturan `.kertas-milimeter` dalam `gaya.css`; bagian riwayat (`RiwayatSkor.tsx`) dan penutup (`Kaki` di `Tentang.tsx`) sama-sama memasang elemen berkelas itu. Mengubah polanya di satu tempat mengubah keduanya.
- **Yang khusus riwayat:** topeng "lebih samar di belakang tulisan kolom kiri" (desktop) dan garis bawah ada di aturan `.riwayat > .kertas-milimeter`, jadi tidak ikut ke penutup. Di layar sempit (≤ 960 px) topeng itu **mati** dan kedua kertas sama samarnya (`opacity: 0.6` dari aturan bersama). Karena aturan topeng ditulis dengan dua kelas, di blok layar sempit ia dimatikan dengan selektor yang sama kuatnya (`.riwayat > .kertas-milimeter { mask-image: none; }`), tanpa `!important`. Ini perbaikan sesi poles 5H: sejak sesi 5G sampai 5H topeng itu ternyata masih aktif di ponsel (aturan satu kelas kalah kuat), sehingga kisi Score history tampil kira-kira 0,27 sedangkan kisi penutup 0,6.
- **Posisi pola sama di kedua tempat:** kedua wadah (`.lembar.riwayat` dan `.penutup`) mulai tepat di tepi kiri isi halaman, dan kertasnya direntang 3000 px ke kiri dan kanan dari sana (dipotong tepi layar). 3000 adalah kelipatan 40 dan 8, sehingga garis tegas jatuh tepat di tepi kiri isi halaman.
- **Di penutup:** kertas mulai di tepi atas penutup dan berhenti tepat di garis tinta kaki halaman; teks kecil di bawah garis tetap di atas kertas polos. Karena `Kaki` dirender di semua halaman, kertas penutup ada juga di halaman dokumen `#/docs/...`.
- Tidak ada di halaman pembuka, tabel saham, Your position, dan About (diuji di `test/latar.test.tsx`, `test/visual-fork.test.tsx`, `test/dokumen.test.tsx`).

**About kembali di atas kertas biasa (sesi poles 5F).** Di sesi poles 5 bagian About sempat diberi blok jingga selebar layar dan kartu-kartu catatan; di sesi 5B sampai 5E penutupnya diubah beberapa kali. Pemilik memutuskan bagian bawah halaman terlalu ramai, jadi di sesi 5F:

- **Blok jingga dihapus:** latar jingga, garis angin di atasnya, token `--jingga-merek`, `--jingga-teks`, `--jingga-garis`, pasangan kontrasnya, komponen `KartuTentang.tsx`, dan fungsi `garisTenang()` semuanya dibuang. Tidak ada lagi permukaan jingga di mana pun (diuji).
- **About kembali seperti sesi poles 4** (commit `8a40f01`, ditulis ulang, bukan dipulihkan lewat git): judul "About" di kolom kiri dan menempel; isi di kolom kanan pada lebar baca. Urutannya: How it works (tiga baris bergaris dengan angka besar), About and known weaknesses, Known weaknesses (summary), Full documents, Contract addresses, "Contracts: v1-locked". Sub-judul adalah `<h3>` biasa: tanpa kartu, tanpa kepala tinta, tanpa kisi, tanpa bayangan. `#cara-kerja` dan `#kelemahan` tetap bekerja.
- **Daftar alamat kembali ke dalam About**, bergaya daftar bergaris: garis tinta di atas, garis halus antar baris; nama dan alamat sebaris di desktop, nama di atas alamat di ponsel. Satu hal yang berbeda dari sesi poles 4: "(local fork)" ditulis **sekali di judul** daftar (khusus fork; teks `tentang.alamatFork`), tidak di tiap baris. Di mainnet tulisan itu tidak ada (diuji).
- Tangkapan susunan lama (blok jingga, kartu, penutup "tangga", rata kiri-kanan) sudah dihapus dari folder kerja di sesi 5I dan hanya ada di sejarah git (commit `cd70ae5` dan sebelumnya); yang berlaku ada di `tangkapan/sesudah-5g/`.

### Penutup di atas garis kaki halaman

Komponen `Kaki` (di `Tentang.tsx`) dirender di SEMUA halaman, di luar wadah berlebar tetap, dan berisi dua bagian:

| Bagian | Isi |
|---|---|
| Penutup, di atas kertas milimeter selebar layar (sesi poles 5G), tepat DI ATAS garis tinta | Kalimat "Not financial advice. This is an experimental project that has not been audited by a third party." Teksnya tidak berubah di kedua bahasa. Tidak memuat daftar alamat |
| Di bawah garis tinta (garisnya selebar layar penuh, tebal 2 px) | Keterangan tidak berafiliasi, tautan Known weaknesses dan Audit summary, "Contracts: v1-locked" |

- **Sebesar judul "About":** memakai token ukuran yang sama (`--ukuran-kelompok`), jenis huruf, tebal, jarak antarhuruf, dan tinggi baris yang sama; kalau ukuran judul About diubah, kalimat ikut berubah. Di 1440 px ukurannya 64 px: 3 baris (EN), 2 baris (ID). Di ponsel 40 px: 6 baris (EN), 5 baris (ID).
- **Rata kiri di semua layar** (sesi poles 5F). Tidak ada `text-align: justify` di mana pun: di sesi 5E rata kiri-kanan membuat celah antarkata meregang sampai 6,9× spasi biasa (versi Indonesia), dan pemilik memutuskan untuk kembali ke rata kiri. Yang tetap: lebar penuh isi halaman, tanpa "baris seimbang", `hyphens: none`, dan `text-wrap: pretty` (supaya baris terakhir tidak hanya satu kata).
- Karena kalimat itu ada di komponen yang dirender di semua halaman, ia muncul **tepat sekali** di halaman utama dan di halaman dokumen `#/docs/...` (diuji).
- Hanya tinta dan kertas; tidak ada warna baru.

**Pengukuran** (`node scripts/tangkap-halaman.mjs clear --ke=sesudah-5h --bawah`, dan `--bawah=dokumen`): skrip mengambil satu layar paling bawah dan satu gambar tinggi seluruh bagian About sampai kaki halaman, lalu **mengukur dan menilai** (keluar dengan kode 1 kalau salah): (1) ukuran huruf kalimat = ukuran judul About dalam px; (2) tepi kiri kalimat = tepi kiri teks di bawah garis kaki (selisih paling banyak 1 px); (3) kalimat rata kiri, dan celah antarkata terbesar di tiap baris paling banyak 1,1× spasi biasa (diukur kata demi kata dengan `Range.getClientRects`); (4) baris terakhir lebih dari satu kata; (5) garis kaki dari x = 0 sampai lebar jendela; (6) tidak ada isi meluber; (7) tidak ada latar jingga di bagian About (warna latar yang terhitung untuk bagian itu, semua isinya, dan elemen semunya). Sejak sesi poles 5G ditambah: (8) kertas penutup: tepi kiri yang tampak = 0 dan tepi kanan = lebar jendela; tepi atasnya di atas atau sama dengan tepi atas kalimat; tepi bawahnya = tepi atas garis kaki (selisih paling banyak 1 px); latar terhitungnya memang berpola (`background-image` bukan `none`), polanya dan titik asal mendatarnya sama dengan kertas Score history, dan garis tegasnya jatuh di tepi kiri isi halaman; jumlah kertas milimeter di halaman tepat 2 (riwayat, penutup) di halaman utama dan tepat 1 di halaman dokumen; (9) tidak ada kertas milimeter di bawah garis kaki. Sejak sesi poles 5H: (10) topeng dan kesamaran yang terhitung di peramban: di ponsel `mask-image` kertas Score history = `none` dan `opacity` kedua kertas sama; di desktop kertas Score history bertopeng dan kertas penutup tidak. Hasil 25 November 2026 (sesi 5H), sebelum → sesudah, ponsel 390 px: `mask-image` Score history topeng aktif → `none`; `opacity` 0,6 → 0,6 (penutup: `none`, 0,6, tidak berubah); desktop 1440 px tidak berubah (Score history bertopeng, `opacity` 1; penutup `none`, `opacity` 1); 12 dari 12 tangkapan lulus; bagian Score history ditangkap di `tangkapan/sesudah-5h/` (`…-riwayat-utama-…png`). Jumlah baris kalimat dilaporkan. Hasil 25 November 2026 (sesi 5G): 8 tangkapan halaman utama dan 4 tangkapan halaman dokumen, semuanya lulus; celah antarkata 1× spasi biasa di setiap baris; tidak ada satu pun latar terhitung di bagian About; contoh desktop EN: kertas penutup tampak dari x 0 sampai 1440, y 413,2 sampai 713,4, kalimat mulai y 493,2, garis kaki y 713,4, sisa garis tegas ke tepi isi 0 px. Catatan: penghitung "isi meluber" sengaja tidak menghitung elemen `.kertas-milimeter` (memang dibuat lebih lebar dari layar lalu dipotong); lebar gulir halaman tetap diperiksa.

**Pemeriksaan menyeluruh** (`node scripts/periksa-menyeluruh.mjs`, sesi 5I; hasil di `tangkapan/arsip/periksa-5i/`, dipindah ke arsip di sesi 8C): skrip ini hanya memotret, mengukur, dan melaporkan (tidak menilai lulus/gagal). Ia memotret seluruh halaman utama pada 390, 768, 960, 1280, 1440, dan 1920 px, kedua halaman dokumen, kepala halaman dan bagian Your position dengan wallet simulasi tersambung, panel risiko dalam keadaan Alert (lalu mengembalikan fork ke Clear lewat tombol Reset), dan judul About yang menempel. Angka ukurnya ditulis ke `tangkapan/arsip/periksa-5i/hasil-*.json`. `--bagian=1,2,4,5,menu` memilih bagian. Temuan sesi 5I dicatat di `TODO-akhir.md`.

Sejak sesi 5J skrip itu juga **menilai** (keluar dengan kode 1 kalau gagal), hasil di `tangkapan/arsip/sesudah-5j/` (`node scripts/periksa-menyeluruh.mjs --ke=arsip/sesudah-5j --bagian=1,2,4,5,kepala,menu,posisi`):
- di setiap tangkapan: tidak ada isi meluber, galat konsol, atau permintaan ke luar localhost;
- `kepala`: di 390 px tidak ada yang bertumpang, celah logo ke ikon pertama minimal 8 px, area sentuh 44 px, tidak ada `data-testid` ganda, bagian yang menempel paling tinggi 120 px; di 1440 px tinggi bagian yang menempel sama dengan sesi 5I (84,8 dan 100,9 px, selisih paling banyak 1 px). Lebar lain (360 sampai 1280 px, atau `--lebar=…`) dilaporkan;
- `menu`: 0 dari 10 kali buka yang salah di 1920 dan 1440 px; menu ikut berpindah saat digulir dan saat diklik di 1440 dan 390 px;
- `posisi`: urutan judul, kartu, isi lain di 390, 920, dan 960 px; blok wallet ada dan tidak menempel; tombol Putuskan benar-benar memutus; tautan alamat pendek bekerja dari halaman dokumen.
- `sebab-menu` merekam laporan pengamat peramban (dipakai untuk membuktikan penyebab temuan menu).
Bukti "sebelum perbaikan" sesi 5J (folder `tangkapan/sebelum-5j/` dengan tangkapan kepala halaman dan rekaman `hasil-sebab-menu.json`, serta tiga berkas `menu-aktif-salah-1920-percobaan-*.png` di `tangkapan/sesudah-5j/`) dihapus di sesi 5K; semuanya masih ada di sejarah git, terakhir di commit `ba7796f` (misalnya `git show ba7796f:web/tangkapan/sebelum-5j/hasil-sebab-menu.json`). Tangkapan gejala menu dari sesi 5I masih ada di `tangkapan/arsip/periksa-5i/`. Catatan: kalau `--bagian=menu` dijalankan dan menu ternyata salah, skrip menyimpan tangkapan `menu-aktif-salah-…png` lagi di folder tujuan.

Panel "Simulation controls" sekarang tombol kecil berbingkai tinta putus-putus yang mengapung di pojok kanan bawah (khusus fork). Di ponsel, kiri dan kanan ditumpuk (judul dulu, lalu visual); tabel digulir ke samping di dalam lembarnya.

### Kepala halaman dan latar halaman pembuka (sesi poles 4)

**Kepala halaman** (`Kepala.tsx`, `MenuBahasa.tsx`; uji di `test/kepala.test.tsx`): satu baris yang **menempel di atas** saat digulir, di semua halaman (termasuk halaman dokumen), dengan satu garis tinta tipis selebar layar penuh di bawahnya.

| Tempat | Isi |
|---|---|
| Kiri | Logo berupa tulisan saja: "CustodyWeather" (`NAMA_MEREK` di `konfigurasi.ts`), sama di semua bahasa. Klik = kembali ke atas halaman pembuka. Ikon tab peramban tetap `public/logo.svg` |
| Tengah | Menu Weather / Your position / About; penanda menu aktif tetap garis jingga |
| Kanan | Ikon bola dunia (menu bahasa) dan ikon gelap/terang, keduanya tanpa kotak, lalu Connect wallet. Ikon punya label pembaca layar, keterangan saat diarahkan, area sentuh 44 px, dan cincin fokus |

- **Spanduk simulasi** (khusus fork) berada di dalam bagian yang menempel, di atas kepala, jadi selalu terlihat saat digulir. Cap "SIMULATION / LOCAL FORK" di baris menu dihapus. Di mainnet tidak ada spanduk (diuji).
- **"Contracts: v1-locked"** pindah dari kepala ke kaki halaman, dan disebut di akhir About.
- **Tinggi bagian yang menempel** diukur dan disimpan di variabel CSS `--tinggi-atas`, supaya tautan `#saham`, `#posisi`, dan lainnya berhenti tepat di bawahnya. Terukur: 85 px di desktop, 110 px di ponsel (dengan spanduk).
- **Ponsel dan layar sempit (susunan ringkas, sesi 5J).** Kepala halaman dengan wallet tersambung tidak muat di layar sempit (terukur sebelum diperbaiki: di 390 px ikon menimpa logo sampai 83,7 px dan bagian yang menempel 137,6 px; di 768 px bagian yang menempel 214,9 px). Maka ada tiga jenjang lebar:

  | Lebar | Susunan | Tombol wallet di kepala |
  |---|---|---|
  | ≥ 921 px | Lengkap, satu baris (tidak berubah) | "Connect wallet"; kalau tersambung: alamat pendek + Disconnect, dan baris status paket atomik di bawahnya |
  | 761–920 px | Ringkas, satu baris | SATU tombol pendek (lihat di bawah) |
  | ≤ 760 px | Ringkas, dua baris: baris 1 = logo kiri, ikon bola dunia, ikon tema, tombol wallet; baris 2 = menu rata tengah. Spanduk satu baris (kalimat panjangnya tetap ada untuk pembaca layar) | SATU tombol pendek |

  - **Tombol pendek, belum tersambung:** tulisannya "Connect" (EN) atau "Sambungkan" (ID); label untuk pembaca layar tetap lengkap ("Connect wallet" / "Sambungkan wallet"). Membuka jendela wallet yang sama.
  - **Tombol pendek, tersambung:** alamat pendek (misalnya `0x3Fb5…55BF`) berupa **tautan ke `#posisi`**; labelnya menyebut alamat lengkap dan bahwa wallet tersambung. Bekerja juga dari halaman dokumen.
  - **Alamat lengkap, tombol Disconnect/Putuskan, dan status paket atomik pindah ke bagian Your position** (`WalletPosisi.tsx`, tepat di bawah judul dan kartu ringkasan, sebelum formulir setor). Blok itu bagian dari isi halaman, jadi tidak ikut menempel.
  - **Hanya satu susunan yang dirender** (dipilih komponen lewat `lib/layar.ts`, angka 920 px yang sama dengan `gaya.css`; diuji), jadi tidak ada elemen ganda untuk pembaca layar dan tidak ada `data-testid` ganda.
  - Terukur sesudahnya: di 390 px (EN dan ID, tersambung dan belum) tidak ada yang bertumpang, celah logo ke ikon pertama 27,4 sampai 64,9 px, bagian yang menempel 109,6 px. Desktop 1440 px tetap 84,8 px (tanpa wallet) dan 100,9 px (tersambung).
  - **Sisa di 360 px (ponsel kecil), belum diperbaiki:** dengan wallet tersambung, kotak logo dan kotak ikon bola dunia bertumpang 2,6 px (gambar ikonnya sendiri tidak menyentuh logo); versi Indonesia tanpa wallet celahnya 6 px (di bawah patokan 8 px).
- **Menu aktif** (garis jingga di bawah nama bagian) dihitung dari posisi semua bagian saat itu, dan dihitung ulang setiap kali halaman digulir, ukuran layar berubah, atau isi halaman memanjang (`Navigasi.tsx`, fungsi `kelompokDariPosisi`). Sampai sesi 5I menu hanya membaca laporan "bagian yang baru masuk" dari peramban dan tidak pernah menghitung ulang; di layar setinggi 1080 px itu membuat menu kadang tersangkut di "About" saat halaman baru dibuka (terekam: 3 sampai 5 dari 10 kali buka). Sesudah diperbaiki: 0 dari 10 di 1920×1080 dan 1440×900.
- **Your position di layar sempit (≤ 960 px):** urutannya judul, kartu ringkasan cuaca, lalu isi lainnya (sesi 5J; dulu kartu muncul di atas judul). Desktop tidak berubah.

**Menu bahasa.** Klik bola dunia → daftar bahasa, tiap bahasa ditulis dalam bahasanya sendiri, dengan centang pada yang aktif. Keyboard: Enter/Spasi membuka, panah/Home/End berpindah, Esc menutup dan mengembalikan fokus; klik di luar menutup. **Cara menambah bahasa:** tambahkan SATU berkas di `src/teks/` (salin `id.ts`, terjemahkan, dan di akhir berkas ekspor `bahasa = { kode, nama, teks }` dengan `nama` dalam bahasa itu sendiri). Berkas itu otomatis muncul di menu; tidak ada daftar lain yang perlu diubah. Bahasa yang kuncinya belum lengkap tidak ditampilkan. Jangan menambah terjemahan mesin.

**Latar halaman pembuka** (hanya halaman 1; `garisLatar()` di `lib/peta.ts`): garis angin bergaya sama dengan garis angin peta, membentang selebar layar di belakang kolom kiri dan kanan. Di desktop peta tidak lagi berkotak, dan garis latar berangkat dari titik yang sama dengan garis peta, jadi keduanya bersambung.

- Garis latar **selalu tenang**: fungsinya tidak menerima pusaran sama sekali, dan gambarnya tidak berubah oleh tanda apa pun (diuji). Pusaran tetap hanya di peta, di sekitar stasiun yang ditandai kontrak.
- Lebih samar daripada garis peta, dan makin samar di belakang tulisan kolom kiri (topeng CSS). Warna teks tidak berubah, jadi kontras teks tetap seperti yang diukur `cek-kontras.mjs`.
- Bergerak sangat pelan (9 detik per siklus), diam total saat "kurangi gerakan", berhenti saat tidak terlihat.
- Halaman 2–5 tetap kertas polos. Di ponsel garis latar tidak digambar (peta kembali berkotak dengan garis anginnya sendiri).

**Tempat satu gambar utama:** `GAMBAR_UTAMA` di `src/konfigurasi.ts` (sekarang `null`, tidak tampil apa-apa). Cara mengisinya tertulis di sana.

**Hallmark di proyek ini:** disalin ke `../.claude/skills/hallmark/` (hanya proyek ini, bukan global, tanpa hook). Yang disalin: petunjuk, tema Furrow, `sloplint.mjs`, `sloplint-render.mjs`, `theme.mjs`. Yang sengaja tidak disalin: skrip pemasang dan hook, `imagegen.mjs` (mengirim ke server luar), `capture.mjs`/`picture.mjs` (membuka Chrome). Pemeriksaan statis: `node ../.claude/skills/hallmark/scripts/sloplint.mjs src --genre modern-minimal --scope app`. Pemeriksaan peramban (`--render`) tidak dipakai karena mencari Chrome pengguna dan `puppeteer-core` global; gantinya `scripts/tangkap-layar.mjs`.

**Logo:** buatan sendiri (`public/logo.svg`): piringan barometer dengan jarum dan awan kecil, sekarang berwarna tinta, kertas, dan jarum jingga. Logo Base Account hanya muncul lewat tombol resmi `SignInWithBaseButton` dari paket `@base-org/account-ui` (repo resmi `github.com/base/account-sdk`), di mode mainnet saja. docs.base.org tidak memuat halaman pedoman merek, jadi tombol resmi itu dipakai apa adanya tanpa diubah.

## Dokumen untuk juri

`src/dokumen/known-weaknesses.md` dan `src/dokumen/audit-summary.md` adalah terjemahan bahasa Inggris yang setia dari dokumen asli berbahasa Indonesia (`rancangan-indeks.md` Bagian 6, `rancangan-pintu.md` Bagian 5, `audit-independen.md`).

Keduanya tampil sebagai **halaman di dalam situs** (`#/docs/known-weaknesses` dan `#/docs/audit-summary`), dengan huruf, warna, dan mode gelap/terang yang sama. Dulu keduanya disajikan sebagai file `.md` mentah, dan peramban menebak penyandiannya keliru sehingga tanda pisah tampil sebagai "â€”". Sekarang isinya dimasukkan ke dalam kode situs saat dibangun (UTF-8) dan diubah menjadi HTML dengan paket `marked` 18.1.3 (repo resmi `github.com/markedjs/marked`). Uji `test/dokumen.test.tsx` memastikan halaman itu tidak memuat "â€".

## Alur yang ada di layar

| Bagian | Isi | File |
|---|---|---|
| Meja kasir (sesi 8B) | Papan angka (USDC di wallet, USDC di Aave, cuaca + gerbang), tab Setor \| Tarik, langkah transaksi, kartu hasil; rincian (sisa ruang, pernyataan, `bolehSetor()`) di "See details" | `MejaKasir.tsx`, `CuacaDompet.tsx`, `Transaksi.tsx`, `lib/useDompet.ts` |
| Setor lewat pintu | Paket `[cek(), approve pas, supply(7, jumlah, pengguna)]` lewat `wallet_sendCalls` dengan `atomicRequired: true`. Wallet tanpa paket atomik ditolak sejak awal. `bolehSetor()` dibaca ulang, lalu seluruh paket disimulasikan (tanpa mengirim apa pun) sebelum wallet diminta menandatangani | `Setor.tsx`, `lib/dompet.ts`, `lib/setor.ts` |
| Sirene menyala | Penjelasan risiko, kotak centang, `nyatakanPahamRisiko()` sebagai transaksi tersendiri, hitung mundur 60 detik menurut waktu blok terbaru (bukan jam komputer) | `Setor.tsx` (`PanelRisiko`) |
| Tarik dari Aave | `Spoke.withdraw(7, jumlah, pengguna)` langsung ke Aave, **tidak lewat pintu**. "Tarik semua" memakai angka maksimum, sesuai dokumentasi resmi `ISpoke.withdraw`. Selalu ditulis bahwa penarikan bisa gagal (misalnya likuiditas Aave sedang dipinjamkan), dengan angka likuiditas saat ini | `Tarik.tsx` |
| Simulation controls | **Khusus fork lokal** (lihat di bawah) | `PanelSimulasi.tsx`, `simulasi/kendali.ts` |

Sumber fungsi Aave: repo resmi `github.com/aave/aave-v4`, commit `4885a7a` (`ISpoke.sol`, `Spoke.sol`, `Hub.sol`). `withdraw` mengirim USDC ke pemanggil; gagal dengan `InsufficientLiquidity` kalau USDC bebas di Hub tidak cukup, dan `ReservePaused` kalau Aave menjeda pasar.

**Meja kasir "Your position" (sesi 8B, 28 Nov 2026)** — `MejaKasir.tsx`, `CuacaDompet.tsx` (papan angka), `Setor.tsx`, `Tarik.tsx`, `Transaksi.tsx` (langkah dan kartu hasil); uji `test/poles-8b.test.tsx`; tangkapan `tangkapan/sesi-8b/` (`node scripts/tangkap-8b.mjs --fork`, lalu `--mainnet` dengan `npx vite --mode mainnet --port 5174`). Ibarat loket bank: satu meja, papan angka di atas, dua loket bergiliran di bawah.

| Bagian | Isi |
|---|---|
| Kepala bertinta | "Deposit and withdraw" |
| Papan angka | Besar: "USDC in your wallet" dan "USDC in Aave (Mag-7 Spoke)" (teliti, sampai 6 desimal). Satu baris cuaca: ikon status + nama status + **gate open/closed** dan alasannya (dengan wallet: jawaban `bolehSetor`; tanpa wallet: dari sakelar Siaga). "gate closed" berwarna status Siaga |
| Belum tersambung | Di tempat angka: pesan + SATU tombol jingga "Connect wallet" (membuka jendela wallet yang sama dengan kepala halaman). Tab tetap ada, peringatan tetap terlihat |
| Tab Deposit \| Withdraw | Pola WAI-ARIA Tabs: hanya tab terpilih yang bisa di-Tab, panah kiri/kanan/Home/End berpindah dan memindah fokus; panel lain `hidden` tetapi tetap dirender (isian dan transaksi berjalan tidak hilang). Tautan lama `#setor`/`#tarik` membuka tab yang sesuai |
| Di tiap tab | SATU tombol jingga (pudar + alasan tertulis, atau penuh); di bawahnya langkah "1. Simulate → 2. Approve in your wallet → 3. Recorded on the blockchain" (selalu tertulis; saat berjalan langkah aktif bergaris putus-putus, selesai = centang, berhenti = silang; tinta saja); lalu kartu hasil: jumlah, posisi baru, nomor transaksi + "View on Basescan" (mainnet) |
| Selalu terlihat | Deposit: "Passing the gate is not a guarantee of safety", catatan "Unlimited USDC" (8A), panel risiko saat Siaga. Withdraw: "A withdrawal can fail" (dengan angka likuiditas kalau tersambung) |
| Dilipat di "See details" (tidak dihapus) | Deposit: penjelasan paket tiga langkah, sisa ruang setoran, pernyataan risiko, jawaban gerbang, alamat wallet, deretan alamat kontrak. Withdraw: penjelasan "langsung ke Aave, tidak lewat pintu", alamat Spoke |

**Tabel per saham (sesi 8B):** sebelum update pertama, satu pesan kosong menggantikan 10 baris arsiran (tanpa saringan dan legenda; lembarnya tidak setinggi satu layar). Tidak ada jam pasti; kalimat "bursa sedang tutup" hanya muncul kalau `bursaTutup(waktu blok)` dari kontrak menjawab ya. Dengan data: penanda status sebelum nama saham, bentuk dan warna SAMA dengan stasiun peta (segitiga merah bata / lingkaran hijau / lingkaran putus-putus abu; label untuk pembaca layar), legenda menyebut ketiganya, dan baris "tidak dihitung atau pool lemah" angkanya tinta redup. Tidak ada warna baru.

**Nama wallet (sesi 8B):** semua tulisan "Base Account" di situs menjadi "Coinbase Wallet (Base Account)" (EN dan ID; keputusan pemilik, karena jendela resmi keys.coinbase.com menulis "Base Account is now Coinbase Wallet"). Tombol resmi "Sign in with Base" dari SDK tidak diubah.

**Analitik SDK dimatikan (sesi 8B).** Paket resmi `@base-org/account` 2.6.0 punya opsi `preference.telemetry` ("Whether to enable functional telemetry. @default true", `node_modules/@base-org/account/dist/core/provider/interface.d.ts`); `createBaseAccountSDK` hanya memuat skrip analitik kalau `telemetry !== false` (`dist/interface/builder/core/createBaseAccountSDK.js`). Situs ini sekarang memberi `telemetry: false` (`PREFERENSI_BASE_ACCOUNT` di `src/lib/wagmi.ts`). Bukti peramban (`scripts/tangkap-8b.mjs --mainnet`, `tangkapan/sesi-8b/hasil-mainnet.json`): SDK memang jalan saat halaman dibuka (ada `base-acc-sdk.store` di localStorage), tetapi `window.ClientAnalytics` tidak ada dan permintaan ke `cca-lite.coinbase.com` = 0, juga sesudah jendela wallet dibuka; pembanding di halaman yang sama (SDK versi sama, pengaturan bawaan) langsung meminta `cca-lite.coinbase.com` (diblokir skrip, tidak terkirim). Yang TIDAK diatur situs: apa yang dikirim jendela wallet Coinbase sendiri (keys.coinbase.com) setelah orang memilih masuk dengan wallet itu.

**Bagian Proof (sesi 8E, 28 Nov 2026):** di About sesudah daftar alamat, daftar bergaris yang sama (`.daftar-alamat.daftar-bukti`, sub-judul `<h4>`), hanya tinta dan kertas, tanpa tombol dan tanpa warna baru. Semua hash di `src/data/bukti.ts`. Di fork tanpa tautan. Rincian dan hasil pemeriksaan mainnet: `TODO-akhir.md` bagian 3.

**Poles sesi 8A (28 Nov 2026), dari uji mainnet:** catatan jujur di bawah formulir setor tentang izin USDC yang bisa ditambahkan wallet sendiri untuk biaya jaringan ("Unlimited USDC"); posisi dan saldo ditulis sampai 6 desimal; saran "Withdraw everything" saat jumlah tarik = posisi atau sedikit di atasnya, dan penjelasan saat dicentang; alasan "belum ada update" di tabel saham sebelum update pertama; Score history tanpa grafik tidak lagi setinggi satu layar; tombol Deposit yang mati tetap bergaris tinta tebal; tombol jingga di pembuka menuju "Your position" saat wallet tersambung. Rincian: `TODO-akhir.md` bagian 5. Tangkapan: `tangkapan/arsip/sesi-8a/` (dipindah ke arsip di sesi 8C; `node scripts/tangkap-8a.mjs --fork`, lalu `--mainnet` dengan `npx vite --mode mainnet --port 5174`).

**Dipastikan dengan uang sungguhan (sesi 7F, 28 Nov 2026):** setor 1 USDC dan tarik semuanya lewat situs dengan Base Account berhasil. Base Account menambahkan sendiri `approve` 5 USDC ke paymaster Coinbase di awal paket setor (untuk membayar biaya dengan USDC), sehingga paketnya berisi 4 panggilan; layar wallet menyebutnya "Unlimited USDC". Sesudah uji, izin USDC ke Spoke dan PintuCuaca = 0. Rincian di `TODO-akhir.md` bagian 1c.

**Dipastikan (sesi 7D, 28 Nov 2026):** RPC Base mainnet (`mainnet.base.org`) menjawab simulasi paket (`eth_simulateV1`). Paket setor 1 USDC dari Base Account pemilik disimulasikan dengan `simulateCalls` viem terhadap kontrak sungguhan (hanya membaca): ketiga langkah `success` (cek 26.563 gas, approve 55.437, supply 149.495). Jalur "simulasi tidak tersedia" tetap ada sebagai cadangan.

## Visual yang menjelaskan (sesi visual)

Halaman dibagi tiga kelompok dengan menu di kepala halaman yang menempel di atas: **Weather** (`#cuaca`), **Your position** (`#posisi`), **About** (`#tentang`). Hanya tautan pagar biasa; situs tetap statis dan `#/docs/...` tetap bekerja. Di fork, tanda SIMULATION ikut menempel di navigasi.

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
# tambahkan --ke=nama-folder untuk menyimpan di subfolder (tanpa --ke: tangkapan/arsip/)
node scripts/tangkap-potongan.mjs <folder> terang desktop 0,900   # potongan dari dekat, untuk memeriksa kerapian
```

**Arsip (sesi 8C, 28 Nov 2026).** Tangkapan lama dipindah (bukan dihapus) ke `tangkapan/arsip/`: 8 gambar pertama (`alert-*`, `clear-*`), `sebelum/`, `sesudah/`, `sesudah-2/`, `sesudah-3/`, `sesudah-4/`, `periksa-5i/`, `sesudah-5j/`, `sesi-8a/`. Yang tetap di `tangkapan/` (masih berlaku): `sesudah-5g/`, `sesudah-5h/`, `sesi-8b/`. Skrip yang folder bawaannya ikut pindah sekarang menulis ke `arsip/…`; `--ke=` menerima awalan `arsip/`.

`tangkapan/arsip/` (8 gambar di akarnya) = tampilan pertama. `tangkapan/arsip/sebelum/` = sebelum sesi poles Furrow, `tangkapan/arsip/sesudah/` = sesudahnya (susunan sama: Clear dan Alert, terang dan gelap, desktop dan ponsel).

`tangkapan/arsip/sesudah-2/` = sesi poles 2: satu layar 1440×900 untuk tiap halaman (`node scripts/tangkap-halaman.mjs clear`, lalu `alert --buat-siaga`), plus ponsel seluruh halaman.

Patokan Hallmark untuk memastikan tidak ada tautan, aksi, atau kait uji yang hilang saat susunan diubah (tanpa peramban): `node ../.claude/skills/hallmark/scripts/sloplint.mjs src --genre modern-minimal --scope app --before` sebelum mengubah, lalu `--kept` sesudahnya. Catatannya di `web/.hallmark/` (tidak disimpan di git).

Memakai `playwright` 1.65.0 (devDependency, versi pasti) dengan Chromium tanpa layar milik Playwright sendiri (`npx playwright install chromium-headless-shell`). Peramban ini bukan Chrome pengguna dan selalu mulai dengan profil kosong (tanpa ekstensi, login, atau wallet). Skrip membatalkan setiap permintaan yang bukan ke `127.0.0.1`/`localhost`, lalu melaporkan permintaan yang dibatalkan, galat konsol, dan apakah isi halaman meluber ke samping.

**Riwayat di mainnet (sesi 7D, 28 Nov 2026):**
- `mainnet.base.org` menolak SEMUA `eth_getLogs` dengan HTTP 429 "request limit reached", bahkan rentang 1 blok dan setelah jeda (metode lain dijawab). Jadi riwayat dibaca dari `https://base-rpc.publicnode.com` (gratis, tanpa kunci, CORS `*`): menerima sampai 49.999 blok sekaligus, menolak 50.000 ("exceed maximum block range"). RPC lain yang dicoba: drpc (≤ 100 blok, paket gratis), 1rpc (≤ 50 blok), meowrpc (tidak mendukung `eth_getLogs`), llamarpc (galat 525).
- `src/lib/useRiwayat.ts` membaca **mundur** dari blok terbaru per 49.999 blok sampai terkumpul 32 update atau sampai `blokAwalLog` 63.311.800 (satu permintaan per potongan, semua event indeks sekaligus). Diuji dengan klien tiruan di `test/riwayat-bertahap.test.ts`.
- Blok Base sekarang tiap **0,2 detik** (diukur: 1.000 blok = 200 detik), jadi 49.999 blok ≈ 2,8 jam. Senin pagi (32 update terakhir melewati akhir pekan, ±70 jam) butuh ±25 permintaan berurutan; riwayat bisa beberapa detik lebih lambat muncul.
- Kelemahan: riwayat bergantung pada satu layanan pihak ketiga (PublicNode). Kalau layanan itu mati atau membatasi, layar menulis riwayat gagal dibaca; status, skor, setor, dan tarik tidak terpengaruh.
- Ikut diperbaiki: `useBlock` di `useIndeks.ts` dan `useDompet.ts` sekarang `emitMissed: false`. Tanpa itu viem mengambil setiap blok yang terlewat (±20 per 4 detik karena blok 0,2 detik): terukur 123 permintaan ke `mainnet.base.org` dalam 25 detik dengan beberapa 429; sesudahnya 16, tanpa 429.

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
| `src/teks/en.ts`, `src/teks/id.ts` | Semua teks, Inggris dan Indonesia. Tiap berkas di folder ini = satu bahasa di menu bahasa (`src/lib/bahasa.tsx`) |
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
