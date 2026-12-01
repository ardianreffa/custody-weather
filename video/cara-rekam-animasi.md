# Cara memutar dan merekam animasi analogi (adegan A1–A3)

Panduan ini untuk pemilik. Animasi ini adalah pembuka video demo: **27 detik**, ukuran **1920×1080 (16:9)**. Sejak sesi 9H2 waktunya **mengikuti suara narasi** (`video/suara/a1.mp3`, `a2.mp3`, `a3.mp3`). Ekspor menghasilkan tiga video: satu tanpa suara, satu dengan narasi, dan (sejak sesi 9H4) satu dengan narasi + efek suara. Semuanya lokal: halaman tidak memuat apa pun dari internet.

Ibaratnya: halaman ini **kertas gambar yang bisa bergerak sendiri**. Gambarnya dihitung dari jam (detik ke berapa), jadi setiap kali diputar hasilnya sama persis. Narasinya seperti **lagu pengiring**: gambar sudah diatur supaya jatuh pas di ketukan kalimatnya.

## Isi dan waktu

| Adegan | Waktu | Narasi (mulai) | Yang terlihat | Teks layar |
|---|---|---|---|---|
| A1 | 0:00,0–0:07,6 | a1 di 0,00 | Brankas kustodian berisi lembar saham; 8 kuitansi terbang ke 3 loket pasar; pintu brankas menutup | Tokenized stock ≈ a receipt · shares held by a custodian |
| A2 | 0:07,6–0:17,0 | a2 di 7,60 | Papan harga dengan garis "reference price"; 5 kuitansi turun di bawah garis −3% (berubah merah + segitiga); rana satu loket turun ("Paused"); 3 awan berkumpul | ≥3% below reference price = warning · counter closed (paused) = warning |
| A3 | 0:17,0–0:27,0 | a3 di 17,00 | Awan menutup sebagian besar kuitansi; 4 lampu "Toward alert" menyala satu per satu; sirene menyala; papan "I understand the risk?"; pintu keluar ditonjolkan (bingkai hijau, pintunya terbuka); gambar akhir ditahan sampai 27,0 | Siren: score ≥50 & ≥5 stocks · 4 updates in a row · Exit: always open |

Teks layar tiap adegan muncul di awal adegannya (tulisannya sama persis seperti sesi 9H). Label kecil **"Analogy (simplified)"** selalu terlihat di kiri atas. Garis jingga kecil di kanan atas menunjukkan kemajuan adegan.

### Kejadian penting dan kalimat yang menyertainya

| Detik video | Gambar | Kalimat narasi |
|---|---|---|
| 5,5–6,3 | pintu brankas menutup | "You can't see inside the vault." (5,47–7,15) |
| 7,65–8,4 | papan harga muncul | "But you can watch the market." (7,60–9,8) |
| 10,3 | garis −3% muncul | "When receipts trade three percent below the reference price," (10,2–13,4) |
| 10,6–13,3 | 5 kuitansi turun satu per satu | (kalimat yang sama) |
| 13,85–15,0; papan "Paused" 14,9 | rana loket turun | "or the counter closes," (13,75–15,2) |
| 15,35–16,9 | 3 awan berkumpul | "clouds gather." (15,6–16,6) |
| 18,0 · 18,7 · 19,4 · 20,1 | lampu 1 · 2 · 3 · 4 menyala | "...stay cloudy for four checks in a row," (±18,0–20,47) |
| 20,7 | sirene ON | "a siren sounds," (20,66–21,73) |
| 21,95 (pintu keluar ikut muncul 22,25, masih biasa) | papan "I understand the risk?" + pintu masuk | "and the door asks before you step in." (21,89–23,96) |
| 24,4–25,3 | pintu keluar ditonjolkan: membesar sebentar, bingkai hijau, daun pintu terbuka | "The exit is always open." (24,43–26,20) |
| 26,2–27,0 | gambar akhir ditahan | (hening) |

Waktu kalimat diukur dari jeda hening di berkas suara (ffmpeg `silencedetect`). Posisi kata di tengah kalimat pertama a3 ("stay cloudy", "four checks") hanya perkiraan dari naik-turunnya gelombang suara. Kalau narasi direkam ulang dengan tempo lain, angka di bagian atas skrip `analogi.html` (tabel `ADEGAN`, `WAKTU_LAMPU`, `SIRENE_NYALA`, `PINTU_MASUK`, `PINTU_KELUAR_TONJOL`) dan daftar `NARASI` di `web/scripts/rekam-animasi.mjs` harus disesuaikan.

## Berkas

- `video/animasi/analogi.html` — halaman animasinya (satu berkas, CSS dan JS di dalamnya). Huruf diambil dari `web/node_modules` (huruf situs), jadi folder `web/node_modules` harus ada (sudah ada; kalau hilang: `cd ~/stocksmaxxing/web && npm install`).
- `web/scripts/rekam-animasi.mjs` — skrip ekspor otomatis (video + tangkapan layar + cek).
- `video/animasi/hasil/` — hasilnya (lihat di bawah).
- `video/suara/a1.mp3`, `a2.mp3`, `a3.mp3` — suara narasi (ElevenLabs, milik pemilik). **Tidak masuk git** (ada di `.gitignore`), jadi simpan cadangannya sendiri. Kalau berkas ini tidak ada, ekspor video bersuara gagal.
- `video/sfx/*.wav` — efek suara (ElevenLabs, milik pemilik): kertas-satu, brankas, turun, rana, awan, lampu, sirene, pintu. **Tidak masuk git** juga, jadi simpan cadangannya sendiri. Kalau salah satu tidak ada, efek itu dilewati (skrip menulis GAGAL pada cek "semua berkas efek suara ada", tetapi video tetap dibuat tanpa efek itu).

## Efek suara (sesi 9H4)

Ibaratnya: narasi adalah **penyanyi**, efek suara adalah **perkusi kecil** di belakangnya. Setiap ketukan perkusi jatuh tepat saat sesuatu terjadi di gambar. Saat penyanyi bersuara, perkusinya otomatis dipelankan (*ducking*), tetapi tidak dimatikan.

| Berkas | Mulai di video | Hentakan terdengar di | Volume (penguat tetap) | Kejadian di gambar |
|---|---|---|---|---|
| kertas-satu.wav (8×, satu "wuss" per kuitansi; nada +0 · +0,7 · −0,6 · +1 · −0,9 · +0,4 · −0,3 · +0,8 semiton; **tanpa ducking**) | 1,08 · 1,59 · 2,06 · 2,60 · 3,05 · 3,59 · 4,07 · 4,60 (habis ±37 ms sesudah puncak) | 1,525 · 2,025 · 2,525 · 3,025 · 3,525 · 4,025 · 4,525 · 5,025 (puncak wuss = kuitansi melaju paling cepat) | +4 · +5 · +3,5 · +4,5 · +3 · +2 · +1,5 · +1 dB | kuitansi ke-1…8 terbang (berangkat 1,0 + 0,5 × urutan, terbang 1,05 dtk) |
| brankas.wav | 5,51 | 6,30 ("klonk") | −5 dB | pintu brankas tertutup rapat |
| turun.wav (5×) | 10,76 · 11,24 · 11,72 · 12,20 · 12,68 | 11,05 · 11,53 · 12,01 · 12,49 · 12,97 | +5 dB | kuitansi ke-1…5 berubah merah |
| rana.wav | 13,75 | 15,00 (hentakan) | −3 dB | rana loket tertutup |
| awan.wav | 15,35 (habis 17,35) | gemuruh, paling tebal ±15,9–16,65 | −5 dB | awan berkumpul |
| lampu.wav (4×, nada naik 0 · 2 · 4 · 5 semiton) | 17,83 · 18,55 · 19,27 · 19,97 | 18,0 · 18,7 · 19,4 · 20,1 (awal bip) | +15 dB | lampu 1…4 mulai menyala |
| sirene.wav | 20,70 (habis 22,70, fade-out 0,45 dtk) | raungan 1 di 20,7; raungan 2 ±21,65–22,7 | −5 dB | sirene ON |
| pintu.wav | 23,65 (derit sangat pelan) | 25,20 ("ting") | +3 dB | daun pintu keluar terbuka |

- **Volume**: penguat tetap di kolom "Volume" menyamakan kekerasan antar-efek (berkas brankas aslinya jauh lebih keras, jadi dikecilkan; bip lampu aslinya sangat pelan, jadi dikeraskan). Sesudah itu semua efek dipelankan otomatis saat narasi berbunyi (ffmpeg `sidechaincompress`, rasio 2,5). Hasilnya efek terdengar sekitar 10–20 dB lebih pelan dari narasi. Tiap bunyi diberi fade-in dan fade-out pendek supaya tidak ada "klik", dan ada pengaman puncak (`alimiter`) di −1,5 dB.
- **Kertas (sesi 9H5)**: `kertas.wav` (satu bunyi panjang, hanya terdengar di kuitansi pertama) diganti 8 "wuss" `kertas-satu.wav`. Kresek pelan di awal berkas (0–0,20 dtk) dibuang; desis kecil ±0,25–0,35 tetap sebagai ancang-ancang. Ujungnya diberi fade-out 35 ms (berkasnya terpotong saat bunyi masih ±−26 dB, jadi tanpa fade akan "klik"). Nada (±1 semiton) dan volume (±2 dB) sedikit berbeda tiap kuitansi supaya tidak terdengar seperti mesin. Kertas **tidak ikut ducking**: dengan ducking, wuss jadi 19–29 dB di bawah narasi dan naik-turun mengikuti kalimat; sekarang volumenya tetap dan diatur ±11–13 dB di bawah narasi. Variasi volumenya sedikit menurun ke belakang karena kalimat a1 makin pelan di ujungnya. `kertas.wav` tidak dipakai lagi (berkasnya tetap di folder).
- **Cek otomatis** (di `hasil.json`, bagian `efek`): puncak di bawah −1 dB; kekerasan narasi di tiap bagian bicara tidak bergeser lebih dari ±1 dB dibanding `analogi-suara.mp4`; durasi 27,0 dtk; tiap efek diukur di jendela waktunya sendiri (sesudah dipelankan) harus lebih keras dari −45 dB; dan tiap wuss kertas harus 10–14 dB di bawah narasi (RMS puncak narasi di detik puncak ± 1 dtk, supaya wuss ke-8 yang jatuh di jeda napas 4,81–5,47 tetap dibandingkan dengan kalimat di sekitarnya).
- Detik-detik di atas dihitung skrip dari tabel `EFEK` di `web/scripts/rekam-animasi.mjs` (detik kejadian + titik hentakan di dalam berkas). Kalau gambar atau narasi diubah, ubah tabel itu.
- Menyusun ulang suara saja (tanpa merender gambar lagi, ±20 dtk): `node scripts/rekam-animasi.mjs suara` dari `web/`.

**Catatan jujur.** Efek suara **hanya untuk bagian analogi** (animasi ini). Rekaman situs dan simulasi sirene di fork (sesi 9G) **tidak diberi efek suara**, karena situs aslinya tidak berbunyi; menambahkan bunyi di sana bisa memberi kesan keliru bahwa situsnya bersuara. Halaman `analogi.html` sendiri juga tetap tanpa suara; efek hanya ada di berkas video `analogi-suara-sfx.mp4`.

## 1. Membuka halaman

```bash
open -a "Google Chrome" ~/stocksmaxxing/video/animasi/analogi.html
```

(Boleh juga peramban lain; atau seret berkas itu ke jendela peramban.) Halaman menyesuaikan ukuran jendela dan tetap 16:9; sisa layar berwarna gelap.

## 2. Memutar dan memutar ulang

- Tekan tombol jingga **Play** (atau tombol **Spasi**). Tombol-tombol hilang selama animasi berjalan.
- Sesudah selesai, tombol muncul lagi dan tulisannya menjadi **Replay**.
- Untuk memutar **satu adegan saja**: pilih **A1 only**, **A2 only**, atau **A3 only**, lalu tekan Play/Replay. **All (27 s)** = ketiganya.
- Halaman di peramban **tidak bersuara**. Untuk melihat gambar bersama narasi, putar `video/animasi/hasil/analogi-suara.mp4`.

Pilihan lewat alamat (ketik di belakang nama berkas di kolom alamat):

| Alamat | Arti |
|---|---|
| `analogi.html?adegan=A2` | pilihan langsung A2 |
| `analogi.html?auto=1` | langsung diputar tanpa menekan Play |
| `analogi.html?t=12.5` | berhenti di detik 12,5 (untuk melihat satu saat) |
| `analogi.html?rekam=1` | tombol tidak pernah muncul |

## 3. Mengekspor ulang (otomatis)

```bash
cd ~/stocksmaxxing/web
npm run animasi:rekam
```

Lamanya sekitar 2 menit. Skrip membuka Chromium Playwright tanpa layar dengan profil kosong (ukuran 1920×1080) dan merekam **bingkai demi bingkai**: untuk tiap bingkai, animasi dihentikan di detik yang tepat (0, 1/30, 2/30, …) lalu dipotret. Ibaratnya membuat film kartun lembar per lembar, bukan merekam layar. Hasilnya: waktu gambar selalu tepat, jadi narasi pasti pas. Lalu disimpan:

| Berkas | Format | Keterangan |
|---|---|---|
| `analogi-suara-sfx.mp4` | MP4 (H.264 + AAC 48 kHz), 1920×1080, 30 fps, **tepat 27,0 dtk** | **Video jadi dengan narasi + efek suara** (lihat bagian "Efek suara" di atas). |
| `analogi-suara.mp4` | MP4 (H.264 + AAC 48 kHz), 1920×1080, 30 fps, **tepat 27,0 dtk** | **Video jadi dengan narasi saja** (a1 di 0,00 · a2 di 7,60 · a3 di 17,00). Puncak suara −2,6 dB, sama dengan berkas asli (tidak pecah). |
| `analogi.mp4` | MP4 (H.264), 1920×1080, 30 fps, 27,0 dtk, **tanpa suara** | Untuk menyunting sendiri (CapCut, iMovie, Premiere, dll.) |
| `analogi.webm` | WebM (VP9), 1920×1080, 30 fps, 27,0 dtk, tanpa suara | Sama, format web |
| `A1-1-awal.png` … `A3-3-akhir.png` | PNG 1920×1080 | Tangkapan awal, tengah, akhir tiap adegan |
| `kunci-1-brankas-tutup.png` … `kunci-9-pintu-keluar.png` | PNG 1920×1080 | Tangkapan di saat-saat kunci narasi (lihat tabel kejadian di atas) |
| `hasil.json` | teks | Hasil cek otomatis (termasuk detik mulai a2/a3 yang terukur di video bersuara) |

Hanya tangkapan layar: `node scripts/rekam-animasi.mjs tangkap`. Hanya video: `node scripts/rekam-animasi.mjs video`. Hanya suara (narasi + efek) dari `analogi.mp4` yang sudah ada: `node scripts/rekam-animasi.mjs suara`.

**Catatan jujur soal ffmpeg.** Menyusun bingkai menjadi MP4 dan menempel suara memakai **ffmpeg yang sudah terpasang di Mac ini** (`/opt/homebrew/bin/ffmpeg`); tidak ada yang dipasang baru. Kalau ffmpeg tidak ada, skrip menulis GAGAL dan tidak membuat video; pakai cara cadangan di bawah.

Berkas `analogi-mentah.webm` (kalau masih ada) adalah sisa cara lama sesi 9H (24 dtk, belum selaras narasi); tidak dipakai lagi dan boleh dihapus.

Berkas video (`.mp4`, `.webm`) **tidak dimasukkan ke git** (besar dan bisa dibuat ulang); tangkapan layar dan `hasil.json` dimasukkan.

## 4. Cadangan: merekam manual dengan Cmd + Shift + 5

1. Buka halaman di Chrome (langkah 1), lalu jadikan layar penuh: **Cmd + Ctrl + F**.
2. Tekan **Cmd + Shift + 5**. Pilih **Record Entire Screen** (ikon layar dengan lingkaran), atau **Record Selected Portion** lalu tarik kotak tepat di sekeliling gambar 16:9.
3. Di **Options**: Microphone = **None** (tanpa suara; narasi ditempel saat menyunting: a1 di 0,00, a2 di 7,60, a3 di 17,00). Klik **Record**.
4. Tekan **Spasi** di halaman untuk memutar. Tunggu sampai tombol "Replay" muncul.
5. Klik tombol berhenti (kotak kecil) di bilah menu atas, atau tekan **Cmd + Ctrl + Esc**. Berkas `.mov` muncul di Desktop.
6. Saat menyunting: potong bagian sebelum animasi mulai dan sesudah tombol Replay muncul. Layar Mac biasanya 16:10, jadi ada pita gelap di atas/bawah; potong (crop) ke 16:9.

## Kalau ada yang tidak sesuai

| Yang terjadi | Yang dilakukan |
|---|---|
| Huruf terlihat berbeda dari situs | Folder `web/node_modules` hilang. `cd ~/stocksmaxxing/web && npm install`. |
| `npm run animasi:rekam` menulis GAGAL | Baca baris GAGAL; rinciannya juga di `video/animasi/hasil/hasil.json`. |
| Video terasa patah-patah | Seharusnya tidak terjadi lagi (direkam bingkai demi bingkai). Kalau terjadi, ekspor ulang. |
| Gambar dan suara tidak pas | Cek apakah berkas di `video/suara/` diganti dengan rekaman baru. Kalau ya, sesuaikan angka waktu (lihat catatan di bawah tabel kejadian). |

## Batas analogi (untuk narasi)

- Ini **analogi yang disederhanakan**, bukan gambar cara kerja yang tepat. "Kuitansi" = saham tokenisasi; "brankas" = kustodian yang memegang saham aslinya; "papan harga" = harga pool dibandingkan harga referensi; "loket tutup" = token yang sedang dijeda.
- Sirene di situs adalah **lampu peringatan**, bukan pelindung dana. Pintu keluar selalu terbuka karena penarikan tidak lewat pintu; itu bukan janji bahwa nilai aset aman.
- Hindari kalimat narasi yang terdengar seperti jaminan keamanan atau ajakan menyetor.
