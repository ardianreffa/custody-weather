# Bot penjaga IndeksCuaca

Bot kecil yang menekan tombol `update()` di IndeksCuaca kira-kira tiap 30 menit, hanya saat kontrak mengizinkan.

Analogi: petugas jaga lewat tiap 5 menit. Setiap kali lewat, ia **melihat dulu** (gratis): sudah 30 menit belum? Akhir pekan? Pasar tutup? Gas mahal? Saldo cukup? Baru kalau semuanya beres ia **menekan tombol** (bayar gas). Kalau tombolnya macet 3 kali berturut-turut, ia berhenti dan menunggu kamu.

## Cara kerja satu putaran (`penjaga.mjs`)

| Urutan | Pemeriksaan | Kalau gagal |
|---|---|---|
| 0 | Ada berkas `penjaga.berhenti`? | Tidak melakukan apa-apa (menunggu kamu) |
| 1 | Jaringan = Base (chainId 8453) | Galat, tidak mengirim |
| 2 | Transaksi bot sebelumnya masih menunggu? | Lewati |
| 3 | Saldo ETH bot ≥ ambang (bawaan 0,002 ETH) | **PERINGATAN SALDO**, tidak mengirim. Lanjut sendiri sesudah diisi |
| 4 | Sudah 30 menit sejak update terakhir? Bukan akhir pekan (Sabtu 00:00 – Senin 01:30 UTC)? | Lewati |
| 5 | (Hemat) Pasar buka menurut feed? | Lewati, karena status tetap "Tidak diketahui" |
| 6 | Harga gas dasar ≤ batas (bawaan 0,05 gwei, ±10× hari ini) | Lewati |
| 7 | Sudah 30 menit sejak transaksi gagal terakhir? | Lewati |
| 8 | Simulasi `update()` lolos dan perkiraan gas ≤ 15 juta | Lewati, tanpa membayar gas |
| 9 | Kirim, batas gas = perkiraan + 25%, **tanpa builder code** | Gagal: dicatat, tidak diulang 30 menit. 3 kali gagal berturut-turut: berkas `penjaga.berhenti` dibuat |

Semua kejadian dicatat satu baris per putaran di `log/penjaga.log` (waktu UTC). Kunci tidak pernah ditulis ke log.

## Jadwal yang disarankan

**Cron tiap 5 menit, setiap hari; bot sendiri yang memutuskan kapan mengirim. Mode hemat menyala.**

- **Kenapa tiap 5 menit, bukan tepat tiap 30 menit?** Kontrak menolak update yang datang kurang dari 30 menit sesudah update sebelumnya. Kalau cron berjalan tepat di :00 dan :30, sedangkan update sebelumnya masuk beberapa detik sesudah :00, maka percobaan di :30 ditolak dan jedanya menjadi 60 menit. Dengan cek tiap 5 menit, jeda nyata 30–35 menit. Pengecekan itu hanya membaca, jadi gratis.
- **Kenapa tidak tiap 60 menit?** Indeks dianggap basi setelah 2 jam. Dengan jeda 30 menit, ada 3 kesempatan cadangan sebelum status menjadi "Tidak diketahui". Dengan 60 menit, satu kali terlewat langsung "Tidak diketahui", dan sirene baru menyala ±3–4 jam setelah masalah mulai (dengan 30 menit: ±1,5–2 jam).
- **Kenapa mode hemat aman?** Kalau update terakhir sudah mencatat "pasar tutup" dan feed masih diam, update baru pasti hasilnya sama: status "Tidak diketahui". Hitungan sirene juga tidak berubah, karena kontrak sendiri mengosongkannya sesudah jeda lebih dari 2 jam. Jadi bot tidak membayar gas di malam hari dan hari libur, dan langsung kembali tiap 30 menit begitu feed bergerak lagi. Berapa banyak yang dihemat belum diukur di mainnet; nanti terlihat dari log (baris `LEWATI (hemat)`).
- Akhir pekan tidak perlu diatur di cron: kontrak menolak, dan bot membacanya dulu tanpa membayar.

## Biaya dan isi wallet bot

Satu update ±$0,02 (pool sepi) sampai ±$0,09 (pool ramai), harga 28 Nov 2026. Tanpa mode hemat: paling banyak ±$4,5 per hari bursa, ±$45 sampai 12 Desember. **Isi wallet bot ±0,03 ETH di jaringan Base.** Ambang berhenti 0,002 ETH; di bawah 0,006 ETH log menulis "saldo menipis".

## Memasang di VPS Ubuntu (langkah demi langkah)

Semua perintah diketik di VPS (lewat SSH), sebagai pengguna biasa (bukan `root`).

1. **Pasang Node.js** (sekali saja). Ubuntu 24.04:
   `sudo apt update && sudo apt install -y nodejs npm git`
   Periksa: `node --version` harus v18 atau lebih baru. Kalau lebih lama (misalnya Ubuntu 22.04), berhenti dan tanyakan dulu.
2. **Ambil kode.** Salin folder `penjaga/` dari repo ke VPS, misalnya ke `~/penjaga` (lewat `git clone` setelah repo di-push, atau `scp -r penjaga NAMA@ALAMAT-VPS:~/` dari laptop).
3. **Pasang paket** (hanya di folder itu, tidak global):
   `cd ~/penjaga && npm ci`
4. **Isi kunci wallet bot**, jangan pakai wallet deploy atau wallet pribadi:
   `./isi-rahasia.sh`
   Tempel kunci privat wallet bot lalu tekan Enter. Tulisan tidak terlihat; itu memang disengaja. Layar lalu menampilkan **alamat** wallet bot. Kunci tersimpan di `~/.config/penjaga-cuaca/rahasia.env` (hanya akunmu yang bisa membaca).
5. **Isi pengaturan:**
   `cp contoh-pengaturan.txt ~/.config/penjaga-cuaca/pengaturan.env`
   `nano ~/.config/penjaga-cuaca/pengaturan.env`
   Ganti `PENJAGA_INDEKS=` dengan alamat IndeksCuaca (dari `catatan-deploy-mainnet.txt`). Simpan: Ctrl+O, Enter, lalu Ctrl+X.
6. **Kirim ±0,03 ETH di jaringan Base** ke alamat wallet bot dari langkah 4.
7. **Coba satu putaran:** `./jalankan.sh`
   Harus muncul satu baris, misalnya `UPDATE BERHASIL #1 …`, atau `LEWATI: …` beserta alasannya.
8. **Jadwalkan tiap 5 menit:** `crontab -e` (pilih `nano` kalau ditanya), lalu tambahkan baris ini di paling bawah:
   `*/5 * * * * $HOME/penjaga/jalankan.sh >/dev/null 2>&1`
   Simpan dan keluar.
9. **Memantau:** `tail -n 20 ~/penjaga/log/penjaga.log`
   Cari kata `PERINGATAN`, `GAGAL`, atau `BERHENTI`.

### Kalau bot berhenti total

Ada 3 transaksi gagal berturut-turut. Baca lognya (`tail -n 50 ~/penjaga/log/penjaga.log`), cari tahu sebabnya, lalu lanjutkan dengan menghapus penanda: `rm ~/penjaga/penjaga.berhenti ~/penjaga/penjaga.hitung`.

### Mematikan bot

`crontab -e`, lalu hapus baris `penjaga`. Sisa ETH bisa ditarik lewat wallet tempat kamu membuat wallet bot.

## Keamanan

- Wallet bot **khusus**, isinya sedikit. Kalau VPS dibobol, yang hilang paling banyak isi wallet bot. Bot tidak punya hak istimewa apa pun di kontrak, karena `update()` boleh dipanggil siapa saja.
- Kunci tidak pernah lewat baris perintah: `isi-rahasia.sh` membaca dengan `read -s`, dan bot membacanya dari variabel lingkungan.
- `jalankan.sh` menolak berjalan kalau izin berkas rahasia bukan 600.

## Uji di fork (komputer pemilik, sesi 7B)

Diuji di fork lokal dengan akun uji anvil: lewati sebelum 30 menit; update berhasil sesudah 30 menit; lewati karena gas mahal; gagal (batas gas dipaksa kecil), menunggu 30 menit, lalu berhenti total sesudah 3 kali gagal; mode hemat melewati saat feed diam dan mengirim kalau hemat dimatikan; lewati di hari Sabtu; berhenti mengirim saat saldo di bawah ambang. Sakelar `PENJAGA_UJI_PAKSA_GAS` hanya bekerja kalau RPC-nya localhost.
