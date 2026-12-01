# Cara memutar dan merekam animasi analogi (adegan A1–A3)

Panduan ini untuk pemilik. Animasi ini adalah pembuka video demo: **24 detik**, ukuran **1920×1080 (16:9)**, **tanpa suara** (narasi ditambahkan saat menyunting). Semuanya lokal: halaman tidak memuat apa pun dari internet.

Ibaratnya: halaman ini **kertas gambar yang bisa bergerak sendiri**. Gambarnya dihitung dari jam (detik ke berapa), jadi setiap kali diputar hasilnya sama persis.

## Isi dan waktu

| Adegan | Waktu | Yang terlihat | Teks layar |
|---|---|---|---|
| A1 | 0:00–0:07 (7 dtk) | Brankas kustodian berisi lembar saham; 8 kuitansi terbang ke 3 loket pasar | Tokenized stock ≈ a receipt · shares held by a custodian |
| A2 | 0:07–0:15 (8 dtk) | Papan harga dengan garis "reference price"; 5 kuitansi turun di bawah garis −3% (berubah merah + segitiga); rana satu loket turun ("Paused"); 3 awan berkumpul | ≥3% below reference price = warning · counter closed (paused) = warning |
| A3 | 0:15–0:24 (9 dtk) | Awan menutup sebagian besar kuitansi; 4 lampu "Toward alert" menyala satu per satu; sirene menyala (berputar, tanpa suara); pintu masuk "I understand the risk?" dan pintu keluar terbuka "Exit: always open" | Siren: score ≥50 & ≥5 stocks · 4 updates in a row · Exit: always open |

Label kecil **"Analogy (simplified)"** selalu terlihat di kiri atas. Garis jingga kecil di kanan atas menunjukkan kemajuan adegan.

Saat-saat penting (untuk menyelaraskan narasi): lampu 1–4 menyala di detik **16,6 · 17,75 · 18,9 · 20,05**; sirene menyala di detik **20,6**; pintu muncul di detik **21,0** dan **21,3**. Rana turun di detik **10,0–11,3**.

## Berkas

- `video/animasi/analogi.html` — halaman animasinya (satu berkas, CSS dan JS di dalamnya). Huruf diambil dari `web/node_modules` (huruf situs), jadi folder `web/node_modules` harus ada (sudah ada; kalau hilang: `cd ~/stocksmaxxing/web && npm install`).
- `web/scripts/rekam-animasi.mjs` — skrip ekspor otomatis (video + tangkapan layar + cek).
- `video/animasi/hasil/` — hasilnya (lihat di bawah).

## 1. Membuka halaman

```bash
open -a "Google Chrome" ~/stocksmaxxing/video/animasi/analogi.html
```

(Boleh juga peramban lain; atau seret berkas itu ke jendela peramban.) Halaman menyesuaikan ukuran jendela dan tetap 16:9; sisa layar berwarna gelap.

## 2. Memutar dan memutar ulang

- Tekan tombol jingga **Play** (atau tombol **Spasi**). Tombol-tombol hilang selama animasi berjalan.
- Sesudah selesai, tombol muncul lagi dan tulisannya menjadi **Replay**.
- Untuk memutar **satu adegan saja**: pilih **A1 only**, **A2 only**, atau **A3 only**, lalu tekan Play/Replay. **All (24 s)** = ketiganya.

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

Lamanya sekitar 1 menit. Skrip membuka Chromium Playwright tanpa layar dengan profil kosong (ukuran 1920×1080), memutar animasi sekali sambil merekam (`recordVideo`), lalu menyimpan:

| Berkas | Format | Keterangan |
|---|---|---|
| `analogi.mp4` | MP4 (H.264), 1920×1080, 30 fps, **tepat 24,0 dtk**, tanpa suara | **Pakai ini untuk menyunting** (CapCut, iMovie, Premiere, dll.) |
| `analogi.webm` | WebM (VP9), 1920×1080, 30 fps, 24,0 dtk | Sama, format web |
| `analogi-mentah.webm` | WebM (VP9), 1920×1080, 25 fps, ±25,8 dtk | Rekaman asli Playwright, **belum dipotong**: ada ±0,9 dtk gambar diam di awal. Cadangan saja. |
| `A1-1-awal.png` … `A3-3-akhir.png` | PNG 1920×1080 | Tangkapan awal, tengah, akhir tiap adegan |
| `hasil.json` | teks | Hasil cek otomatis |

Hanya tangkapan layar: `node scripts/rekam-animasi.mjs tangkap`. Hanya video: `node scripts/rekam-animasi.mjs video`.

**Catatan jujur soal MP4.** Playwright sendiri hanya membuat WebM. Pemotongan dan pengubahan ke MP4 memakai **ffmpeg yang sudah terpasang di Mac ini** (`/opt/homebrew/bin/ffmpeg`); tidak ada yang dipasang baru. Kalau ffmpeg tidak ada, skrip hanya membuat `analogi-mentah.webm` dan memberi tahu. Pilihan tanpa ffmpeg: buka `analogi-mentah.webm` di penyunting video yang menerima WebM (misalnya CapCut desktop) dan potong ±0,9 dtk pertama di sana, atau pakai cara cadangan di bawah.

**Catatan mutu.** Rekaman Playwright berjalan "sungguhan" (bukan bingkai demi bingkai), sekitar 25 bingkai per detik. Gerakannya halus untuk video sosial, tetapi bukan setajam rekaman 60 fps.

Berkas video (`.mp4`, `.webm`) **tidak dimasukkan ke git** (besar dan bisa dibuat ulang); tangkapan layar dan `hasil.json` dimasukkan.

## 4. Cadangan: merekam manual dengan Cmd + Shift + 5

1. Buka halaman di Chrome (langkah 1), lalu jadikan layar penuh: **Cmd + Ctrl + F**.
2. Tekan **Cmd + Shift + 5**. Pilih **Record Entire Screen** (ikon layar dengan lingkaran), atau **Record Selected Portion** lalu tarik kotak tepat di sekeliling gambar 16:9.
3. Di **Options**: Microphone = **None** (tanpa suara). Klik **Record**.
4. Tekan **Spasi** di halaman untuk memutar. Tunggu sampai tombol "Replay" muncul.
5. Klik tombol berhenti (kotak kecil) di bilah menu atas, atau tekan **Cmd + Ctrl + Esc**. Berkas `.mov` muncul di Desktop.
6. Saat menyunting: potong bagian sebelum animasi mulai dan sesudah tombol Replay muncul. Layar Mac biasanya 16:10, jadi ada pita gelap di atas/bawah; potong (crop) ke 16:9.

## Kalau ada yang tidak sesuai

| Yang terjadi | Yang dilakukan |
|---|---|
| Huruf terlihat berbeda dari situs | Folder `web/node_modules` hilang. `cd ~/stocksmaxxing/web && npm install`. |
| `npm run animasi:rekam` menulis GAGAL | Baca baris GAGAL; rinciannya juga di `video/animasi/hasil/hasil.json`. |
| Video terasa patah-patah | Tutup aplikasi berat lain, lalu ekspor ulang. |

## Batas analogi (untuk narasi)

- Ini **analogi yang disederhanakan**, bukan gambar cara kerja yang tepat. "Kuitansi" = saham tokenisasi; "brankas" = kustodian yang memegang saham aslinya; "papan harga" = harga pool dibandingkan harga referensi; "loket tutup" = token yang sedang dijeda.
- Sirene di situs adalah **lampu peringatan**, bukan pelindung dana. Pintu keluar selalu terbuka karena penarikan tidak lewat pintu; itu bukan janji bahwa nilai aset aman.
- Hindari kalimat narasi yang terdengar seperti jaminan keamanan atau ajakan menyetor.
