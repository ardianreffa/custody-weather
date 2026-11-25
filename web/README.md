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

Saat terhubung ke fork, halaman menampilkan spanduk berlatar tinta **"SIMULATION / LOCAL FORK"**, dan hanya wallet simulasi yang ditawarkan. Base Account dan wallet peramban sengaja tidak ditawarkan di fork, karena fork memakai nomor jaringan yang sama dengan Base sungguhan (8453), sehingga wallet sungguhan bisa mengirim transaksi sungguhan.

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
| 3. Sekunder | Jingga: `--aksen`, `--fokus`; permukaan merek: `--jingga-merek`, `--jingga-teks`, `--jingga-garis` | **Hanya** ajakan dan merek: tombol utama, garis penanda menu aktif, cincin fokus, jarum logo, dan (sejak sesi poles 3) **cincin** penanda stasiun yang sedang dipilih di peta. Paling banyak satu tombol jingga per layar. Ditambah (sejak sesi poles 5) **SATU permukaan merek: latar bagian About** (jingga di mode terang, terakota yang diredam di mode gelap), dari atas bagian itu sampai sedikit di bawah kartu "Full documents", dengan judul "About" berupa tinta di atasnya | Teks, status, angka, data, isian stasiun. Tidak pernah menjadi latar di halaman cuaca, tabel, riwayat, atau posisi (diuji: token latar jingga hanya dipakai di satu aturan, yaitu pita jingga About) |
| 4. Tersier | Status: `--cerah`, `--waspada`, `--siaga`, `--abu` dan latar lembutnya | **Hanya** elemen status: cap status, ikon status, lampu, zona barometer, pita dan titik riwayat, batang/angka/baris/tanda yang ditandai kontrak, garis −3%, sakelar "ON", "Deposits allowed: no", panel risiko saat Siaga | Hiasan, tombol, pesan galat biasa |
| 5. Simulasi = tinta | `--teks` di atas `--latar` (ungu dihapus di sesi poles 3) | Spanduk simulasi berlatar tinta dengan tulisan kertas (di mode gelap otomatis terbalik); cap di navigasi, tombol panel simulasi, dan catatan biaya fork bergaris tinta. Yang membuatnya jelas sebagai simulasi adalah tulisannya ("SIMULATION / LOCAL FORK") dan garis putus-putus, bukan warna | Apa pun di mainnet |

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

**Permukaan** (sengaja tidak seragam): hanya *lembar catatan status* dan jendela wallet yang "terangkat" (cincin tinta 1 px + bayangan); panel barometer berupa kertas tua dengan garis isobar; tabel berada di "lembar putih" bersudut 3 px; sisanya daftar bergaris langsung di atas kertas (garis tinta di atas, garis halus antar baris). Tanda persegi kecil hanya untuk hal yang menyimpang (paused, discounted, weak pool, stale, not counted); "counted" cukup tulisan.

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
| 4. Your position (`#posisi`) | Posisi, setor, tarik | Ringkasan cuaca yang ikut menempel saat menggulir (status, skor, saham bermasalah, pool lemah) |
| 5. About (`#tentang`) | Judul "About" di atas **blok jingga** | Empat kartu catatan: cara kerja, tentang, kelemahan, dokumen (sesi poles 5). Sesudah blok jingga, di atas kertas: penutup (kalimat besar + alamat kontrak), lalu garis kaki halaman (sesi poles 5B) |

### Latar "Score history" dan "About" (sesi poles 5)

Uji: `test/latar.test.tsx`. Tangkapan: `tangkapan/sesudah-5/`.

**Kertas milimeter (hanya bagian riwayat).** Elemen hiasan `.kertas-milimeter` di dalam bagian riwayat, selebar layar penuh: garis halus tiap 8 px (`--kisi`) dan garis lebih tegas tiap 5 kotak = 40 px (`--garis`), keduanya keluarga kertas. Di desktop kisi dibuat lebih samar di belakang tulisan kolom kiri (topeng); di layar sempit seluruhnya dibuat lebih samar. Pita 25/50 tetap tembus pandang di atas kisi, dan arsiran "tidak ada bacaan" tetap miring sehingga berbeda dari kisi yang tegak lurus. Warna teks tidak berubah.

**Blok jingga dan kartu catatan (hanya About).**

- Blok jingga selebar layar mulai dari atas bagian About dan berakhir **sedikit di bawah kartu "Full documents"** (sisa jingga 4,5 rem; kartu itu kartu terakhir di atas jingga). Di sesi poles 5 blok ini sempat membelah kartu alamat; sejak sesi poles 5B tidak lagi (tangkapan lama di `tangkapan/sesudah-5/` memperlihatkan susunan lama).
- Setiap sub-bagian, dari "How it works" sampai "Full documents", adalah kartu catatan (`KartuTentang.tsx`) bergaya sama dengan kartu "Market weather": kepala blok tinta berisi sub-judul (tetap `<h3>`, dan `#cara-kerja`, `#kelemahan` tetap bekerja), badan lembar putih dengan kisi yang sangat samar, sudut 14 px, cincin tinta 1 px, dan bayangan.
- Garis angin tenang di atas jingga hanya hiasan: tanpa pusaran, tidak bergerak, disembunyikan dari pembaca layar.
- Kontras terukur: judul "About" di atas jingga 6,54 : 1 (terang) dan 7,26 : 1 (terakota, gelap).

### Penutup di atas garis kaki halaman (sesi poles 5B, dirapikan di 5C, 5D, dan 5E)

Komponen `Kaki` (di `Tentang.tsx`) dirender di SEMUA halaman, di luar wadah berlebar tetap, dan berisi dua bagian. Tangkapan terbaru: `tangkapan/sesudah-5e/` (`node scripts/tangkap-halaman.mjs clear --ke=sesudah-5e --bawah`, dan `--bawah=dokumen`). `tangkapan/sesudah-5b/`, `sesudah-5c/`, dan `sesudah-5d/` memperlihatkan susunan sebelumnya.

**Susunan sekarang (sesi poles 5E): kalimat mentok kanan; alamat rata kiri dan rata kanan.**

- **Kalimat sebesar judul "About".** Memakai token ukuran yang sama (`--ukuran-kelompok`), jenis huruf, tebal, jarak antarhuruf, dan tinggi baris yang sama; kalau ukuran judul About diubah, kalimat ikut berubah. Tinta di atas kertas, lebar penuh isi halaman, tanpa pemenggalan kata (`hyphens: none`). Di 1440 px ukurannya 64 px: 3 baris (EN), 2 baris (ID). Huruf tidak dikecilkan demi jumlah baris.
- **Mentok kanan di layar lebar** (`text-align: justify` hanya di blok `min-width: 961px`): setiap baris kecuali baris terakhir menyentuh tepi kanan isi halaman; baris terakhir rata kiri. "Baris seimbang" dihapus. `text-wrap: pretty` menjaga supaya baris terakhir tidak hanya satu kata (tanpa itu, versi Inggris berakhir dengan "party." sendirian). **Di ponsel tetap rata kiri biasa.**
- **Akibat yang diketahui (belum diputuskan pemilik):** karena kalimatnya pendek dan hurufnya besar, rata kiri-kanan membuat celah antarkata melebar. Terukur di 1440 px (spasi biasa 11,1 px): EN baris 1 = 19,2 px (1,7×), **EN baris 2 = 37,8 px (3,4×)**, **ID baris 1 = 77,3 px (6,9×)**. Dua yang tebal melebihi dua kali spasi biasa. Lihat `tangkapan/sesudah-5e/clear-en-terang-bawah-utama-desktop.png` dan `clear-id-terang-bawah-utama-desktop.png`.
- **Alamat kontrak di bawahnya:** dua kolom **sama lebar** yang mengisi lebar isi halaman; nama di atas, alamat mono di bawah. **Kolom 1** (IndeksCuaca, PintuCuaca) rata kiri, di tepi kiri kalimat. **Kolom 2** (USDC, Aave V4 Mag-7 Spoke) rata kanan: nama dan alamatnya berakhir tepat di tepi kanan isi halaman, tepi yang sama dengan baris-baris kalimat. Judul dan "Contracts: v1-locked" tetap rata kiri. Di ponsel satu kolom, semuanya rata kiri.
- **"(local fork)" sekali di judul** (khusus fork; teks `tentang.alamatFork` di kedua bahasa), misalnya "Contract addresses (local fork)". Tidak diulang di tiap baris. Di mainnet tulisan itu tidak ada (diuji).
- **Jarak kelipatan 8 px:** kalimat ke judul alamat 56 px, judul ke daftar 16 px, antar baris 16 px, antar kolom 48 px, daftar ke versi kontrak 24 px.
- **Garis kaki halaman selebar layar penuh**, tebal tetap 2 px; isi di bawahnya rata dengan tepi kiri yang sama.
- **Ponsel:** alamat satu kolom, urutan kalimat, alamat, garis.
- **Halaman dokumen:** hanya kalimat besar, lalu garis.

`--bawah` **mengukur dan menilai** (keluar dengan kode 1 kalau salah). Desktop: (1) ukuran huruf kalimat = ukuran judul About dalam px; (2) tepi kiri kalimat, judul alamat, kolom alamat pertama, versi kontrak, dan teks di bawah garis sama (selisih paling banyak 1 px); (3) tepi kanan setiap baris kalimat kecuali baris terakhir = tepi kanan isi halaman, diukur per baris dengan `Range.getClientRects`; (4) tepi kanan nama dan alamat di kolom kedua = tepi kanan isi halaman, dan dua kolom sama lebar; (5) baris terakhir kalimat lebih dari satu kata; (6) garis kaki dari x = 0 sampai lebar jendela; (7) tidak ada isi meluber. Ponsel: semuanya rata kiri, alamat satu kolom, ditambah (6) dan (7). Yang **dilaporkan saja**: jumlah baris, isi tiap baris, dan celah antarkata terbesar per baris (dengan tanda kalau lebih dari 2× spasi biasa). Hasil 25 November 2026: 8 tangkapan halaman utama dan 4 tangkapan halaman dokumen, semua syarat yang dinilai lulus.

| Bagian | Isi |
|---|---|
| Penutup, di atas kertas, tepat DI ATAS garis tinta | **Kiri:** kalimat "Not financial advice. This is an experimental project that has not been audited by a third party." ditulis sebesar judul "About" (Red Hat Display 600, tinta, rata kiri). Teksnya tidak berubah di kedua bahasa. **Di bawahnya, dari tepi kiri yang sama (hanya halaman utama):** "Contract addresses" tanpa kartu dan tanpa tampilan tabel: judul kecil (`<h3>`, dengan "(local fork)" sekali di fork), lalu daftar teks biasa dua kolom dengan nama di atas alamatnya (huruf mono; tautan ke penjelajah bila ada), lalu "Contracts: v1-locked" |
| Di bawah garis tinta | Keterangan tidak berafiliasi, tautan Known weaknesses dan Audit summary, "Contracts: v1-locked" |

- Karena kalimat itu ada di komponen yang dirender di semua halaman, ia muncul **tepat sekali** di halaman utama dan di halaman dokumen `#/docs/...` (diuji). Di halaman dokumen penutup hanya berisi kalimat itu (tanpa daftar alamat).
- Ponsel: ditumpuk, urutannya kalimat besar, daftar alamat, garis kaki halaman.
- Hanya tinta dan kertas; tidak ada warna baru. Daftar alamat tidak berada di dalam kartu dan tidak di atas jingga (diuji).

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
- **Ponsel:** baris 1 = logo dan ikon + Connect wallet; baris 2 = menu rata tengah. Spanduk dipendekkan menjadi satu baris (kalimat panjangnya tetap ada untuk pembaca layar).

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
| Cuaca pasar \| Posisi Anda | Status indeks di kiri; di kanan posisi USDC di Aave Mag-7 Spoke, saldo USDC, sisa ruang setoran, pernyataan paham risiko, dan jawaban `bolehSetor()` | `PapanCuaca.tsx`, `CuacaDompet.tsx`, `lib/useDompet.ts` |
| Setor lewat pintu | Paket `[cek(), approve pas, supply(7, jumlah, pengguna)]` lewat `wallet_sendCalls` dengan `atomicRequired: true`. Wallet tanpa paket atomik ditolak sejak awal. `bolehSetor()` dibaca ulang, lalu seluruh paket disimulasikan (tanpa mengirim apa pun) sebelum wallet diminta menandatangani | `Setor.tsx`, `lib/dompet.ts`, `lib/setor.ts` |
| Sirene menyala | Penjelasan risiko, kotak centang, `nyatakanPahamRisiko()` sebagai transaksi tersendiri, hitung mundur 60 detik menurut waktu blok terbaru (bukan jam komputer) | `Setor.tsx` (`PanelRisiko`) |
| Tarik dari Aave | `Spoke.withdraw(7, jumlah, pengguna)` langsung ke Aave, **tidak lewat pintu**. "Tarik semua" memakai angka maksimum, sesuai dokumentasi resmi `ISpoke.withdraw`. Selalu ditulis bahwa penarikan bisa gagal (misalnya likuiditas Aave sedang dipinjamkan), dengan angka likuiditas saat ini | `Tarik.tsx` |
| Simulation controls | **Khusus fork lokal** (lihat di bawah) | `PanelSimulasi.tsx`, `simulasi/kendali.ts` |

Sumber fungsi Aave: repo resmi `github.com/aave/aave-v4`, commit `4885a7a` (`ISpoke.sol`, `Spoke.sol`, `Hub.sol`). `withdraw` mengirim USDC ke pemanggil; gagal dengan `InsufficientLiquidity` kalau USDC bebas di Hub tidak cukup, dan `ReservePaused` kalau Aave menjeda pasar.

**Belum dipastikan:** apakah RPC Base mainnet (`mainnet.base.org`) menjawab simulasi paket (`eth_simulateV1`). Di fork lokal berjalan. Kalau tidak tersedia, langkah simulasi dilewati dengan catatan di layar, dan wallet tetap memeriksa paketnya.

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
# tambahkan --ke=sebelum atau --ke=sesudah untuk menyimpan di subfolder
node scripts/tangkap-potongan.mjs <folder> terang desktop 0,900   # potongan dari dekat, untuk memeriksa kerapian
```

`tangkapan/sebelum/` = sebelum sesi poles Furrow, `tangkapan/sesudah/` = sesudahnya (susunan sama: Clear dan Alert, terang dan gelap, desktop dan ponsel).

`tangkapan/sesudah-2/` = sesi poles 2: satu layar 1440×900 untuk tiap halaman (`node scripts/tangkap-halaman.mjs clear`, lalu `alert --buat-siaga`), plus ponsel seluruh halaman.

Patokan Hallmark untuk memastikan tidak ada tautan, aksi, atau kait uji yang hilang saat susunan diubah (tanpa peramban): `node ../.claude/skills/hallmark/scripts/sloplint.mjs src --genre modern-minimal --scope app --before` sebelum mengubah, lalu `--kept` sesudahnya. Catatannya di `web/.hallmark/` (tidak disimpan di git).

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
