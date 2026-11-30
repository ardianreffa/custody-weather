# Bot penjaga IndeksCuaca

## PETUNJUK VPS (sesi 7E) — salin baris per baris

Yang perlu kamu tahu: kotak abu-abu = satu perintah; salin, tempel, Enter. Ganti `NAMA@ALAMAT-VPS` dengan yang biasa kamu pakai untuk `ssh`. Tidak ada perintah yang memakai `sudo`, jadi program lain di VPS tidak tersentuh.

### a. Kirim paket ke VPS dan buka

Di **Terminal laptop** (bukan VPS):

```
scp ~/stocksmaxxing/penjaga.tar.gz NAMA@ALAMAT-VPS:~/
ssh NAMA@ALAMAT-VPS
```

Mulai sekarang semua di **VPS**:

```
cd ~ && tar -xzf penjaga.tar.gz
ls ~/penjaga
```

Harus terlihat: `README.md  contoh-pengaturan.txt  isi-rahasia.sh  jalankan.sh  package-lock.json  package.json  penjaga.mjs`.

### b. Periksa Node

```
node --version
```

- Muncul `v18…` atau angka lebih besar (v20, v22, …): **lewati ke langkah c**.
- Angka lebih kecil, atau `command not found`: pasang Node **pribadi** di folder `~/node-penjaga`. Ibarat membawa termos sendiri, bukan mengganti dispenser kantor: Node sistem dan program lain di VPS tidak diubah. Salin satu per satu:

```
cd ~
ARSI=$(uname -m | sed 's/x86_64/x64/;s/aarch64/arm64/')
curl -fsSLO https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt
BERKAS=$(grep "linux-$ARSI.tar.xz$" SHASUMS256.txt | awk '{print $2}') && echo $BERKAS
curl -fsSLO "https://nodejs.org/dist/latest-v22.x/$BERKAS"
grep " $BERKAS\$" SHASUMS256.txt | sha256sum -c -
mkdir -p ~/node-penjaga && tar -xJf "$BERKAS" -C ~/node-penjaga --strip-components=1
export PATH="$HOME/node-penjaga/bin:$PATH"
node --version
```

Baris `sha256sum` harus menulis `OK` (berkas tidak rusak/dipalsukan). Baris terakhir harus `v22…`. Kalau `curl` atau `tar` menolak (`not found`, `xz: Cannot exec`), berhenti dan tanyakan dulu.
`jalankan.sh` dan `isi-rahasia.sh` menemukan `~/node-penjaga` sendiri. Baris `export PATH=…` hanya berlaku sampai kamu keluar dari SSH; kalau login lagi dan perlu `npm`, ketik baris itu lagi.

### c. Pasang paket bot (hanya di folder ini)

```
cd ~/penjaga && npm ci
```

Harus berakhir dengan `added … packages`. Tulisan `npm warn` boleh; `npm ERR!` berarti berhenti dan tanyakan.

### d. Ambil kunci privat wallet bot dari Rabby (di laptop)

1. Buka Rabby, klik alamat di bagian atas untuk membuka daftar alamat (Address Management).
2. Klik alamat **0x508f…DDCD** (wallet bot, bukan wallet lain!).
3. Pilih **Backup Private Key** (cari tulisan "Private Key" kalau labelnya sedikit berbeda), masukkan sandi Rabby, lalu **salin**.
4. Jangan tempel ke mana pun selain terminal VPS di langkah e: bukan ke Claude, chat, Notes, atau berkas.

Soal `0x`: kunci privat = 64 huruf/angka (0–9, a–f). Rabby sering menampilkannya **tanpa** `0x`. Tidak apa-apa: `isi-rahasia.sh` menambahkan `0x` sendiri. (Cara manual: saat diminta, ketik `0x` dulu lalu tempel. Tulisan memang tidak terlihat.)

### e. Simpan kunci di VPS

```
cd ~/penjaga && ./isi-rahasia.sh
```

Tempel kunci (Cmd+V di Terminal Mac), tekan Enter. Baris terakhir harus persis:

`Alamat wallet bot (…): 0x508fd4583337a27b91C85568C8D714108aAFDDCD`

Kalau alamatnya lain: kunci yang ditempel bukan kunci wallet bot. Jalankan perintah yang sama lagi dengan kunci yang benar (yang lama tertimpa). Sesudah selesai, salin teks lain di laptop supaya kunci tidak tertinggal di papan salin.

### f. Pengaturan

```
cp ~/penjaga/contoh-pengaturan.txt ~/.config/penjaga-cuaca/pengaturan.env
grep -E "INDEKS|ALAMAT|SALDO" ~/.config/penjaga-cuaca/pengaturan.env
```

Harus tampil:

```
PENJAGA_INDEKS=0x36DbBf8e5D376A537d69Da99b076ABffb51A9151
PENJAGA_ALAMAT=0x508fd4583337a27b91C85568C8D714108aAFDDCD
PENJAGA_SALDO_MIN_ETH=0.002
```

Semua sudah terisi; tidak perlu diubah. (Kalau ingin mengubah: `nano ~/.config/penjaga-cuaca/pengaturan.env`, simpan Ctrl+O, Enter, keluar Ctrl+X.) `PENJAGA_ALAMAT` adalah pengaman: kalau kunci yang tersimpan bukan milik alamat ini, bot menolak jalan.

### g. Uji kering sekali (tidak mengirim apa pun)

```
cd ~/penjaga && PERIKSA_SAJA=1 ./jalankan.sh
```

Ibarat gladi: petugas memeriksa semuanya dengan data sungguhan dan berkata apa yang **akan** ia lakukan, tetapi tangannya tidak menyentuh tombol. Hasil yang benar di akhir pekan (hasil laptop, 28 Nov 2026):

```
  [v] tidak ada transaksi menunggu …
  [v] saldo 0.0182… ETH >= ambang 0.002 ETH
  [v] jeda 30 menit: belum pernah ada update, boleh
  [X] LEWATI: akhir pekan, kontrak menolak update.
  [v] harga gas dasar 0.005 gwei <= batas 0.05 gwei
  [X] LEWATI: simulasi update() ditolak: BursaTutup(1796002200).
… UJI KERING: TIDAK akan mengirim. Alasan pertama: LEWATI: akhir pekan, kontrak menolak update.
```

(`1796002200` = Senin 30 Nov 2026 01:30 UTC, saat kontrak mulai menerima.) Kalau muncul `GALAT: kunci yang tersimpan milik …`, ulangi langkah e.

### h. Jadwalkan tiap 5 menit, cek, baca log, hentikan

Lihat dulu jadwal yang sudah ada (supaya tidak terhapus): `crontab -l`. Lalu:

```
crontab -e
```

(Kalau ditanya editor, pilih `nano`.) Pergi ke baris paling bawah, tambahkan baris ini, simpan (Ctrl+O, Enter, Ctrl+X). Jangan ubah baris lain.

```
*/5 * * * * $HOME/penjaga/jalankan.sh >> $HOME/penjaga/log/cron.log 2>&1
```

**Cek bahwa cron jalan** (tunggu ±10 menit):

```
crontab -l
tail -n 5 ~/penjaga/log/penjaga.log
```

Harus ada baris baru tiap 5 menit, akhir pekan ini: `LEWATI: akhir pekan, kontrak menolak update.` Kalau tidak ada baris baru: `tail -n 20 ~/penjaga/log/cron.log` (galat dari pembungkus tertulis di sana).

**Membaca log kapan saja:**

```
tail -n 20 ~/penjaga/log/penjaga.log
grep -E "PERINGATAN|GAGAL|GALAT|BERHENTI|MENUNGGU" ~/penjaga/log/penjaga.log | tail -n 20
```

Log tidak pernah memuat kunci; aman disalin ke Claude kalau ada masalah.

**Menghentikan bot kalau ada masalah** (cepat, bisa dilanjutkan):

```
echo "dihentikan pemilik" > ~/penjaga/penjaga.berhenti
```

Cron tetap berjalan, tetapi tiap putaran hanya menulis `BERHENTI: …` tanpa mengirim. Melanjutkan: `rm ~/penjaga/penjaga.berhenti`.
**Mematikan permanen:** `crontab -e`, hapus baris `penjaga`, simpan.

### i. Yang seharusnya terlihat Senin 30 Nov pagi (01:30 UTC = 08:30 WIB)

Bot memakai jam **rantai**, bukan jam VPS. Urutan yang diharapkan di `tail -n 20 ~/penjaga/log/penjaga.log`:

1. Sampai 01:30 UTC: `LEWATI: akhir pekan …`.
2. Putaran pertama sesudah 01:30 UTC (01:30 atau 01:35): **`UPDATE BERHASIL #1: tx 0x…, gas ±3,2 juta, biaya ±0,00002 ETH, saldo sisa ±0,0182 ETH.`** Transaksi pertama selalu dikirim (mode hemat tidak berlaku untuk update pertama). Di fork lokal: gas 3.236.804, biaya 0,0000193 ETH (±$0,03).
3. ±25 menit berikutnya: `LEWATI: belum 30 menit (boleh mulai 02:0x UTC).`
4. Sesudah itu salah satu:
   - `LEWATI (hemat): pasar tutup menurut feed (0 feed baru < 2) …` — normal selama feed harga saham belum bergerak (Sabtu ini 0 dari 10 feed bergerak dalam 4 jam). Bot tidak membayar gas sampai feed bergerak lagi;
   - atau `UPDATE BERHASIL #2 …` kalau feed sudah bergerak, lalu sesuai jadwal cron (±30 atau ±60 menit, lihat "Jadwal").
5. Situs (mode mainnet) berubah dari "Unknown" sesudah update #1.

Kalau jam 08:45 WIB belum ada `UPDATE BERHASIL`, atau ada `GALAT`/`GAGAL`: salin 20 baris terakhir log ke Claude.

Saldo 0,018 ETH cukup untuk ±900 update dengan harga gas hari ini, jauh di atas kebutuhan sampai 12 Desember.

---

**Update pertama (sudah terjadi):** Senin 30 Nov 2026, blok 64.059.150 (01:30:05 UTC), tx `0x0415059eee516135815d91da0d084f5a97bb6244b28c46ee9c4b7e5a6a017cfb`, biaya ±0,0000573 ETH.

Bot kecil yang menekan tombol `update()` di IndeksCuaca secara rutin, hanya saat kontrak mengizinkan. Bot proyek memanggil update() secara rutin, tiap 30 sampai 60 menit tergantung anggaran gas (jadwal cron, lihat "Jadwal" di bawah). Kontrak hanya mengizinkan paling banyak satu update per 30 menit.

Analogi: petugas jaga lewat sesuai jadwal cron. Setiap kali lewat, ia **melihat dulu** (gratis): sudah 30 menit belum? Akhir pekan? Pasar tutup? Gas mahal? Saldo cukup? Baru kalau semuanya beres ia **menekan tombol** (bayar gas). Kalau tombolnya macet 3 kali berturut-turut, ia berhenti dan menunggu kamu.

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

## Jadwal

Bot sendiri yang memutuskan kapan mengirim; cron hanya menentukan seberapa sering bot "lewat". Pemilik memilih salah satu dari dua jadwal ini, tergantung anggaran gas. Jadi jarak antar-update **berubah-ubah antara ±30 dan ±60 menit**; jangan menjanjikan angka pasti.

| Jadwal cron | Jarak update | Kapan dipakai |
|---|---|---|
| `7,12,17,22 * * * *` | ±60 menit. Bot lewat di menit 7; menit 12, 17, dan 22 adalah 3 kesempatan ulang kalau putaran menit 7 terlewat atau gagal | Hemat gas (dipakai sejak 30 Nov 2026 ±03:30 UTC) |
| `*/5 * * * *` | ±30 menit (jeda nyata 30–35 menit) | Lebih rapat, biaya ±2× lipat |

- **Kenapa tidak tepat di :00 dan :30?** Kontrak menolak update yang datang kurang dari 30 menit sesudah update sebelumnya. Kalau cron berjalan tepat di :00 dan :30, sedangkan update sebelumnya masuk beberapa detik sesudah :00, percobaan di :30 ditolak dan jedanya menjadi 60 menit. Dengan `*/5`, jeda nyata 30–35 menit. Pengecekan hanya membaca, jadi gratis.
- **Risiko jarak ±60 menit:** indeks dianggap basi setelah ±2 jam. Kalau jarak antar-update lebih dari ±2 jam (misalnya satu jam terlewat seluruhnya, termasuk 3 kesempatan ulangnya), status menjadi **"Tidak diketahui" (Unknown)** dan **hitungan sirene mulai lagi dari nol**. Dengan ±60 menit, sirene juga baru bisa menyala lebih lambat (±3–4 jam setelah masalah mulai; dengan ±30 menit: ±1,5–2 jam). Dengan ±30 menit ada lebih banyak cadangan sebelum batas 2 jam.
- **Mode hemat:** kalau update terakhir sudah mencatat "pasar tutup" dan feed masih diam, update baru pasti hasilnya sama ("Tidak diketahui"), jadi bot melewatinya tanpa membayar gas. **Catatan koreksi (sesi 9E):** kalimat lama "bot tidak membayar gas di malam hari" KELIRU. Feed harga saham berjalan hampir 24 jam dari Minggu malam sampai Jumat malam waktu New York, jadi pada hari bursa bot tetap mengirim update siang dan malam. Mode hemat terutama berlaku saat feed benar-benar diam (misalnya hari libur bursa). Berapa yang dihemat terlihat dari log (baris `LEWATI (hemat)`).
- Akhir pekan tidak perlu diatur di cron: kontrak menolak, dan bot membacanya dulu tanpa membayar.
- Biaya nyata di mainnet sejauh ini: ±0,000052–0,000057 ETH per update. Dengan ±23 jam feed per hari bursa: kira-kira 23 update per hari (±60 menit) sampai 46 update per hari (±30 menit). Ini angka pengamatan; harga gas berubah-ubah.

## Biaya dan isi wallet bot

Satu update ±$0,02 (pool sepi) sampai ±$0,09 (pool ramai), harga 28 Nov 2026. Tanpa mode hemat: paling banyak ±$4,5 per hari bursa, ±$45 sampai 12 Desember. **Isi wallet bot ±0,03 ETH di jaringan Base.** Ambang berhenti 0,002 ETH; di bawah 0,006 ETH log menulis "saldo menipis".

## Memasang di VPS

Lihat **PETUNJUK VPS** di bagian paling atas.

## RPC, blok 0,2 detik, dan uji kering (sesi 7E)

- RPC bawaan: `https://base-rpc.publicnode.com`, cadangan otomatis `https://mainnet.base.org` (viem `fallback`). Semua `readContract` dalam satu langkah digabung jadi satu panggilan multicall, jadi satu putaran ±10 permintaan, bukan ±35. Bot tidak memakai `eth_getLogs` (yang ditolak mainnet.base.org).
- Blok Base 0,2 detik: viem otomatis menanyakan struk tiap 0,5 detik; bot memakai 2 detik supaya menunggu 3 menit = 90 permintaan, bukan 360. Pemeriksaan jeda dan akhir pekan memakai jam blok, tidak terpengaruh panjang blok.
- Transaksi dikirim hanya lewat RPC pertama, tanpa ulang otomatis (tidak ada kiriman ganda).
- `PERIKSA_SAJA=1`: semua pemeriksaan dijalankan, tiap hasil ditulis `[v]`/`[X]`, satu baris putusan masuk log, **tanpa** transaksi dan tanpa mengubah `penjaga.hitung`/`penjaga.berhenti`. Kunci tidak wajib (cukup `PENJAGA_ALAMAT`).
- Diuji 28 Nov 2026: uji kering terhadap mainnet (PublicNode, dan 3 kali hanya lewat mainnet.base.org) → "akhir pekan"; di fork lokal yang jamnya dimajukan ke Senin 02:00 UTC (akun uji anvil): uji kering → "AKAN mengirim", kirim → `UPDATE BERHASIL #1` (gas 3.236.804), putaran berikutnya → "belum 30 menit"; kunci yang bukan milik `PENJAGA_ALAMAT` ditolak; `isi-rahasia.sh` menerima kunci tanpa `0x` dan menolak bentuk salah.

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
