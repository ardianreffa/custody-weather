# Cara merekam simulasi sirene (adegan B2)

Panduan ini untuk pemilik. Semua yang terjadi di sini hanya ada di **salinan lokal Base di komputer ini** (fork). Tidak ada transaksi ke Base sungguhan, tidak ada kunci wallet, tidak ada uang sungguhan.

Ibaratnya: ini **latihan kebakaran di maket gedung**. Alarmnya alarm asli (kontrak yang dikunci), asapnya asap sungguhan di dalam maket (penjualan sungguhan ke salinan pool), tetapi gedung aslinya tidak tersentuh.

## Yang perlu diketahui sebelum merekam

- Di atas halaman selalu ada spanduk hitam besar: **"SIMULATION · local fork of Base, not mainnet"**. Spanduk itu ikut menempel saat halaman digulir, jadi selalu masuk rekaman. Jangan dipotong dari video.
- Enam saham yang didorong turun: **AMZNc, GOOGLc, METAc, MSFTc, NVDAc, TSLAc**. Masing-masing dijual ke pool Aerodrome sampai harga pool **4% di bawah** harga referensi Chainlink.
- Di fork ini hanya **9 dari 10** saham yang dihitung (AAPLc tidak dihitung, karena harga resminya sudah lebih dari 12 jam pada saat salinan dibuat). Jadi skornya **66** (6 dari 9), bukan 60.
- Waktu di fork **diam**. Ia hanya maju kalau perintah di bawah memajukannya. Jadi tidak perlu terburu-buru: tiap tahap bisa direkam dengan tenang.
- Sesudah tiap perintah, situs menyusul sendiri dalam **4 sampai 10 detik** (tidak perlu memuat ulang halaman).
- Lampu "Toward alert" menyala 1, 2, 3. Pada update ke-4 **sirene menyala**: status menjadi **Alert**, "Alert switch" menjadi **ON**, dan baris lampu berganti menjadi "Toward all-clear 0 of 4" (hitungan menuju padam). Jadi tidak ada gambar "4 dari 4 lampu"; yang terlihat langsung sirene menyala.
- Di riwayat skor situs, update diberi nomor 1 sampai 5. Nomor 1 adalah update saat fork dinyalakan; empat update simulasi adalah nomor 2 sampai 5.

## Tahap 0. Menyalakan (sekali saja, sebelum merekam)

Buka **dua** jendela Terminal.

Terminal 1 (salinan lokal Base; biarkan terbuka):

```bash
cd ~/stocksmaxxing
./web/scripts/fork-lokal.sh
```

Tunggu sampai muncul tulisan `SIAP.` (biasanya di bawah 1 menit; pertama kali bisa beberapa menit).

Terminal 2 (situs; biarkan terbuka):

```bash
cd ~/stocksmaxxing/web
npm run dev
```

Buka `http://localhost:5173` di peramban. Lalu buka **Terminal 3** untuk perintah tahap-tahap di bawah:

```bash
cd ~/stocksmaxxing/web
```

Di situs: tekan **Connect wallet**, pilih **Simulated smart wallet**. (Wallet ini hanya ada di fork; saldonya 10.000 USDC uji.)

Kalau ragu keadaannya, kapan saja boleh menjalankan `npm run sim:status`. Perintah itu hanya membaca dan menampilkan tabel.

## Tahap 1. Keadaan normal (rekam ±3 detik)

Tidak ada perintah. Yang terlihat di layar:

- status **Clear**, skor **0**, "0 of 9 counted";
- "Alert switch: off", lampu "Toward alert: 0 of 4 updates";
- peta: semua stasiun lingkaran hijau (AAPLc lingkaran putus-putus, "not counted").

## Tahap 2. Enam saham turun + update #1 (rekam ±4 detik)

```bash
npm run sim:dorong
```

Lamanya: sekitar 1 detik, lalu tunggu situs menyusul (4 sampai 10 detik).

Yang dilakukan perintah ini: menjual 6 saham ke pool, memajukan waktu fork 30 menit (kontrak memakai nilai tengah harga pool selama 30 menit), lalu memanggil update.

Yang terlihat di layar:

- status berubah menjadi **Caution**, skor **66**, "6 of 9 counted";
- di peta, 6 stasiun menjadi segitiga merah dengan angka sekitar **−4.00%**;
- lampu "Toward alert": **1 of 4 updates**;
- tabel "See the 10 stocks": 6 baris ditandai, kolom Difference sekitar −4%.

## Tahap 3. Update #2 dan #3 (rekam ±2 detik tiap update)

Jalankan perintah ini **dua kali**, dan tunggu layar berubah sesudah tiap kali:

```bash
npm run sim:update
```

Tiap kali: waktu fork maju 30 menit, lalu update. Yang terlihat: lampu **2 of 4**, lalu **3 of 4**. Status tetap Caution, skor tetap 66.

## Tahap 4. Update #4: sirene menyala (rekam ±4 detik)

```bash
npm run sim:update
```

Yang terlihat:

- status besar berubah menjadi **Alert**, dengan tulisan "Status changed: Caution → Alert";
- "Alert switch: **ON**";
- baris lampu berganti menjadi "Toward all-clear 0 of 4 updates";
- di bagian "Score history" ada 5 titik (09:59 sampai 11:59 UTC, 24 Nov 2026 waktu fork) dan penanda sirene menyala.

## Tahap 5. Tab Deposit: ditolak, lalu pernyataan, lalu boleh (rekam ±6 detik, boleh dipercepat)

1. Gulir ke **Your position**, tab **Deposit**. Ketik `100` di kotak jumlah.
2. Yang terlihat (penolakan): panel merah **"The alert switch is ON"**, tombol Deposit pudar dan tidak bisa ditekan, dan di bawahnya alasan tertulis: "The deposit button is off because: The alert switch is ON and this wallet has no valid risk statement yet". Di "Details" tertulis "Deposits allowed: no".
3. Centang **I have read this**, lalu tekan **Record that I understand the risk**. Muncul hitung mundur 60 detik (angkanya tidak bergerak sendiri, karena waktu fork diam).
4. Majukan waktu fork 60 detik:

```bash
npm run sim:maju60
```

   (Sama dengan tombol "Advance 60 seconds" di panel "Simulation controls" di pojok kanan bawah.)

5. Yang terlihat: tulisan hijau bahwa pernyataan berlaku, dan tombol **Deposit** menjadi jingga penuh. Tekan **Deposit**. Sesudah beberapa detik muncul "✓ Deposit recorded, 100.00 USDC".

Catatan jujur untuk narasi: di situs, penolakan terlihat sebagai tombol yang mati beserta alasannya; situs tidak mengirim setoran yang pasti ditolak. Kontrak pintu sendiri juga menolak (sudah diperiksa di uji: `cek()` ditolak sebelum pernyataan dan selama 60 detik pertama, lalu lolos).

## Tahap 6. Tab Withdraw: penarikan tetap berhasil (rekam ±3 detik)

1. Tekan tab **Withdraw**. Ketik `40`.
2. Tekan **Withdraw**. Muncul "✓ Withdrawal recorded, 40.00 USDC". Sirene masih menyala; penarikan tidak lewat pintu.

## Tahap 7. Kembali ke awal (untuk mengulang rekaman)

```bash
npm run sim:reset
```

Lalu **muat ulang halaman** situs dan sambungkan wallet simulasi lagi. Semuanya kembali seperti Tahap 1 (status Clear, waktu fork kembali ke 24 Nov 2026 09:59 UTC, saldo 10.000 USDC). Boleh diulang berapa kali pun.

## Mematikan dan menyalakan lagi

- Mematikan: tekan `Ctrl+C` di Terminal 1 (fork) dan di Terminal 2 (situs).
- Menyalakan lagi: ulangi Tahap 0. Fork yang baru selalu mulai dari keadaan awal yang sama.

## Kalau ada yang tidak sesuai

| Yang terjadi | Yang dilakukan |
|---|---|
| Perintah menjawab "Fork lokal tidak menjawab" | Terminal 1 belum menyala atau sudah mati. Ulangi Tahap 0. |
| "Sudah didorong …" | Tahap 2 sudah pernah dijalankan. Lanjut `npm run sim:update`, atau `npm run sim:reset`. |
| "Harga resmi di fork sudah terlalu tua" atau "Sisa waktu … HABIS" | Waktu fork sudah dimajukan terlalu jauh. `npm run sim:reset`. |
| Status di situs menjadi **Unknown** | Lebih dari 2 jam waktu fork berlalu tanpa update (misalnya "Advance 30 minutes" ditekan berkali-kali). `npm run sim:reset`. |
| Layar tidak berubah sesudah 15 detik | Muat ulang halaman. |

## Empat hal tentang waktu, dan cara menanganinya

Salinan dibuat pada **Selasa 24 Nov 2026 09:59 UTC**. Seluruh simulasi memakai sekitar 2 jam 2 menit waktu fork (sampai 12:01 UTC).

1. **Akhir pekan kontrak (Sabtu 00:00 sampai Senin 01:30 UTC).** Tidak tersentuh: semua terjadi pada hari Selasa. Skrip juga menolak memajukan waktu kalau hasilnya jatuh di jendela itu.
2. **Harga Chainlink yang terlalu tua.** Di fork, harga resmi berhenti di 09:59. Kontrak butuh minimal 2 harga resmi berumur 4 jam atau kurang supaya pasar dianggap buka, dan tidak menghitung saham yang harganya lebih dari 12 jam. Sesudah update ke-4, harga termuda berumur sekitar 2,1 jam dan MSFTc (yang tertua di antara yang dihitung) 6,4 jam. Masih aman. Batasnya: sekitar **235 menit** sejak awal (7 kali update). `npm run sim:status` menampilkan sisa waktu aman, dan skrip menolak update kalau batas itu terlewati.
3. **Nilai tengah harga pool 30 menit.** Kontrak tidak melihat harga sesaat, tetapi nilai tengah dari 30 potong @ 1 menit. Karena itu sesudah menjual, waktu fork dimajukan 30 menit penuh sebelum update #1, sehingga seluruh 30 potong sudah memakai harga baru.
4. **Lebih dari 2 jam tanpa update menjadi Unknown.** Jarak antar update selalu 30 menit, dan sesudah sirene menyala hanya dipakai 60 detik. Selama waktu tidak dimajukan lebih dari 2 jam sesudah update terakhir, status tetap Alert.

## Yang asli dan yang dipinjam (penting untuk kalimat narasi)

- **Asli:** kontrak IndeksCuaca dan PintuCuaca yang dikunci, token saham, harga referensi Chainlink, dan pool Aerodrome seperti pada saat salinan dibuat. Harga pool turun karena **penjualan sungguhan ke pool** di salinan itu (bukan karena angka diganti). Harga Chainlink tidak disentuh sama sekali.
- **Dipinjam:** token yang dijual berasal dari saldo Hub Aave (pemegang besar token saham). Di salinan lokal, alamat itu dipakai tanpa kunci untuk memindahkan token ke alamat penjual; sisanya dikembalikan. **Ini mustahil di Base sungguhan.** Penjualan lewat kontrak pembantu kecil khusus fork (`script/PenjualFork.sol`), yang memanggil fungsi jual-beli pool itu sendiri.
- **Jumlah yang dijual** (kira-kira): AMZNc 54,1 token (±13.577 USDC), GOOGLc 3,35 (±927), METAc 1,40 (±816), MSFTc 1,25 (±611), NVDAc 1,33 (±205), TSLAc 6,93 (±2.561). Total sekitar 18.700 USDC.
- **Yang tidak ada di salinan:** pedagang lain. Di pasar sungguhan, selisih 4% biasanya cepat dibeli orang lain. Di salinan, harga tetap di sana selama 2 jam karena tidak ada siapa-siapa. Jadi video ini menunjukkan **cara kerja sirene**, bukan ramalan bahwa hal ini mudah terjadi.
- **Waktu dipercepat:** 2 jam waktu salinan dilewati dalam beberapa perintah.

## Usulan kalimat narasi adegan B2

Kalimat "six stocks drop" **boleh tetap dipakai**, asal jelas bahwa ini simulasi dan yang turun adalah harga pool, bukan harga saham di bursa. Usulan:

- Inggris: "In a local simulation, we sell six tokenized stocks into their onchain pools until each trades 4% below its Chainlink reference price. After four updates in a row, the siren switches on. New deposits through the gate now need a recorded risk statement and a 60-second wait. Withdrawals never go through the gate."
- Indonesia: "Dalam simulasi lokal, kami menjual enam saham tokenisasi ke pool on-chain sampai harganya 4% di bawah harga referensi Chainlink. Sesudah empat update berturut-turut, sirene menyala. Setoran baru lewat pintu sekarang butuh pernyataan paham risiko yang dicatat dan jeda 60 detik. Penarikan tidak pernah lewat pintu."

Yang sebaiknya dihindari: "six stocks crash" atau "the market drops" (harga referensi tidak berubah; yang turun hanya harga pool), dan kalimat apa pun yang terdengar seperti jaminan keamanan atau ajakan menyetor.

## Bukti uji

Simulasi lengkap sudah dijalankan sekali dengan Chromium Playwright profil bersih (`node scripts/tangkap-9g.mjs` dari folder `web/`): 28 dari 28 pemeriksaan lulus. Tangkapan layar tiap tahap ada di `web/tangkapan/sesi-9g/` (01 sampai 19), dan angka-angkanya di `web/tangkapan/sesi-9g/hasil.json`.
