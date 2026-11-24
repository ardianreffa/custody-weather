# Lisensi data peta (halaman pembuka)

Garis tepi Amerika Serikat di `src/data/peta-as.ts` dibuat oleh `scripts/buat-peta.mjs` dari dua sumber berikut. Datanya disimpan di dalam situs; peramban pengguna tidak pernah meminta peta dari server luar.

## 1. Natural Earth (datanya)

- Data: "Admin 0 – Countries", skala 1:10m, versi 4.1.0.
- Situs: naturalearthdata.com
- Lisensi: **domain publik**. Syarat pemakaian Natural Earth menyatakan bahwa semua versi datanya berada di domain publik dan boleh dipakai dengan cara apa pun, termasuk diubah, tanpa izin dan tanpa kewajiban menyebut sumber. Sumbernya tetap disebut di sini supaya asal data jelas.
- Yang diubah: hanya Amerika Serikat yang diambil; Alaska, Hawaii, dan wilayah di luar daratan utama dibuang; diproyeksikan (Albers kerucut sama-luas) dan garisnya disederhanakan.

## 2. world-atlas 2.0.2 (pembungkus datanya, paket npm)

Paket ini menyediakan data Natural Earth dalam format TopoJSON. Dipasang sebagai devDependency (hanya dipakai saat membuat file peta, tidak ikut ke situs). Lisensi ISC:

```
Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

## Yang TIDAK dipakai

Tidak ada gambar atau data dari BMKG, dari halaman tema Furrow, dari layanan peta daring, atau dari foto satelit. Bentuk stasiun, garis angin, dan kaca pembesar digambar sendiri oleh kode di `src/komponen/PetaStasiun.tsx` dan `src/lib/peta.ts`.

## Kota kantor pusat

Daftar kota dan sumber resminya (laporan perusahaan ke SEC) ada di `src/data/kantor-pusat.ts`. Koordinat yang dipakai adalah koordinat pusat kota (fakta geografi umum), bukan data dari dokumen perusahaan.
