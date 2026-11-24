# Rancangan Indeks Cuaca

Indeks "cuaca" risiko kustodian untuk saham tokenisasi Coinbase di Base.
Versi: 24 November 2026 (**revisi 3, setelah putaran perbaikan audit**). Status: **KONTRAK DIKUNCI pada 24 November 2026 (tanda git `v1-dikunci`).** Diuji di lokal saja, belum dipasang ke mainnet, belum diaudit pihak luar. Setelah dikunci hanya boleh perbaikan bug yang terbukti; tidak ada perubahan rancangan.

Kontrak: `src/IndeksCuaca.sol`. Laporan teknis: `cek-teknis.md` (Bagian 13 untuk putaran ini). Audit dan tanggapannya: `audit-independen.md`.

---

## 1. Gambaran besar: stasiun cuaca

Saham tokenisasi adalah "kuitansi" di blockchain untuk saham sungguhan yang disimpan oleh kustodian. Kalau orang mulai ragu bahwa kuitansi itu bisa ditukar kembali, biasanya ada dua tanda:

1. **Harga kuitansi di pasar jatuh di bawah harga saham aslinya.** Orang rela menjual rugi asal bisa keluar.
2. **Tokennya dijeda** oleh penerbit: tidak bisa dipindah, dicetak, atau ditukar.

Indeks ini adalah **stasiun cuaca** yang mengamati dua tanda itu.

- Ada **10 alat ukur**, satu untuk setiap saham.
- **Siapa saja** boleh menekan tombol "baca semua alat" (`update()`), paling cepat setiap 30 menit.
- Hasilnya satu angka **skor** (0–100) dan satu **status**: Cerah, Waspada, Siaga, atau Tidak diketahui.
- **Stasiun hanya menilai saat pasar buka.** Ia tutup di akhir pekan (menurut kalender) dan saat harga resmi berhenti bergerak (misalnya hari libur).

Stasiun ini **hanya mengamati**. Ia tidak punya cara menerima, memindahkan, atau memakai dana, tidak punya pemilik, dan aturannya tidak bisa diubah setelah dipasang.

---

## 2. Cara kerja rumusnya

### Langkah 0 — apakah pasar sedang buka?

Harga resmi saham hanya bergerak saat bursa AS buka. Membandingkan harga pasar yang hidup dengan harga resmi yang beku tidak adil, seperti membandingkan suhu hari ini dengan catatan termometer kemarin. Ada dua pemeriksaan:

- **Kalender akhir pekan.** Stasiun tutup dari **Sabtu 00:00 UTC sampai Senin 01:30 UTC**. Selama itu tombol "baca" ditolak dan status selalu Tidak diketahui.
- **Tanda hidup dari harga resmi (baru).** Di luar akhir pekan, indeks hanya menilai kalau **minimal 2 dari 10 harga resmi diperbarui dalam 4 jam terakhir**. Kalau tidak, pasar dianggap tutup (misalnya hari libur): update tetap dicatat, tetapi status Tidak diketahui dan tidak ada yang dinilai.

Analogi: sebelum membaca termometer, penjaga stasiun memastikan dulu ada petugas bursa yang masih bekerja. Kalau dalam 4 jam tidak ada satu pun dari dua petugas yang mencatat harga, bursanya dianggap tutup.

### Langkah 1 — setiap alat ukur membaca dua termometer

| Termometer | Sumber | Arti |
|---|---|---|
| Harga resmi | Feed Chainlink | Harga saham asli × multiplier, yaitu nilai wajar 1 token |
| Harga pasar | Pool Aerodrome (token/USDC) | Harga yang benar-benar dibayar orang di blockchain |

Dokumentasi Base menyatakan harga feed **sudah termasuk multiplier**. Jadi kedua termometer mengukur hal yang sama dan bisa langsung dibandingkan. Desimalnya disetarakan oleh kontrak.

### Langkah 2 — harga pasar diambil dengan cara yang tahan gangguan

Kontrak melihat **30 menit terakhir**, dibagi menjadi **30 potong @ 1 menit**. Tiap potong dihitung rata-ratanya, lalu diambil **nilai tengah** dari ke-30 angka itu. Karena jumlahnya genap, ada dua angka tengah; yang dipakai adalah yang **kurang murah**.

Analogi: tiga puluh orang membaca termometer, masing-masing satu menit. Untuk memalsukan hasilnya, penyerang harus mengganggu **lebih dari separuh** pembaca (16 dari 30), bukan hanya satu-dua orang.

### Langkah 2b — apakah pool itu cukup "dalam" untuk dipercaya?

Pool yang isinya tipis harganya tidak berarti, karena bisa digeser dengan uang receh. Kontrak mengukur **kedalaman pool rata-rata selama 30 menit** (bukan isi pool pada satu detik). Ukurannya "USDC virtual": kira-kira berapa banyak USDC yang berdiri di belakang harga saat ini. Pool dengan kedalaman di bawah **$2.500** disebut **"data pool lemah"**.

Analogi: dulu kontrak memotret isi laci kas pada satu detik, dan orang bisa menaruh uang tepat sebelum foto lalu mengambilnya lagi. Sekarang kontrak melihat rekaman CCTV 30 menit. Uang yang hanya mampir sekejap tidak terhitung.

### Langkah 3 — apakah saham ini "bermasalah"?

Sebuah saham **bermasalah** kalau salah satu terjadi:

- **Murah:** harga resminya segar, data pool-nya kuat, dan harga pasar ≤ 97% harga resmi. Hanya arah lebih murah yang dihitung.
- **Dijeda:** fitur TRANSFER, MINT, atau BURN token sedang dijeda. Status jeda dibaca **terpisah** dari harga: token yang dijeda tetap dihitung bermasalah walau harga resminya sendiri sedang basi.

### Langkah 4 — saham mana yang ikut dihitung (penyebut)?

Sebuah saham **dihitung** kalau status jedanya terbaca, dan salah satu berlaku:

- harga resminya segar (tidak lebih tua dari **12 jam**, angkanya wajar), **atau**
- tokennya sedang dijeda.

Saham yang harga resminya segar tetapi **data pool-nya lemah atau tidak sah tetap dihitung** sebagai "tidak murah". Ia tidak keluar dari hitungan, dan di rincian diberi tanda **"data pool lemah"**. Dengan begitu penyebut tidak bisa dikecilkan dengan mengosongkan pool.

Saham yang harga resminya basi dan tidak dijeda tidak dihitung sama sekali: tidak ada data untuk menilainya.

### Langkah 5 — skor

```
skor = (jumlah saham bermasalah ÷ jumlah saham yang dihitung) × 100, dibulatkan ke bawah
```

Contoh: 10 saham dihitung, 3 bermasalah → skor 30.

### Langkah 6 — status dan sakelar Siaga

| Status | Syarat |
|---|---|
| **Cerah** | skor 0–24, dan sakelar Siaga padam |
| **Waspada** | skor 25 ke atas, dan sakelar Siaga padam |
| **Siaga** | sakelar Siaga menyala |
| **Tidak diketahui** | akhir pekan, pasar terdeteksi tutup, belum pernah update, saham yang dihitung < 6, atau indeks > 2 jam tidak di-update |

**Sakelar Siaga** bekerja seperti sirene yang tidak bisa dinyalakan atau dimatikan dengan satu sentuhan. Setiap update masuk ke tepat satu dari tiga kelompok:

| Kelompok | Syarat | Akibat |
|---|---|---|
| **Bahaya** | pasar buka, saham dihitung ≥ 6, skor ≥ 50 **dan** minimal **5 saham** bermasalah | hitungan menuju Siaga +1; hitungan menuju padam diulang |
| **Jelas normal** | pasar buka, saham dihitung ≥ 6, dan syarat Bahaya tetap tidak terpenuhi **walaupun semua saham "data pool lemah" dianggap bermasalah** | hitungan menuju padam +1; hitungan menuju Siaga diulang |
| **Tidak bisa dinilai** | selain itu: pasar tutup, data kurang, atau hasilnya bergantung pada pool yang datanya lemah | hitungan menuju Siaga **dibekukan**; hitungan menuju padam diulang; sakelar tidak berubah |

- Sirene **menyala** setelah **4 update Bahaya** berturut-turut.
- Sirene **padam** hanya setelah **4 update Jelas normal** berturut-turut.
- Hitungan yang beku hanya bertahan **2 jam** sejak update terakhir yang bisa dinilai. Lewat dari itu (termasuk jeda panjang, akhir pekan, dan hari libur) kedua hitungan mulai dari nol. Sakelarnya sendiri tidak ikut berubah.
- Jadi Siaga yang menyala hari Jumat masih menyala hari Senin, dan baru padam setelah 4 update normal.

Analogi untuk "data pool lemah": termometer yang pecah. Ia **tidak boleh menyalakan** alarm (bisa saja pecah karena ditinggalkan), tetapi juga **tidak boleh mematikan** alarm (bisa saja pecah karena kepanasan). Ini keputusan pemilik pada 24 November 2026.

### Yang dicatat tetapi tidak masuk skor

**Total pasokan** setiap token dicatat pada setiap update, sebagai info cetak-tukar. Juga dicatat: jumlah saham dengan data pool lemah (`jumlahPoolLemah`) dan hasil deteksi pasar buka (`pasarBuka`). Aplikasi sebaiknya menampilkan keduanya di samping status.

---

## 3. Alasan setiap angka

| Angka | Alasan |
|---|---|
| **3% lebih murah** | Selisih normal hanya sekitar −0,3% sampai +0,9%. Feed baru diperbarui saat harga bergerak 0,5%. Jadi 3% berada jauh di atas "riak" biasa. Batas efektifnya ±2,5–3,5%. |
| **30 menit** (jarak update dan jendela harga) | Cukup panjang supaya harga sesaat tidak menentukan hasil, dan cukup pendek supaya indeks tetap relevan. |
| **30 potong @ 1 menit, nilai tengah** | Rancangan lama (5 potong @ 6 menit) kalah oleh 2 dorongan harga selama total 3 detik (temuan audit T-1). Dengan 30 potong, penyerang harus merusak 16 potong. Lihat 6.1 untuk batasnya. |
| **Kedalaman pool minimal $2.500 (rata-rata waktu)** | Setara dengan aturan lama "isi pool $5.000" untuk pool biasa yang separuhnya USDC. Di bawah angka ini, menggeser harga 3% hanya butuh kurang dari ±$40. Data di bawah. |
| **Minimal 2 feed diperbarui dalam 4 jam** | Dipilih dari data 16 minggu. Tabel di bawah. |
| **Siaga butuh minimal 5 saham** | Tanpa ini, pada jam-jam ketika hanya 6–7 saham yang dihitung, 3–4 pool sudah cukup (temuan audit S-4). |
| **4 update untuk masuk dan keluar Siaga** | Siaga adalah status paling berat, jadi harus terbukti bertahan ±2 jam. Keluar sama beratnya dengan masuk. |
| **Beku paling lama 2 jam** | Sama dengan aturan "indeks kedaluwarsa". Gangguan data singkat tidak merusak hitungan, tetapi bukti lama tidak bisa disambung dengan bukti baru sehari kemudian. |
| **Tutup Sabtu 00:00 – Senin 01:30 UTC** | Feed berhenti Jumat 20:00 dan mulai Minggu 20:00 waktu New York. Kontrak memakai jam tutup yang lebih awal dan jam buka yang lebih lambat, jadi aman di dua musim. |
| **12 jam = harga resmi basi** | Saham yang tenang wajar diam 10–12 jam di malam hari. Batas ini sekarang hanya menentukan saham mana yang dihitung; deteksi hari libur ditangani aturan 2 feed / 4 jam. |
| **Minimal 6 saham dihitung** | Lebih dari separuh daftar harus punya data sebelum indeks berani memberi status. |
| **Skor 25 dan 50** | 25 = seperempat pasar bermasalah. 50 = separuh pasar, tanda masalah bersama. |

### Data di balik "2 feed dalam 4 jam"

Sumber: 24.119 pembaruan feed, 3 Agustus – 24 November 2026 (16 minggu), dinilai pada 3.708 titik waktu hari kerja (tiap 30 menit).

| Aturan | Hari kerja salah dikira "tutup" | Rentetan terpanjang | Hari libur: lama feed beku masih dikira "buka" (rata-rata / paling lama) |
|---|---|---|---|
| 1 feed dalam 2 jam | 0,92% | 2,0 jam | 1,6 / 2,0 jam |
| 2 feed dalam 2 jam | 5,20% | 4,5 jam | 1,1 / 2,0 jam |
| 2 feed dalam 3 jam | 1,65% | 3,5 jam | 2,0 / 3,0 jam |
| **2 feed dalam 4 jam** | **0,49%** (7 kejadian) | **2,5 jam** | **2,9 / 4,0 jam** |
| 3 feed dalam 4 jam | 1,91% | 3,0 jam | 2,2 / 3,9 jam |
| 2 feed dalam 6 jam | 0,05% | 0,5 jam | 4,9 / 6,0 jam |
| (aturan lama: hanya batas 12 jam) | — | — | 8,6 / 11,6 jam |

- **Labor Day (Senin 7 September)** terdeteksi tutup sepanjang hari (45 dari 45 titik waktu) oleh semua pilihan di atas, karena feed sudah beku sejak Jumat. Selasa pukul 00:00 UTC, begitu feed hidup, pasar langsung terdeteksi buka lagi.
- Setiap Senin pukul 01:30 UTC, ke-10 feed sudah diperbarui, jadi pembukaan pekan tidak terganggu.
- Alasan tidak memilih 1 feed: satu pembaruan nyasar di hari libur sudah cukup untuk membuka penilaian.
- Dengan pilihan ini, total waktu hari kerja berstatus Tidak diketahui (pasar dikira tutup **atau** saham dihitung < 6) adalah **1,11%**, atau ±16 menit per hari.

### Data di balik ambang kedalaman $2.500

Sumber: 1.134 titik waktu hari kerja dalam 18 hari terakhir (tiap 15 menit), dibaca dari pool asli.

| Saham | Kedalaman biasa (median) | % waktu di bawah $2.500 |
|---|---|---|
| AAPLc | $71 ribu | 0,2% |
| AMZNc | $84 ribu | 0% |
| GOOGLc | $122 ribu | 0% |
| METAc | $103 ribu | 0% |
| MSFTc | $60 ribu | 0% |
| MSTRc | $155 ribu | 3,1% |
| NVDAc | $26 ribu | 0,6% |
| SNDKc | $64 ribu | 0,8% |
| SPCXc | $45 ribu | 0% |
| TSLAc | $83 ribu | 0% |

- 95,7% waktu tidak ada pool yang lemah; 4,0% waktu ada satu; 0,4% waktu ada dua. Tidak pernah tiga.
- Saat-saat "lemah" itu terjadi ketika harga pasar sedang berada di celah antara posisi para penyedia likuiditas. Pada saat seperti itu harga memang bisa digeser dengan uang receh, jadi wajar tidak dipercaya.
- Ambang yang lebih tinggi ($10.000) membuat NVDAc dianggap lemah 4,1% waktu. Ambang yang lebih rendah ($1.000) hampir tidak mengubah apa pun.

---

## 4. Daftar 10 saham

Tabel resmi Base ("Chainlink data feeds on Base") mencantumkan 13 saham yang punya feed Chainlink. Sepuluh di antaranya masuk indeks. Kedalaman di bawah diukur pada blok 61.620.000 (Selasa 24 November 2026, 09:59 UTC).

| Saham | Perusahaan | Isi pool saat dipilih | Kedalaman rata-rata 30 menit |
|---|---|---|---|
| AAPLc | Apple | ±$58 ribu | $63.226 |
| AMZNc | Amazon | ±$47 ribu | $800.835 |
| GOOGLc | Alphabet | ±$209 ribu | $106.775 |
| METAc | Meta | ±$96 ribu | $79.872 |
| MSFTc | Microsoft | ±$16 ribu | $59.448 |
| MSTRc | Strategy | ±$117 ribu | $39.186 |
| NVDAc | NVIDIA | ±$310 ribu | $9.767 |
| SNDKc | Sandisk | ±$38 ribu | $50.382 |
| SPCXc | SpaceX | ±$122 ribu | $31.292 |
| TSLAc | Tesla | ±$30 ribu | $71.052 |

"Isi pool" dan "kedalaman" mengukur hal yang berbeda. Isi pool adalah semua uang di dalamnya. Kedalaman adalah uang yang benar-benar berdiri di sekitar harga saat ini. Pool NVDAc berisi banyak, tetapi sebagian besar dipasang jauh dari harga sekarang.

Untuk setiap saham dipilih pool Aerodrome token/USDC yang paling besar isinya. Alamat lengkap ada di `script/DaftarSaham.sol` dan `cek-teknis.md` bagian 9.2.

**ANTc, CRCLc, INTCc tidak dimasukkan**, karena saat dicek tidak punya pool USDC di Aerodrome. Daftar ini **terkunci selamanya** setelah kontrak dipasang.

---

## 5. Hasil uji

Semua uji dijalankan di komputer lokal. Tidak ada transaksi sungguhan.

### Uji lokal dengan data tiruan: 131 lulus, 0 gagal

| Kelompok | Jumlah | Isi |
|---|---|---|
| Uji indeks | 82 | Aturan dasar, ketujuh perbaikan, kalender, sumber data rusak, gas, konstruktor |
| Uji acak (fuzz) | 3 | Mesin sakelar Siaga diuji dengan 7.680 update acak dan dibandingkan dengan aturan tertulis |
| Uji pintu | 19 | Lihat `rancangan-pintu.md` |
| Uji serangan audit | 27 | Serangan A1–A9, B1–B7, dan dua serangan baru; lihat `audit-independen.md` Bagian 9 |

Skenario penting yang dibuktikan:

| Skenario | Hasil |
|---|---|
| Semua normal | Cerah (skor 0) |
| 3 saham murah 3% | Waspada (skor 30) |
| 5 atau 6 saham murah selama 4 update | Siaga |
| Skor 50 tetapi hanya 3 atau 4 saham (saham lain basi) | **Bukan** bahaya; sirene tidak menyala |
| 15 dari 30 potong waktu murah | Belum dianggap murah; 16 dari 30 baru dianggap murah |
| Satu lonjakan harga 1 detik di 6 pool | Tidak berpengaruh |
| Pool lemah berharga ngawur | Tetap dihitung, "tidak murah", dicatat "data pool lemah" |
| Likuiditas raksasa disuntik sesaat | Pool lemah tetap lemah |
| Feed beku lebih dari 4 jam + 6 pool jatuh 50% | Pasar terdeteksi tutup; tidak ada alarm |
| Hari libur setelah akhir pekan (seperti Labor Day) | Terdeteksi tutup sepanjang hari |
| 6 token dijeda, harga resminya basi, pasar buka | Dihitung bermasalah; Siaga setelah 4 update |
| 3 update bahaya, 1 update data kurang, 1 update bahaya | Siaga (hitungan dibekukan, tidak diulang) |
| 3 update bahaya, lalu data kurang lebih dari 2 jam | Hitungan diulang dari nol |
| Siaga menyala, lalu 4 pool terparah menjadi lemah | Sirene **tetap menyala** |
| Keluar dari Siaga | Baru padam setelah 4 update normal berturut-turut |
| Harga jatuh sepanjang akhir pekan | Tidak ada alarm |

### Uji fork dengan data asli, dipatok ke blok 61.620.000: 19 lulus, 0 gagal

Yang asli: kontrak IndeksCuaca, 10 feed Chainlink, 10 pool Aerodrome, USDC, Coinbase Smart Wallet, Aave. Yang tiruan: hanya kode 10 token saham, karena mesin uji tidak mengenali token khusus Base. Itu juga yang dipakai untuk menyalakan sirene di uji (5 token dijeda).

| Saham | Harga resmi | Harga pasar | Selisih | Umur harga resmi | Dihitung? |
|---|---|---|---|---|---|
| AAPLc | 350,49 | 351,39 | +0,26% | 14,5 jam | **tidak** (basi) |
| AMZNc | 255,14 | 255,83 | +0,27% | 47 menit | ya |
| GOOGLc | 281,96 | 281,72 | −0,09% | 57 menit | ya |
| METAc | 592,36 | 594,36 | +0,34% | 4 menit | ya |
| MSFTc | 495,31 | 494,47 | −0,17% | 4,4 jam | ya |
| MSTRc | 81,28 | 81,38 | +0,12% | 9 menit | ya |
| NVDAc | 157,54 | 158,91 | +0,87% | 3 menit | ya |
| SNDKc | 672,04 | 675,38 | +0,50% | 5 menit | ya |
| SPCXc | 132,44 | 132,58 | +0,10% | 36 menit | ya |
| TSLAc | 382,76 | 384,10 | +0,35% | 4 menit | ya |

**Hasil: skor 0, status Cerah, pasar buka, 9 saham dihitung, tidak ada pool lemah, sakelar Siaga padam.** Uji ini memeriksa hasilnya secara otomatis, termasuk bahwa harga pasar dan harga resmi tiap saham berdekatan (salah pasang feed atau pool akan langsung ketahuan).

Bukti lain di fork: likuiditas 1.000 kali lipat yang disuntikkan ke pool NVDAc **asli** dalam satu transaksi tidak mengubah kedalaman sama sekali ($9.767 → $9.767). Setelah 60 detik baru menjadi $10.111.

### Biaya

Harga pool yang lebih tahan gangguan ada harganya: `update()` sekarang membaca 31 titik riwayat per pool (dulu 6).

| | Rancangan lama | **Sekarang** |
|---|---|---|
| Gas satu `update()` (diukur di fork dengan token asli) | ±3,7 juta | **±9,5 juta** |
| Biaya per panggilan | ±$0,04 | **±$0,10** |
| Biaya per hari bursa (48 panggilan, tiap 30 menit) | ±$1,8 | **±$4,6** |
| Biaya per minggu (5 hari bursa) | ±$9 | **±$23** |
| Biaya per bulan (±21 hari bursa) | ±$38 | **±$97** |

- Dihitung dengan harga gas 0,006 gwei dan harga ETH $1.681,67 (dibaca 24 November 2026). Biaya naik kalau jaringan ramai atau harga ETH naik.
- Saat pool sedang sepi (tidak ada perdagangan baru dalam 30 menit), bacaan riwayat lebih murah: terukur ±2,3 juta gas, atau ±$0,02 per panggilan. Jadi biaya nyata per hari berada di antara ±$1,1 dan ±$4,6; untuk anggaran, pakai angka yang besar.
- 9,5 juta gas adalah ±24% dari batas satu blok Base (40 juta).
- Rinciannya ada di `cek-teknis.md` bagian 13.6.

---

## 6. Kelemahan (ditulis apa adanya)

### 6.1 Pool kecil: Siaga palsu lebih mahal, tetapi tetap mungkin

Ini masih kelemahan terbesar. Kedalaman pool hanya ±$10 ribu sampai ±$800 ribu.

- Dengan modal cukup, seseorang bisa menekan harga di 5 pool sebesar 3% dan menahannya lebih dari separuh waktu selama ±2 jam.
- **Trik "batas potong" masih berlaku.** Satu dorongan harga 2 detik yang diletakkan tepat di pergantian menit merusak dua potong sekaligus. Jadi batas bawah yang jujur adalah **8 dorongan terpisah (16 detik) per pool per update**, di 5 pool, selama 4 update: 160 dorongan dalam 2 jam. Dulu cukup 40 dorongan (60 detik). Lebih mahal dan lebih berisiko, **bukan mustahil**. Dibuktikan uji `test_B1_LEBIH_MAHAL_…`.
- Biaya pastinya bergantung pada sebaran likuiditas tiap pool, yang tidak diukur.

Akibatnya terbatas: indeks tidak memegang dana, dan Siaga palsu hanya membuat pengguna diminta menyatakan paham risiko.

### 6.2 Mencegah sirene menyala masih murah (tidak diperbaiki)

Masuk Siaga butuh 4 update Bahaya **berturut-turut**. Pihak yang ingin sirene diam cukup menormalkan harga pada **satu dari tiap empat update**. Ini temuan audit S-1 dan **tidak ada di daftar perbaikan putaran ini**. Yang berubah hanya ongkosnya: "menormalkan" sekarang berarti menahan harga normal 15 dari 30 menit di cukup banyak pool. Dibuktikan uji `test_A1_MASIH_BERHASIL_…`.

**Diterima sebagai kelemahan (keputusan pemilik, 24 November 2026).** Yang tetap terlihat: saat sirene dicegah menyala, **skor dan jumlah saham bermasalah tetap tercatat apa adanya** pada setiap update (`skor`, `jumlahBermasalah`, `ringkasan()`, dan event). Serangan ini hanya menahan sakelar, tidak bisa menyembunyikan angka. Tampilan web harus selalu menunjukkan skor dan jumlah saham bermasalah, bukan hanya status sirene. Analogi: sirenenya bisa dibungkam, tetapi jarum termometer tetap terlihat di balik kaca.

### 6.3 Pool yang terkuras bisa membuat sirene tidak pernah menyala

Ini akibat langsung dari aturan "data pool lemah = tidak murah".

- Saat krisis sungguhan, pembeli di pool bisa habis dalam hitungan menit. Pool itu menjadi "lemah", dan saham yang paling parah dihitung "tidak murah".
- Kalau itu terjadi **sebelum** sirene sempat menyala (belum 4 update), sirene tidak akan menyala. Status bahkan bisa tampak Cerah. Dibuktikan uji `test_B3b_MASIH_BERHASIL_…`.
- Kalau terjadi **sesudah** sirene menyala, sirene tetap menyala (sudah diperbaiki).
- Pihak yang menguasai hampir seluruh likuiditas sebuah pool bisa menimbulkan keadaan ini dengan sengaja: menarik dananya 60 detik per 30 menit sudah membuat pool itu "lemah". Dibuktikan uji `test_C1_MASIH_BERHASIL_…`.

Karena itu aplikasi **harus** menampilkan jumlah "data pool lemah" di samping status. "Cerah dengan 4 pool lemah" bukan cerah yang sebenarnya.

### 6.4 Kedalaman pool masih bisa dipalsukan dengan sabar

Kedalaman tidak lagi bisa digelembungkan dalam satu transaksi. Tetapi yang diukur adalah likuiditas **di sekitar harga saat ini**. Seseorang bisa menaruh modal kecil dalam rentang harga yang sangat sempit dan menahannya 30 menit penuh, sehingga pool mati tampak "dalam". Bedanya dengan dulu: butuh modal sungguhan yang ditahan dan terpapar perdagangan, bukan pinjaman gratis sekejap.

### 6.5 Jam-jam awal hari libur masih rawan, tetapi lebih sempit

- Setelah sesi ditutup menjelang hari libur, pasar masih dianggap buka rata-rata ±2,9 jam (paling lama 4 jam). Dulu ±8,6 jam (paling lama 11,6 jam).
- Kalau dalam masa itu 5 pool ditekan dan ditahan 4 update, Siaga masih bisa menyala. Pada libur hari Jumat, sirene itu terkunci sampai Senin (±70 jam). Dibuktikan uji `test_B4b_MASIH_BERHASIL_…`.
- Versi serangan yang ada di audit (3 pool, dimulai 3,5 jam setelah feed beku) sekarang gagal.

### 6.6 Siaga lengket melewati akhir pekan

Keputusan yang disengaja. Harganya: gangguan 1,5 jam pada Jumat malam membuat pintu meminta pernyataan 51,5 jam (temuan S-5, uji `test_A2_MASIH_BERHASIL_…`).

### 6.7 Indeks sering "tidak tahu"

- **Akhir pekan:** ±49,5 jam setiap minggu.
- **Hari libur:** hampir sepanjang hari.
- **Hari kerja:** ±1,1% waktu (±16 menit per hari), umumnya pada jam-jam sepi.
- Krisis yang terjadi di akhir pekan atau hari libur **tidak terlihat** sampai pasar buka. Ini juga berlaku untuk jeda token: saat pasar tutup, jeda dicatat tetapi tidak dinilai.

### 6.8 Butuh penjaga yang rajin menekan tombol

- Kalau 2 jam tidak ada yang memanggil `update()`, status menjadi Tidak diketahui dan hitungan diulang.
- Kalau hanya penyerang yang memanggil, ia memilih saat yang menguntungkannya (temuan S-6, uji `test_A5_MASIH_BERHASIL_…`). Bot jujur tiap 30 menit menutup celah ini, tetapi kontrak tidak bisa memaksanya dan tidak memberi imbalan.

### 6.9 Semuanya terkunci selamanya

Tidak ada admin berarti tidak ada yang bisa menyalahgunakan, tetapi juga tidak ada yang bisa memperbaiki. Kalau 5 dari 10 sumber data mati permanen, sakelar terkunci pada keadaan terakhirnya selamanya (temuan S-7, uji `test_A6_MASIH_BERHASIL_…`). Hal yang sama terjadi kalau 5 pool menjadi lemah secara permanen saat sirene menyala: sirene tidak bisa padam lagi. Jalan keluarnya hanya memasang kontrak baru. **Rencana pindah kontrak perlu disiapkan sebelum pemasangan.**

### 6.10 Hanya melihat dua tanda

Indeks hanya melihat diskon harga dan status jeda. Ia tidak melihat cadangan kustodian, laporan audit, atau berita. "Cerah" berarti "tidak ada tanda bahaya yang terlihat di blockchain", bukan "pasti aman".

### 6.11 Riwayat jeda token baru 13 minggu

Token-token ini baru ada di Base sejak 25 Agustus 2026. Dari 52.670 pembacaan status jeda (tiap 30 menit, termasuk 1.584 titik akhir pekan dan Labor Day) **tidak ada satu pun jeda** TRANSFER, MINT, atau BURN. Karena itu ketiganya tetap dihitung. Tetapi jeda yang lebih pendek dari 30 menit bisa terlewat, dan penerbit bisa mengubah kebiasaannya. Kalau kelak MINT/BURN dijeda rutin pada 5 token selama 2 jam, sirene akan menyala.

### 6.12 Bergantung pada pihak lain, dan batas gas

Kontrak percaya pada feed Chainlink, token B20, dan pool Aerodrome. Kalau banyak sumber rusak sekaligus dengan cara membakar seluruh jatah gasnya, `update()` bisa tidak muat dalam satu blok (temuan R-5, tidak diperbaiki).

### 6.13 Belum diaudit pihak luar

Audit yang ada dilakukan oleh penulis kontrak sendiri dengan bantuan pemeriksa kedua. Perbaikan di putaran ini juga ditulis oleh penulis yang sama. Itu bukan pengganti audit pihak luar.

---

## 7. Keputusan yang sudah diambil

| Keputusan | Status |
|---|---|
| Indeks berisi 10 saham, tanpa ANTc, CRCLc, INTCc | Disetujui |
| Harga pool = nilai tengah 30 potong @ 1 menit | Diminta (putaran perbaikan) |
| Syarat pool = kedalaman rata-rata waktu | Diminta; ambang $2.500 pilihanku dari data |
| Pasar buka = kalender akhir pekan + minimal 2 feed dalam 4 jam | Diminta; angka 2 dan 4 pilihanku dari data |
| Siaga butuh skor ≥ 50 dan minimal 5 saham | Diminta |
| Data pool lemah tetap di penyebut sebagai "tidak murah" | Diminta |
| Data pool lemah tidak bisa memadamkan sirene | **Disetujui 24 Nov 2026** (pertanyaan saat perbaikan) |
| Jeda dibaca terpisah dari harga resmi, saat pasar buka | Diminta |
| TRANSFER, MINT, dan BURN semuanya dihitung | Pilihanku dari data riwayat 13 minggu |
| Data kurang: hitungan Siaga dibekukan, hitungan padam diulang | Diminta |
| Hitungan beku paling lama 2 jam | **Disetujui 24 Nov 2026** (pertanyaan saat perbaikan) |
| Keluar Siaga butuh 4 update normal; Siaga lengket melewati akhir pekan | Disetujui sebelumnya |

## 8. Keputusan akhir pemilik: kontrak DIKUNCI (24 November 2026)

Kedelapan hal yang menunggu persetujuan sudah diputuskan pemilik. Dengan itu `src/IndeksCuaca.sol` dan `src/PintuCuaca.sol` **dikunci**. Versi yang dikunci ditandai di git dengan tanda **`v1-dikunci`**.

| No | Hal | Keputusan pemilik |
|---|---|---|
| 1 | Pasar buka = minimal 2 feed diperbarui dalam 4 jam | **Setuju** |
| 2 | Ambang kedalaman pool $2.500 | **Setuju** |
| 3 | MINT dan BURN tetap dihitung sebagai jeda (di samping TRANSFER) | **Setuju** |
| 4 | Memperbarui pernyataan memperpanjang masa berlaku 24 jam (pintu) | **Setuju** |
| 5 | Mencegah sirene menyala masih murah (6.2) | **Diterima sebagai kelemahan.** Skor dan jumlah saham bermasalah tetap terlihat di tampilan saat sirene dicegah |
| 6 | Pool terkuras sebelum sirene menyala (6.3) | **Diterima sebagai kelemahan**, dengan syarat tampilan web **wajib** menampilkan jumlah "data pool lemah" di samping status |
| 7 | Biaya `update()` | Bot memanggil `update()` setiap 30 menit **selama masa kompetisi**, lalu dievaluasi |
| 8 | Bot penjaga dan rencana pindah kontrak | Dikerjakan di **fase berikutnya**. Rencana pindah: `rencana-pindah.md` |

### Aturan setelah dikunci

- Hanya boleh **perbaikan bug yang terbukti** (ada uji yang gagal karenanya). Tidak ada perubahan rancangan, angka, atau fitur.
- Setiap perbaikan seperti itu menghasilkan versi baru dengan tanda git baru; `v1-dikunci` tidak pernah diubah.
- Kontrak belum dipasang ke mainnet. Pemasangan adalah keputusan terpisah.

### Kewajiban tampilan web (akibat keputusan 5 dan 6)

Di samping status (Cerah / Waspada / Siaga / Tidak diketahui), tampilan **wajib** menunjukkan:

1. **skor** dan **jumlah saham bermasalah** dari update terakhir;
2. **jumlah "data pool lemah"** (`jumlahPoolLemah`);
3. apakah **pasar buka** (`pasarBuka`) dan kapan update terakhir.

Semua angka ini tersedia dalam satu panggilan `ringkasan()`.
