# Rancangan Pintu Cuaca

Pengecek yang dijalankan wallet pengguna sebelum menyetor USDC ke Aave V4 (Mag-7 Spoke) di Base.
Versi: 24 November 2026 (**revisi 2, setelah putaran perbaikan audit**). Status: **KONTRAK DIKUNCI pada 24 November 2026 (tanda git `v1-dikunci`).** Diuji di lokal saja, belum dipasang ke mainnet, belum diaudit pihak luar. Setelah dikunci hanya boleh perbaikan bug yang terbukti; tidak ada perubahan rancangan.

Kontrak: `src/PintuCuaca.sol`. Indeks yang dibacanya: `src/IndeksCuaca.sol` (lihat `rancangan-indeks.md`). Laporan teknis: `cek-teknis.md` Bagian 8, 12, dan 13. Audit dan tanggapannya: `audit-independen.md`.

---

## 1. Gambaran besar: penjaga di depan pintu

Bayangkan sebuah gedung (Aave) dengan penjaga di depan pintunya.

- Penjaga **tidak memegang uangmu** dan **tidak mengantarkan uangmu**. Kamu sendiri yang membawa uang masuk.
- Penjaga hanya melihat satu hal: **sirene** di stasiun cuaca (sakelar Siaga di IndeksCuaca).
  - **Sirene padam:** silakan lewat.
  - **Sirene menyala:** kamu hanya boleh lewat kalau sudah menandatangani buku tamu "saya paham risikonya", tanda tanganmu sudah aktif, dan masih berlaku.

Kontrak pintu tidak punya pemilik, tidak bisa diubah setelah dipasang, dan **tidak punya satu pun fungsi yang menyentuh USDC atau token lain**.

---

## 2. Cara kerjanya

### Dua fungsi utama

| Fungsi | Siapa yang memanggil | Apa yang terjadi |
|---|---|---|
| `nyatakanPahamRisiko()` | Wallet pengguna, dalam transaksi tersendiri, **minimal 60 detik sebelum** setoran | Mencatat "wallet ini paham risikonya" selama 24 jam, dan mengirim event supaya tercatat terbuka |
| `cek()` | Wallet pengguna, sebagai langkah pertama paket setoran | Lolos atau gagal. Kalau gagal, seluruh paket batal |

Ada juga fungsi baca untuk tampilan web: `bolehSetor(alamat)`, `berlakuSampai(alamat)`, dan `pernyataan(alamat)` (waktu dinyatakan dan waktu mulai aktif).

### Kapan `cek()` lolos?

| Sakelar Siaga | Pernyataan paham risiko | Hasil `cek()` |
|---|---|---|
| Padam | (tidak penting) | **Lolos**, termasuk saat status Waspada atau Tidak diketahui |
| Menyala | Ada, sudah aktif, dan masih berlaku | **Lolos** |
| Menyala | Tidak ada, belum aktif (belum 60 detik), kedaluwarsa, atau milik wallet lain | **Gagal**, dengan pesan `SiagaBelumPahamRisiko` |

Pesan gagalnya memuat kapan pernyataan mulai aktif dan sampai kapan berlaku, supaya aplikasi bisa menampilkan "tunggu sampai pukul …".

Pintu memeriksa **sakelarnya**, bukan statusnya. Alasannya: di akhir pekan status indeks "Tidak diketahui", padahal sirene bisa saja masih menyala sejak Jumat.

### Paket setoran

Wallet pengguna menjalankan tiga langkah dalam **satu paket atomik** (semua berhasil, atau semua batal):

1. `Pintu.cek()`
2. `USDC.approve(Mag7Spoke, jumlah)`, sejumlah pas
3. `Mag7Spoke.supply(7, jumlah, walletPengguna)`

USDC berpindah **langsung dari wallet pengguna ke Aave**. Pintu tidak pernah menjadi perantara.

### SYARAT BAGI APLIKASI: `cek()` harus dipanggil langsung dari wallet pengguna

Ini syarat yang **tidak bisa dipaksakan oleh kontrak**, jadi harus dipatuhi oleh setiap aplikasi yang memakai pintu:

- `cek()` dan `nyatakanPahamRisiko()` harus dipanggil **langsung oleh wallet pengguna itu sendiri**, di dalam paket atomiknya (misalnya `executeBatch` pada Coinbase Smart Wallet, lewat `wallet_sendCalls` dengan `atomicRequired: true`).
- **Jangan** memanggilnya lewat kontrak perantara bersama, seperti **Multicall**, router, atau relayer yang dipakai banyak orang.

Alasannya: pintu mengenali orang dari "siapa yang memanggil". Kalau panggilan lewat perantara, yang terlihat oleh pintu adalah si perantara. Akibatnya **satu pernyataan oleh siapa pun lewat perantara itu berlaku untuk semua penggunanya**.

Analogi: buku tamu mencatat siapa yang berdiri di depan penjaga. Kalau semua orang mengirim kurir yang sama, yang tercatat adalah kurirnya. Sekali kurir itu tanda tangan, semua titipannya lolos.

Syarat ini juga ditulis di komentar kontrak (`src/PintuCuaca.sol`) dan dibuktikan uji `test_B6_MASIH_BERHASIL_…`.

---

## 3. Aturan pernyataan paham risiko, dan alasannya

### Berlaku 24 jam

Seperti **karcis harian**.

- **Kenapa tidak selamanya:** keadaan bisa berubah. Tanda tangan bulan lalu bukan bukti bahwa kamu sadar akan keadaan hari ini.
- **Kenapa tidak lebih pendek:** Siaga paling cepat berlangsung beberapa jam, dan orang bisa menyetor beberapa kali dalam sehari.

### Hanya bisa dibuat saat sirene menyala

Kamu tidak bisa "titip tanda tangan" saat keadaan tenang untuk dipakai nanti.

### Pernyataan baru aktif setelah 60 detik (diganti di putaran ini)

Aturan lama berbunyi "baru berlaku mulai blok berikutnya". Audit menunjukkan bahwa satu blok di Base hanya 200 milidetik, sehingga aplikasi masih bisa mengirim pernyataan dan setoran beruntun tanpa jeda yang berarti.

Aturan baru: **pernyataan baru aktif 60 detik setelah dibuat.**

- Pernyataan yang diselipkan ke paket yang sama dengan setoran: paketnya batal.
- Pernyataan dan setoran dalam satu bundel: setorannya batal.
- Setoran 59 detik setelah pernyataan: batal. Tepat 60 detik: lolos.

Analogi: karcis yang baru dicetak tintanya belum kering. Kamu harus menunggu satu menit sebelum penjaga mau menerimanya, cukup lama untuk membaca apa yang baru saja kamu tandatangani.

**Batasnya (jujur):** 60 detik tetap singkat. Aturan ini memastikan pernyataan dan setoran adalah dua tindakan terpisah, bukan memastikan orangnya benar-benar membaca.

### Memperbarui pernyataan tidak mengubah waktu aktif yang lama (diperbaiki di putaran ini)

Dulu, memperbarui pernyataan yang masih berlaku menimpa catatan lama, sehingga pengguna terkunci sendiri sesaat.

Sekarang:

- Kalau pernyataan lama **masih berlaku** (belum lewat 24 jam), memperbaruinya hanya **memperpanjang masa berlaku** menjadi 24 jam dari sekarang. **Waktu aktif yang lama tetap.** Pengguna tidak perlu menunggu 60 detik lagi.
- Kalau pernyataan lama belum aktif (masih dalam 60 detik pertama), memperbaruinya tidak mempercepat dan tidak menunda waktu aktifnya.
- Kalau pernyataan lama **sudah kedaluwarsa**, pernyataan berikutnya dianggap baru dan menunggu 60 detik lagi.

### Berlaku per wallet

Pernyataan melekat pada alamat yang memanggilnya. Pernyataan orang lain, termasuk alamat pemilik smart wallet itu sendiri, tidak berlaku untuk wallet lain.

### Tercatat terbuka

Setiap pernyataan mengirim event `PahamRisikoDinyatakan(pengguna, waktu, aktifMulai, berlakuSampai)`.

---

## 4. Hasil uji

Semua uji dijalankan di komputer lokal. Tidak ada transaksi sungguhan.

### Uji unit dengan indeks tiruan: 19 lulus, 0 gagal

| Skenario | Hasil |
|---|---|
| Sakelar padam | Lolos |
| Sakelar menyala, tanpa pernyataan | Ditolak |
| Sakelar menyala, pernyataan aktif dan berlaku | Lolos |
| Pernyataan baru: di detik yang sama, 1 blok kemudian, dan 59 detik kemudian | Ditolak; tepat 60 detik lolos |
| Pernyataan kedaluwarsa (24 jam + 1 detik) | Ditolak lagi; tepat 24 jam masih lolos |
| Memperbarui pernyataan yang masih berlaku | Langsung lolos; waktu aktif lama tetap; masa berlaku diperpanjang |
| Memperbarui pernyataan yang belum aktif | Waktu aktif tetap 60 detik sejak pernyataan pertama |
| Menyatakan lagi setelah kedaluwarsa | Menunggu 60 detik lagi |
| Pernyataan orang lain | Tidak berlaku untuk wallet lain |
| Menyatakan saat sakelar padam | Ditolak |
| Mengirim ETH ke pintu | Ditolak; saldo pintu tetap 0 |
| Memasang pintu dengan alamat yang bukan indeks | Ditolak dengan pesan `IndeksTidakSah` |
| Uji acak (256 urutan waktu) | `cek()` lolos tepat ketika pernyataan sudah aktif dan belum kedaluwarsa |

Setiap uji penolakan sekarang menyebut pesan gagalnya secara persis, jadi uji tidak bisa lulus karena gagal oleh sebab lain.

### Uji fork Base (blok 61.620.000) dengan Coinbase Smart Wallet sungguhan: 8 lulus, 0 gagal

Yang asli: pabrik Coinbase Smart Wallet, smart wallet buatannya, USDC, Aave Mag-7 Spoke, Equities Hub, **kontrak IndeksCuaca, 10 feed Chainlink, dan 10 pool Aerodrome**. Yang tiruan: kode 10 token saham (mesin uji tidak mengenali token khusus Base) dan saldo 1.000 USDC uji. Sirene dinyalakan lewat jalur yang sesungguhnya: 5 token dijeda, lalu 4 update.

| Skenario | Hasil |
|---|---|
| **Normal** (sirene padam, data asli) | Setoran berhasil. USDC wallet 1.000 → 0. Posisi Aave ±1.000. Hub Aave bertambah tepat 1.000. Saldo USDC pintu 0. Tidak ada sisa izin |
| **Sirene menyala, belum ada pernyataan** | **Seluruh paket batal.** USDC wallet tetap 1.000. Posisi Aave 0. Izin USDC ikut batal |
| Pernyataan lebih dulu, setoran 59 detik kemudian | Batal |
| Pernyataan lebih dulu, setoran 60 detik kemudian | Berhasil |
| Pernyataan diselipkan ke paket yang sama | Seluruh paket batal, termasuk pernyataannya |
| Memperbarui pernyataan yang masih berlaku di paket yang sama dengan setoran | Berhasil |
| Pernyataan dibuat alamat pemilik, bukan wallet | Tidak berlaku; paket batal |
| Pernyataan kedaluwarsa | Paket batal |
| Sirene padam lagi (4 update normal di indeks asli) | Setoran lolos tanpa pernyataan |

### Jalur EntryPoint (ERC-4337) di fork yang sama: 5 lulus, 0 gagal

Operasi ditandatangani pemilik (akun uji bawaan anvil nomor 0, kuncinya publik dan khusus pengujian) lalu dikirim lewat `EntryPoint.handleOps` seperti yang dilakukan bundler. Hasilnya sama dengan uji langsung. Setoran yang dikirim langsung setelah pernyataan, dan 59 detik setelahnya, ditolak.

### Pintu tersambung ke IndeksCuaca asli dengan token asli (anvil, blok 61.620.000)

Sakelar Siaga padam, `cek()` lolos, `nyatakanPahamRisiko()` ditolak karena sirene tidak menyala, saldo USDC pintu 0.

---

## 5. Kelemahan (ditulis apa adanya)

### 5.1 Pintu bersifat sukarela

Ini yang paling penting. Pintu **tidak bisa melarang** siapa pun menyetor ke Aave. Siapa saja bisa memanggil Aave langsung tanpa lewat pintu. Pintu adalah sabuk pengaman, bukan pagar.

### 5.2 Pintu tidak tahu apa isi paket selanjutnya

`cek()` hanya menjawab lolos atau gagal. Alamat Spoke, nomor reserve (7), dan jumlah approve disusun oleh **aplikasi web**. Pengguna tetap harus memeriksa apa yang ditampilkan wallet.

### 5.3 Hanya berguna di wallet yang mendukung paket atomik

Di wallet biasa yang mengirim transaksi satu per satu, `cek()` yang berdiri sendiri tidak menghalangi apa pun. Aplikasi harus menolak wallet seperti itu.

### 5.4 Perantara bersama mematikan arti pernyataan

Lihat Bagian 2. Kontrak tidak bisa mencegahnya; ini syarat bagi aplikasi.

### 5.5 Lewat EntryPoint, paket yang batal tetap membayar gas

Operasinya dicatat gagal, tetapi wallet tetap membayar gas (jauh di bawah satu sen) dan nomor urut operasinya terpakai. Bundler biasanya mensimulasikan dulu dan menolak operasi yang akan gagal. Wallet dengan passkey dan paymaster belum diuji.

### 5.6 Pintu mewarisi semua kelemahan indeks

- **Siaga palsu:** pengguna diminta menandatangani padahal tidak ada masalah. Akibatnya hanya gesekan, tetapi bisa bertahan lama (misalnya sepanjang akhir pekan).
- **Krisis yang tidak terdeteksi:** sirene tidak menyala dan pintu meloloskan semua orang. **Lolos dari pintu bukan jaminan aman.**
- **Indeks tidak di-update:** sakelar tetap pada keadaan terakhirnya. Kalau indeks tidak pernah di-update, pintu selalu meloloskan.

### 5.7 Pernyataan bisa lebih tua dari keadaan

Pernyataan berlaku 24 jam. Kalau sirene padam lalu menyala lagi dalam masa itu, pernyataan lama tetap berlaku. Pengguna juga bisa terus memperpanjang pernyataannya sebelum kedaluwarsa selama sirene menyala.

### 5.8 "Paham risiko" hanyalah catatan

Kontrak tidak bisa memastikan seseorang benar-benar membaca dan memahami. Penjelasan risikonya harus ditampilkan dengan baik di aplikasi web.

### 5.9 Pernyataan terlihat oleh semua orang

Event pernyataan bersifat publik.

### 5.10 Tidak bisa diperbaiki

Tidak ada admin. Kalau indeks diganti dengan kontrak baru, pintu juga harus dipasang ulang, karena alamat indeks dikunci.

### 5.11 Belum diaudit pihak luar

---

## 6. Sifat keamanan yang sengaja dijaga

- Tanpa owner, tanpa upgrade, tanpa fungsi ubah aturan.
- Tidak ada fungsi `payable`. Kiriman ETH biasa ditolak. Catatan jujur: seperti kontrak mana pun, ETH bisa **dipaksa** masuk dari luar dan akan terjebak; itu bukan dana pengguna dan tidak mengubah perilaku.
- Tidak memanggil token apa pun. Satu-satunya panggilan keluar adalah membaca `siagaAktif()` dari indeks.
- Tidak pernah diberi izin (approve) atas USDC pengguna. Ini dibuktikan di uji fork.
- Kalau pintu bermasalah, akibat terburuknya adalah paket setoran gagal. Dana pengguna tidak pernah dalam jangkauan pintu.
- Tidak lagi bergantung pada nomor blok.

---

## 7. Keputusan

| Keputusan | Status |
|---|---|
| Pernyataan hanya bisa dibuat saat sirene menyala | Tambahanku; belum pernah kamu tolak |
| Masa berlaku 24 jam | Belum kamu ubah |
| Pernyataan baru aktif setelah 60 detik | Diminta (putaran perbaikan) |
| Memperbarui pernyataan yang masih berlaku tidak mengubah waktu aktif lama | Diminta (putaran perbaikan) |
| Syarat "panggil langsung dari wallet pengguna" ditulis di dokumen dan kontrak | Diminta (putaran perbaikan) |
| Saat status "Tidak diketahui" atau "Waspada", pintu meloloskan | Sesuai permintaanmu; peringatannya harus ada di tampilan web |

### Keputusan akhir pemilik: kontrak DIKUNCI (24 November 2026)

Kedelapan hal yang menunggu persetujuan sudah diputuskan. `src/PintuCuaca.sol` dan `src/IndeksCuaca.sol` **dikunci**, ditandai di git dengan **`v1-dikunci`**. Setelah ini hanya boleh perbaikan bug yang terbukti.

| No | Hal | Keputusan pemilik |
|---|---|---|
| 1 | Pasar buka = minimal 2 feed diperbarui dalam 4 jam (indeks) | Setuju |
| 2 | Ambang kedalaman pool $2.500 (indeks) | Setuju |
| 3 | MINT dan BURN tetap dihitung sebagai jeda (indeks) | Setuju |
| 4 | **Memperbarui pernyataan memperpanjang masa berlaku 24 jam** | **Setuju.** Waktu aktif lama tetap; pengguna boleh terus memperpanjang selama sirene menyala dan pernyataannya belum kedaluwarsa |
| 5 | Mencegah sirene menyala masih murah (indeks) | Diterima sebagai kelemahan. Skor dan jumlah saham bermasalah tetap terlihat di tampilan |
| 6 | Pool terkuras sebelum sirene menyala (indeks) | Diterima sebagai kelemahan; tampilan web wajib menampilkan jumlah "data pool lemah" di samping status |
| 7 | Biaya `update()` | Bot memanggil tiap 30 menit selama masa kompetisi, lalu dievaluasi |
| 8 | Bot penjaga dan rencana pindah kontrak | Fase berikutnya; lihat `rencana-pindah.md` |

Yang tidak diubah dan tetap berlaku: pernyataan lama tetap berlaku kalau sirene padam lalu menyala lagi dalam 24 jam (5.7).

**Akibat keputusan 5 dan 6 bagi pintu.** Pintu hanya melihat sirene. Kalau sirene dicegah menyala, atau tidak menyala karena pool terkuras, pintu meloloskan semua orang. Karena itu halaman setoran di aplikasi **wajib** menampilkan skor, jumlah saham bermasalah, dan jumlah "data pool lemah" di dekat tombol setor, supaya pengguna tetap melihat tanda bahaya walau pintu tidak menahannya.

**Kalau indeks diganti** (lihat `rencana-pindah.md`), pintu harus dipasang ulang juga, karena alamat indeks dikunci di dalam pintu.
