# Rencana Pindah Kontrak

Kapan dan bagaimana mengganti IndeksCuaca dan PintuCuaca dengan versi baru.
Versi: 24 November 2026. Status: **rencana di atas kertas.** Bot penjaga, skrip pemasangan, dan tampilan web belum dibuat (fase berikutnya). Kontrak belum pernah dipasang ke mainnet.

Dokumen terkait: `rancangan-indeks.md` (terutama 6.9), `rancangan-pintu.md` (5.10), `audit-independen.md` (temuan S-7).

---

## 1. Kenapa perlu rencana ini

Kedua kontrak **tidak punya admin** dan **tidak bisa diubah** setelah dipasang. Itu disengaja: tidak ada yang bisa menyalahgunakannya. Harganya: tidak ada juga yang bisa memperbaikinya.

Analogi: stasiun cuaca ini dibangun dari beton, bukan dari tenda. Alat ukurnya dicor ke dalam dinding. Kalau lima alat ukur mati, kita tidak bisa mengganti alatnya; kita harus **membangun stasiun baru di sebelahnya** dan memasang papan penunjuk arah.

Tiga hal yang dikunci selamanya di dalam kontrak:

| Yang dikunci | Di mana |
|---|---|
| Daftar 10 saham: alamat token, feed harga resmi, dan pool | IndeksCuaca |
| Semua angka aturan (3%, 30 menit, 2 feed / 4 jam, $2.500, 5 saham, 4 update, kalender akhir pekan) | IndeksCuaca |
| Alamat indeks yang dibaca pintu, jeda 60 detik, masa berlaku 24 jam | PintuCuaca |

**Kabar baiknya:** kedua kontrak tidak pernah memegang dana. Pindah kontrak **tidak memindahkan uang siapa pun**. Posisi pengguna di Aave tidak tersentuh. Yang pindah hanyalah "ke mana aplikasi melihat".

---

## 2. Kapan kontrak perlu diganti

### A. Wajib pindah (kontrak lama tidak bisa dipercaya lagi)

| Tanda | Cara melihatnya | Kenapa wajib |
|---|---|---|
| **Separuh sumber data mati.** Saham yang dihitung (`jumlahSegar`) di bawah 6 pada jam bursa ramai, selama 3 hari bursa berturut-turut | `ringkasan()` tiap update | Status selalu "Tidak diketahui" dan sakelar sirene **terkunci pada keadaan terakhirnya selamanya** (temuan S-7) |
| **5 pool atau lebih "lemah" terus-menerus** selama 3 hari bursa | `jumlahPoolLemah` | Sirene tidak bisa menyala (pool lemah = tidak murah), dan kalau sedang menyala tidak bisa padam |
| **Pasar terdeteksi tutup pada hari bursa biasa**, berhari-hari | `pasarBuka` = salah padahal bursa buka | Feed berubah cara kerjanya; indeks tidak pernah menilai |
| **Feed, token, atau pool diganti alamatnya** oleh Chainlink, Coinbase, atau Aerodrome untuk 5 saham atau lebih | Pengumuman resmi; rincian per saham menunjukkan "tidak dihitung" | Sama dengan sumber data mati |
| **Bug yang terbukti** di kontrak (ada uji yang gagal karenanya) dan bisa membuat sirene salah | Laporan audit atau laporan pengguna | Aturan setelah dikunci: hanya bug terbukti yang boleh diperbaiki, dan memperbaiki berarti memasang kontrak baru |
| **Sirene terkunci menyala** tanpa sebab: semua harga normal, tetapi `siagaAktif` tetap benar setelah 2 hari bursa penuh dengan bot yang berjalan | `siagaAktif`, hitungan padam tidak pernah mencapai 4 | Pintu meminta pernyataan dari semua orang tanpa akhir |

### B. Sebaiknya pindah (kontrak masih jalan, tetapi makin tidak cocok)

| Tanda | Kenapa |
|---|---|
| **Pool utama pindah.** Likuiditas sebuah saham pindah ke pool lain (misalnya jenis pool baru), dan pool yang dikunci tinggal sisa. Berlaku untuk 2–4 saham | Saham itu menjadi "data pool lemah" terus; indeks makin tumpul |
| **Saham baru.** ANTc, CRCLc, atau INTCc mendapat pool USDC yang layak, atau Coinbase menerbitkan saham baru yang penting | Daftar terkunci; saham baru tidak bisa ditambahkan |
| **Saham keluar.** Sebuah saham di daftar dihentikan penerbitnya | Penyebut mengecil permanen |
| **Jam bursa berubah.** Bursa AS atau feed mengubah jam buka dan tutup (misalnya perdagangan 24/7) | Kalender akhir pekan dikunci: Sabtu 00:00 – Senin 01:30 UTC |
| **Kebiasaan jeda berubah.** Penerbit mulai menjeda MINT atau BURN secara rutin (misalnya tiap malam) | Jeda rutin di 5 token selama 2 jam menyalakan sirene palsu (lihat `rancangan-indeks.md` 6.11) |
| **Angka aturan terbukti kurang pas** dari pengalaman masa kompetisi (terlalu sering "Tidak diketahui", terlalu sering sirene palsu, biaya terlalu mahal) | Angka dikunci; evaluasi setelah kompetisi bisa berujung versi baru |
| **Aave berubah.** Mag-7 Spoke diganti, atau nomor reserve USDC berubah | Ini **tidak** butuh kontrak baru (pintu tidak tahu apa-apa soal Aave), hanya aplikasi web yang diubah. Dicatat di sini supaya tidak salah langkah |

### C. Tidak perlu pindah

- Sirene palsu sesekali, atau status "Tidak diketahui" di jam sepi. Itu kelemahan yang sudah ditulis dan diterima.
- Satu atau dua saham bermasalah datanya. Indeks dirancang tetap jalan dengan minimal 6 saham.
- Akhir pekan atau hari libur. Indeks memang tidak menilai.

### Siapa yang memantau

Sampai bot penjaga ada (fase berikutnya), pemantauan ini manual. Bot penjaga nantinya, selain menekan `update()` tiap 30 menit, sebaiknya mencatat `jumlahSegar`, `jumlahPoolLemah`, `pasarBuka`, dan `siagaAktif` tiap update, dan mengirim peringatan kalau salah satu tanda di tabel A muncul.

---

## 3. Langkah-langkah memasang versi baru

Urutannya penting. Analogi: stasiun baru dibangun dan diuji **di sebelah** stasiun lama. Papan penunjuk arah baru dipindah setelah stasiun baru terbukti bekerja. Stasiun lama tidak dirobohkan (memang tidak bisa), hanya diberi tulisan "sudah pindah".

### Langkah 1 — Putuskan dan catat alasannya

- Tulis tanda mana di Bagian 2 yang terjadi, dengan buktinya (angka dari `ringkasan()`, tanggal, tautan pengumuman).
- Putuskan apa saja yang berubah di versi baru. **Ubah sesedikit mungkin.** Kalau alasannya "pool pindah", yang diubah hanya alamat pool, bukan angka aturan.
- Keputusan ada di tangan pemilik proyek.

### Langkah 2 — Siapkan versi baru di komputer (tanpa menyentuh jaringan)

1. Mulai dari versi yang dikunci (tanda git `v1-dikunci`), bukan dari salinan lain.
2. **Kalau hanya daftar saham yang berubah:** ubah `script/DaftarSaham.sol` saja. Kontraknya tidak diubah. Untuk setiap saham, cek ulang dari sumber resmi:
   - token dan feed: tabel "Chainlink data feeds on Base" di dokumentasi Base;
   - pool: ditanyakan ke pabrik resmi Aerodrome (`getPool`), pilih pool token/USDC yang paling dalam;
   - kedalaman rata-rata pool di atas $2.500, dan riwayat harga pool cukup untuk 30 menit.
3. **Kalau kontraknya berubah** (perbaikan bug atau angka aturan): tulis uji yang membuktikan masalahnya lebih dulu, baru perbaiki. Perubahan angka aturan adalah perubahan rancangan dan butuh persetujuan pemilik.
4. Jalankan semua uji: `forge test` (uji lokal), `FORK_BASE=true forge test` (uji fork, dengan nomor blok patokan yang baru), dan `./script/uji-fork.sh`. Semua harus lulus.
5. Jalankan uji mutasi lagi kalau kontraknya berubah.
6. Perbarui dokumen rancangan, dan beri tanda git baru (misalnya `v2-dikunci`). Tanda lama tidak pernah diubah.

### Langkah 3 — Pemeriksaan pihak lain

- Kalau kontraknya berubah: minta audit pihak luar atas perubahan itu.
- Kalau hanya daftar saham yang berubah: minta orang kedua mencocokkan ke-30 alamat (10 token, 10 feed, 10 pool) dengan sumber resmi, satu per satu.

### Langkah 4 — Pasang indeks baru, lalu pintu baru

Ini transaksi sungguhan pertama. **Butuh keputusan dan wallet pemilik; tidak dilakukan oleh asisten.**

1. Pasang **IndeksCuaca baru** dengan daftar saham baru. Konstruktornya menolak daftar yang salah pasang (pool bukan pasangan token–USDC, saham dobel, kurang dari 6 saham).
2. Cocokkan kode yang terpasang dengan kode di tanda git (verifikasi kode sumber di penjelajah blok).
3. Pasang **PintuCuaca baru** yang menunjuk ke indeks baru. Pintu lama tidak bisa diarahkan ulang, karena alamat indeks dikunci di dalamnya.
4. Catat kedua alamat baru di dokumen dan di README.

Skrip pemasangan belum ditulis (catatan audit R-6). Itu harus ada dan diuji di fork sebelum langkah ini.

### Langkah 5 — Masa uji berdampingan (minimal 3 hari bursa)

Kedua indeks berjalan bersamaan. Aplikasi **masih** memakai yang lama.

- Bot penjaga memanggil `update()` di **kedua** indeks tiap 30 menit. Biayanya dua kali lipat selama masa ini (±$9 per hari bursa pada harga gas November 2026).
- Bandingkan hasilnya tiap update: skor, jumlah saham bermasalah, jumlah pool lemah, pasar buka. Perbedaan harus bisa dijelaskan oleh perubahan yang memang disengaja.
- Indeks baru harus melewati setidaknya satu pembukaan Senin dan, kalau bisa, satu akhir pekan.

**Hal yang perlu disadari:** indeks baru mulai dengan sirene **padam** dan hitungan nol. Ia tidak mewarisi keadaan indeks lama.

### Langkah 6 — Pindahkan aplikasi

1. Pilih waktu saat pasar buka, **sirene lama padam**, dan sirene baru juga padam.
2. Kalau sirene lama sedang **menyala karena sebab yang nyata**, tunda pemindahan sampai indeks baru juga menyala (butuh ±2 jam update), atau tampilkan peringatan manual di aplikasi selama masa itu. Jangan sampai pemindahan diam-diam "mematikan" peringatan yang sedang berlaku.
3. Ubah alamat indeks dan pintu di aplikasi web. Paket setoran sekarang memanggil `cek()` di **pintu baru**.
4. **Pernyataan paham risiko tidak ikut pindah.** Pernyataan dicatat di pintu lama. Kalau sirene baru menyala, pengguna harus menyatakan lagi di pintu baru dan menunggu 60 detik.

### Langkah 7 — Pensiunkan yang lama

- Kontrak lama tetap ada di blockchain selamanya dan tidak bisa dimatikan. Siapa pun masih bisa memanggilnya.
- Hentikan bot penjaga untuk indeks lama. Dalam 2 jam statusnya menjadi "Tidak diketahui" dengan sendirinya. **Sakelar sirenenya tetap pada keadaan terakhir**, jadi catat keadaan itu.
- Tandai alamat lama sebagai "sudah diganti" di semua dokumen dan di aplikasi, lengkap dengan tanggal dan alamat penggantinya.
- Kalau ada aplikasi lain yang membaca kontrak lama, beri tahu mereka (Bagian 4).

### Kalau keadaannya darurat

Kalau indeks lama terkunci menyala atau jelas salah, dan menunggu 3 hari terlalu lama:

1. **Aplikasi dulu, kontrak belakangan.** Tampilkan pemberitahuan di aplikasi bahwa indeks sedang bermasalah dan statusnya tidak bisa dipercaya. Ini bisa dilakukan dalam hitungan menit dan tidak butuh kontrak baru.
2. Jangan menghapus `cek()` dari paket setoran secara diam-diam. Kalau pintu harus dilewati, katakan terus terang di aplikasi.
3. Jalankan Langkah 1–4 seperti biasa. Masa uji berdampingan boleh dipersingkat menjadi 1 hari bursa, dengan keputusan pemilik yang dicatat.

Dana pengguna tidak dalam bahaya pada skenario mana pun: pengguna selalu bisa menyetor ke dan menarik dari Aave tanpa lewat pintu.

---

## 4. Cara memberi tahu pengguna

### Prinsip

- **Jujur dan sederhana.** Katakan apa yang berubah, kenapa, dan apa yang harus mereka lakukan. Biasanya jawabannya: tidak ada.
- **Tekankan bahwa uang mereka tidak pindah.** Ini kekhawatiran pertama setiap orang yang membaca kata "pindah kontrak".
- **Satu sumber kebenaran.** Alamat kontrak yang berlaku hanya diumumkan di satu tempat resmi (repo ini dan halaman aplikasi). Pesan di tempat lain menunjuk ke sana.
- **Jangan pernah meminta pengguna menandatangani sesuatu "untuk pindah".** Pindah kontrak tidak butuh tindakan apa pun dari wallet pengguna. Kalau ada pesan yang meminta itu, itu penipuan. Tulis kalimat ini di setiap pengumuman.

### Kapan dan lewat mana

| Waktu | Saluran | Isi |
|---|---|---|
| Saat diputuskan (Langkah 1) | Catatan perubahan di repo | Alasan, bukti, dan apa yang akan berubah |
| Minimal 3 hari sebelum pindah (Langkah 5 dimulai) | Spanduk di aplikasi web + saluran komunitas proyek | Tanggal pindah, alamat baru, "dana Anda tidak pindah" |
| Saat pindah (Langkah 6) | Spanduk di aplikasi web, bertahan minimal 2 minggu | "Indeks dan pintu sudah diganti pada tanggal …" |
| Setelah pindah (Langkah 7) | Dokumen dan README | Alamat lama ditandai "sudah diganti", dengan alamat penggantinya |
| Darurat | Spanduk merah di aplikasi web, segera | "Status indeks sedang tidak bisa dipercaya" |

### Contoh pengumuman (pindah biasa)

> **Stasiun cuaca kami pindah alamat pada [tanggal].**
>
> **Apa yang berubah:** kami memasang versi baru dari indeks cuaca dan pintu pengecek, karena [alasan singkat, misalnya: pasar untuk dua saham pindah ke tempat baru, dan versi lama tidak bisa mengikutinya].
>
> **Dana Anda tidak pindah dan tidak tersentuh.** Indeks dan pintu tidak pernah memegang uang siapa pun. Setoran Anda tetap di Aave seperti sebelumnya.
>
> **Yang perlu Anda lakukan:** tidak ada. Kalau sirene sedang menyala saat Anda menyetor lagi, Anda akan diminta menyatakan "paham risiko" sekali lagi, karena pernyataan lama tercatat di pintu lama.
>
> **Hati-hati penipuan:** pindah ini tidak membutuhkan tanda tangan, persetujuan, atau transaksi apa pun dari Anda. Abaikan pesan yang meminta itu.
>
> Alamat baru dan penjelasan lengkap: [tautan resmi].

### Contoh pengumuman (darurat)

> **Status indeks cuaca sedang tidak bisa dipercaya.**
>
> Sejak [waktu], indeks [menunjukkan Siaga tanpa sebab yang kami temukan / tidak bisa menilai]. Kami sedang memasang penggantinya.
>
> **Dana Anda aman dan tetap bisa ditarik dari Aave kapan saja.** Indeks hanya lampu peringatan; ia tidak memegang dana.
>
> Sampai ada kabar berikutnya, anggap status di halaman ini sebagai "Tidak diketahui" dan putuskan sendiri dengan hati-hati.

### Untuk aplikasi lain yang membaca kontrak kita

Kontrak ini terbuka; orang lain bisa membacanya tanpa izin. Karena itu:

- Tulis di dokumen bahwa alamat bisa diganti, dan di mana alamat terbaru diumumkan.
- Saat pindah, umumkan alamat lama dan baru berdampingan, dengan tanggal berlakunya.
- Kontrak lama tidak bisa mengumumkan sendiri bahwa ia sudah diganti. Tanda yang bisa dibaca mesin hanyalah: statusnya menjadi "Tidak diketahui" setelah bot berhenti.

---

## 5. Yang belum ada (pekerjaan fase berikutnya)

| Hal | Kenapa dibutuhkan rencana ini |
|---|---|
| Bot penjaga yang juga memantau tanda-tanda di Bagian 2 | Tanpa itu, tanda "wajib pindah" bisa tidak ketahuan berhari-hari |
| Skrip pemasangan yang memakai `DaftarSaham.semua()` dan sudah diuji di fork | Langkah 4 |
| Tampilan web yang menunjukkan skor, jumlah saham bermasalah, jumlah pool lemah, dan punya tempat untuk spanduk pengumuman | Bagian 4, dan keputusan pemilik nomor 5 dan 6 |
| Halaman resmi "alamat yang berlaku" | Bagian 4 |
| Saluran komunitas resmi | Bagian 4 |
| Audit pihak luar | Langkah 3 |

Rencana ini sendiri belum pernah dicoba. Sebaiknya dilatih sekali di fork lokal (memasang "versi 2" dengan satu pool diganti, lalu menjalankan Langkah 4–7) sebelum pemasangan pertama ke mainnet.
