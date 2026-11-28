# Cara membawa commit baru ke salinan publik

Analogi: proyek asli (`~/stocksmaxxing`) adalah **buku harian asli**. Salinan publik
(`~/custody-weather-publik`) adalah **fotokopi rapi** untuk dipajang di GitHub, dengan
email pribadi dihapus. Buku asli tidak pernah diubah riwayatnya. Halaman baru di buku asli
difotokopi satu per satu ke salinan (cherry-pick). Penanda buku `publik-terakhir` (tag lokal
di proyek asli) menunjukkan halaman terakhir yang sudah difotokopi.

Sejak sesi 9B, proyek asli sudah memakai email noreply GitHub (`git config` lokal), jadi
commit baru tidak membawa email Gmail lagi.

## Langkah (ketik di Terminal)

```sh
# 0. Pastikan di proyek asli semua sudah di-commit dan uji lulus.

# 1. Masuk ke salinan, ambil commit terbaru dari proyek asli (hanya membaca proyek asli).
cd ~/custody-weather-publik
git fetch ~/stocksmaxxing persiapan-mainnet
#    (sesudah ini, FETCH_HEAD = ujung cabang persiapan-mainnet di asli)

# 2. Lihat dulu commit apa saja yang belum disalin.
git log --oneline $(git -C ~/stocksmaxxing rev-parse publik-terakhir)..FETCH_HEAD

# 3. Salin commit-commit itu ke cabang main salinan.
git cherry-pick $(git -C ~/stocksmaxxing rev-parse publik-terakhir)..FETCH_HEAD

# 4. Periksa: isi (tree) harus sama persis dengan asli. Dua baris ini harus sama.
git rev-parse 'HEAD^{tree}'
git -C ~/stocksmaxxing rev-parse 'persiapan-mainnet^{tree}'

# 5. Periksa: penulis harus hanya alamat noreply.
git log --format='%an <%ae> | %cn <%ce>' | sort | uniq -c

# 6. Pindahkan penanda publik-terakhir di proyek asli ke commit terbaru.
git -C ~/stocksmaxxing tag -f publik-terakhir persiapan-mainnet

# 7. Unggah (hanya jika langkah 4 dan 5 benar).
git push origin main
```

## Catatan

- Jika langkah 2 kosong, tidak ada yang perlu disalin.
- Tanggal **penulis** ikut terbawa oleh cherry-pick. Tanggal **committer** di salinan akan
  menjadi waktu saat cherry-pick dijalankan (berbeda dengan sesi 9B, ketika kedua tanggal sama).
- Kode commit di salinan berbeda dengan asli. Jika perlu, tambahkan pasangan baru ke
  `catatan-commit-publik.txt`.
- Jika cherry-pick berhenti karena bentrok (jarang terjadi karena salinan tidak pernah diubah
  sendiri): jalankan `git cherry-pick --abort`, lalu minta bantuan sebelum mencoba lagi.
- Jangan pernah mengubah berkas langsung di salinan. Semua perubahan dibuat di proyek asli,
  lalu disalin dengan langkah di atas.
- Tag `v1-dikunci` di salinan sudah dibuat ulang (penanda dengan email noreply, tanggal dan
  pesan sama) dan tidak perlu disentuh lagi.
