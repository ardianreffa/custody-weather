# Persiapan Deploy ke Base Mainnet (Sesi 7A — gladi bersih, BUKAN deploy)

Tanggal: 28 November 2026. Cabang `persiapan-mainnet`. Kontrak: `v1-dikunci` (`git diff v1-dikunci -- src/` kosong).
Status: **belum ada apa pun yang dipasang di mainnet.** Cara menandatangani menunggu keputusan pemilik.

## 1. Skrip

`script/pasang-cuaca.sh`. Sebelumnya belum ada skrip pemasangan untuk mainnet.

- Memakai `cast`, bukan `forge script`: mesin `forge` tidak mengenal token B20 (konstruktor IndeksCuaca membaca `decimals()` token B20), lihat `script/uji-fork.sh`.
- Isinya isi mainnet: USDC dan 10 saham dari `script/DaftarSaham.sol`, kontrak dari `src/`.
- Pagar: berhenti kalau `src/` berbeda dari `v1-dikunci`, kalau chainId bukan 8453, kalau ada alamat masukan tanpa kode, kalau alamat hasil tidak sesuai perkiraan, atau kalau pintu tidak menunjuk indeks.
- Saat ini **hanya mode gladi** (RPC wajib localhost). Mode mainnet dibuat setelah pemilik memilih cara menandatangani.
- Keadaan fork dikembalikan otomatis di akhir (`evm_snapshot` / `evm_revert`).

## 2. Hasil gladi bersih (fork lokal, blok 61.620.004)

| Langkah | Gas L2 | Ukuran data |
|---|---|---|
| 1. Pasang IndeksCuaca | 3.464.713 | 13.622 byte |
| 2. Pasang PintuCuaca | 448.548 | 2.178 byte |
| 3. `update()` pertama (tidak wajib, boleh siapa saja) | 9.556.487 | — |
| 4. `update()` rutin 30 menit kemudian (pool sepi di fork) | 2.293.219 | — |

Sidik data pasang (keccak): IndeksCuaca `0x7e2c5dbd…1e4d68e9`, PintuCuaca `0x1fac7100…a261956a` (PintuCuaca bergantung pada alamat indeks, jadi sidiknya berubah di mainnet).

## 3. Biaya (dibaca dari Base mainnet 28 Nov 2026, blok ±63.283.236)

Harga gas 0,006 gwei (base fee 0,005 + tip 0,001). ETH $1.656,54 (Chainlink ETH/USD `0x9dA0…fCc8`, feed yang dipakai situs). Biaya data L1 dibaca dari `GasPriceOracle.getL1Fee` (`0x4200…000F`). Kolom 5× melipatgandakan semuanya.

| Langkah | Normal | 5× |
|---|---|---|
| IndeksCuaca | 0,0000208 ETH ≈ $0,035 | ≈ $0,17 |
| PintuCuaca | 0,0000027 ETH ≈ $0,005 | ≈ $0,02 |
| `update()` pertama | 0,0000573 ETH ≈ $0,095 | ≈ $0,47 |
| **Total** | **0,0000809 ETH ≈ $0,13** | **0,000404 ETH ≈ $0,67** |

### Penjaga `update()` (anggaran memakai pool ramai, ±9,5 juta gas; pool sepi ±2,3 juta gas)

"Hari bursa" = Senin–Jumat (kontrak menolak update Sabtu 00:00 – Senin 01:30 UTC). Sampai 12 Desember (Sabtu) = 10 hari bursa, 30 Nov – 11 Des.

| | Satu update | Per hari bursa, 30 menit (48×) | Per hari, 60 menit (24×) | Sampai 12 Des, 30 menit | Sampai 12 Des, 60 menit |
|---|---|---|---|---|---|
| Normal, ramai | $0,094 | $4,53 | $2,27 | $45 | $23 |
| Normal, sepi | $0,023 | $1,10 | $0,55 | $11 | $5,5 |
| 5×, ramai | $0,47 | $22,66 | $11,33 | $227 | $113 |

**Akibat update tiap 60 menit:** sirene butuh 4 update "Bahaya" berturut-turut, jadi menyala ±3–4 jam setelah masalah mulai (bukan ±1,5–2 jam), dan padam juga ±4 jam setelah normal. Indeks dianggap basi setelah 2 jam: dengan jeda 60 menit, **satu update yang terlewat** langsung membuat status "Tidak diketahui".

## 4. Daftar periksa

### 4a. Masukan saat deploy (semua dicek berisi kode di mainnet, 28 Nov 2026)

| Masukan | Alamat | Sumber resmi | Cek mainnet |
|---|---|---|---|
| USDC | `0x8335…2913` | docs.base.org | kode ada, simbol USDC, 6 desimal |
| 10 token saham (B20) | `script/DaftarSaham.sol` | docs.base.org, "list-tokenized-stocks" | kode ada (penanda B20, 1 byte), simbol cocok |
| 10 feed harga | `script/DaftarSaham.sol` | tabel Chainlink di halaman yang sama | kode ada, `description()` = "Coinbase <SAHAM>", diperbarui 10–15 jam lalu (Sabtu) |
| 10 pool | `script/DaftarSaham.sol` | Aerodrome CLFactory `getPool` (`0xf8f2…61Ef`) | kode ada, token0/token1 = saham + USDC |
| Mag-7 Spoke, Equities Hub (hanya web, bukan masukan kontrak) | `web/src/konfigurasi.ts` | aave-address-book `AaveV4Base.sol` | kode ada; reserve 7 = USDC di hub yang sama |
| Feed ETH/USD (hanya web) | `0x9dA0…fCc8` | aave-address-book `AaveV3Base.sol` | kode ada, "ETH / USD" |

Kontrak juga memeriksa sendiri di konstruktor: pasangan pool, desimal, tidak ada dobel.

### 4b. Urutan deploy

1. IndeksCuaca(USDC, 10 saham) — tidak butuh kontrak kita yang lain.
2. PintuCuaca(alamat IndeksCuaca) — konstruktor menolak kalau alamat itu tidak berisi indeks.
3. (Pilihan) `update()` pertama — hanya bisa Senin 01:30 UTC sampai Jumat 23:59 UTC.

### 4c. Pemilik / admin

Tidak ada, di kedua kontrak. Alamat pemasang tidak mendapat hak apa pun sesudah deploy. Tidak ada upgrade, jeda, atau ubah angka. Akibatnya: kesalahan masukan tidak bisa diperbaiki, hanya dengan memasang ulang (`rencana-pindah.md`).

### 4d. Sesudah deploy

1. Cek di mainnet: `INDEKS()` di pintu = alamat indeks; `ringkasan()` terbaca.
2. Verifikasi kode di Basescan (perlu keputusan: lihat Bagian 5).
3. Isi `web/src/konfigurasi.ts` bagian `base-mainnet`: `indeks`, `pintu`, `blokAwalLog` = nomor blok transaksi pasang IndeksCuaca; lalu `JARINGAN_AKTIF = 'base-mainnet'`.
4. Pastikan batas `eth_getLogs` dan `eth_simulateV1` di RPC publik (`web/TODO-akhir.md` bagian 2 dan 3b).
5. Mulai penjaga `update()`.

### 4e. Tanda tangan di wallet

| # | Untuk apa | Wajib? |
|---|---|---|
| 1 | Pasang IndeksCuaca | wajib |
| 2 | Pasang PintuCuaca | wajib |
| 3 | `update()` pertama | tidak (bisa dari situs atau penjaga) |

Wallet harus akun biasa (ekstensi peramban seperti Rabby atau MetaMask), **bukan** smart wallet (Base Account): smart wallet tidak bisa mengirim transaksi pasang kontrak secara langsung. Saldo yang disarankan: ±0,001 ETH di Base (biaya normal ±0,0001 ETH).

## 5. Keputusan yang menunggu pemilik

1. Cara menandatangani (pilihan A/B/C di laporan sesi 7A).
2. Verifikasi Basescan: kunci API Basescan (bukan kunci wallet) atau unggah manual lewat halaman Basescan, atau Sourcify (tanpa kunci; tampil di Basescan belum dipastikan).
3. Penjaga `update()`: 30 atau 60 menit, dan dari mana dijalankan. Bot otomatis butuh kunci wallet yang tersimpan di suatu tempat; itu bertentangan dengan aturan "kunci tidak disimpan di berkas" dan perlu dibahas terpisah (misalnya wallet penjaga khusus berisi sedikit ETH).
4. Hari deploy: kapan saja; `update()` pertama hanya di hari bursa.
