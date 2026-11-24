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

Saat terhubung ke fork, halaman menampilkan spanduk ungu **"SIMULATION / LOCAL FORK"**, dan hanya wallet simulasi yang ditawarkan. Base Account dan wallet peramban sengaja tidak ditawarkan di fork, karena fork memakai nomor jaringan yang sama dengan Base sungguhan (8453), sehingga wallet sungguhan bisa mengirim transaksi sungguhan.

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

**Huruf** (dua saja, keduanya SIL Open Font License 1.1, dipasang di dalam situs lewat paket `@fontsource-variable`, tidak dimuat dari server luar):

| Untuk | Huruf | Alasan |
|---|---|---|
| Teks | Atkinson Hyperlegible Next | Dibuat Braille Institute supaya huruf yang mirip (I, l, 1, O, 0) mudah dibedakan. Cocok untuk peringatan dan untuk pembaca yang bukan penutur asli. |
| Angka dan alamat | JetBrains Mono | Setiap digit sama lebar, sehingga kolom angka rapi. Angka 0 bergaris, sehingga alamat mudah dibaca. |

Skala huruf: status cuaca besar (±2–3 rem), judul bagian (1,25 rem), isi (1 rem), keterangan (0,85 rem), label bagian kecil berhuruf kapital.

**Warna** (milik sendiri, bertema cuaca; bukan warna proyek lain):

| Peran | Terang | Gelap | Makna |
|---|---|---|---|
| Aksen | `#0b6b66` hijau-biru laut | `#5ccabe` | Tombol utama, tautan, logo |
| Cerah | `#1d6b3a` di atas `#e2f1e6` | `#7ad6a0` di atas `#15291d` | Daun hijau |
| Waspada | `#7a4a00` di atas `#fcefcc` | `#f0c25e` di atas `#33270c` | Amber, langit sore |
| Siaga | `#a3211a` di atas `#fbe3e0` | `#ff958a` di atas `#3a1714` | Merah bata |
| Tidak diketahui | abu-abu kabut | abu-abu kabut | Bingkai bertitik |
| Simulasi | ungu `#5b2a86` | `#cfa8f2` | Sengaja berbeda dari semua warna status |

Semua pasangan teks/latar dicek kontrasnya: minimal 5,5 : 1 di kedua mode (standar WCAG AA 4,5 : 1). Warna tidak pernah menjadi satu-satunya tanda: setiap status punya nama (teks) dan ikon cuaca. "Cerah dengan pool lemah" juga punya bingkai putus-putus dan arsir.

**Susunan pola F:** kiri atas = status besar + ikon + jumlah pool lemah tepat di sebelahnya; baris kedua = angka-angka kunci berderet; di bawahnya = tabel dengan nama saham di kolom paling kiri.

**Logo:** buatan sendiri (`public/logo.svg`): piringan barometer dengan jarum dan awan kecil. Logo Base Account hanya muncul lewat tombol resmi `SignInWithBaseButton` dari paket `@base-org/account-ui` (repo resmi `github.com/base/account-sdk`), di mode mainnet saja. docs.base.org tidak memuat halaman pedoman merek, jadi tombol resmi itu dipakai apa adanya tanpa diubah.

## Dokumen untuk juri

`public/docs/known-weaknesses.md` dan `public/docs/audit-summary.md` adalah terjemahan bahasa Inggris yang setia dari dokumen asli berbahasa Indonesia (`rancangan-indeks.md` Bagian 6, `rancangan-pintu.md` Bagian 5, `audit-independen.md`). Keduanya disajikan oleh situs dan ditautkan dari bagian "About".

## Isi folder

| File | Isi |
|---|---|
| `src/konfigurasi.ts` | Satu-satunya file konfigurasi |
| `src/teks/en.ts`, `src/teks/id.ts` | Semua teks, Inggris dan Indonesia |
| `src/lib/indeks.ts` | Penafsiran data indeks (fungsi murni, diuji) |
| `src/lib/useIndeks.ts` | Membaca `ringkasan()`, `semuaRincian()`, `bursaTutup()` |
| `src/lib/wagmi.ts` | Sambungan wallet dan builder code |
| `src/lib/walletSimulasi.ts` | Wallet simulasi **khusus fork lokal** (Coinbase Smart Wallet sungguhan di fork, `executeBatch`) |
| `src/komponen/` | Layar: kepala, papan cuaca, tabel saham, lanjutan (update), tentang dan kaki |
| `src/abi/` | ABI: `IndeksCuaca.ts` dan `PintuCuaca.ts` dibuat otomatis; `luar.ts` dari sumber resmi Aave V4 |
| `scripts/fork-lokal.sh` | Fork lokal: memasang kontrak, smart wallet uji, dan 10.000 USDC uji |
| `test/` | Uji otomatis |
