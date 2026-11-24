# Audit `IndeksCuaca.sol` dan `PintuCuaca.sol`

> **Pembaruan (24 November 2026, setelah audit):** kontrak sudah diperbaiki satu putaran berdasarkan laporan ini. **Tanggapan atas setiap temuan ada di Bagian 9.** Bagian 0–8 di bawah adalah laporan audit apa adanya, terhadap kontrak **sebelum** diperbaiki. Nama-nama uji di Bagian 1–6 adalah nama lama; uji di `test/audit/` sekarang sudah diubah dan diberi nama baru (lihat tabel di 9.3).

Tanggal: 24 November 2026. Semua pemeriksaan dilakukan di komputer lokal dan fork lokal. Tidak ada pemasangan ke mainnet, tidak ada transaksi sungguhan, tidak ada kunci wallet atau uang sungguhan. **Kontrak tidak diubah sama sekali** (dicek dengan membandingkan file sebelum dan sesudah audit).

---

## 0. Seberapa "independen" audit ini

**Ini bukan audit independen yang sebenarnya.** Kedua kontrak ditulis oleh sesi yang sama dengan yang menulis laporan ini. Orang yang memeriksa pekerjaannya sendiri cenderung melewatkan kesalahan yang sama dua kali.

Untuk mengurangi masalah itu, pemeriksaan dilakukan lewat dua jalur:

1. **Pemeriksa kedua yang "kosong":** agen terpisah yang tidak melihat percakapan, tidak membaca dokumen rancangan, dan hanya membaca kode. Ia menemukan beberapa hal yang dilewatkan penulis (ditandai **[P2]** di bawah). Semua klaimnya yang penting lalu dibuktikan dengan uji.
2. **Pemeriksaan ulang oleh penulis dengan sikap menyerang:** uji serangan, uji jalur EntryPoint, uji mutasi, dan pencocokan alamat dengan sumber resmi.

Analogi: ini seperti penulis buku yang meminta seorang pembaca baru mencari kesalahan, lalu ikut memeriksa ulang. Lebih baik daripada membaca ulang sendiri, tetapi tetap bukan pengganti editor dari luar. **Sebelum dipakai dengan dana sungguhan, kontrak ini tetap perlu diaudit pihak luar.**

---

## 1. Ringkasan

| Tingkat | Jumlah | Intinya |
|---|---|---|
| Kritis | 0 | Tidak ditemukan cara kontrak menyentuh, menahan, atau menghilangkan dana pengguna |
| Tinggi | 2 | Siaga palsu lebih murah daripada yang ditulis di dokumen; Siaga palsu di hari libur Jumat bisa terkunci ±3 hari |
| Sedang | 7 | Siaga asli bisa dicegah, dipadamkan, atau tidak pernah menyala; syarat $5.000 bisa diakali; sakelar bisa terkunci selamanya |
| Rendah | 6 | Aturan pernyataan di pintu lebih lemah daripada klaimnya; kelemahan pada uji |
| Info | 6 | Ketidaksesuaian dokumen dan catatan lain |

**Kabar baiknya:** dana pengguna aman dari kedua kontrak ini. Semua temuan adalah tentang **sirene yang bisa salah**: berbunyi tanpa sebab, atau diam saat seharusnya berbunyi.

**Kabar buruknya:** sirene bisa dibuat salah dengan lebih mudah daripada yang ditulis di dokumen rancangan, ke dua arah.

Bukti berupa uji ada di folder `test/audit/`. Di file `AuditSerangan*.t.sol`, **uji yang lulus berarti serangannya berhasil.**

| File uji | Isi | Hasil |
|---|---|---|
| `test/audit/AuditSerangan.t.sol` | 9 serangan (A1–A9) | 9 terbukti |
| `test/audit/AuditSerangan2.t.sol` | 8 verifikasi temuan pemeriksa kedua (B1–B7) | 8 terbukti |
| `test/audit/AuditEntryPoint.t.sol` | 5 uji jalur EntryPoint di fork Base | 5 lulus |

Cara menjalankan: `forge test --match-path "test/audit/*"` dan `FORK_BASE=true forge test --match-contract AuditEntryPointTest -vv`.

---

## 2. Temuan TINGGI

### T-1. Nilai tengah 5 potong dikalahkan dengan 3 detik gangguan per pool [P2]

**Penjelasan sederhana.** Kontrak membagi 30 menit menjadi 5 potong @ 6 menit dan mengambil nilai tengahnya. Dokumen menyatakan penyerang butuh "minimal 3 lonjakan terpisah" dan serangan menjadi "±3 kali lebih mahal". Itu terlalu optimis:

- Harga yang didorong ke tingkat ekstrem selama **1 detik** sudah menggeser rata-rata satu potong sekitar 20%.
- Kalau dorongan diletakkan **tepat di batas dua potong** dan ditahan 2 detik, **dua potong rusak sekaligus**.
- Penyerang sendiri yang memilih detik `update()` dipanggil, jadi ia tahu persis di mana batas potongnya.
- Hasilnya: **2 dorongan, total 3 detik** per pool per update sudah cukup untuk merusak 3 dari 5 potong.

Analogi: lima orang membaca termometer bergantian. Penyerang meniup tepat saat pergantian giliran, sehingga dua pembaca sekaligus mencatat angka yang salah.

**Bukti.** `test_B1_NilaiTengahKalah_3DetikGangguanPerPool_SiagaPalsu`: harga normal selama 1.797 dari 1.800 detik, tetapi 5 saham dianggap "murah" dan Siaga menyala setelah 4 update. Total gangguan: 60 detik dalam 2 jam. Pembandingnya (`test_B1_Pembanding_…`) menunjukkan dua lonjakan tanpa trik batas tidak cukup.

**Akibat.** Siaga palsu jauh lebih murah daripada "menahan harga 2 jam". Yang dibutuhkan penyerang kira-kira persediaan saham senilai sisi USDC di pool yang diserang, biaya swap, dan keberanian menanggung arbitrase selama beberapa blok.

**Yang belum bisa dipastikan.** Biaya pastinya bergantung pada sebaran likuiditas di tiap pool, yang tidak diperiksa. Posisi likuiditas yang lebar membuat serangan lebih mahal.

**Catatan uji.** Uji K1 yang lama hanya bisa mengubah satu potong 6 menit penuh. Pool tiruannya tidak bisa meniru lonjakan pendek, jadi uji itu membuktikan "pengurutan nilai tengah benar", bukan "tahan manipulasi".

**Usulan perbaikan.**
- Pakai banyak potong pendek, misalnya 30 potong @ 60 detik, lalu ambil nilai tengah. Penyerang jadi harus merusak sekitar 16 potong.
- Atau syaratkan 4 dari 5 potong murah.
- Betulkan klaim di komentar kontrak dan di `rancangan-indeks.md`.

### T-2. Siaga palsu di hari libur Jumat terkunci ±3 hari, cukup dengan 3 pool [P2]

**Penjelasan sederhana.** Kelemahan "jam-jam awal hari libur" sudah diterima dan ditulis. Tetapi dokumen menyebutnya "rata-rata ±8,6 jam rawan". Gabungan tiga aturan membuatnya jauh lebih berat:

1. Saat libur, feed membeku tetapi masih dianggap segar sampai 12 jam.
2. Feed menjadi basi **satu per satu**. Ada masa di mana hanya 6 saham yang segar, dan saat itu **3 pool** sudah cukup untuk skor 50.
3. Bursa tutup, jadi pedagang arbitrase tidak punya patokan harga. Menekan harga 3–4% di 3 pool tipis selama 90 menit itu murah, bahkan bisa terjadi dengan sendirinya.
4. Sakelar Siaga lengket. Setelah semua feed basi, tidak ada update yang bisa memadamkannya. Kalau liburnya hari Jumat, akhir pekan menyusul.

**Bukti.** `test_B4_LiburJumat_SiagaPalsu3Pool_Terkunci3Hari`: Siaga menyala Jumat 06:00 UTC dengan 3 pool turun 4%, dan baru padam Senin 03:00 UTC, **69 jam** kemudian. Selama itu pintu meminta pernyataan dari semua orang.

**Contoh nyata.** Natal jatuh pada Jumat 25 Desember 2026. Thanksgiving (Kamis 26 November 2026) adalah kasus terdekat, dengan masa terkunci yang lebih pendek.

**Usulan perbaikan.** Simpulkan "bursa buka" dari feed itu sendiri: hanya menilai kalau cukup banyak feed diperbarui dalam 1–2 jam terakhir. Atau: saham tidak boleh dihitung "murah" untuk masuk Siaga kalau feed-nya tidak berubah baru-baru ini.

---

## 3. Temuan SEDANG

### S-1. Mencegah Siaga menyala jauh lebih murah daripada memadamkannya

**Penjelasan.** Keluar dari Siaga sekarang butuh 4 update normal, dan itu sudah baik. Tetapi **masuk** Siaga butuh 4 update tinggi berturut-turut, jadi merusak **satu** dari tiap empat update sudah cukup untuk membuat sirene tidak pernah menyala.

**Bukti.** `test_A1_…`: 6 dari 10 saham murah terus-menerus selama 12 jam. Penyerang menormalkan harga hanya pada 6 dari 24 update. Sirene tidak pernah menyala dan pintu meloloskan semua orang sepanjang krisis. Kalau hanya 5 saham yang bermasalah, penyerang cukup mengangkat **1 pool**.

**Siapa yang mau melakukannya?** Misalnya pemberi pinjaman USDC di pasar Aave itu, yang ingin setoran baru terus masuk supaya mereka bisa keluar. [P2]

**Dokumen.** `rancangan-indeks.md` 6.1 hanya menyebut "mematikan Siaga asli sekarang jauh lebih sulit". Itu benar, tetapi celah ini tidak disebut.

**Usulan.** Hitungan masuk yang lebih toleran, misalnya "4 dari 5 update terakhir tinggi", atau hitungan turun satu langkah (bukan langsung nol) saat ada satu update rendah.

### S-2. Krisis sungguhan bisa tidak terlihat, atau Siaga asli padam sendiri [P2]

Sirene gagal justru pada keadaan yang menjadi alasan ia dibuat. Tidak butuh penyerang.

- **Pool terparah keluar dari hitungan.** Saat panik, penyedia likuiditas menarik dananya dalam hitungan menit. Pool yang isinya jatuh di bawah $5.000 menjadi "tidak dihitung", bukan "bermasalah". Bukti: `test_B3_…`: Siaga asli **padam** saat 6 dari 10 saham masih jatuh, karena 4 pool terparah keluar dari hitungan (skor turun dari 60 ke 33).
- **Tanda jeda diabaikan kalau feed basi.** Membaca status jeda tidak butuh harga, tetapi kontrak mengikatnya ke kesegaran feed. Bukti: `test_B5_…`: 6 token dijeda, tidak satu pun dihitung. Di akhir pekan, jeda sama sekali tidak terlihat.
- **Data kurang mengulang hitungan masuk.** Satu update dengan saham segar di bawah 6 membuat hitungan kembali ke nol.
- **Krisis yang mulai Jumat malam atau akhir pekan** tidak bisa menghasilkan Siaga sebelum Senin sekitar 03:00 UTC. Pintu terbuka 50 jam lebih.

**Usulan.**
- "Feed segar tetapi pool di bawah minimum" diperlakukan sebagai bermasalah, atau setidaknya tetap masuk penyebut.
- Status jeda dinilai terpisah dari feed, termasuk di akhir pekan.
- Saat data kurang, hitungan masuk dibekukan, bukan di-nol-kan.

### S-3. Syarat "isi pool minimal $5.000" bisa diakali dalam satu transaksi [P2]

**Penjelasan.** Kontrak membaca saldo pool **pada saat itu juga**. Sebuah kontrak penyerang bisa: meminjam USDC, menitipkannya ke pool, memanggil `update()`, menarik lagi, dan mengembalikan pinjaman, semuanya dalam satu transaksi. Biayanya hanya gas.

Analogi: menghitung isi kas toko dengan memotret laci pada satu detik tertentu. Orang bisa menaruh uang tepat sebelum foto dan mengambilnya lagi sesudahnya.

**Bukti.** `test_B2_…`: tiga pool mati (isi $100, harga ngawur) yang seharusnya tidak dihitung menjadi dihitung dan dianggap "murah". Skor menjadi 30 (Waspada) tanpa modal, dan pool kembali kosong setelah transaksi.

**Arah sebaliknya** juga bisa: penyedia likuiditas dominan menarik dananya sesaat untuk mengeluarkan sebuah saham dari hitungan.

**Batas dampak.** Pengaman ini tetap berguna melawan pool yang ditinggalkan secara alami. Yang gugur adalah perlindungannya terhadap penyerang yang sengaja.

**Usulan.** `observe()` sudah mengembalikan data rata-rata likuiditas (`secondsPerLiquidityCumulative`) yang saat ini dibuang. Pakai itu untuk menghitung kedalaman rata-rata selama 30 menit; nilai itu tidak bisa digelembungkan sesaat.

### S-4. Jumlah saham segar sering mendekati batas, sehingga cukup 3–4 pool

**Penjelasan.** Dokumen menyatakan Siaga butuh "5 dari 10 saham". Itu hanya benar kalau kesepuluhnya segar. Dari riwayat 16 minggu (hari kerja, batas 12 jam):

| Saham segar | % waktu hari kerja | Saham bermasalah yang dibutuhkan untuk skor 50 |
|---|---|---|
| 10 | 77,0% | 5 |
| 9 | 11,8% | 5 |
| 8 | 5,9% | 4 |
| 7 | 3,5% | 4 |
| 6 | 1,2% | **3** |
| di bawah 6 | 0,7% | (Tidak diketahui) |

Ada **18 rentetan** dalam 16 minggu di mana 4 update berturut-turut atau lebih hanya punya 6–7 saham segar; yang terpanjang 8,5 jam. Saham yang tersisa pada jam-jam itu adalah yang paling bergejolak (MSTRc, SNDKc, TSLAc, SPCXc), termasuk pool yang kecil.

**Bukti.** `test_A3_…` (4 feed basi, Siaga dengan 3 pool) dan `test_A4_…` (4 pool ditarik likuiditasnya, hasil yang sama).

**Usulan.** Naikkan batas minimal saham segar (misalnya 8), atau syaratkan jumlah saham bermasalah minimal 5 selain persentasenya.

### S-5. Siaga palsu Jumat malam terkunci sepanjang akhir pekan

**Bukti.** `test_A2_…`: 1,5 jam gangguan pada Jumat 22:00–23:30 UTC membuat pintu meminta pernyataan selama **51,5 jam**, sampai Senin 03:00 UTC.

**Catatan.** Sifat lengket melewati akhir pekan memang keputusan yang disengaja. Temuan ini adalah harganya: gangguan singkat bisa dilipatgandakan 34 kali.

**Usulan.** Kalau tetap dipertahankan, cukup ditulis sebagai kelemahan. Pilihan lain: Siaga yang menyala kurang dari N jam sebelum penutupan Jumat tidak dibawa melewati akhir pekan.

### S-6. Tanpa penjaga, penyerang yang menentukan kapan indeks melihat

**Bukti.** `test_A5_…`: update yang berjarak tepat 2 jam masih dihitung "berturut-turut". Penyerang mengganggu harga hanya menjelang 4 update miliknya sendiri dalam 6 jam, dan Siaga menyala.

**Sisi sebaliknya** [P2]: jarak lebih dari 2 jam mengulang hitungan. Tanpa bot yang tidak pernah absen 2 jam, Siaga asli tidak akan pernah tercapai, dan kontrak tidak memberi imbalan apa pun kepada yang memanggil `update()`.

**Usulan.** Perkecil jarak maksimum antar-update yang masih dihitung berturut-turut (misalnya 45 menit), dan rencanakan penjaga yang andal sebelum pemasangan.

### S-7. Sakelar Siaga bisa terkunci selamanya

**Penjelasan.** Daftar saham dikunci selamanya dan sakelar tidak punya masa kedaluwarsa. Kalau 5 dari 10 sumber mati (feed dipensiunkan, likuiditas pindah ke pool lain), saham segar selalu di bawah 6, dan sakelar tetap pada keadaan terakhirnya **selamanya**.

- Kalau terkunci **menyala**: pintu meminta pernyataan tiap 24 jam tanpa akhir.
- Kalau terkunci **padam**: pintu tidak akan pernah memperingatkan lagi, tetapi tampak sehat.

**Bukti.** `test_A6_…`: 200 update normal (±4 hari) tidak bisa memadamkan sirene.

**Usulan.** Sakelar kedaluwarsa otomatis setelah N hari tanpa update yang memenuhi syarat, atau pintu membaca juga "data mati sejak kapan". Siapkan rencana pindah ke kontrak baru.

---

## 4. Temuan RENDAH

### R-1. "Baru berlaku blok berikutnya" hanya jeda 200 milidetik

`rancangan-pintu.md` menyatakan aturan ini mencegah aplikasi menggabungkan tanda tangan dan setoran "menjadi satu klik". Kenyataannya aturan ini hanya mencegah keduanya berada di **transaksi atau blok yang sama**. Aplikasi masih bisa mengirim dua transaksi beruntun, atau memakai kunci sesi, dan selesai dalam sepersekian detik.

**Bukti.** `test_A8_…` dan `test_EP_Siaga_SetoranSatuBlokSetelahPernyataan_Lolos`.

**Usulan.** Ganti dengan jeda dalam detik, misalnya 60 detik atau lebih, atau betulkan klaim di dokumen.

### R-2. Pernyataan lewat "perantara bersama" berlaku untuk semua orang [P2]

`cek()` memeriksa `msg.sender`. Itu benar untuk smart wallet. Tetapi kalau suatu aplikasi menjalankan paket lewat kontrak perantara bersama (seperti Multicall atau router), pemanggilnya adalah perantara itu. Satu pernyataan oleh siapa pun lewat perantara berlaku untuk semua penggunanya.

**Bukti.** `test_B6_…`. **Usulan.** Tulis sebagai syarat bagi aplikasi: `cek()` harus dipanggil langsung oleh wallet pengguna.

### R-3. Memperbarui pernyataan yang masih berlaku mengunci diri sendiri sesaat [P2]

Menyatakan lagi menimpa catatan lama. Pengguna yang pernyataannya masih berlaku, lalu memperbaruinya di blok yang sama dengan setoran, akan ditolak.

**Bukti.** `test_B7_…`. **Usulan.** Kalau pernyataan lama masih berlaku, pertahankan blok mulai berlakunya.

### R-4. Lewat EntryPoint, paket yang batal tetap membayar gas

Di jalur EntryPoint, transaksinya sendiri tidak gagal; operasinya yang dicatat gagal. Wallet tetap membayar gas (±195 ribu gas, jauh di bawah satu sen pada harga gas saat ini) dan nomor urut operasinya terpakai. Dalam praktik, bundler biasanya mensimulasikan dulu dan menolak operasi yang akan gagal.

**Bukti.** `test_EP_Siaga_TanpaPernyataan_SeluruhPaketBatal_GasTetapDibayar`.

### R-5. Batas gas terburuk melebihi satu blok [P2]

Batas gas per bacaan dijumlahkan menjadi 3,9 juta per saham, atau 39 juta untuk 10 saham. Batas gas satu blok di Base adalah 40 juta (dibaca langsung dari jaringan). Kalau banyak sumber rusak sekaligus dengan cara membakar seluruh jatah gasnya, `update()` tidak akan muat dalam satu blok dan indeks macet. Satu sumber rusak tidak berbahaya (sudah diuji). Ini butuh kerusakan di banyak sumber sekaligus, bukan penyerang dari luar.

**Usulan.** Turunkan batas gas per bacaan mendekati kebutuhan nyata (feed ±30 ribu, bukan 300 ribu).

### R-6. Kelemahan pada uji

**Uji mutasi.** Kontrak di salinan sementara sengaja dirusak satu baris demi satu baris, lalu uji dijalankan. Dari 37 kerusakan, **31 tertangkap dan 6 lolos**:

| Kerusakan yang lolos | Artinya |
|---|---|
| Pengaman `GasKurang` dihapus | Uji K3 lulus dengan atau tanpa perbaikannya, jadi **perbaikan K3 tidak benar-benar diuji** |
| Skor rendah tidak mengulang hitungan masuk | Tidak ada uji bahwa "berturut-turut" untuk masuk Siaga benar-benar harus berturut-turut |
| Batas "murah" `<=` menjadi `<` | Titik batas persis 3% tidak diuji |
| Pembulatan tick dihapus | Tidak diuji |
| Batas harga pool mustahil dihapus | Tidak diuji (dengan desimal yang dipakai, memang tidak terjangkau) |
| Batas pool `>=` menjadi `>` | Titik batas persis $5.000 tidak diuji |

**Kelemahan lain** [P2]:
- Beberapa uji memakai "harus gagal" tanpa menyebut alasan gagalnya. Uji seperti itu lulus walau gagalnya karena sebab lain, misalnya batas setoran Aave.
- Di banyak uji, harga feed diisi dari hasil hitungan kontrak itu sendiri, jadi logika diskon diuji terhadap dirinya sendiri. Hanya dua uji rumus harga yang memakai angka mandiri.
- Uji fork dilewati secara diam-diam kalau `FORK_BASE` tidak diisi, sehingga tampak "hijau".
- `IndeksCuaca` tidak pernah diuji terhadap feed dan pool asli dengan pemeriksaan otomatis. Satu-satunya pengujian dengan data asli adalah `script/uji-fork.sh`, yang hasilnya dibaca manusia.
- Tidak ada skrip pemasangan. `DaftarSaham.semua()` tidak dipakai kode Solidity mana pun; alamatnya dibaca skrip lewat pencocokan teks.

**Usulan.** Tambahkan uji untuk 6 kerusakan di atas, sebutkan alasan gagal di setiap uji penolakan, dan tulis skrip pemasangan yang memakai `DaftarSaham.semua()` secara langsung.

---

## 5. Temuan INFO

### I-1. Pintu meloloskan semua orang kalau indeks tidak pernah di-update
Sesuai rancangan (sakelar padam = lolos). Bukti: `test_A7_…`: krisis total selama 30 hari tanpa update, pintu tetap meloloskan. Label "lolos pintu" di aplikasi **bukan** bukti aman.

### I-2. ETH bisa dipaksa masuk dan terjebak
Kontrak mana pun bisa dikirimi ETH secara paksa. Bukti: `test_A9_…`. Bukan dana pengguna dan tidak mengubah perilaku, tetapi klaim "tidak pernah menerima dana" lebih tepat ditulis "tidak punya cara menerima, memindahkan, atau memakai dana".

### I-3. Ketidaksesuaian dokumen dengan kode

| Dokumen | Klaim | Kenyataan |
|---|---|---|
| `rancangan-indeks.md` §3, §6.1; komentar kontrak | Nilai tengah butuh "3 lonjakan terpisah", "±3 kali lebih mahal" | 2 dorongan (3 detik) cukup (T-1) |
| `rancangan-indeks.md` §6.2; `cek-teknis.md` 11.7 | Masa rawan libur "rata-rata ±8,6 jam" | Benar untuk lamanya feed dianggap segar, tetapi akibatnya bisa ±3 hari (T-2) |
| `rancangan-indeks.md` §2 | Siaga butuh "5 saham" | Bisa 3–4 saham pada ±10,6% waktu hari kerja (S-4) |
| `rancangan-indeks.md` §6.1 | Hanya membahas sulitnya memadamkan Siaga | Mencegah Siaga menyala itu murah (S-1) |
| `rancangan-pintu.md` §3 | Aturan blok mencegah "satu klik" | Hanya jeda 200 milidetik (R-1) |
| `cek-teknis.md` 10.1 K3 | Perbaikan K3 dibuktikan oleh ujinya | Uji lulus tanpa perbaikannya (R-6) |
| `cek-teknis.md` 10.1 K4 | Batasnya "penyerang menyumbang $5.000 yang hilang" | Bisa digelembungkan gratis dalam satu transaksi (S-3) |
| `cek-teknis.md` 9.4 | Bacaan dibungkus `try/catch` | Sudah diganti panggilan mentah (catatan di awal Bagian 9 tidak menyebut ini) |
| `cek-teknis.md` 12.6, `rancangan-pintu.md` 5.4 | Jalur EntryPoint belum diuji | Sekarang sudah diuji di audit ini (Bagian 6) |
| `cek-teknis.md` 11.3 | Hari kerja "Tidak diketahui" 0,75% | Hanya menghitung satu sebab (feed basi), dan dari riwayat 16 minggu saja |

### I-4. Hal yang tidak dicek kontrak
- Konstruktor tidak memastikan pool berasal dari pabrik resmi atau bahwa feed milik saham yang benar. Ini dicek manual di audit (Bagian 7): semuanya benar.
- Desimal token dan USDC tidak dicek ulang tiap update (desimal feed dicek).
- Tidak ada pengecekan "sequencer hidup". Setelah gangguan jaringan, paling banyak muncul satu update yang salah, tidak cukup untuk mengubah sakelar. [P2]
- Riwayat pool terkecil (2.048 titik) cukup untuk 30 menit dengan cadangan ±13%. Siapa pun bisa menambah kapasitasnya.

### I-5. Dugaan yang belum bisa dipastikan [P2]
- Perubahan multiplier atau reverse split yang mengubah harga feed tanpa mengubah satuan token bisa membuat sebuah saham "murah" permanen. Dokumentasi Base menyatakan feed sudah memperhitungkan multiplier, jadi ini seharusnya tidak terjadi, tetapi belum pernah teramati langsung.
- Jeda MINT/BURN rutin (misalnya di luar jam bursa atau saat aksi korporasi) pada 5 token selama 2 jam akan memicu Siaga. Perlu dipastikan ke penerbit bahwa tanda ini tidak dipakai dalam operasi normal.

### I-6. Pintu tetap sukarela
Sudah ditulis jujur di dokumen. Dicatat di sini hanya untuk kelengkapan.

---

## 6. Jalur EntryPoint (ERC-4337): hasilnya sama dengan uji langsung

Diuji di fork lokal Base dengan komponen asli: pabrik Coinbase Smart Wallet v1.1, smart wallet buatannya, **EntryPoint v0.6** (`0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789`, alamat dari kode wallet), USDC, Aave Mag-7 Spoke, dan Equities Hub. Pemilik wallet adalah akun uji bawaan anvil nomor 0 (`0xf39F…2266`), yang kuncinya publik dan khusus pengujian. Indeksnya tiruan supaya sirene bisa dinyalakan.

Operasi ditandatangani pemilik, lalu dikirim lewat `EntryPoint.handleOps` seperti yang dilakukan bundler.

| Skenario | Lewat EntryPoint | Sama dengan uji langsung? |
|---|---|---|
| Normal | Setoran berhasil. USDC wallet 1.000 → 0, posisi Aave ±1.000, Hub bertambah tepat 1.000, saldo USDC pintu 0, tidak ada sisa izin | Ya |
| Sirene menyala, tanpa pernyataan | **Seluruh paket batal.** USDC wallet tetap 1.000, posisi Aave 0, Hub tidak berubah, approve ikut batal | Ya (bedanya: gas tetap dibayar, lihat R-4) |
| Pernyataan lebih dulu, lalu setoran | Berhasil. Pernyataan tercatat atas nama **wallet**, bukan EntryPoint atau bundler | Ya |
| Pernyataan dan setoran dalam satu bundel | Pernyataan tercatat, setoran batal | Ya |
| Setoran satu blok setelah pernyataan | Lolos (lihat R-1) | Ya |

**Batas uji ini.** Pemilik wallet di sini adalah alamat biasa. Wallet Base Account sungguhan biasanya memakai passkey; jalur tanda tangannya berbeda, tetapi berakhir di `executeBatch` yang sama. Paymaster (pihak yang membayarkan gas) tidak diuji.

---

## 7. Yang diperiksa dan ternyata benar

- **Dana:** tidak ada fungsi `payable`, transfer, atau approve di kedua kontrak. Semua panggilan keluar dari indeks hanya membaca. Pintu hanya membaca `siagaAktif()`. Di semua uji fork, saldo USDC pintu selalu 0 dan pintu tidak pernah diberi izin USDC.
- **Kalender:** hitungan hari benar. Sabtu 00:00 sampai Senin 01:30 UTC, aman di dua musim. Dicocokkan dengan 24.129 pembaruan feed sungguhan.
- **Rumus harga:** dua arah pool benar. Tidak ada luapan angka di ujung ekstrem maupun dengan desimal sampai 18.
- **Pembacaan balasan pool:** pemeriksaan panjang, batas, tanda, urutan, pembulatan, dan pengurutan benar.
- **Fungsi baca aman (`_baca`):** aman terhadap balasan raksasa, balasan cacat, dan alamat tanpa kode.
- **Pemeriksaan feed:** harga ≤ 0, harga raksasa, waktu kosong, waktu dari masa depan, dan data basi semuanya ditolak.
- **Mesin hitungan:** update pertama, saling mengulang hitungan, batas 2 jam, dan urutan event benar. Tidak ada celah panggil-ulang.
- **Pintu:** tidak ada orang lain yang bisa menulis atau membatalkan pernyataan milik alamat lain. Masa berlaku tepat 24 jam.
- **Daftar alamat di `DaftarSaham.sol`:** ke-10 token dan feed cocok dengan tabel resmi Base, nama feed cocok dengan sahamnya ("Coinbase AAPL" dan seterusnya), dan ke-10 pool sama dengan hasil `getPool(token, USDC, 10)` di pabrik resmi Aerodrome.

---

## 8. Saran: mana yang diperbaiki, mana yang cukup ditulis

### Sebaiknya diperbaiki sebelum dipasang di mainnet

| Temuan | Alasan |
|---|---|
| T-1 nilai tengah | Pertahanan utama terhadap manipulasi ternyata tipis |
| T-2 hari libur | Siaga palsu ±3 hari dari gangguan kecil |
| S-2 pool terparah keluar dari hitungan, dan jeda diabaikan | Sirene diam atau padam justru saat krisis |
| S-3 syarat $5.000 | Pengaman bisa diakali gratis |
| S-4 penyebut mengecil | "5 dari 10" tidak dijamin |
| S-1 mencegah Siaga | Murah, dan ada pihak yang punya alasan melakukannya |
| R-6 kelemahan uji | Supaya klaim "sudah diuji" benar-benar berarti |
| R-1, R-3 aturan pernyataan | Perbaikan kecil; atau cukup betulkan klaim dokumennya |

### Cukup ditulis jujur sebagai kelemahan

| Temuan | Alasan |
|---|---|
| S-5 terkunci melewati akhir pekan | Akibat langsung dari keputusan yang sudah diambil |
| S-6 butuh penjaga | Tidak bisa dipaksa oleh kontrak; perlu rencana operasional |
| S-7 terkunci selamanya | Akibat "tanpa admin"; perlu rencana pindah kontrak |
| R-2 perantara bersama | Syarat bagi aplikasi |
| R-4 gas tetap dibayar | Kecil, dan memang sifat EntryPoint |
| R-5 batas gas | Butuh banyak sumber rusak sekaligus |
| I-1 sampai I-6 | Catatan |

### Yang tetap berlaku apa pun perbaikannya
- Pool tipis: selama isi pool hanya puluhan sampai ratusan ribu dolar, sirene tetap bisa dimainkan oleh pihak bermodal.
- Indeks ini adalah lampu peringatan. Jangan dipakai untuk keputusan otomatis yang merugikan orang.
- Audit oleh pihak luar tetap diperlukan.

---

## 9. Tanggapan atas audit (putaran perbaikan, 24 November 2026)

Satu putaran perbaikan dikerjakan berdasarkan daftar dari pemilik (16 butir). Tidak ada fitur di luar daftar itu, kecuali dua keputusan yang ditanyakan dan disetujui pemilik saat perbaikan: (1) data pool lemah tidak bisa memadamkan sirene, dan (2) hitungan yang dibekukan hanya bertahan 2 jam.

Semua tetap lokal: tidak ada pemasangan ke mainnet, tidak ada transaksi sungguhan, tidak ada kunci wallet atau uang sungguhan. Kontrak tetap tanpa admin, tanpa upgrade, dan tidak punya cara menerima, memindahkan, atau memakai dana.

**Peringatan tentang independensi.** Perbaikan ini ditulis oleh penulis yang sama dengan kontrak dan audit di atas, tanpa pemeriksa kedua. Audit di Bagian 0–8 memeriksa kode **lama**. Kode yang sekarang berisi logika baru (deteksi pasar buka, kedalaman rata-rata waktu, tiga kelompok update) yang **belum pernah diperiksa orang lain**. Audit pihak luar sekarang lebih diperlukan, bukan kurang.

### 9.1 Ringkasan

| Tanda | Jumlah temuan | Temuan |
|---|---|---|
| **DIPERBAIKI** | 10 | T-1, T-2, S-2, S-3, S-4, R-1, R-3, R-6, I-2, I-3 |
| **DITERIMA SEBAGAI KELEMAHAN** | 11 | S-1, S-5, S-6, S-7, R-2, R-4, R-5, I-1, I-4, I-5, I-6 |

"Diperbaiki" tidak selalu berarti "tertutup rapat". Sisa tiap perbaikan ditulis di kolom terakhir tabel di bawah.

### 9.2 Tanggapan per temuan

#### Tinggi

| Temuan | Tanda | Alasan singkat | Sisa yang jujur |
|---|---|---|---|
| **T-1** Nilai tengah 5 potong kalah oleh 3 detik gangguan | **DIPERBAIKI** | Sekarang 30 potong @ 1 menit; dari dua angka tengah dipakai yang kurang murah. Serangan audit (2 dorongan, 3 detik) tidak berpengaruh lagi. Klaim "3 lonjakan" di dokumen dan komentar kontrak dibetulkan. | Trik batas potong masih berlaku: 8 dorongan 2 detik per pool per update tetap bisa memalsukan. 4 kali lebih banyak dorongan daripada dulu, bukan mustahil. |
| **T-2** Siaga palsu libur Jumat terkunci ±3 hari dengan 3 pool | **DIPERBAIKI** | Tiga lapis: (1) Siaga butuh minimal 5 saham; (2) pasar dianggap tutup kalau kurang dari 2 feed diperbarui dalam 4 jam; (3) pool lemah tidak mengecilkan penyebut. Skenario audit sekarang gagal. | Masa rawan menyempit dari ±8,6 jam menjadi ±2,9 jam (paling lama 4 jam), tidak hilang. Dengan 5 pool yang ditekan dalam 4 jam pertama, Siaga palsu masih bisa menyala dan terkunci sampai Senin. |

#### Sedang

| Temuan | Tanda | Alasan singkat | Sisa yang jujur |
|---|---|---|---|
| **S-1** Mencegah Siaga menyala itu murah | **DITERIMA SEBAGAI KELEMAHAN** | Tidak ada di daftar perbaikan, jadi tidak disentuh. | Mengganggu 1 dari tiap 4 update masih cukup. Ongkosnya naik sedikit: "menormalkan" kini berarti menahan harga normal 15 dari 30 menit. **Perlu keputusan pemilik** apakah mau satu putaran lagi. |
| **S-2** Krisis sungguhan tidak terlihat atau Siaga padam sendiri | **DIPERBAIKI** (3 dari 4 butir) | (a) Pool terparah tidak lagi keluar dari hitungan, dan pool lemah tidak bisa memadamkan sirene. (b) Jeda dibaca terpisah dari harga resmi saat pasar buka. (c) Data kurang membekukan hitungan masuk, tidak mengulangnya. | (a) Kalau pool terkuras **sebelum** sirene menyala, sirene tidak menyala. (b) Saat pasar tutup, jeda tetap tidak dinilai. (d) Krisis yang mulai di akhir pekan tetap baru terlihat hari Senin: diterima. |
| **S-3** Syarat $5.000 diakali dalam satu transaksi | **DIPERBAIKI** | Saldo sesaat diganti kedalaman rata-rata waktu 30 menit dari `observe()`. Dibuktikan terhadap pool Aerodrome asli: suntikan 1.000 kali lipat dalam satu transaksi tidak mengubah kedalaman. | Modal kecil dalam rentang harga sempit yang ditahan 30 menit penuh masih bisa membuat pool mati tampak dalam. Tidak lagi gratis dan sekejap. |
| **S-4** Cukup 3–4 pool saat sedikit saham segar | **DIPERBAIKI** | Siaga butuh minimal 5 saham bermasalah (jumlah mutlak), dan pool lemah tetap di penyebut. | Tidak ada. |
| **S-5** Siaga palsu Jumat malam terkunci sepanjang akhir pekan | **DITERIMA SEBAGAI KELEMAHAN** | Akibat langsung dari keputusan "Siaga lengket melewati akhir pekan". | Sekarang butuh 5 pool dan lebih dari separuh waktu; akibatnya (51,5 jam terkunci) sama. |
| **S-6** Tanpa penjaga, penyerang memilih kapan indeks melihat | **DITERIMA SEBAGAI KELEMAHAN** | Tidak bisa dipaksa kontrak; butuh bot yang andal. | Gangguan "menjelang update" kini harus menutup 16 dari 30 menit (dulu beberapa detik). |
| **S-7** Sakelar bisa terkunci selamanya | **DITERIMA SEBAGAI KELEMAHAN** | Akibat "tanpa admin". | Rencana pindah kontrak harus disiapkan sebelum pemasangan. |

#### Rendah

| Temuan | Tanda | Alasan singkat | Sisa yang jujur |
|---|---|---|---|
| **R-1** "Blok berikutnya" hanya 200 milidetik | **DIPERBAIKI** | Diganti jeda 60 detik. | 60 detik tetap singkat; ini memisahkan dua tindakan, bukan menjamin orangnya membaca. |
| **R-2** Perantara bersama | **DITERIMA SEBAGAI KELEMAHAN** | Tidak bisa dicegah kontrak. Ditulis sebagai syarat bagi aplikasi di `rancangan-pintu.md` dan di komentar kontrak. | Aplikasi yang melanggar syarat ini membuat pernyataan tidak berarti. |
| **R-3** Memperbarui pernyataan mengunci diri sendiri | **DIPERBAIKI** | Waktu aktif pernyataan yang masih berlaku dipertahankan. | Memperbarui juga memperpanjang masa berlaku (tafsiranku; lihat `rancangan-pintu.md` Bagian 7). |
| **R-4** Lewat EntryPoint, paket batal tetap membayar gas | **DITERIMA SEBAGAI KELEMAHAN** | Sifat EntryPoint; biayanya jauh di bawah satu sen. | — |
| **R-5** Batas gas terburuk melebihi satu blok | **DITERIMA SEBAGAI KELEMAHAN** | Butuh banyak sumber rusak sekaligus. Tidak ada di daftar perbaikan. | Jumlah jatah gas tetap ±38 juta untuk 10 saham. `update()` normal sekarang ±9,5 juta gas (24% dari satu blok). |
| **R-6** Kelemahan pada uji | **DIPERBAIKI** | Keenam mutasi yang lolos sekarang tertangkap. Semua uji penolakan menyebut pesan gagalnya. Ada uji acak untuk mesin sakelar. Uji fork dipatok ke satu blok, memakai IndeksCuaca asli, dan memeriksa hasil secara otomatis. Uji fork yang dilewati tampil sebagai [SKIP]. `DaftarSaham.semua()` sekarang dipakai kode Solidity. | Skrip pemasangan belum ditulis (tidak ada di daftar). Di banyak uji tiruan, harga resmi normal masih diambil dari hitungan kontrak sendiri; pembanding mandirinya adalah dua uji rumus harga dan uji fork terhadap feed asli. |

#### Info

| Temuan | Tanda | Alasan singkat |
|---|---|---|
| **I-1** Pintu meloloskan kalau indeks tidak pernah di-update | **DITERIMA SEBAGAI KELEMAHAN** | Sesuai rancangan. "Lolos pintu" bukan bukti aman; ditulis di dokumen. |
| **I-2** ETH bisa dipaksa masuk | **DIPERBAIKI** | Yang diperbaiki adalah klaimnya: sekarang ditulis "tidak punya cara menerima, memindahkan, atau memakai dana" di dokumen dan komentar kontrak. |
| **I-3** Ketidaksesuaian dokumen dengan kode | **DIPERBAIKI** | Kesepuluh baris tabel I-3 dibetulkan di `rancangan-indeks.md`, `rancangan-pintu.md`, dan `cek-teknis.md` (catatan di awal Bagian 9–12 dan Bagian 13). |
| **I-4** Hal yang tidak dicek kontrak | **DITERIMA SEBAGAI KELEMAHAN** | Pabrik pool, pasangan feed, dan sequencer tetap tidak dicek di kontrak. Pasangan feed dan pool kini dicek otomatis di uji fork (harga harus berdekatan). |
| **I-5** Dugaan yang belum bisa dipastikan | **DITERIMA SEBAGAI KELEMAHAN** | Jeda MINT/BURN rutin: diperiksa pada 13 minggu riwayat (52.670 pembacaan, termasuk akhir pekan dan Labor Day) dan **tidak ditemukan satu pun jeda**, jadi ketiga jenis jeda tetap dihitung. Tetapi jeda di bawah 30 menit bisa terlewat dan riwayatnya pendek. Dugaan soal multiplier atau reverse split tetap belum bisa dipastikan. |
| **I-6** Pintu tetap sukarela | **DITERIMA SEBAGAI KELEMAHAN** | Akibat dari "pintu tidak pernah menyentuh dana". |

### 9.3 Uji serangan di `test/audit/`: sebelum dan sesudah

Dulu, uji yang lulus berarti serangannya berhasil. Sekarang setiap uji menyebut hasilnya di namanya: **GAGAL** (serangan tidak berhasil lagi), **LEBIH_MAHAL**, atau **MASIH_BERHASIL / MASIH_BERLAKU** (diterima sebagai kelemahan, dan tetap diuji supaya tidak ada yang mengira sudah tertutup).

| Serangan | Dulu | Sekarang | Uji |
|---|---|---|---|
| A1 mencegah Siaga dengan mengganggu 1 dari 4 update | berhasil | **masih berhasil** | `test_A1_MASIH_BERHASIL_…` |
| A2 Siaga palsu Jumat malam terkunci 51,5 jam | berhasil | **masih berhasil** (butuh 5 pool) | `test_A2_MASIH_BERHASIL_…` |
| A3 4 feed basi, cukup 3 pool | berhasil | **gagal**; butuh tepat 5 pool | `test_A3_GAGAL_…`, `test_A3_LEBIH_MAHAL_…` |
| A4 tarik likuiditas 4 pool, cukup 3 pool | berhasil | **gagal** | `test_A4_GAGAL_…` |
| A5 update berjarak 2 jam tanpa penjaga | berhasil | **masih berhasil**, tetapi gangguan 15 menit tidak cukup lagi | `test_A5_MASIH_BERHASIL_…`, `test_A5_GAGAL_…` |
| A6 data kurang permanen, sakelar terkunci | berhasil | **masih berhasil** | `test_A6_MASIH_BERHASIL_…` |
| A7 indeks tidak di-update, pintu selalu lolos | berlaku | **masih berlaku** (sesuai rancangan) | `test_A7_MASIH_BERLAKU_…` |
| A8 pernyataan lalu cek satu blok kemudian | lolos | **gagal** (ditolak sampai 60 detik) | `test_A8_GAGAL_…` |
| A9 ETH dipaksa masuk | berlaku | **masih berlaku**; klaim dibetulkan | `test_A9_MASIH_BERLAKU_…` |
| B1 nilai tengah kalah oleh 3 detik gangguan | berhasil | **gagal**; versi 8 dorongan per pool masih berhasil | `test_B1_GAGAL_…` (2 uji), `test_B1_LEBIH_MAHAL_…` |
| B2 pool mati digelembungkan sesaat | berhasil | **gagal** (juga dibuktikan di pool asli) | `test_B2_GAGAL_…` (2 uji), `test_Fork_SuntikanLikuiditasSatuTransaksi_…` |
| B3 Siaga asli padam saat pool terparah ditinggalkan | berhasil | **gagal**; tetapi kalau pool terkuras sebelum Siaga menyala, sirene tidak menyala | `test_B3_GAGAL_…`, `test_B3b_MASIH_BERHASIL_…` |
| B4 libur Jumat, Siaga palsu 3 pool terkunci 69 jam | berhasil | **gagal**; versi 5 pool dalam 4 jam pertama masih berhasil (terkunci 70 jam) | `test_B4_GAGAL_…` (2 uji), `test_B4b_MASIH_BERHASIL_…` |
| B5 token dijeda tetapi feed basi tidak dihitung | berhasil | **gagal** saat pasar buka; saat pasar tutup masih berlaku | `test_B5_GAGAL_…`, `test_B5b_MASIH_BERLAKU_…` |
| B6 perantara bersama | berhasil | **masih berhasil** (syarat bagi aplikasi) | `test_B6_MASIH_BERHASIL_…` |
| B7 memperbarui pernyataan mengunci diri sendiri | berhasil | **gagal** | `test_B7_GAGAL_…` |
| EntryPoint: setoran satu blok setelah pernyataan | lolos | **gagal** (ditolak sampai 60 detik) | `test_EP_Siaga_SetoranLangsungSetelahPernyataan_Ditolak` |

Hitungan: dari 16 serangan (A1–A9, B1–B7), **8 sekarang gagal** (A3, A4, A8, B1, B2, B3, B4, B7), **1 gagal saat pasar buka** (B5), dan **7 masih berhasil atau masih berlaku** (A1, A2, A5, A6, A7, A9, B6). Dari yang gagal, tiga punya versi yang lebih mahal dan masih berhasil (B1, B3, B4).

### 9.4 Kelemahan baru yang muncul dari perbaikan

Perbaikan menutup beberapa celah dan membuka yang lain. Ini ditulis supaya tidak ada kejutan.

| Kelemahan baru | Asal | Bukti |
|---|---|---|
| **C1.** Pihak yang menguasai hampir seluruh likuiditas aktif sebuah pool bisa "membutakan" saham itu dengan menarik dananya 60 detik per 30 menit. Membutakan 2 dari 6 saham yang jatuh sudah mencegah sirene menyala. | Butir 2 + 5 (rata-rata harmonik + "lemah = tidak murah") | `test_C1_MASIH_BERHASIL_…` |
| Pool yang terkuras oleh penjualan panik menjadi "lemah" dan dihitung "tidak murah". Kalau itu terjadi sebelum 4 update, sirene tidak menyala dan status bisa tampak Cerah. | Butir 5 | `test_B3b_MASIH_BERHASIL_…` |
| Kedalaman mengukur likuiditas di sekitar harga saat ini, jadi bisa dinaikkan dengan modal kecil dalam rentang sempit yang ditahan 30 menit. | Butir 2 | uji fork (+30 menit) |
| Indeks lebih sering "tidak tahu" di hari kerja: 1,11% waktu (dulu 0,65–0,75%). | Butir 3 | data 16 minggu |
| `update()` ±2,5 kali lebih mahal: ±9,5 juta gas, ±$4,6 per hari bursa (dulu ±$1,8). | Butir 1 | `script/uji-fork.sh` |
| Hitungan yang dibekukan bisa menyambung 3 update bahaya dengan 1 update bahaya sampai 2 jam kemudian. | Butir 7 | `test_P7_BekuTepat2Jam_MasihLanjut` |

Pool lemah **tidak** bisa dipakai untuk menyalakan sirene (`test_C2_GAGAL_…`).

### 9.5 Uji mutasi setelah perbaikan

Kontrak di salinan sementara sengaja dirusak satu baris demi satu baris, lalu seluruh uji lokal dijalankan. Kerusakannya 65 buah: 52 di indeks dan 13 di pintu, mencakup semua aturan lama dan semua perbaikan baru.

**Hasil: 65 tertangkap, 0 lolos.** (Di audit, R-6: 31 dari 37 tertangkap.)

Enam kerusakan yang lolos di audit sekarang tertangkap:

| Kerusakan | Uji yang menangkapnya |
|---|---|
| Pengaman `GasKurang` dihapus | `test_K3_BacaanGagalKarenaGasPemanggil_BatalDenganGasKurang`, `test_K3_BacaanPoolGagalKarenaGasPemanggil_…` |
| Update normal tidak mengulang hitungan masuk | `test_Siaga_SatuUpdateNormalMengulangHitunganMasuk`, uji acak mesin Siaga |
| Batas "murah" `<=` menjadi `<` | `test_Murah_TitikBatasPersis3Persen` |
| Pembulatan tick dihapus | `test_P1_PembulatanTickKeBawah` |
| Batas harga pool mustahil dihapus | `test_P1_HargaPoolMustahil_Ditolak_DicatatPoolLemah` |
| Batas pool `>=` menjadi `>` (sekarang ambang kedalaman) | `test_P2_TitikBatasPersisAmbangKedalaman`, `test_P2_TitikBatasPersisAmbangKedalaman_LewatUpdate` |

Catatan jujur:
- Pada putaran pertama uji mutasi ini, **satu kerusakan baru lolos**: titik batas persis ambang kedalaman di dalam `update()` (yang teruji hanya fungsi bacanya). Itu ditutup dengan menyatukan logikanya ke satu fungsi dan menambah satu uji, lalu ke-65 kerusakan dijalankan ulang.
- Uji mutasi hanya membuktikan bahwa uji peka terhadap 65 kerusakan ini. Ia tidak membuktikan kontrak bebas dari kesalahan.

### 9.6 Yang tetap berlaku

- Pool tipis: sirene tetap bisa dimainkan oleh pihak bermodal, ke dua arah.
- Indeks ini adalah lampu peringatan. Jangan dipakai untuk keputusan otomatis yang merugikan orang.
- Dana pengguna tetap tidak pernah dalam jangkauan kedua kontrak.
- Audit oleh pihak luar tetap diperlukan, sekarang atas kode yang sudah diubah.


### 9.7 Pemeriksa kedua atas kode final

Setelah perbaikan selesai, satu pemeriksa kedua yang "kosong" (tidak melihat percakapan, hanya membaca kode dan dokumen rancangan) diminta mencari kesalahan di kedua kontrak final. Ia tidak mengubah apa pun.

**Hasil: tidak ditemukan kesalahan tingkat tinggi, sedang, atau rendah.** Ia memeriksa batas-batas angka, pembacaan balasan pool, nilai tengah untuk dua arah pool, hitungan kedalaman (termasuk angka kumulatif yang berputar lewat nol), mesin sakelar Siaga, aturan pernyataan pintu, dan ketiadaan jalur dana. Empat catatan tingkat info, semuanya **diterima tanpa perubahan kode**:

| Catatan | Keterangan |
|---|---|
| Pengaman `GasKurang` bisa terlewati kalau pool adalah kontrak "klon" dan bacaan riwayatnya butuh ±1,6 juta gas atau lebih | Bacaan nyata 0,5–0,8 juta gas. Dalam semua percobaan, update tetap batal seluruhnya. Paling buruk: saham terakhir di daftar dicatat "data pool lemah" untuk satu update. |
| Token yang status jedanya hanya terbaca sebagian keluar dari hitungan | Sesuai aturan tertulis ("status jeda terbaca"). |
| Konstruktor pintu bisa gagal tanpa pesan `IndeksTidakSah` kalau alamat indeks membalas dengan data yang terlalu pendek | Hanya saat pemasangan; tidak ada akibat sesudahnya. |
| Cabang "saham = token0" tidak dipakai daftar asli (USDC selalu token0) | Cabang itu hanya teruji dengan pool tiruan; menurut pemeriksaan, benar. |

Batasnya sama seperti di Bagian 0: pemeriksa ini membantu, tetapi bukan pengganti audit pihak luar.

### 9.8 Keputusan akhir pemilik: kontrak DIKUNCI (24 November 2026)

Pemilik memutuskan kedelapan hal yang masih terbuka. Dengan itu kedua kontrak **dikunci** pada versi yang ditandai di git sebagai **`v1-dikunci`**. Setelah ini hanya boleh perbaikan bug yang terbukti; tidak ada perubahan rancangan.

| No | Hal | Keputusan | Temuan terkait |
|---|---|---|---|
| 1 | 2 feed dalam 4 jam | Setuju | T-2 |
| 2 | Ambang kedalaman $2.500 | Setuju | S-3 |
| 3 | MINT dan BURN tetap dihitung | Setuju | I-5 |
| 4 | Memperbarui pernyataan memperpanjang masa berlaku 24 jam | Setuju | R-3 |
| 5 | Mencegah sirene menyala masih murah | **Diterima sebagai kelemahan.** Dokumen menegaskan bahwa skor dan jumlah saham bermasalah tetap terlihat saat sirene dicegah | S-1 |
| 6 | Pool terkuras sebelum sirene menyala | **Diterima sebagai kelemahan**, dengan syarat tampilan web wajib menampilkan jumlah "data pool lemah" di samping status | S-2, kelemahan baru di 9.4 |
| 7 | Biaya `update()` (±$4,6 per hari bursa) | Bot memanggil tiap 30 menit selama masa kompetisi, lalu dievaluasi | S-6 |
| 8 | Bot penjaga dan rencana pindah kontrak | Fase berikutnya; rencana tertulis di `rencana-pindah.md` | S-6, S-7 |

**Status S-1 sekarang resmi:** diterima oleh pemilik, bukan sekadar "tidak ada di daftar". Yang membatasi akibatnya: serangan itu hanya menahan sakelar. Skor dan jumlah saham bermasalah tetap tercatat apa adanya pada setiap update (dibuktikan uji `test_A1_MASIH_BERHASIL_…`: skor 60 dan 6 saham bermasalah tetap tercatat pada 18 dari 24 update).

**Yang masih terbuka setelah dikunci** (bukan urusan kontrak):
- audit pihak luar atas kode yang dikunci;
- bot penjaga (keputusan 7 dan 8);
- tampilan web yang memenuhi kewajiban di keputusan 5 dan 6;
- skrip pemasangan;
- keputusan pemasangan ke mainnet itu sendiri.

