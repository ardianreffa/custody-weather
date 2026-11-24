# Cek Teknis — Indeks "Cuaca" Risiko Kustodian + Pintu Setoran Aave V4 (Base)

Tanggal pengecekan: 24 November 2026, sekitar 06:50–07:00 UTC (sekitar blok Base 61.561.000–61.564.600).
Cara kerja: **hanya membaca data**. Tidak ada transaksi, tidak ada private key, tidak ada uang yang dipakai.
Alat: Foundry `cast`/`anvil` versi 1.10.0, RPC publik `https://mainnet.base.org`.

## Ringkasan

| No | Hal yang dicek | Status |
|----|----------------|--------|
| 1 | Aave V4: Giver, Taker, Mag-7 Spoke, dan setoran USDC | ✅ bisa |
| 2 | Harga Chainlink NVDAc, AAPLc, MSTRc | ✅ bisa |
| 3 | Registry Coinbase (multiplier + status jeda) | ⚠️ bisa dengan catatan |
| 4 | Pool Aerodrome NVDAc/USDC + TWAP | ⚠️ bisa dengan catatan |
| 5 | Cetak/penukaran NVDAc 24 jam | ⚠️ bisa dengan catatan |
| 6 | Fork mainnet dengan anvil | ✅ bisa |

---

## 1. Aave V4 di Base — ✅ bisa

**Penjelasan sederhana**
- Ketiga alamat (Giver, Taker, Mag-7 Spoke) benar-benar kontrak yang punya kode di Base dan sama persis dengan file resmi `AaveV4Base.sol`.
- Spoke Mag-7 menyatakan **Giver aktif = true** dan **Taker aktif = true** (`isPositionManagerActive`).
- Sebaliknya, Giver dan Taker juga mencatat Spoke Mag-7 sebagai **terdaftar = true** (`isSpokeRegistered`).
- Spoke punya 9 reserve. **USDC ada di reserve nomor 7**, dengan status tidak dijeda (paused = false), tidak dibekukan (frozen = false), dan bisa dipinjam (borrowable = true). Artinya USDC **bisa disetor**.
- Di Equities Hub, batas setoran USDC dari spoke ini adalah 32.000.000 USDC (`addCap`). Saat ini sudah terisi sekitar 9.697.730 USDC, jadi masih ada ruang sekitar 22 juta USDC. Status spoke di hub aktif dan tidak dihentikan (halted = false).

**Alamat dan sumber**
| Nama | Alamat |
|---|---|
| Giver Position Manager | `0x9E81c2fDE4E34CAB3AB1667ca3c932dBAED95F08` |
| Taker Position Manager | `0x8481204E528735aF2F3391AD98f36E757A56D695` |
| Mag-7 Spoke | `0x17905Db0e4A3514467539956c084180616AE7B8D` |
| Equities Hub | `0xa4d5947Eb727A052bae69C593FfC84247EC9864E` |
| USDC (Base) | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |

- Alamat: `github.com/aave-dao/aave-address-book` → `src/AaveV4Base.sol`
- Nama fungsi: repo resmi `github.com/aave/aave-v4` pada commit `4885a7a` (submodule yang dipakai address-book), yaitu file `ISpoke.sol`, `IHub.sol`, `IGiverPositionManager.sol`, dan `IPositionManagerBase.sol`.
- Fungsi setor: `supplyOnBehalfOf(address spoke, uint256 reserveId, uint256 amount, address onBehalfOf)`. Pakai reserveId **7** untuk USDC.

**Catatan penting untuk desain "pintu"**
Menurut komentar resmi di `IGiverPositionManager.sol`, Giver hanya bisa menyetor atas nama pengguna kalau **pengguna sudah menyetujui Giver** sebagai position manager di spoke (`setUserPositionManager`). Langkah berikutnya: cek di kode Giver dari mana USDC ditarik, apakah dari `msg.sender` atau dari pengguna. Ini menentukan apakah kontrak pintu akan sempat "memegang" dana walau hanya sesaat.

---

## 2. Feed harga Chainlink — ✅ bisa

**Penjelasan sederhana**
Ketiga feed bisa dibaca dengan `latestRoundData()`. Semuanya memakai 8 desimal.

| Saham | Deskripsi feed | Harga | Terakhir diperbarui (UTC) |
|---|---|---|---|
| NVDAc | "Coinbase NVDA" | ≈ **$163,74** (sebelumnya $162,90) | 24 Nov 2026 06:51 |
| AAPLc | "Coinbase AAPL" | ≈ **$350,49** | 23 Nov 2026 19:31 (±11 jam sebelumnya) |
| MSTRc | "Coinbase MSTR" | ≈ **$82,67** | 24 Nov 2026 06:03 |

Hal penting dari dokumentasi Base:
- Feed berjalan 24/5. Di malam hari, akhir pekan, dan hari libur, feed berhenti dan menahan harga terakhir. Saat ada aksi korporasi (misalnya stock split), feed dibekukan.
- Selama jam pasar, feed diperbarui kalau harga bergerak 0,5% atau paling lambat setiap 24 jam.
- Harga feed sudah dalam bentuk "Total Return", yaitu harga saham × multiplier.
- **Selalu cek `updatedAt`** dan tolak harga yang terlalu lama. Contohnya AAPL tadi sudah 11 jam.

**Alamat dan sumber**
| Saham | Alamat token | Alamat feed Chainlink |
|---|---|---|
| NVDAc | `0xb20000000000000000000078ee7ce2fE4908108C` | `0x04689a41629776563E6822F76f2e57D148d28513` |
| AAPLc | `0xb200000000000000000000C2e324d24d7eEcd1fb` | `0x787f13dEa48Db0897CbCDD985de77809D837F988` |
| MSTRc | `0xb2000000000000000000004884b426556b92883d` | `0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a` |

- Sumber: `docs.base.org/build-on-base/integrate-defi/list-tokenized-stocks`, bagian "Chainlink data feeds on Base". Tabel ini ada di versi HTML halaman, bukan di versi `.md`.
- Feed NVDAc dan AAPLc juga **sama persis** dengan feed yang dipakai Aave di `AaveV4Base.sol`. MSTRc tidak ada di Aave (bukan bagian Mag-7).
- Halaman alamat Chainlink (`docs.chain.link/.../addresses?network=base`) mengembalikan error 404 saat dicek, jadi sumber yang dipakai adalah dokumentasi Base.

---

## 3. Registry resmi Coinbase (multiplier + jeda) — ⚠️ bisa dengan catatan

**Penjelasan sederhana**
- Dokumentasi Base menyebut alamat registry, tetapi **tidak menyebut nama fungsinya**.
- Kode registry ini **terverifikasi persis (exact match) di Sourcify**, dengan nama kontrak `OracleRegistry`. Dari situ nama fungsinya diketahui: `getOracleParams(address token) returns (uint256 multiplier, bool paused)`.
- Hasil pembacaan:

| Token | Multiplier (dari registry) | Dijeda? |
|---|---|---|
| NVDAc | 1,000537939576369481 | tidak (false) |
| AAPLc | 1,000500389301980219 | tidak (false) |
| MSTRc | 1,000000000000000000 | tidak (false) |

- Pembanding langsung di token NVDAc, memakai fungsi resmi dari dokumentasi B20:
  - `multiplier()` = `uiMultiplier()` = 1,000537939576369481, sama dengan registry.
  - `newUIMultiplier()` sama dengan nilai sekarang, dan `effectiveAt()` = 0, artinya tidak ada perubahan yang dijadwalkan.
  - `pausedFeatures()` = kosong, dan `isPaused(TRANSFER/MINT/BURN/SEIZE)` = semua false.

**Alamat dan sumber**
- Registry: `0x3f3E8cf41cdd3b1D118c16471aB0113DfDDd5CaD`. Sumber: `docs.base.org/build-on-base/integrate-defi/list-tokenized-stocks`, bagian Contract Addresses ("The Onchain Registry that the price feeds read is at …").
- Nama fungsi registry: Sourcify (`sourcify.dev`, chain 8453). **Catatan:** Sourcify bukan salah satu sumber dokumentasi yang kamu sebutkan, tetapi isinya adalah kode asli kontrak yang terverifikasi, bukan tebakan.
- Fungsi di token: repo resmi `github.com/base/base-std`, file `src/interfaces/IB20.sol`, `IB20Asset.sol`, dan `IERC8056.sol` (ditautkan dari `docs.base.org/specifications/b20/reference/interfaces`).

**Catatan dan jalan keluar**
- Ada dua jenis "jeda" yang berbeda:
  1. Jeda di **registry oracle**: feed harga berhenti, misalnya saat aksi korporasi.
  2. Jeda di **token**: transfer, cetak, atau tukar diblokir.

  Untuk indeks risiko, sebaiknya baca **keduanya**.
- Karena fungsi registry tidak tertulis di dokumentasi, ada risiko fungsinya berubah tanpa pengumuman. Jalan keluarnya: pakai fungsi resmi di token (`multiplier()`, `pausedFeatures()`) sebagai sumber utama, dan `getOracleParams` sebagai pelengkap.

---

## 4. Pool Aerodrome NVDAc/USDC + TWAP — ⚠️ bisa dengan catatan

**Penjelasan sederhana**
Alamat pool ditemukan dengan bertanya langsung ke kontrak "factory" resmi Aerodrome (`getPool`). Ada empat pool:

| Pool | Jenis | Isi kira-kira | Keterangan |
|---|---|---|---|
| `0x853F5f1B92b16714Fe6CDA67CAad0856B83C7ab9` | Slipstream (CL), tickSpacing 10 | ≈ 1.778 NVDAc + ≈ 19.089 USDC | **pool utama**, riwayat harga 8.000 titik |
| `0x2e39A9018330c8784956998185D23D9dB503d1F7` | Pool biasa (volatile) | hampir kosong | tidak layak dipakai |
| `0x6ad159BB312153Ec89AB0D7b13775A2766F0EAB7` | CL, tickSpacing 1 | hampir kosong | tidak layak dipakai |
| `0x204B5342c46A7E1BE3988E60aCB2b7aaCa2e40AB` | CL, tickSpacing 200 | hampir kosong | tidak layak dipakai |

**TWAP bisa dibaca oleh kontrak lain.** Caranya dengan `observe([1800, 0])` di pool utama:

| Sumber | Harga NVDAc |
|---|---|
| TWAP Aerodrome 30 menit | **$163,20** |
| TWAP Aerodrome 60 menit | $163,31 |
| Harga sesaat (spot) Aerodrome | $164,19 |
| Chainlink (06:51 UTC) | **$163,74** |

Selisih TWAP 30 menit dengan Chainlink hanya sekitar **-0,3%**, jadi keduanya sangat dekat.

**Alamat dan sumber**
- Factory pool biasa: `0x420DD381b31aEf6683db6B902084cB0FFECe40Da`. Sumber: README `github.com/aerodrome-finance/contracts`.
- Factory Slipstream (CL): `0xf8f2eB4940CFE7d13603DDDD87f123820Fc061Ef` ("Gauges V3 Deployment"). Dua factory lama juga dicek: `0xaDe65c38CD4849aDBA595a4323a8C7DdfE89716a` dan `0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A`. Keduanya tidak punya pool NVDAc/USDC. Sumber: README `github.com/aerodrome-finance/slipstream`.
- Nama fungsi: `CLFactory.sol`, `CLPool.sol`, `ICLPoolDerivedState.sol` (fungsi `observe`), dan `Pool.sol` (fungsi `quote`, `periodSize = 1800`) di repo resmi yang sama.

**Catatan dan jalan keluar**
- Situs dokumentasi Aerodrome (`aerodrome.finance/docs`) tidak bisa dibaca karena isinya dimuat lewat JavaScript, dan `docs.aerodrome.finance` tidak bisa dihubungi. Karena itu sumbernya adalah **repo GitHub resmi Aerodrome**, bukan situs dokumentasi. Alamat pool **tidak tercantum di dokumentasi mana pun**; alamat itu didapat dari factory resmi di on-chain.
- **Likuiditas kecil** (sekitar $19 ribu USDC di pool utama), jadi TWAP bisa digeser oleh pemodal besar. Jalan keluarnya: pakai TWAP hanya sebagai **sinyal pembanding** (misalnya "selisih dengan Chainlink > X%"), bukan sebagai harga utama. Pakai juga jendela waktu yang lebih panjang, misalnya 30–60 menit.
- Pool CL tidak punya periode tetap. Riwayat harga hanya ditulis saat ada transaksi, jadi kalau sepi, TWAP tetap valid tetapi mencerminkan harga terakhir.

---

## 5. Cetak dan penukaran NVDAc dalam 24 jam — ⚠️ bisa dengan catatan

**Penjelasan sederhana**
- Sesuai standar resmi B20, event `Transfer(from, to, amount)` muncul juga saat **cetak** (`from = alamat nol`) dan saat **tukar/burn** (`to = alamat nol`). Jadi secara prinsip, cetak dan penukaran bisa dilacak.
- **Masalahnya:** RPC publik `mainnet.base.org` **menolak `eth_getLogs`** dengan pesan `request limit reached` (kode -32011), bahkan untuk rentang 10 blok saja. Jadi lewat RPC publik, daftar event cetak/tukar **tidak bisa** diambil.
- **Cara lain yang berhasil:** membaca `totalSupply()` pada blok 24 jam yang lalu.
  - **KOREKSI (24 Nov 2026):** versi awal laporan ini mengasumsikan blok Base berjarak ±2 detik (43.200 blok per 24 jam). Itu **salah**. Blok Base berjarak **200 milidetik**, jadi 24 jam = **432.000 blok** (sudah dicek dari cap waktu blok: 432.000 blok = tepat 24,0 jam). Angka lama "−83,95 NVDAc (−0,127%)" sebenarnya selisih **±2,4 jam**, bukan 24 jam.
  - Hitungan yang benar (blok 61.592.547, 24 Nov 2026 ±08:28 UTC):
    - 24 jam lalu: 65.815,70 NVDAc
    - sekarang: 65.802,70 NVDAc
    - **selisih bersih 24 jam: −12,99 NVDAc (−0,020%)**, artinya sedikit lebih banyak penukaran daripada pencetakan.
  - RPC publik ternyata masih bisa membaca keadaan 432.000 blok ke belakang.
- Keterbatasan cara ini: kita hanya tahu **selisih bersihnya**, bukan berapa yang dicetak dan berapa yang ditukar secara terpisah. Kontrak di on-chain juga tidak bisa membaca totalSupply masa lalu sendiri.

**Alamat dan sumber**
- Token NVDAc: `0xb20000000000000000000078ee7ce2fE4908108C`
- Definisi event: `github.com/base/base-std`, file `src/interfaces/IB20.sol` (komentar: "mint (`from = address(0)`), and burn (`to = address(0)`)").

**Jalan keluar**
1. Paling sederhana dan gratis: indeks dihitung **di luar rantai** (off-chain) dengan membaca `totalSupply()` secara berkala, misalnya per jam, lalu hasilnya dikirim ke kontrak. Bisa juga kontrak menyimpan "foto" totalSupply sendiri setiap kali ada yang memperbarui indeks.
2. Kalau butuh data cetak/tukar terpisah: pakai penyedia RPC lain yang mengizinkan `eth_getLogs`. Biasanya ini **butuh API key**, walau ada paket gratisnya. ⚠️ **Perlu izinmu dulu** sebelum aku memakainya.
3. API publik Coinbase (`api.coinbase.com/v1/tokenized-stocks`, menurut dokumentasi Base tanpa API key) punya kolom `total_supply`. Namun saat dicoba dari komputer ini, permintaannya **tidak tersambung (timeout)**. Bisa dicoba lagi nanti.

---

## 6. Salinan mainnet (fork) dengan anvil — ✅ bisa

**Penjelasan sederhana**
- `anvil --fork-url https://mainnet.base.org` berjalan normal (chain-id 8453, blok 61.564.613). Fork ini hanya ada di komputer lokal dan tidak mengirim apa pun ke jaringan sungguhan.
- Pembacaan dari nomor 1 diulang di dalam fork, dan hasilnya **sama**:
  - Giver aktif = true, Taker aktif = true
  - USDC reserve 7: tidak dijeda, tidak dibekukan, bisa dipinjam
- Token B20 (NVDAc) **juga bisa dibaca di fork** (`totalSupply`, `multiplier`), walaupun token B20 adalah "precompile" khusus Base.

**Catatan**
- RPC publik punya batas permintaan. Kalau tes besar di fork terkena error 429, jalan keluarnya adalah mengurangi jumlah tes yang berjalan bersamaan, menyimpan cache fork, atau (dengan izinmu) memakai RPC lain.
- Yang **belum dicek**: apakah fork bisa mensimulasikan **transfer** token B20 dengan benar. Tes ini perlu dilakukan nanti sebelum mengandalkannya, terutama kalau pintu akan memindahkan saham tokenisasi. Untuk pintu setoran USDC hal ini tidak menjadi masalah, karena USDC adalah kontrak biasa.

---

## Keputusan (24 Nov 2026)
- Nomor 5: pakai **selisih total pasokan** (`totalSupply()` sekarang dibanding 24 jam lalu). Tidak memakai RPC dengan API key.
- Nomor 3: sumber utama adalah **fungsi resmi di token B20** (`uiMultiplier()`, `isPaused()`, `pausedFeatures()`). Registry `getOracleParams` (dari Sourcify) hanya cadangan.

---

# Bagian Baru — Cek Lanjutan (24 Nov 2026, ±07:20 UTC, blok ±61.571.000)

## 7. Cek ulang sisa ruang setoran USDC di Mag-7 Spoke — ✅ angka yang benar: ±22,3 juta USDC

**Penjelasan sederhana**
- Batas setoran USDC dari Mag-7 Spoke: **32.000.000 USDC**.
- Yang **sudah disetor**: **9.697.771 USDC**.
- **Sisa ruang: 32.000.000 − 9.697.771 ≈ 22.302.229 USDC.**
- Di tengah proses sebelumnya aku menulis "ruang setoran ~9,7 juta". Itu **salah tulis**: 9,7 juta adalah jumlah yang **sudah terisi**, bukan sisa ruang. Angka yang benar adalah ±22,3 juta, seperti di ringkasan akhir.

**Bukti dari kode resmi**
`Hub.sol` di repo `aave/aave-v4` (commit `4885a7a`) memeriksa batas dengan rumus ini:
`addCap × 10^desimal ≥ jumlah yang sudah disetor + setoran baru`.
Artinya `addCap` ditulis dalam **satuan USDC utuh** (32.000.000), lalu dikali 10^6 karena USDC punya 6 desimal.

**Data on-chain**
- `Hub.getSpokeConfig(7, Mag7Spoke)` → addCap = 32.000.000, active = true, halted = false
- `Hub.getAssetUnderlyingAndDecimals(7)` → USDC, 6 desimal
- `Hub.getSpokeAddedAssets(7, Mag7Spoke)` → 9.697.771.171.456, yaitu 9.697.771,17 USDC

Catatan: angka "sudah terisi" sedikit naik dari waktu ke waktu karena bunga, dan bisa naik atau turun karena setoran dan penarikan. Jadi sisa ruang **harus dicek ulang tepat sebelum menyetor**.

---

## 8. Rancangan "pintu": Pilihan A vs Pilihan B

### Yang dipastikan dari kode resmi Aave V4 (`aave/aave-v4`, commit `4885a7a`)

1. **`Spoke.supply(reserveId, amount, onBehalfOf)`** (`Spoke.sol` baris 228–244):
   - USDC ditarik dari **pemanggil** (`msg.sender`) langsung ke Hub: `safeTransferFrom(msg.sender, hub, amount)`.
   - Ada pengaman `onlyPositionManager(onBehalfOf)`. Kalau pemanggil **sama dengan** pemilik posisi (`user == manager`), izin langsung diberikan tanpa syarat tambahan (`_isPositionManager`, baris 912–916).
   - Kesimpulan: **pengguna bisa menyetor dari wallet-nya sendiri tanpa perantara dan tanpa izin tambahan.** Yang perlu hanya `approve` USDC ke **alamat Spoke**, karena Spoke yang menarik USDC.
2. **`GiverPositionManager.supplyOnBehalfOf(spoke, reserveId, amount, onBehalfOf)`** (`GiverPositionManager.sol`):
   - USDC ditarik dari **pemanggil Giver** ke **Giver dulu**, lalu Giver menyetujui Spoke dan memanggil `Spoke.supply(..., onBehalfOf)`.
   - Spoke hanya menerima ini kalau pengguna **sudah menyetujui Giver** sebagai position manager.

### Bukti simulasi di fork lokal (anvil, blok ±61.571.000)
Simulasi ini **hanya di salinan lokal**, memakai alamat uji palsu dan USDC buatan. Tidak ada transaksi sungguhan dan tidak ada uang yang dipakai.

| Langkah | Hasil |
|---|---|
| A1. Pengguna `approve` 1.000 USDC ke Spoke | ✅ berhasil |
| A2. Pengguna memanggil `Spoke.supply(7, 1000 USDC, dirinya sendiri)` | ✅ berhasil, posisi Aave ≈ 1.000 USDC |
| B1. Pintu `approve` USDC ke Giver | ✅ berhasil |
| B2. Pintu memanggil `Giver.supplyOnBehalfOf` **sebelum** pengguna memberi izin | ❌ ditolak |
| B3. Pengguna memanggil `Spoke.setUserPositionManager(Giver, true)` | ✅ berhasil |
| B4. Pintu memanggil `Giver.supplyOnBehalfOf` lagi | ✅ berhasil, posisi pengguna ≈ 1.000 USDC, tidak ada USDC tertinggal di Giver |
| Tambahan: pihak lain memanggil `Spoke.supply` atas nama pengguna tanpa izin | ❌ ditolak (pengaman berfungsi) |

### Batch atomik di Base Account (`wallet_sendCalls` / EIP-5792)

**Yang dipastikan**
- **EIP-5792** (status **Final**, `github.com/ethereum/EIPs`, file `EIPS/eip-5792.md`): kalau `atomicRequired: true`, wallet **WAJIB** menjalankan semua panggilan secara atomik. Artinya semuanya berhasil, atau tidak ada efek apa pun di on-chain. Kemampuan ini dilaporkan lewat capability `atomic` dengan status `"supported"`.
- **SDK resmi Base Account** (`github.com/base/account-sdk`, paket `@base-org/account`, file `src/core/rpc/wallet_sendCalls.ts`): `wallet_sendCalls` mendukung parameter `atomicRequired`.
- **Kontrak Coinbase Smart Wallet** (`github.com/coinbase/smart-wallet`, `CoinbaseSmartWallet.sol`):
  - `executeBatch` menjalankan setiap panggilan **dari alamat wallet itu sendiri** (`target.call(...)`). Jadi bagi Spoke, `msg.sender` = wallet pengguna.
  - Kalau satu panggilan gagal, seluruh paket **dibatalkan** (`revert`).
- **Dokumentasi Base** (`docs.base.org/sdks/base-earn/execute-calls`): untuk paket yang wajib atomik, "do not silently fall back to sequential transactions". Artinya jangan diam-diam pindah ke transaksi satu per satu.

**Yang tidak bisa dipastikan**
- Base Account SDK sudah **dipindahkan** ke dokumentasi Coinbase Developer Platform (`docs.base.org/sdks/migrated-products`). Halaman `docs.cdp.coinbase.com` **tidak bisa dibuka** dari komputer ini (gagal koneksi/TLS). Karena itu kalimat resmi dari CDP tentang `atomic: supported` di Base mainnet **tidak ditemukan**. Yang ada hanya bukti dari kode SDK, kode kontrak, dan spesifikasi EIP.
- **Base Transactions (EIP-8430)** yang menjanjikan batch bawaan jaringan masih berstatus **"Planning"** (`docs.base.org/upgrades/everest/overview`), jadi **belum bisa dipakai**.

### Pilihan A — pintu hanya "pengecek" (yang kamu inginkan) — ✅ bisa

**Isi paket atomik dari wallet pengguna (`wallet_sendCalls`, `atomicRequired: true`)**
1. `Pintu.cek(pengguna)`: gagal (revert) kalau indeks **Siaga** dan pengguna belum menyatakan paham risiko.
2. `USDC.approve(Mag7Spoke, jumlah)`
3. `Mag7Spoke.supply(7, jumlah, pengguna)`

Kalau langkah 1 gagal, langkah 2 dan 3 **ikut batal**. USDC bergerak langsung dari wallet pengguna ke Hub Aave. Pintu **tidak pernah menyentuh USDC sama sekali**.

**Catatan**
- **Wallet harus mendukung batch atomik.** Coinbase Smart Wallet / Base Account mendukungnya. Wallet biasa (EOA, misalnya MetaMask tanpa fitur smart account) mungkin tidak. Untuk wallet seperti itu, aplikasi harus **menolak**, bukan menjalankan langkahnya satu per satu, karena langkah "cek" yang berdiri sendiri tidak menghalangi apa pun.
- **Pintu bersifat "sukarela".** Pengguna tetap bisa menyetor langsung ke Aave tanpa lewat pintu. Ini wajar karena dananya milik pengguna sendiri. Pintu adalah pengaman di aplikasimu, bukan pembatas di Aave.
- **Pernyataan "paham risiko"** sebaiknya dilakukan **terpisah dan lebih dulu** (misalnya transaksi `setujuRisiko()` atau tanda tangan). Kalau dimasukkan ke paket yang sama, pengecekannya jadi tidak berarti.
- **Sisa approve:** kalau jumlah approve sama persis dengan jumlah setoran, tidak ada izin USDC yang tersisa setelah paket selesai.

### Pilihan B — pintu mengambil USDC lalu setor lewat Giver (cadangan) — ⚠️ bisa, dengan risiko

**Izin yang harus dilakukan pengguna**
1. **Menyetujui Giver sebagai position manager** di Mag-7 Spoke: `Mag7Spoke.setUserPositionManager(Giver, true)`, atau versi tanda tangan `setSelfAsUserPositionManagerWithSig` lewat Giver. Ini cukup sekali.
2. **Memberi izin USDC ke kontrak pintu**: `USDC.approve(Pintu, jumlah)`, atau tanda tangan permit. Ini dilakukan untuk setiap setoran, atau sekali dengan jumlah besar.
3. Lalu memanggil `Pintu.setor(jumlah)`. Pintu akan:
   - mengecek indeks,
   - menarik USDC dari pengguna ke pintu,
   - `approve` ke Giver,
   - memanggil `Giver.supplyOnBehalfOf(Mag7Spoke, 7, jumlah, pengguna)`.

**Risiko**
- **USDC melewati pintu dan Giver.** Hanya sesaat, dalam satu transaksi, tetapi tetap lewat. Ini **bertentangan** dengan tujuan "pintu tidak pernah menyentuh USDC".
- **Izin USDC ke pintu** adalah titik serangan. Kalau kode pintu punya celah, atau izinnya dibuat "tak terbatas", USDC pengguna yang diizinkan bisa disedot.
- **Izin Giver di Spoke** tetap aktif sampai dicabut. Giver hanya punya fungsi setor dan bayar utang (`supplyOnBehalfOf`, `repayOnBehalfOf`), bukan tarik dana, jadi risikonya kecil. Tetapi pengguna harus ingat mencabutnya.
- **Kontrakmu perlu diaudit** lebih ketat karena memegang dana sesaat, dan ada lebih banyak langkah izin yang bisa membingungkan pengguna.

### Perbandingan sederhana

| | Pilihan A (pengecek + batch) | Pilihan B (lewat Giver) |
|---|---|---|
| **Keamanan** | **Lebih aman.** Pintu tidak pernah memegang atau mendapat izin atas USDC. Kalau pintu bermasalah, paling buruk setoran gagal. | Lebih berisiko. Ada izin USDC ke pintu, dan dana lewat pintu serta Giver. |
| **Kemudahan pengguna** | **Lebih mudah**, cukup satu konfirmasi di wallet. Syaratnya wallet mendukung batch atomik (Base Account / Coinbase Smart Wallet). | Lebih banyak langkah: izin Giver, izin USDC, lalu setor. Bisa dipakai wallet biasa (EOA). |
| **Cocok untuk demo** | **Paling cocok.** Ceritanya kuat ("pintu tidak pernah menyentuh dana"), satu klik, dan di fork bisa dibuktikan bahwa paket batal saat indeks Siaga. | Cukup sebagai cadangan, untuk menunjukkan dukungan wallet biasa. |
| **Kelemahan** | Bergantung pada wallet yang mendukung batch atomik. Pintu bisa dilewati, tetapi dana tetap milik pengguna. | Bertentangan dengan prinsip "tidak menyentuh dana". Pintu juga bisa dilewati. |

**Rekomendasi:** pakai **Pilihan A** sebagai jalur utama. Pilihan B hanya cadangan untuk wallet biasa, atau lebih baik untuk wallet biasa tampilkan pesan "pakai wallet yang mendukung batch".

### Alamat dan sumber bagian ini
- Mag-7 Spoke `0x17905Db0e4A3514467539956c084180616AE7B8D` (implementasi proxy saat dicek: `0x81a73c282faa932de3b2541cee19549f4bf13b19`)
- Giver `0x9E81c2fDE4E34CAB3AB1667ca3c932dBAED95F08`
- Equities Hub `0xa4d5947Eb727A052bae69C593FfC84247EC9864E`
- USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`, reserveId **7**
- Kode: `github.com/aave/aave-v4` (commit `4885a7a`) → `src/spoke/Spoke.sol`, `src/hub/Hub.sol`, `src/position-manager/GiverPositionManager.sol`
- Batch: `github.com/ethereum/EIPs` → `EIPS/eip-5792.md`; `github.com/base/account-sdk`; `github.com/coinbase/smart-wallet`; `docs.base.org/sdks/base-earn/execute-calls`; `docs.base.org/sdks/migrated-products`; `docs.base.org/upgrades/everest/overview`

### Yang sebaiknya diuji berikutnya (masih di fork, tanpa uang)
- Simulasi paket lengkap dengan **Coinbase Smart Wallet sungguhan di fork**: pintu dalam status Siaga → seluruh paket batal; status normal → setoran berhasil. Simulasi di atas memakai wallet biasa yang menjalankan langkah satu per satu, jadi sifat atomiknya belum diuji langsung. Bukti atomik saat ini berasal dari kode `executeBatch` dan spesifikasi EIP-5792.

---

# Bagian 9 — Kontrak INDEKS (24 Nov 2026)

Status: ✅ **ditulis dan diuji, hanya lokal.** Tidak ada yang dipasang ke mainnet, tidak ada transaksi sungguhan, tidak ada private key.

> **YANG BERLAKU SEKARANG ADA DI BAGIAN 13** (putaran perbaikan setelah audit, 24 Nov 2026). Bagian 9–12 disimpan sebagai riwayat. Yang sudah tidak berlaku di bagian ini: nilai tengah 5 potong (sekarang 30 potong @ 1 menit), syarat "isi pool $5.000" (sekarang kedalaman rata-rata waktu $2.500), aturan Siaga (sekarang juga butuh minimal 5 saham), angka gas, dan jumlah uji. Di 9.4 tertulis bacaan dibungkus `try/catch`; itu sudah diganti panggilan baca mentah sejak Bagian 10 (K2).
>
> **Catatan lama:** aturan diubah lagi di **Bagian 11** (kalender akhir pekan, batas umur feed 12 jam, keluar Siaga butuh 4 update, total 50 uji). Angka "24 jam" dan aturan Siaga di bagian ini dan Bagian 10 sudah tidak berlaku.
>
> **Catatan:** kontrak diperkuat setelah pemeriksaan keamanan (lihat **Bagian 10**). Yang berubah dari bagian ini: harga pool sekarang memakai **nilai tengah dari 5 potong waktu @ 6 menit** (bukan satu rata-rata 30 menit), ada syarat **nilai pool minimal $5.000**, jumlah uji menjadi **39**, dan gas `update()` menjadi ±3,7 juta (pertama) / ±1,2 juta (berikutnya). Hasil uji fork terbaru ada di Bagian 10.

## 9.1 Cara kerjanya (analogi)
Bayangkan **stasiun cuaca** dengan 10 alat ukur, satu untuk setiap saham.
- **Siapa saja** boleh menekan tombol "baca alat ukur" (`update()`), tetapi paling cepat setiap 30 menit.
- Setiap alat ukur membandingkan dua termometer:
  1. **Chainlink**: harga "resmi".
  2. **TWAP 30 menit dari Aerodrome**: harga rata-rata di pasar on-chain.
- Kalau harga pasar **3% atau lebih di bawah** harga resmi, atau tokennya **dijeda** (TRANSFER, MINT, atau BURN), alat itu menyala "bermasalah".
- **Skor** = persentase alat yang menyala, dihitung hanya dari alat yang datanya segar.
- Termometer Chainlink yang lebih tua dari 24 jam (misalnya akhir pekan) dianggap **basi**, dan alat itu tidak ikut dihitung.

| Status | Syarat |
|---|---|
| Cerah | skor 0–24 |
| Waspada | skor 25–49, atau skor ≥ 50 yang belum bertahan 4 update |
| Siaga | skor ≥ 50 selama **4 update berturut-turut** |
| Tidak diketahui | belum pernah update, saham dengan data segar < 6, atau indeks > 2 jam tidak di-update |

**Arti "4 update = 2 jam":**
- Jarak update paling cepat 30 menit, jadi update ke-1 sampai ke-4 paling cepat berlangsung dalam 90 menit.
- Update pertama sudah melihat rata-rata 30 menit **sebelumnya**.
- Jadi Siaga berarti harga sudah murah selama **±2 jam data**.

**Hitungan "beruntun" mulai dari nol** kalau:
- skor turun di bawah 50,
- saham dengan data segar kurang dari 6, atau
- ada jeda lebih dari 2 jam tanpa update.

**Pembulatan:** skor dibulatkan ke bawah. Dengan 10 saham segar: 3 bermasalah = Waspada (30), 5 bermasalah = calon Siaga (50). Kalau hanya 8 yang segar: 2 bermasalah sudah Waspada (25), dan 4 bermasalah = calon Siaga (50).

## 9.2 Daftar saham yang dikunci (10 saham)
Tabel resmi Base mencantumkan **13** saham dengan feed Chainlink.
- **ANTc, CRCLc, INTCc tidak dimasukkan**, karena saat dicek **tidak ada pool USDC sama sekali** di Aerodrome. Tanpa pool, harga pasarnya tidak bisa dibandingkan.
- Untuk 10 saham lainnya, dipilih pool **Slipstream X/USDC dengan nilai terbesar**. Semuanya tickSpacing 10, dengan riwayat harga 2.048–8.000 titik.
- Pool-pool kecil lainnya harganya ngawur. Contohnya pool NVDAc yang hampir kosong menunjukkan $235, padahal harga sebenarnya ±$163. Ini alasan memilih pool yang paling likuid.

| Saham | Token | Feed Chainlink | Pool Aerodrome (CL, ts 10) | Isi pool saat dipilih |
|---|---|---|---|---|
| AAPLc | `0xb200000000000000000000C2e324d24d7eEcd1fb` | `0x787f13dEa48Db0897CbCDD985de77809D837F988` | `0xA3b1E3f9747065e2073722Ff4c9027d3eA4994F0` | ±$58 rb |
| AMZNc | `0xb200000000000000000000d9192b6B456483C2E8` | `0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295` | `0xd03Bc8C7F2FAedCe2aac81bF0444AEA08Ea06E9b` | ±$47 rb |
| GOOGLc | `0xb2000000000000000000002D0BA3164cc74f58B7` | `0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2` | `0xB1987CAD1682841b4b641d50E520777eC5Ab5542` | ±$209 rb |
| METAc | `0xb2000000000000000000008bC8786B856E61707C` | `0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D` | `0xEAF57753BC382E0324a1D43F72E7027705a2273E` | ±$96 rb |
| MSFTc | `0xB200000000000000000000Ab99cFa739E253872B` | `0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c` | `0x7103eB3c9590d1281f7dc03b2A9EE27C39dF5D54` | ±$16 rb |
| MSTRc | `0xb2000000000000000000004884b426556b92883d` | `0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a` | `0x8b27f626ab668197000BC722A1012022CAeD10E2` | ±$117 rb |
| NVDAc | `0xb20000000000000000000078ee7ce2fE4908108C` | `0x04689a41629776563E6822F76f2e57D148d28513` | `0x853F5f1B92b16714Fe6CDA67CAad0856B83C7ab9` | ±$310 rb |
| SNDKc | `0xb200000000000000000000397293Cb8cda9a10c5` | `0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA` | `0x5A8236f575471e7BfCA2C8462a200c28f737246E` | ±$38 rb |
| SPCXc | `0xb2000000000000000000007b9fcbd005511aCBd5` | `0x6A634B235903C4ad6376892180d6fF8612e3Fa68` | `0x0bf58fe0FAc935Ac69595c19B12Ba0d75E3F8c0E` | ±$122 rb |
| TSLAc | `0xb2000000000000000000001e800a7f5189430cD0` | `0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4` | `0x469337fDcc5E8f38e2E4B670B04F57865D13a7BB` | ±$30 rb |

USDC: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`

**Sumber**
- Token dan feed: tabel "Chainlink data feeds on Base" di `docs.base.org/build-on-base/integrate-defi/list-tokenized-stocks`.
- Pool: `CLFactory.getPool` pada factory `0xf8f2eB4940CFE7d13603DDDD87f123820Fc061Ef`, ditambah dua factory lama dan factory pool biasa `0x420DD381…40Da`. Sumber factory: README `aerodrome-finance/slipstream` dan `aerodrome-finance/contracts`.

## 9.3 Satuan harga (sudah dicek)
- **Feed sudah termasuk multiplier.** Dokumentasi Base menyebut "the feed publishes underlying price × multiplier" dan "Token Price = Underlying Equity Market Price × Multiplier". Jadi feed adalah harga **1 token**, sama seperti harga di pool. Multiplier **tidak** dikalikan lagi.
- **Penyetaraan desimal:** desimal feed, token (8), dan USDC (6) dibaca dari kontraknya masing-masing saat pemasangan. TWAP diubah ke jumlah desimal yang sama dengan feed.
- **Bukti di uji:** tick 0 = tepat $100. Tick −4.898 = $163,195, cocok dengan hitungan manual, dan berlaku untuk dua arah pool (USDC sebagai token0 maupun token1).
- **Bukti di data asli:** selisih TWAP dengan Chainlink untuk 10 saham hanya −0,28% sampai +0,23%.

## 9.4 Sifat keamanan kontrak
- **Tanpa owner/admin, tanpa upgrade, tanpa fungsi ubah aturan.** Daftar saham dan semua angka aturan dikunci saat pemasangan.
- **Tidak bisa menerima atau memegang dana:** tidak ada fungsi `payable` maupun transfer.
- **Semua panggilan keluar hanya membaca** (`view` / STATICCALL).
- **Setiap bacaan dibungkus pengaman** (try/catch). Feed atau pool yang rusak hanya membuat saham itu "tidak dihitung", dan update tetap jalan. Angka feed yang mustahil (≤ 0 atau sangat besar) juga ditolak, supaya perkalian tidak meluap.
- **Konstruktor menolak** pool yang bukan pasangan token tersebut dengan USDC, dan menolak saham yang dobel.
- **Ukuran kode:** ±7,4 KB. **Gas `update()`** dengan 10 saham: ±2,32 juta.

## 9.5 Hasil uji unit — 22 lulus, 0 gagal (`forge test`)
| Skenario yang diminta | Hasil |
|---|---|
| Semua normal | ✅ Cerah (skor 0) |
| 3 saham murah 3% | ✅ Waspada (skor 30) |
| 6 saham murah 3% selama 4 update | ✅ Siaga (skor 60, beruntun 4) |
| 6 saham murah, hanya 1 update | ✅ belum Siaga, status Waspada |
| Hanya 1 pool dimanipulasi (harga jatuh ±50%) | ✅ tetap Cerah (skor 10) |
| Banyak harga basi (5 feed berumur 2 hari) | ✅ Tidak diketahui (segar 5 < 6) |
| Update sebelum 30 menit | ✅ ditolak (`TerlaluCepat`); tepat 30 menit boleh |

**Uji tambahan:**
- harga lebih **mahal** 10% → tidak dihitung
- murah 2,9% → belum bermasalah
- jeda TRANSFER/MINT/BURN → bermasalah, tetapi SEIZE tidak
- indeks > 2 jam tidak di-update → Tidak diketahui
- Siaga berakhir saat harga pulih
- jeda panjang → hitungan beruntun mulai dari awal
- feed/pool rusak → update tetap jalan
- angka feed mustahil → update tetap jalan
- total pasokan dicatat tetapi tidak masuk skor
- rumus harga untuk dua arah pool
- konstruktor menolak pool yang salah dan saham dobel
- siapa saja boleh update

## 9.6 Hasil uji fork dengan data asli (`./script/uji-fork.sh`)
Blok 61.585.167, 24 Nov 2026 08:03 UTC. Kontrak dipasang hanya ke anvil lokal.

| Saham | Chainlink | TWAP 30 m | Selisih | Umur feed | Segar | Murah | Dijeda | Total pasokan |
|---|---|---|---|---|---|---|---|---|
| AAPLc | 350,49 | 350,48 | −0,00% | 12,5 j | ya | tidak | tidak | 5.897,22 |
| AMZNc | 257,80 | 257,40 | −0,16% | 1,3 j | ya | tidak | tidak | 9.522,50 |
| GOOGLc | 286,34 | 285,52 | −0,28% | 2,4 j | ya | tidak | tidak | 36.318,65 |
| METAc | 601,84 | 601,95 | +0,02% | 3,8 j | ya | tidak | tidak | 9.038,51 |
| MSFTc | 495,31 | 496,45 | +0,23% | 2,5 j | ya | tidak | tidak | 2.773,71 |
| MSTRc | 82,67 | 82,43 | −0,28% | 2,0 j | ya | tidak | tidak | 23.809,98 |
| NVDAc | 163,74 | 163,52 | −0,14% | 1,2 j | ya | tidak | tidak | 65.802,70 |
| SNDKc | 698,86 | 699,64 | +0,11% | 0,5 j | ya | tidak | tidak | 3.188,29 |
| SPCXc | 134,50 | 134,39 | −0,08% | 3,3 j | ya | tidak | tidak | 30.446,07 |
| TSLAc | 387,05 | 386,95 | −0,03% | 3,0 j | ya | tidak | tidak | 6.156,04 |

**Hari ini: skor 0, status CERAH. Saham bermasalah 0 dari 10 saham dengan data segar.**

Update kedua langsung → ditolak `TerlaluCepat`. Setelah fork dimajukan 30 menit → update kedua berhasil.

Catatan teknis: `forge test` tidak bisa menjalankan token B20, karena B20 adalah precompile khusus Base (hasilnya `OpcodeNotFound`). Karena itu uji fork memakai **anvil**, yang bisa membacanya.

## 9.7 Risiko dan keterbatasan (penting dibaca)
1. **Pool tipis bisa digeser.** Isi pool hanya ±$16 rb sampai ±$310 rb. Untuk memicu **Siaga palsu**, penyerang harus menekan harga **≥ 5 dari 10 pool** sebesar ≥ 3% selama ±2 jam, sambil melawan pedagang arbitrase. Biayanya tidak terlalu mahal untuk pool sekecil ini.
   - Dampaknya: pengguna hanya diminta menyatakan paham risiko (gangguan). Dana tidak bisa dicuri, karena indeks tidak memegang dana.
   - Satu pool yang dimanipulasi **tidak cukup**: terbukti di uji, status tetap Cerah.
2. **Akhir pekan dan hari libur = Tidak diketahui.** Feed berhenti di luar jam pasar. Kalau lebih dari 24 jam, sebagian besar saham basi dan status menjadi Tidak diketahui. Ini memang sesuai aturan, tetapi berarti indeks "tidur" di akhir pekan.
3. **Harus ada yang rajin memanggil `update()`.** Kalau 2 jam tidak ada yang memanggil, status otomatis menjadi Tidak diketahui. Untuk demo, kamu bisa memanggilnya sendiri atau memakai bot sederhana. Setiap update butuh gas (±2,3 juta), dan itu transaksi sungguhan yang harus diputuskan nanti.
4. **Daftar terkunci selamanya.** Kalau nanti muncul pool baru yang lebih likuid, atau ANTc/CRCLc/INTCc mendapat pool, satu-satunya cara adalah memasang kontrak indeks baru.
5. **Total pasokan** tersedia per update (event `SahamDiperiksa` dan `rincian()`) sebagai info cetak-tukar. Selisih 24 jam dihitung oleh aplikasi dari riwayat event, bukan oleh kontrak.
6. **Feed Chainlink adalah proxy** yang dikelola Chainlink. Isinya bisa berubah di luar kendali kita. Pengaman try/catch dan batas angka mencegah update macet, tetapi tetap ada ketergantungan pada Chainlink.
7. **Belum diaudit.** Pustaka matematika diambil dari Uniswap v4-core (`TickMath`, `FullMath`, lisensi MIT). Rumus tick-nya sama dengan Aerodrome Slipstream (1,0001^tick).

## 9.8 File
`src/IndeksCuaca.sol`, `script/DaftarSaham.sol`, `test/IndeksCuaca.t.sol`, `test/mocks/Tiruan.sol`, `script/uji-fork.sh`, `script/PoolLens.sol` (alat riset), `README.md`.

---

# Bagian 10 — Pemeriksaan Keamanan `src/IndeksCuaca.sol` + Biaya `update()` (24 Nov 2026)

> **Catatan setelah audit (lihat Bagian 13):** tiga klaim di bagian ini ternyata terlalu optimis dan sudah dibetulkan.
> - **K1:** "minimal 3 lonjakan terpisah, ±3 kali lebih mahal" salah; 2 dorongan (3 detik) cukup. Sekarang 30 potong @ 1 menit.
> - **K3:** uji K3 yang lama lulus dengan atau tanpa perbaikannya. Sekarang ada uji yang gagal kalau pengaman `GasKurang` dihapus.
> - **K4:** "penyerang harus menyumbang $5.000 yang hilang" salah; saldo bisa digelembungkan gratis dalam satu transaksi. Sekarang dipakai kedalaman rata-rata waktu.

Cara memeriksa: kontrak dibaca baris demi baris dengan sikap curiga, lalu setiap dugaan dibuktikan dengan hitungan atau uji. Yang serius **diperbaiki**, dan setiap perbaikan punya uji sendiri. Semua tetap lokal: tidak ada pemasangan ke mainnet, tidak ada transaksi sungguhan.

**Hasil akhir: 39 uji lulus, 0 gagal.** Uji fork dengan data asli juga lulus (skor 0, Cerah, 10 dari 10 saham segar).

Ini pemeriksaan oleh penulis kontraknya sendiri, **bukan audit independen**. Sebelum dipakai dengan dana sungguhan, kontrak sebaiknya diperiksa pihak lain.

## 10.1 Temuan yang DIPERBAIKI

### K1 — Satu lonjakan harga sesaat bisa memalsukan status (Tinggi)
- **Masalah:** rata-rata 30 menit dihitung dari "tick" pool. Kalau harga pool didorong ke tingkat ekstrem selama **1 detik** saja, rata-rata 30 menit bergeser ±4,8%, lebih dari batas 3%. Pool kita tipis, jadi mendorong harga sejauh itu mungkin dilakukan.
- **Akibat:** penyerang tidak perlu menahan harga 2 jam. Cukup satu lonjakan singkat menjelang setiap update, di 5 pool. Ini berlaku dua arah: memicu **Siaga palsu**, atau **menghapus Siaga asli** (lonjakan naik).
- **Analogi:** satu orang meniup termometer sebentar, dan suhu rata-rata seharian ikut naik.
- **Perbaikan:** 30 menit dibagi menjadi **5 potong @ 6 menit**. Tiap potong dihitung rata-ratanya, lalu diambil **nilai tengah** (median). Satu lonjakan hanya merusak satu potong dan tidak menggeser nilai tengah.
- **Batas perbaikan (jujur):** penyerang masih bisa menang dengan merusak **3 dari 5 potong**, yaitu minimal 3 lonjakan terpisah per pool per update. Serangan menjadi ±3 kali lebih mahal dan berisiko, **bukan mustahil**.
- **Uji:** `test_K1_LonjakanTurunSesaatDi6Pool_TetapCerah`, `test_K1_DuaDari5PotongMurah_BelumBermasalah`, `test_K1_TigaDari5PotongMurah_Bermasalah`, `test_K1_LonjakanNaikSesaat_TidakMenghapusSiaga`.

### K2 — Satu sumber data rusak bisa mematikan indeks selamanya (Sedang–Tinggi)
- **Masalah:** versi lama memakai `try/catch`. Pengaman itu **tidak menangkap** balasan yang bentuknya cacat (terlalu pendek, kosong, atau berisi nilai yang tidak sah). Kalau satu feed suatu hari mengirim balasan cacat, seluruh `update()` gagal.
- **Akibat:** kontrak tidak punya admin dan tidak bisa diperbaiki. Jadi satu feed rusak = indeks **mati selamanya** (status "Tidak diketahui" terus). Kemungkinannya kecil, tetapi akibatnya permanen.
- **Perbaikan:** semua bacaan keluar sekarang lewat satu fungsi `_baca` yang:
  - memakai panggilan baca mentah dengan **batas gas** dan **batas ukuran balasan**,
  - memeriksa sendiri panjang dan isi balasan sebelum dipakai,
  - menganggap sumber yang rusak sebagai "saham tidak dihitung", bukan menggagalkan update.
- Ditambah batas kewajaran angka (harga ≤ 0, harga raksasa, waktu dari masa depan → tidak sah), sehingga perkalian tidak bisa meluap.
- **Uji:** delapan uji `test_K2_…`, mencakup feed menolak, balasan pendek, balasan kosong, feed membakar gas, balasan raksasa (100.000 byte), angka mustahil, pool cacat, status jeda bernilai aneh, dan harga pool di dua ujung ekstrem.

### K3 — Mengatur jumlah gas untuk "mematikan" bacaan tertentu (Sedang)
- **Masalah:** siapa saja boleh memanggil `update()` dan memilih berapa gas yang diberikan. Secara teori, gas yang pas-pasan bisa membuat sebagian bacaan gagal di tengah jalan, sehingga beberapa saham "tidak dihitung".
- **Akibat:** penyerang bisa mengecilkan jumlah saham segar (memaksa "Tidak diketahui" dan mengulang hitungan Siaga), atau menggeser skor.
- **Perbaikan:** kalau sebuah bacaan gagal **dan** sisa gas sangat sedikit, seluruh update dibatalkan (`GasKurang`). Jadi hasilnya hanya dua kemungkinan: batal total, atau berhasil dengan data lengkap.
- **Uji:** `test_K3_GasPasPasan_TidakBisaMematikanSebagianBacaan` mencoba 196 jumlah gas berbeda (100 ribu sampai 4 juta). Setiap kali berhasil, hasilnya selalu lengkap (10 saham segar).

### K4 — Pool yang ditinggalkan memberi harga basi (Sedang)
- **Masalah:** daftar pool dikunci selamanya, tetapi penyedia likuiditas bisa pergi kapan saja. Pool kosong tetap "menjawab" dengan harga terakhirnya. Harga itu basi, dan bisa digeser dengan uang receh.
- **Akibat:** tanpa penyerang pun, saham bisa tampak "murah" hanya karena harga resminya naik sementara pool kosongnya diam. Beberapa pool kosong = status salah.
- **Perbaikan:** saham **tidak dihitung** kalau isi pool bernilai di bawah **$5.000**. Isi pool = USDC + saham di pool yang dinilai dengan harga Chainlink. Saham ikut dihitung supaya pool yang penuh saham (karena orang ramai-ramai menjual, yaitu saat paling penting) tetap dihitung.
- **Catatan:** angka $5.000 adalah pilihanku (pool terkecil saat ini ±$16 ribu). Ini **aturan baru** yang tidak ada di permintaan awalmu. Kalau kamu ingin angka lain, harus diubah sebelum pemasangan.
- **Batas perbaikan:** penyerang bisa "menyumbang" $5.000 ke pool kosong untuk melewati syarat ini. Uang sumbangan itu hilang, jadi ini menambah biaya serangan, bukan menutupnya.
- **Uji:** `test_K4_PoolHampirKosong_TidakDihitung`, `test_K4_PoolPenuhSahamTanpaUsdc_TetapDihitung`.

### K5 — Desimal feed berubah di kemudian hari (Rendah–Sedang)
- **Masalah:** jumlah desimal feed dibaca sekali saat pemasangan. Feed Chainlink adalah proxy yang isinya bisa diganti Chainlink. Kalau desimalnya berubah, semua harga meleset 10× atau lebih.
- **Perbaikan:** setiap update, desimal feed dibaca ulang. Kalau berbeda dari saat pemasangan, saham itu tidak dihitung.
- **Uji:** `test_K5_DesimalFeedBerubah_TidakDihitung`.

### K6 — Perbaikan kecil (Rendah)
- Konstruktor sekarang menolak daftar berisi kurang dari 6 saham (kalau tidak, status akan "Tidak diketahui" selamanya) dan menolak **feed dobel**. Uji: `test_Konstruktor_TolakDaftarKurangDari6`, `test_Konstruktor_TolakFeedDobel`.
- Rata-rata tick dicek batasnya **sebelum** diperkecil, supaya tidak terpotong diam-diam.
- Harga pool yang mustahil besar atau nol ditolak.

## 10.2 Temuan yang TIDAK diperbaiki (butuh keputusanmu, atau memang batas rancangan)

### T1 — Akhir pekan: feed beku tetapi masih dianggap "segar" sampai 24 jam (Sedang)
- **Masalah:** feed berhenti saat pasar tutup Jumat malam, tetapi baru dianggap basi setelah 24 jam. Selama itu pasar on-chain tetap berjalan. Kalau ada berita buruk di akhir pekan dan harga on-chain turun 3% secara wajar, indeks menandainya "bermasalah".
- **Akibat:** kemungkinan **Waspada/Siaga palsu pada hari Sabtu** (sampai feed melewati 24 jam dan status menjadi Tidak diketahui). Hal yang sama berlaku saat feed dibekukan karena aksi korporasi.
- **Pilihan:** (a) terima sebagai batas rancangan dan jelaskan di aplikasi; (b) perketat batas basi, misalnya 12 jam, dengan risiko saham yang tenang di hari bursa ikut dianggap basi; (c) baca tanda jeda di registry oracle Coinbase. Aku tidak mengubahnya karena 24 jam adalah aturan yang kamu tetapkan.

### T2 — Keluar dari Siaga hanya butuh satu update tenang (Sedang)
- **Masalah:** masuk Siaga butuh 4 update, tetapi keluar cukup 1 update dengan skor < 50.
- **Akibat:** saat krisis sungguhan, pihak yang ingin status tampak aman cukup menaikkan harga di beberapa pool selama satu jendela update. Siaga hilang, dan butuh 4 update lagi (±1,5 jam) untuk kembali. Setelah perbaikan K1 ini lebih mahal, tetapi masih mungkin. Status selama itu "Waspada", bukan "Cerah".
- **Pilihan:** buat Siaga "lengket", misalnya baru keluar setelah 2 update tenang berturut-turut. Ini mengubah aturan, jadi kutunggu keputusanmu.

### T3 — Tanpa penjaga yang rajin, penyerang memilih kapan update terjadi (Rendah–Sedang)
- **Masalah:** hitungan Siaga bertahan selama jarak antar-update ≤ 2 jam. Kalau tidak ada orang lain yang memanggil `update()`, penyerang bisa memanggilnya sendiri hanya pada saat harga sedang ia ganggu.
- **Mitigasi:** jalankan bot yang memanggil `update()` setiap 30 menit. Update jujur di antaranya akan mengulang hitungan penyerang. Kontrak tidak bisa memaksa hal ini.

### T4 — Pool tipis (batas rancangan)
- Isi pool hanya ±$16 ribu sampai ±$310 ribu. Dengan modal cukup, harga di 5 pool bisa ditekan sungguhan selama ±2 jam. **Siaga palsu tetap mungkin.**
- **Akibatnya terbatas:** indeks tidak memegang dana, jadi tidak ada yang bisa dicuri darinya. Dampaknya hanya pada pihak yang membaca indeks (misalnya pintu meminta pengguna menyatakan paham risiko).

### T5 — Hal yang tidak bisa dicek oleh kontrak (Info)
- Kontrak tidak bisa memastikan sebuah feed memang milik saham yang dipasangkan dengannya. Ini dijaga di luar kontrak: `script/uji-fork.sh` menampilkan harga feed dan harga pool berdampingan (selisih di bawah 0,4% untuk 10 saham), sehingga salah pasang akan langsung terlihat.
- Kontrak percaya pada Chainlink, pada token B20 (bagian bawaan Base), dan pada pool Aerodrome.
- Kontrak lain harus membaca `status()` atau `ringkasan()`, **bukan `skor` saja**: skor bisa 0 padahal statusnya "Tidak diketahui".
- Batas 3% efektifnya ±2,5–3,5%, karena feed baru diperbarui kalau harga bergerak 0,5%.

## 10.3 Hasil uji setelah perbaikan
- `forge test`: **39 lulus, 0 gagal** (uji lama disesuaikan, ditambah uji baru untuk setiap perbaikan K1–K6).
- `./script/uji-fork.sh` (blok 61.591.470, 24 Nov 2026 08:24 UTC): skor **0**, status **Cerah**, 10 dari 10 saham segar, selisih harga pool dengan Chainlink −0,14% sampai +0,31%, nilai pool $16.319 sampai $310.266 (semua di atas $5.000). Update kedua sebelum 30 menit ditolak; setelah 30 menit berhasil.
- Ukuran kode kontrak: ±8,8 KB.

## 10.4 Perkiraan biaya `update()` di Base mainnet

**Angka yang dipakai (dibaca 24 Nov 2026 ±08:24 UTC)**
| Hal | Nilai | Sumber |
|---|---|---|
| Base fee L2 | 0,005 gwei (sama dengan batas minimum Base; stabil di 1.024 blok terakhir) | `eth_feeHistory`; `docs.base.org/specifications/transactions/network-fees` |
| Tip yang disarankan | 0,001 gwei | `eth_maxPriorityFeePerGas` |
| Biaya keamanan L1 | ±0,00000000077 ETH (praktis nol, karena transaksinya sangat kecil) | GasPriceOracle `0x420000000000000000000000000000000000000F` |
| Operator fee | 0 | GasPriceOracle `getOperatorFee` |
| Harga ETH | $1.695,51 | Feed Chainlink ETH/USD `0x9dA00D23465282005DB222a441a663eE7B9dfCc8` (`WETH_ORACLE` di `AaveV3Base.sol`, aave-address-book) |
| Gas `update()` | 3.742.162 (update pertama) dan 1.184.133 (update berikutnya, diukur di fork) | `./script/uji-fork.sh` |

**Hasil**
| | Hitungan hati-hati (3,74 juta gas) | Hitungan update lanjutan (1,18 juta gas) |
|---|---|---|
| Per panggilan | **±$0,038** | ±$0,012 |
| Per hari bursa, 48 panggilan (setiap 30 menit, 24 jam) | **±$1,83** | ±$0,58 |
| Per minggu (5 hari bursa, 240 panggilan) | ±$9,1 | ±$2,9 |
| Per bulan (±21 hari bursa) | ±$38 | ±$12 |

Kalau hanya dipanggil selama jam bursa reguler AS (6,5 jam = 13 panggilan), biayanya ±$0,16 sampai ±$0,50 per hari.

**Catatan**
- Rumus: gas × (base fee + tip) × harga ETH. Contoh: 3.742.162 × 0,006 gwei = 0,00002245 ETH ≈ $0,038.
- Gas sebenarnya di mainnet kemungkinan berada **di antara** dua angka itu. Angka update lanjutan diukur di fork yang waktunya dimajukan tanpa ada perdagangan baru, jadi bisa sedikit terlalu rendah.
- Biaya naik kalau jaringan ramai (base fee naik) atau harga ETH naik. Saat ini base fee berada di batas minimumnya.
- Ini perkiraan saja. Tidak ada transaksi yang dikirim.

---

# Bagian 11 — Bursa tutup, hari libur, dan keluar dari Siaga (24 Nov 2026)

Semua tetap lokal: tidak ada pemasangan ke mainnet, tidak ada transaksi sungguhan, tidak ada private key.

> **Catatan setelah audit (lihat Bagian 13):**
> - Kalender akhir pekan dan batas 12 jam tetap dipakai, tetapi hari libur sekarang ditangani aturan baru "minimal 2 feed diperbarui dalam 4 jam". Masa rawan hari libur turun dari ±8,6 jam menjadi ±2,9 jam (paling lama 4 jam).
> - Angka "hari kerja Tidak diketahui 0,75%" di 11.3 hanya menghitung satu sebab (saham segar < 6) dan hanya dari riwayat 16 minggu. Dengan aturan baru, totalnya 1,11%.
> - "Data kurang mengulang hitungan dari nol" (11.4) sudah diubah: hitungan menuju Siaga dibekukan paling lama 2 jam.

**Keputusan yang disetujui:** harga pool memakai nilai tengah 5 potong @ 6 menit; pool di bawah $5.000 tidak dihitung.

**Hasil akhir: 50 uji unit lulus, 0 gagal. Uji fork lulus (skor 0, Cerah, 9 dari 10 saham segar).**

## 11.1 Data yang dipakai
Riwayat lengkap pembaruan feed Chainlink untuk ke-10 saham dibaca langsung dari Base (`getRoundData`, hanya membaca): **24.129 pembaruan**, dari 3 Agustus sampai 24 November 2026 (16 minggu, mencakup musim panas dan musim dingin AS serta satu hari libur, Labor Day).

## 11.2 Akhir pekan: kalender di dalam kontrak

**Temuan dari data (UTC)**
| Musim | Feed berhenti | Feed mulai lagi |
|---|---|---|
| Panas (sampai 31 Okt) | Jumat malam, sebelum Sabtu 00:00 | tepat Senin 00:00 |
| Dingin (sejak 1 Nov) | sebelum Sabtu 01:00 | tepat Senin 01:00 |

Keduanya sama dengan "Jumat 20:00 sampai Minggu 20:00 waktu New York". Bedanya hanya 1 jam karena pergantian musim.

**Aturan di kontrak:** bursa dianggap **tutup dari Sabtu 00:00 UTC sampai Senin 01:30 UTC**.
- Awal tutup memakai jam yang **lebih awal** dari dua musim (Sabtu 00:00).
- Akhir tutup memakai jam yang **lebih lambat** (Senin 01:00), ditambah 30 menit supaya 30 menit harga pool yang dilihat seluruhnya berasal dari sesi baru. Tambahan 30 menit ini pilihanku.
- Dengan begitu kontrak tidak perlu tahu tanggal pergantian musim, dan aman di kedua musim.

**Selama tutup:**
- `update()` ditolak (`BursaTutup`, beserta waktu buka lagi). Tidak ada yang berubah di kontrak.
- `status()` selalu **Tidak diketahui**.

**Cek silang dengan riwayat:** dari 24.129 pembaruan feed, tidak ada satu pun antara Sabtu 01:00 UTC dan Senin 00:00 UTC. Yang jatuh di jendela tutup hanya 372: 6 pada Sabtu 00:00–01:00 (musim dingin, jam terakhir sesi Jumat) dan 366 pada Senin 00:00–01:30 (pembukaan). Jam-jam itu sengaja dilewati demi keamanan.

## 11.3 Hari libur: batas umur feed menjadi 12 jam

**Kenapa kalender tidak cukup:** hari libur berubah tiap tahun dan kontrak tidak bisa diubah. Pada Labor Day (Senin 7 Sep), feed beku dari Jumat malam sampai Selasa 00:00 UTC. Jadi pada hari libur feed baru hidup lagi pada **malam** hari libur itu.

**Seberapa lama feed biasanya diam di hari kerja (jam)**
| Saham | Biasanya (median) | 9 dari 10 waktu di bawah | 99 dari 100 waktu di bawah |
|---|---|---|---|
| AAPLc | 3,6 | 12,5 | 18,1 |
| AMZNc | 2,4 | 10,2 | 17,5 |
| GOOGLc | 2,3 | 11,0 | 18,9 |
| METAc | 1,6 | 7,7 | 15,4 |
| MSFTc | 2,7 | 11,1 | 18,1 |
| MSTRc | 0,4 | 1,8 | 4,2 |
| NVDAc | 1,5 | 7,4 | 13,6 |
| SNDKc | 0,4 | 2,2 | 6,7 |
| SPCXc | 0,8 | 5,6 | 13,2 |
| TSLAc | 1,5 | 6,4 | 13,2 |

Saham yang tenang (AAPL, MSFT, GOOGL, AMZN) memang sering diam 10–12 jam di malam hari. Itu wajar, karena feed hanya diperbarui kalau harga bergerak 0,5%.

**Perbandingan pilihan batas** (3.723 titik waktu hari kerja, tiap 30 menit)
| Batas | Hari kerja: % waktu "Tidak diketahui" (saham segar < 6) | Hari kerja: % waktu ≥ 8 saham segar | Hari libur tengah minggu: rata-rata jam rawan (paling lama) |
|---|---|---|---|
| 6 jam | 12,22% | 73,1% | 2,7 (5,6) |
| 8 jam | 5,91% | 82,7% | 4,6 (7,6) |
| 10 jam | 2,50% | 89,6% | 6,6 (9,6) |
| **12 jam** | **0,75%** | **94,6%** | **8,6 (11,6)** |
| 14 jam | 0,24% | 97,6% | 10,5 (13,6) |
| 24 jam (lama) | 0,13% | 99,9% | 20,4 (23,6) |

"Jam rawan" = lamanya feed yang sudah beku masih dianggap segar setelah sesi ditutup menjelang hari libur. Angka ini hasil simulasi pada 63 malam hari kerja.

**Pilihan: 12 jam.** Alasannya:
- Pada hari kerja, indeks hanya "Tidak diketahui" **0,75%** dari waktu (rata-rata ±11 menit per hari, hampir semuanya sekitar pukul 08:00–10:00 UTC, saat malam di AS).
- Pada hari libur, masa rawan turun dari ±20 jam menjadi ±8,6 jam.
- Batas 10 jam membuat hari kerja 3 kali lebih sering "Tidak diketahui" (2,5%). Batas 14 jam menambah masa rawan libur 2 jam untuk keuntungan hari kerja yang kecil.

**Contoh nyata hari ini** (uji fork 08:42 UTC): feed AAPLc berumur 13,2 jam, jadi tidak dihitung. Sembilan saham lain segar.

## 11.4 Keluar dari Siaga: sama beratnya dengan masuk

- Kontrak sekarang punya **sakelar Siaga** (`siagaAktif`).
- **Menyala** setelah 4 update berturut-turut dengan skor ≥ 50.
- **Padam hanya** setelah 4 update berturut-turut dengan skor < 50.
- "Berturut-turut" artinya sama untuk dua arah: datanya cukup (≥ 6 saham segar) dan jarak antar-update tidak lebih dari 2 jam. Jeda panjang, akhir pekan, atau data yang kurang mengulang **hitungan** dari nol, tetapi **tidak mengubah sakelar**.
- Akibatnya: Siaga yang menyala hari Jumat masih menyala hari Senin, dan baru padam setelah 4 update normal.
- Saat status "Tidak diketahui" (akhir pekan, data kurang, atau indeks kedaluwarsa), `siagaAktif` tetap bisa dibaca. Ini berguna untuk kontrak pintu nanti.
- Event baru `SiagaBerubah` dikirim setiap kali sakelar menyala atau padam.

## 11.5 Uji baru (semua lulus)
| Uji | Yang dibuktikan |
|---|---|
| `test_Kalender_BatasTutupDanBuka` | Jumat 23:59:59 buka; Sabtu 00:00 tutup; Senin 01:29:59 tutup; Senin 01:30 buka; juga dicek pada minggu musim panas |
| `test_AkhirPekan_UpdateDitolak_StatusTidakDiketahui` | Update Sabtu/Minggu ditolak; status Tidak diketahui walau update terakhir baru 50 menit lalu |
| `test_AkhirPekan_HargaJatuh_TidakMemicuAlarm` | 6 pool jatuh ±50% sepanjang akhir pekan: tidak ada update tercatat, tidak ada hitungan naik, Siaga tidak menyala; Senin feed hidup lagi → Cerah |
| `test_Libur_FeedBekuLebih12Jam_TidakDihitung_TidakAdaAlarm` | Feed berumur 12 jam 1 detik + 6 pool jatuh → tidak dihitung, status Tidak diketahui |
| `test_Libur_FeedTepat12Jam_MasihDihitung` | Batas tepat 12 jam masih sah |
| `test_Libur_MasaRawan12JamPertama_LaluTidakDiketahui` | Menunjukkan dengan jujur masa rawan sebelum 12 jam |
| `test_KeluarSiaga_Butuh4UpdateNormal` | Setelah 1, 2, 3 update normal masih Siaga; setelah yang ke-4 baru Cerah |
| `test_KeluarSiaga_SatuUpdateNormal_TidakMematikanSiaga` | Satu update dengan harga normal penuh tidak mematikan Siaga |
| `test_K1_LonjakanNaikSesaat_TidakMenghapusSiaga` | Lonjakan naik sesaat saat Siaga tidak berpengaruh |
| `test_KeluarSiaga_TerputusOlehSkorTinggi_MulaiDariNol` | 3 update normal lalu 1 skor tinggi → hitungan pulih mulai dari nol |
| `test_Siaga_BertahanMelewatiAkhirPekan` | Siaga Jumat → Senin masih Siaga → padam setelah 4 update normal |
| `test_Siaga_DataKurang_SakelarTetapMenyala` | Data kurang tidak dihitung sebagai "normal" |
| `test_Ringkasan_MemuatSakelarSiaga` | `ringkasan()` memuat sakelar dan kedua hitungan |

## 11.6 Uji fork dengan data asli (blok 61.596.667, 24 Nov 2026 08:42 UTC)
| Saham | Chainlink | Harga pool | Selisih | Umur feed | Nilai pool | Dihitung? |
|---|---|---|---|---|---|---|
| AAPLc | 350,49 | 350,59 | +0,03% | 13,2 j | – | **tidak** (feed > 12 jam) |
| AMZNc | 257,80 | 257,19 | −0,24% | 2,0 j | $47.351 | ya |
| GOOGLc | 283,42 | 284,27 | +0,30% | 0,1 j | $207.228 | ya |
| METAc | 601,84 | 600,15 | −0,28% | 4,5 j | $96.008 | ya |
| MSFTc | 495,31 | 496,21 | +0,18% | 3,1 j | $16.319 | ya |
| MSTRc | 81,79 | 81,98 | +0,23% | 0,2 j | $116.184 | ya |
| NVDAc | 162,92 | 162,77 | −0,09% | 0,2 j | $308.804 | ya |
| SNDKc | 691,36 | 693,17 | +0,26% | 0,2 j | $37.776 | ya |
| SPCXc | 133,82 | 134,30 | +0,36% | 0,0 j | $121.184 | ya |
| TSLAc | 387,05 | 386,30 | −0,19% | 3,7 j | $29.739 | ya |

**Skor 0, status Cerah, 0 bermasalah dari 9 saham segar, sakelar Siaga padam.** Kalender kontrak: bursa buka (Selasa). Update kedua sebelum 30 menit ditolak; setelah 30 menit berhasil. Gas: 3.751.452 (pertama), 1.176.209 (berikutnya), jadi perkiraan biaya di Bagian 10.4 tetap berlaku.

Catatan tampilan: nilai pool hanya dihitung kalau feed sah, jadi untuk saham yang feed-nya basi kolom itu kosong (0).

## 11.7 Kelemahan yang masih ada setelah perbaikan ini
1. **Jam-jam awal hari libur masih rawan.** Setelah sesi ditutup menjelang hari libur, feed yang sudah beku masih dianggap segar rata-rata ±8,6 jam (paling lama ±11,6 jam). Kalau dalam masa itu harga on-chain 5 saham turun ≥ 3% dan bertahan 4 update, Siaga bisa menyala. Karena Siaga sekarang lengket, ia baru padam setelah 4 update normal ketika feed hidup lagi. Menutup celah ini sepenuhnya butuh daftar hari libur di dalam kontrak (tidak bisa mencakup tahun-tahun mendatang) atau membaca tanda jeda registry oracle Coinbase.
2. **Siaga tidak pernah padam sendiri.** Kalau lama tidak ada yang memanggil `update()`, status menjadi Tidak diketahui, tetapi sakelarnya tetap menyala. Begitu ada update lagi, status langsung Siaga dan butuh 4 update normal (±1,5 jam) untuk padam.
3. **Indeks melewatkan ±1,5 jam pasar per minggu:** di musim panas Senin 00:00–01:30 UTC; di musim dingin Sabtu 00:00–01:00 dan Senin 01:00–01:30 UTC. Ini harga dari aturan yang aman di dua musim.
4. **Pada hari kerja, saham yang tenang sering tidak dihitung di malam hari AS.** Skor pada jam-jam itu dihitung dari saham yang lebih sedikit (rata-rata 9,6 dari 10 saham segar sepanjang hari kerja).
5. Kelemahan pool tipis (Bagian 10, T4) dan kebutuhan penjaga yang rajin (T3) tidak berubah. Temuan T1 dan T2 di Bagian 10 sudah ditangani oleh bagian ini, kecuali sisa di butir 1 di atas.

## 11.8 Alat riset baru
`script/FeedLens.sol`: alat baca riwayat feed sekali pakai, dijalankan sebagai simulasi `eth_call` dan tidak pernah dipasang.

---

# Bagian 12 — Kontrak PINTU (24 Nov 2026)

Semua tetap lokal: tidak ada pemasangan ke mainnet, tidak ada transaksi sungguhan, tidak ada private key.

> **Catatan setelah audit (lihat Bagian 13):**
> - Aturan "baru berlaku mulai blok berikutnya" diganti **jeda 60 detik** (satu blok Base hanya 200 milidetik).
> - Memperbarui pernyataan yang masih berlaku tidak lagi mengunci diri sendiri.
> - Jalur EntryPoint (12.6 butir 4) **sudah diuji** (`test/audit/AuditEntryPoint.t.sol`).
> - Uji fork sekarang dipatok ke blok 61.620.000 dan memakai IndeksCuaca asli (`test/fork/`).

**Keputusan sebelumnya yang disetujui:** jam buka Senin 01:30 UTC; jam-jam awal hari libur diterima sebagai kelemahan; Siaga tetap menyala melewati akhir pekan sampai 4 update normal. Kontrak indeks dianggap selesai dan tidak diubah di bagian ini.

**Hasil: 14 uji unit pintu lulus, 6 uji fork lulus, 50 uji indeks tetap lulus.**

## 12.1 Apa yang dibuat
`src/PintuCuaca.sol`, Pilihan A dari Bagian 8: pintu hanya pengecek.

| Bagian | Isi |
|---|---|
| `INDEKS` | Alamat IndeksCuaca, dikunci saat pemasangan (immutable) |
| `cek()` | Lolos kalau `siagaAktif()` padam. Kalau menyala, hanya lolos bila `msg.sender` punya pernyataan yang berlaku. Selain itu gagal dengan `SiagaBelumPahamRisiko(pengguna, berlakuSampai)` |
| `nyatakanPahamRisiko()` | Mencatat pernyataan untuk `msg.sender`, berlaku 24 jam, mengirim event `PahamRisikoDinyatakan` |
| `bolehSetor(alamat)`, `berlakuSampai(alamat)`, `pernyataan(alamat)` | Fungsi baca untuk tampilan web |

Pintu membaca **sakelar** `siagaAktif()`, bukan `status()`, karena di akhir pekan status "Tidak diketahui" padahal sakelar bisa masih menyala.

**Tiga aturan pernyataan**
1. **Berlaku 24 jam** (`MASA_BERLAKU`), lalu kedaluwarsa. Menyatakan lagi memperbaruinya.
2. **Baru berlaku mulai blok berikutnya.** Ini cara kontrak memaksakan "transaksi terpisah dan lebih dulu": pernyataan yang diselipkan ke paket yang sama dengan `cek()` belum berlaku, sehingga paketnya batal.
3. **Hanya bisa dibuat saat sakelar Siaga menyala** (`SiagaTidakMenyala` kalau tidak). Ini tambahanku di luar permintaan; alasannya supaya pernyataan dibuat ketika risikonya memang ada.

**Sifat kontrak:** tanpa owner, tanpa upgrade, tanpa fungsi `payable`, tidak memanggil token apa pun. Satu-satunya panggilan keluar adalah membaca `siagaAktif()`. Ukuran kode ±1,6 KB.

## 12.2 Uji unit dengan indeks tiruan (`test/PintuCuaca.t.sol`) — 14 lulus
| Uji | Hasil |
|---|---|
| Sakelar padam | Lolos |
| Sakelar menyala tanpa pernyataan | Ditolak (`SiagaBelumPahamRisiko`) |
| Sakelar menyala, pernyataan berlaku | Lolos |
| Pernyataan kedaluwarsa | Tepat 24 jam masih lolos; 24 jam + 1 detik ditolak |
| Pernyataan orang lain | Tidak berlaku untuk wallet lain |
| Pernyataan di blok yang sama | Belum berlaku; berlaku di blok berikutnya |
| Menyatakan saat sakelar padam | Ditolak (`SiagaTidakMenyala`) |
| Menyatakan lagi | Masa berlaku diperbarui |
| Sakelar padam lalu menyala lagi dalam 24 jam | Pernyataan lama masih berlaku |
| Event pernyataan | Terkirim dengan isi yang benar |
| `bolehSetor` | Sesuai keadaan |
| Kirim ETH ke pintu | Ditolak, saldo tetap 0 |
| Konstruktor | Menolak alamat nol, alamat tanpa kode, dan kontrak tanpa `siagaAktif()` |
| Alamat indeks dan masa berlaku | Terkunci sesuai yang dipasang |

## 12.3 Uji fork dengan Coinbase Smart Wallet sungguhan (`test/PintuFork.t.sol`) — 6 lulus
Cara menjalankan: `FORK_BASE=true forge test --match-contract PintuForkTest -vv`

**Yang asli:** pabrik Coinbase Smart Wallet, smart wallet yang dibuat pabrik itu, USDC, Aave Mag-7 Spoke, Equities Hub.
**Yang tiruan:** indeks (supaya Siaga bisa dinyalakan, sesuai izinmu) dan saldo 1.000 USDC uji.

Paket yang dijalankan lewat `executeBatch` wallet: `[Pintu.cek(), USDC.approve(Mag7Spoke, 1.000 USDC), Mag7Spoke.supply(7, 1.000 USDC, wallet)]`.

| Uji | Hasil |
|---|---|
| Normal (sakelar padam) | Setoran berhasil. USDC wallet 1.000 → 0; posisi Aave 999,999999 USDC; saldo USDC Hub bertambah tepat 1.000; saldo USDC pintu 0; izin USDC ke Spoke kembali 0; pintu tidak pernah diberi izin USDC |
| Siaga, belum ada pernyataan | **Seluruh paket batal** dengan `SiagaBelumPahamRisiko`. USDC wallet tetap 1.000; posisi Aave 0; saldo Hub tidak berubah; approve ikut batal |
| Siaga, pernyataan lebih dulu (transaksi terpisah) | Setoran berhasil |
| Siaga, pernyataan diselipkan ke paket yang sama | Seluruh paket batal; pernyataannya ikut batal |
| Siaga, pernyataan dari alamat pemilik (bukan wallet) | Tidak berlaku; paket batal |
| Siaga, pernyataan kedaluwarsa | Paket batal |

Selisih 0,000001 USDC pada posisi Aave adalah pembulatan saham (shares) di Aave, bukan biaya pintu.

Uji ini bisa memakai `forge test` (tidak perlu anvil) karena setoran USDC tidak menyentuh token B20.

## 12.4 Pintu tersambung ke IndeksCuaca asli (`./script/uji-fork.sh`, blok 61.604.169, 09:07 UTC)
- Indeks hari ini: skor 0, Cerah, 9 dari 10 saham segar, sakelar Siaga padam.
- Pintu dipasang di anvil lokal dengan alamat indeks itu.
- `bolehSetor` → boleh; `cek()` → lolos; `nyatakanPahamRisiko()` → ditolak (`SiagaTidakMenyala`); saldo USDC pintu 0.

## 12.5 Alamat dan sumber
| Hal | Alamat / nama | Sumber |
|---|---|---|
| Pabrik Coinbase Smart Wallet v1.1 | `0xBA5ED110eFDBa3D005bfC882d75358ACBbB85842` | README `github.com/coinbase/smart-wallet` (bagian Deployments) |
| `createAccount(bytes[] owners, uint256 nonce)` | — | `CoinbaseSmartWalletFactory.sol` di repo yang sama |
| `executeBatch(Call[])`, `execute(address,uint256,bytes)`, `Call{target,value,data}` | — | `CoinbaseSmartWallet.sol` |
| Pemilik berupa alamat = `abi.encode(alamat)` | — | `MultiOwnable.sol` (`isOwnerAddress`) |
| Mag-7 Spoke, Equities Hub, USDC, reserveId 7 | lihat Bagian 1 dan 8 | `aave-address-book`, `aave/aave-v4` |

## 12.6 Kelemahan dan batas
1. **Pintu bersifat sukarela.** Siapa pun bisa menyetor langsung ke Aave tanpa `cek()`. Pintu hanya melindungi pengguna aplikasi yang menyertakannya.
2. **Pintu tidak memeriksa isi paket selanjutnya.** Alamat Spoke, reserveId, dan jumlah approve disusun aplikasi web. Pengguna harus memeriksa tampilan wallet.
3. **Hanya berarti di wallet dengan paket atomik.** Untuk wallet lain, aplikasi harus menolak.
4. **Jalur EntryPoint (ERC-4337) belum diuji.** Di uji fork, pemilik memanggil `executeBatch` langsung. Jalur lewat EntryPoint berakhir di fungsi yang sama, tetapi butuh tanda tangan pemilik, jadi tidak diuji demi aturan "tanpa private key". Dokumentasi CDP tentang dukungan atomik juga masih belum bisa dibuka.
5. **Dua transaksi dalam blok yang sama.** Blok Base berjarak 200 milidetik. Kalau pernyataan dan paket setoran masuk ke blok yang sama, paketnya batal. Aplikasi harus menunggu pernyataan terkonfirmasi dulu.
6. **Pernyataan lama tetap berlaku** kalau sakelar padam lalu menyala lagi dalam 24 jam.
7. **Mewarisi kelemahan indeks:** Siaga palsu = gesekan; krisis yang tidak terdeteksi = pintu meloloskan.
8. **Pernyataan bersifat publik** dan hanya catatan, bukan bukti pemahaman.
9. **Belum diaudit pihak lain.**

## 12.7 File
`src/PintuCuaca.sol`, `test/PintuCuaca.t.sol`, `test/PintuFork.t.sol`, `test/mocks/Tiruan.sol` (ditambah `IndeksTiruan`), `script/uji-fork.sh` (ditambah bagian pintu), `rancangan-pintu.md`.

---

# Bagian 13 — Putaran perbaikan setelah audit (24 Nov 2026)

Semua tetap lokal: tidak ada pemasangan ke mainnet, tidak ada transaksi sungguhan, tidak ada kunci wallet atau uang sungguhan. Akun uji bawaan anvil hanya dipakai di fork lokal. Riset data hanya **membaca** dari RPC publik `https://mainnet.base.org`.

Sumber temuan: `audit-independen.md`. Tanggapan per temuan ada di Bagian 9 dokumen itu.

**Hasil akhir: 131 uji lokal lulus, 19 uji fork lulus, 0 gagal.**

## 13.1 Ringkasan perubahan

| No | Perubahan | Kontrak |
|---|---|---|
| 1 | Harga pool: nilai tengah **30 potong @ 1 menit** (dulu 5 potong @ 6 menit) | Indeks |
| 2 | Syarat pool: **kedalaman rata-rata waktu 30 menit ≥ $2.500** dari `observe()` (dulu saldo sesaat ≥ $5.000) | Indeks |
| 3 | **Pasar buka** = bukan akhir pekan (kalender) **dan** minimal 2 feed diperbarui dalam 4 jam | Indeks |
| 4 | Siaga butuh skor ≥ 50 **dan** minimal 5 saham bermasalah | Indeks |
| 5 | Harga resmi segar + data pool lemah → **tetap di penyebut** sebagai "tidak murah", dicatat `poolLemah` | Indeks |
| 5b | Data pool lemah **tidak bisa memadamkan** sirene (keputusan pemilik 24 Nov) | Indeks |
| 6 | Status jeda dibaca **terpisah** dari kesegaran harga resmi, saat pasar buka | Indeks |
| 7 | Data kurang: hitungan menuju Siaga **dibekukan** (paling lama 2 jam, keputusan pemilik 24 Nov); hitungan menuju padam diulang | Indeks |
| 8 | Memperbarui pernyataan yang masih berlaku tidak mengubah waktu aktif lama | Pintu |
| 9 | "Blok berikutnya" diganti **jeda 60 detik** | Pintu |
| 10 | Syarat "panggil langsung dari wallet pengguna" ditulis di dokumen dan komentar kontrak | Pintu |

Tidak ada fitur lain yang ditambahkan. Kedua kontrak tetap tanpa admin, tanpa upgrade, dan tidak punya cara menerima, memindahkan, atau memakai dana.

## 13.2 Data riset baru

### a. "Pasar buka" dari feed: memilih K dan X

Data: 24.119 pembaruan feed (3 Agu – 24 Nov 2026), dinilai pada 3.708 titik waktu hari kerja (tiap 30 menit, di luar akhir pekan kalender dan Labor Day). "K feed dalam X jam" = minimal K dari 10 feed punya `updatedAt` dalam X jam terakhir.

**% titik waktu hari kerja yang salah dikira tutup**

| X \\ K | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 1 jam | 4,34% | 16,34% | 31,07% | 45,31% | 57,44% |
| 2 jam | 0,92% | 5,20% | 13,03% | 24,68% | 35,76% |
| 3 jam | 0,19% | 1,65% | 5,56% | 14,56% | 23,09% |
| **4 jam** | 0,03% | **0,49%** | 1,91% | 8,06% | 15,24% |
| 6 jam | 0,03% | 0,05% | 0,19% | 2,37% | 6,58% |

**Hari libur tengah minggu (simulasi pada 61 malam: feed dianggap membeku saat sesi ditutup): berapa menit pasar masih dikira buka, rata-rata / paling lama**

| X \\ K | 1 | 2 | 3 |
|---|---|---|---|
| 2 jam | 97 / 120 | 66 / 119 | 45 / 113 |
| 3 jam | 156 / 180 | 119 / 179 | 85 / 173 |
| **4 jam** | 216 / 240 | **175 / 239** | 134 / 233 |
| 6 jam | 336 / 360 | 295 / 359 | 253 / 353 |

- **Labor Day (Senin 7 Sep):** semua pilihan di atas mendeteksi tutup pada 45 dari 45 titik waktu (Senin 01:30 – Selasa 00:00 UTC), dan mendeteksi buka lagi dalam 1 menit setelah feed hidup (Selasa 00:00 UTC).
- **Pilihan: K = 2, X = 4 jam.** Hari kerja salah dikira tutup 0,49% (7 rentetan dalam 16 minggu, terpanjang 2,5 jam). Total "Tidak diketahui" hari kerja (aturan ini **atau** saham dihitung < 6) = 1,11%. Masa rawan libur turun dari 516 menit (aturan 12 jam) menjadi 175 menit rata-rata.
- K = 1 ditolak: satu pembaruan nyasar sudah membuka penilaian. X = 3 jam ditolak: hari kerja 3 kali lebih sering "Tidak diketahui" (1,65%).
- Setiap Senin 01:30 UTC ke-10 feed sudah diperbarui (15 dari 15 Senin).

### b. Kedalaman pool rata-rata waktu: memilih ambang

Cara ukur: `observe([1800, 0])` mengembalikan `secondsPerLiquidityCumulativeX128`. Likuiditas aktif rata-rata (harmonik) = `1800 × 2^128 ÷ selisih`. Dikalikan atau dibagi akar harga menjadi **USDC virtual**: jumlah USDC yang setara dengan likuiditas itu pada harga sekarang. Biaya menggeser harga 3% ≈ 1,5% dari USDC virtual (kalau likuiditasnya merata).

Data: 1.134 titik waktu hari kerja dalam 18 hari terakhir (tiap 15 menit), dibaca dari pool asli pada blok lampau.

| Ambang | Saham yang kadang di bawah ambang (% waktu) | Berapa pool lemah bersamaan |
|---|---|---|
| $1.000 | MSTRc 2,0%; NVDAc 0,4%; SNDKc 0,3%; AAPLc 0,2% | 0: 97,2%; 1: 2,8% |
| **$2.500** | MSTRc 3,1%; SNDKc 0,8%; NVDAc 0,6%; AAPLc 0,2% | 0: 95,7%; 1: 4,0%; 2: 0,4% |
| $5.000 | MSTRc 3,8%; SNDKc 1,2%; NVDAc 0,9%; AAPLc 0,2% | 0: 94,5%; 1: 4,9%; 2: 0,6% |
| $10.000 | MSTRc 4,3%; NVDAc 4,1%; SNDKc 1,3%; AAPLc 0,2% | 0: 91,4%; 1: 7,2%; 2: 1,3% |

- Median kedalaman: $26 ribu (NVDAc) sampai $155 ribu (MSTRc).
- **Pilihan: $2.500.** Setara aturan lama ($5.000 isi pool, separuhnya USDC). Di bawahnya, menggeser harga 3% butuh kurang dari ±$40.
- **Sifat rata-rata harmonik:** peka terhadap saat-saat tipis. Pool yang dalam tetapi kehilangan likuiditas 60 detik sudah dianggap lemah. Ini membuat suntikan sesaat tidak berguna, tetapi juga membuka serangan C1 (13.7).

**Bukti bahwa suntikan satu transaksi tidak berpengaruh**
- Kode resmi Aerodrome Slipstream, `contracts/core/CLPool.sol` (`_modifyPosition`, baris ±346–353): menambah atau menarik likuiditas dalam rentang harga aktif **mencatat titik riwayat dengan likuiditas lama** sebelum mengubahnya. Jadi likuiditas baru hanya dihitung untuk waktu **setelah** ia masuk.
- Uji fork terhadap pool NVDAc asli (`test_Fork_SuntikanLikuiditasSatuTransaksi_…`): likuiditas 1.000 kali lipat ditambahkan, kedalaman tetap $9.767. Setelah 60 detik: $10.111. Setelah ditahan 30 menit penuh: $9,5 juta (jadi menahan 30 menit memang berhasil; lihat 13.7).

### c. Riwayat jeda token

- `eth_getLogs` ditolak RPC publik, jadi riwayat dibaca dengan memanggil `isPaused` pada blok-blok lampau.
- **Token-token ini baru ada di Base sejak 25 Agustus 2026** (sebelumnya alamatnya tanpa kode). Enam token baru punya pasokan sejak 3 September. Jadi riwayat jeda yang ada hanya ±13 minggu, bukan 16.
- Sampel: 5.267 titik waktu (tiap 30 menit atau lebih rapat), 25 Agu – 24 Nov, termasuk 1.584 titik di akhir pekan dan seluruh Labor Day. Total 52.670 pembacaan per fitur.
- **Hasil: 0 jeda TRANSFER, 0 jeda MINT, 0 jeda BURN, 0 jeda SEIZE.**
- Petunjuk tambahan: total pasokan berubah pada 5,5% selang waktu akhir pekan (56,4% di hari kerja). Jadi cetak dan tukar tetap berjalan di akhir pekan, tidak dijeda rutin.
- **Keputusan: TRANSFER, MINT, dan BURN tetap dihitung.** Batasnya: jeda yang lebih pendek dari 30 menit bisa terlewat, riwayatnya baru 13 minggu, dan belum ada aksi korporasi besar dalam periode itu.

### d. Temuan sampingan

- **Jarak blok Base berubah pada 5 November 2026 ±18:15 UTC** dari 2 detik menjadi 200 milidetik. Koreksi di Bagian 5 ("432.000 blok = 24 jam") benar untuk blok setelah tanggal itu saja.
- RPC publik melayani keadaan lampau sampai setidaknya 13 minggu ke belakang, dengan kecepatan ±0,7 detik per bacaan. Karena itu uji fork pertama kali berjalan ±15 menit; sesudahnya memakai cache dan selesai dalam beberapa detik.

## 13.3 Perubahan di `src/IndeksCuaca.sol`

| Hal | Isi |
|---|---|
| Satu panggilan `observe()` dengan 31 titik | Menghasilkan 30 rata-rata tick @ 1 menit **dan** selisih `secondsPerLiquidity` 30 menit. Bacaan `balanceOf` dihapus |
| Nilai tengah | 30 angka diurutkan; dari dua angka tengah dipakai yang **kurang murah** (tergantung arah pool). Memalsukan "murah" butuh 16 potong; menyembunyikan "murah" butuh 15 potong |
| `GAS_OBSERVE` | 1,5 juta → 2 juta (bacaan 31 titik terukur 0,53–0,80 juta gas di pool asli) |
| `Rincian` | `nilaiPool` diganti `kedalamanPool`; ditambah `poolLemah` |
| Penyebut (`segar`) | status jeda terbaca **dan** (harga resmi segar **atau** token dijeda) |
| `murah` | hanya kalau harga resmi segar **dan** data pool kuat |
| `pasarBuka` | minimal 2 feed sah dengan umur ≤ 4 jam; disimpan tiap update; `status()` mengembalikan Tidak diketahui kalau `false` |
| Tiga kelompok update | Bahaya / Jelas normal / Tidak bisa dinilai (lihat `rancangan-indeks.md` Langkah 6) |
| `waktuNilaiTerakhir` | waktu update terakhir yang bisa dinilai; hitungan diulang kalau sudah lebih dari 2 jam sejak itu |
| `jumlahPoolLemah` | saham yang dihitung, tidak bermasalah, tetapi data pool-nya lemah |
| Fungsi baca baru | `dataPool(i)`; `ringkasan()` dan event ditambah `jumlahPoolLemah` dan `pasarBuka` |
| Komentar | Klaim "3 lonjakan" dan "tidak pernah menerima dana" dibetulkan |

Yang **tidak** diubah: kalender akhir pekan, batas 12 jam, batas 3%, minimal 6 saham dihitung, 4 update masuk dan keluar, jeda update 30 menit, pemeriksaan feed, fungsi baca aman `_baca`, konstruktor.

Ukuran kode: ±10,4 KB (dulu ±8,8 KB; batas jaringan 24,6 KB).

## 13.4 Perubahan di `src/PintuCuaca.sol`

| Hal | Isi |
|---|---|
| `Pernyataan` | `{waktu, aktifMulai}` (dulu `{waktu, blok}`) |
| `JEDA_AKTIF` | 60 detik. Pernyataan baru: `aktifMulai = sekarang + 60` |
| Memperbarui | Kalau pernyataan lama belum kedaluwarsa: `aktifMulai` lama dipertahankan, `waktu` menjadi sekarang (masa berlaku 24 jam dari sekarang) |
| `cek()` | lolos kalau sirene padam, atau `aktifMulai ≤ sekarang ≤ waktu + 24 jam` |
| Pesan gagal | `SiagaBelumPahamRisiko(pengguna, aktifMulai, berlakuSampai)` |
| Event | `PahamRisikoDinyatakan(pengguna, waktu, aktifMulai, berlakuSampai)` |
| Konstruktor | Alamat yang tidak punya `siagaAktif()` ditolak dengan pesan `IndeksTidakSah` (dulu gagal tanpa pesan) |
| Komentar | Syarat "panggil langsung dari wallet pengguna, bukan lewat Multicall/router" |

Ukuran kode: ±1,8 KB.

## 13.5 Uji

### Jumlah uji

| File | Jumlah | Catatan |
|---|---|---|
| `test/IndeksCuaca.t.sol` | 82 | 80 uji dengan 10 saham + 2 uji dengan 12 saham |
| `test/IndeksFuzz.t.sol` | 3 | uji acak, 256 putaran masing-masing |
| `test/PintuCuaca.t.sol` | 19 | termasuk 1 uji acak |
| `test/audit/AuditSerangan.t.sol` | 11 | serangan A1–A9 |
| `test/audit/AuditSerangan2.t.sol` | 16 | serangan B1–B7 dan C1–C2 |
| **Jumlah uji lokal** | **131** | `forge test` |
| `test/fork/IndeksFork.t.sol` | 6 | IndeksCuaca asli, feed dan pool asli |
| `test/fork/PintuFork.t.sol` | 8 | + Coinbase Smart Wallet dan Aave asli |
| `test/audit/AuditEntryPoint.t.sol` | 5 | + EntryPoint v0.6 asli |
| **Jumlah uji fork** | **19** | `FORK_BASE=true forge test` |

Tanpa `FORK_BASE=true`, tiga kelompok uji fork tampil sebagai **[SKIP]**, bukan [PASS].

### Pesan gagal yang spesifik

Tidak ada lagi `vm.expectRevert()` tanpa pesan. Semua uji penolakan menyebut pesan gagalnya secara persis, termasuk isinya (misalnya `SiagaBelumPahamRisiko(wallet, aktifMulai, berlakuSampai)` dan `BursaTutup(waktuBuka)`).

### Uji acak (fuzz) mesin sakelar Siaga

- `testFuzz_MesinSiaga_SesuaiAturan`: 256 urutan × 30 update. Tiap update dipilih acak dari 5 keadaan (bahaya, normal, abu-abu karena pool lemah, data kurang, pasar tutup) dan 7 jarak waktu (30 menit sampai 3 jam, termasuk tepat 2 jam dan 2 jam + 1 detik). Sebuah model sederhana menghitung hasil yang seharusnya; kontrak harus sama persis pada 4 angka (dua hitungan, sakelar, waktu penilaian terakhir). Juga diperiksa: sirene hanya menyala pada update bahaya dan hanya padam pada update normal.
- `testFuzz_KurangDari5SahamBermasalah_TidakPernahSiaga`: dengan 0–4 saham murah dan susunan acak feed mati serta pool lemah, sirene tidak pernah menyala.
- `testFuzz_SkorDanPenyebut`: skor dan penyebut benar untuk semua kombinasi murah, lemah, dan feed mati.

### Uji mutasi

Kontrak di salinan sementara sengaja dirusak satu baris demi satu baris, lalu seluruh uji lokal dijalankan. Kerusakannya 65 buah: 52 di indeks dan 13 di pintu, mencakup semua aturan lama dan semua perbaikan baru.

**Hasil: 65 tertangkap, 0 lolos.** (Di audit: 31 dari 37 tertangkap.)

Enam kerusakan yang lolos di audit sekarang tertangkap:

| Kerusakan | Uji yang menangkapnya |
|---|---|
| Pengaman `GasKurang` dihapus | `test_K3_BacaanGagalKarenaGasPemanggil_BatalDenganGasKurang`, `test_K3_BacaanPoolGagalKarenaGasPemanggil_…` |
| Update normal tidak mengulang hitungan masuk | `test_Siaga_SatuUpdateNormalMengulangHitunganMasuk`, uji acak mesin Siaga |
| Batas "murah" `<=` menjadi `<` | `test_Murah_TitikBatasPersis3Persen` |
| Pembulatan tick dihapus | `test_P1_PembulatanTickKeBawah` |
| Batas harga pool mustahil dihapus | `test_P1_HargaPoolMustahil_Ditolak_DicatatPoolLemah` |
| Batas pool `>=` menjadi `>` (sekarang ambang kedalaman) | `test_P2_TitikBatasPersisAmbangKedalaman`, `test_P2_TitikBatasPersisAmbangKedalaman_LewatUpdate` |

Catatan jujur:
- Pada putaran pertama uji mutasi ini, **satu kerusakan baru lolos**: titik batas persis ambang kedalaman di dalam `update()` (yang teruji hanya fungsi bacanya). Itu ditutup dengan menyatukan logikanya ke satu fungsi dan menambah satu uji, lalu ke-65 kerusakan dijalankan ulang.
- Uji mutasi hanya membuktikan bahwa uji peka terhadap 65 kerusakan ini. Ia tidak membuktikan kontrak bebas dari kesalahan.

### Uji fork dipatok

- Blok **61.620.000** (Selasa 24 Nov 2026 09:59:35 UTC), dipakai oleh `test/fork/ForkDasar.sol` dan `script/uji-fork.sh`. Uji memeriksa bahwa nomor dan waktu bloknya persis.
- Kontrak IndeksCuaca asli dipasang dengan `DaftarSaham.semua()` (daftar itu sekarang benar-benar dipakai kode Solidity).
- Yang diganti hanya kode 10 token B20 (`vm.etch` dengan `TokenB20Tiruan`), karena mesin `forge test` tidak mengenali precompile B20. Sirene dinyalakan dengan menjeda 5 token lalu 4 update: jalur yang sesungguhnya, bukan sakelar tiruan.
- `script/uji-fork.sh` (anvil) tetap memakai token B20 **asli** dan menghasilkan angka yang sama.

## 13.6 Gas dan biaya `update()`

Diukur dengan `script/uji-fork.sh` (anvil, blok 61.620.000, token asli):

| | Rancangan lama (Bagian 11.6) | Sekarang |
|---|---|---|
| Update pertama | 3.751.452 | **9.516.737** |
| Update berikutnya di fork (waktu dimajukan, tanpa perdagangan baru) | 1.176.209 | 2.293.219 |

Kenapa naik: bacaan riwayat pool dari 6 titik menjadi 31 titik (0,17–0,23 juta → 0,53–0,80 juta gas per pool), ditambah pengurutan 30 angka.

Angka "update berikutnya" di fork terlalu rendah: tanpa perdagangan baru, pool tidak perlu mencari titik riwayat. Di mainnet, biaya nyata mendekati angka update pertama dikurangi biaya menulis rincian untuk pertama kali, kira-kira **8,5–9,5 juta gas**.

| Hal | Nilai (24 Nov 2026) |
|---|---|
| Base fee + tip | 0,005 + 0,001 = 0,006 gwei |
| Harga ETH | $1.681,67 (feed Chainlink ETH/USD) |
| Batas gas satu blok | 40.000.000 |

| | Dengan 9,52 juta gas | Dengan 2,29 juta gas (pool sepi) |
|---|---|---|
| Per panggilan | **±$0,096** | ±$0,023 |
| Per hari bursa (48 panggilan) | **±$4,61** | ±$1,11 |
| Per minggu (240 panggilan) | ±$23,0 | ±$5,6 |
| Per bulan (±21 hari bursa) | ±$97 | ±$23 |

Rumus: gas × 0,006 gwei × harga ETH. Contoh: 9.516.737 × 0,006 gwei = 0,0000571 ETH ≈ $0,096. Ini perkiraan; tidak ada transaksi yang dikirim.

Batas gas terburuk (temuan R-5) tidak diperbaiki: jumlah jatah gas per saham ±3,8 juta, atau ±38 juta untuk 10 saham, masih mendekati batas satu blok kalau banyak sumber rusak sekaligus.

## 13.7 Kelemahan yang masih ada (diuji dan ditulis jujur)

| Kelemahan | Bukti | Keterangan |
|---|---|---|
| Siaga palsu dengan 8 dorongan di batas potong per pool per update | `test_B1_LEBIH_MAHAL_…` | 4 kali lebih banyak dorongan daripada dulu; tetap mungkin |
| Mencegah sirene menyala dengan mengganggu 1 dari 4 update | `test_A1_MASIH_BERHASIL_…` | Tidak ada di daftar perbaikan |
| Pool terkuras sebelum sirene menyala → sirene tidak menyala | `test_B3b_MASIH_BERHASIL_…` | Akibat butir 5 |
| **Baru:** membutakan pool dengan menarik likuiditas 60 detik | `test_C1_MASIH_BERHASIL_…` | Akibat butir 2 + 5; butuh menguasai hampir seluruh likuiditas aktif pool itu |
| **Baru:** kedalaman bisa dinaikkan dengan modal kecil dalam rentang sempit yang ditahan 30 menit | uji fork (+30 menit) | Tidak lagi gratis dan sekejap, tetapi murah |
| Siaga palsu di 4 jam pertama hari libur, terkunci sampai Senin | `test_B4b_MASIH_BERHASIL_…` | Butuh 5 pool; jendelanya 4 jam (dulu 12) |
| Siaga palsu Jumat malam terkunci 51,5 jam | `test_A2_MASIH_BERHASIL_…` | Keputusan disengaja |
| Tanpa penjaga, penyerang memilih kapan update | `test_A5_MASIH_BERHASIL_…` | Butuh rencana operasional |
| Sakelar terkunci selamanya kalau data kurang permanen | `test_A6_MASIH_BERHASIL_…` | Akibat "tanpa admin" |
| Jeda token tidak dinilai saat pasar tutup | `test_B5b_MASIH_BERLAKU_…` | Sesuai butir 6 ("saat pasar dianggap buka") |
| Perantara bersama | `test_B6_MASIH_BERHASIL_…` | Syarat bagi aplikasi |
| Status bisa "Cerah" padahal beberapa pool lemah | `test_B3b_…` | Aplikasi harus menampilkan `jumlahPoolLemah` |

## 13.8 File

| File | Perubahan |
|---|---|
| `src/IndeksCuaca.sol`, `src/PintuCuaca.sol` | Diperbaiki (13.3, 13.4) |
| `test/IndeksCuaca.t.sol`, `test/PintuCuaca.t.sol` | Ditulis ulang |
| `test/IndeksFuzz.t.sol` | Baru |
| `test/audit/AuditSerangan.t.sol`, `AuditSerangan2.t.sol` | Diubah: tiap uji bernama GAGAL, LEBIH_MAHAL, atau MASIH_BERHASIL |
| `test/audit/AuditEntryPoint.t.sol` | Dipatok ke blok; memakai IndeksCuaca asli |
| `test/fork/ForkDasar.sol`, `IndeksFork.t.sol`, `PintuFork.t.sol` | Baru (`PintuFork.t.sol` pindah dari `test/`) |
| `test/mocks/Tiruan.sol` | Pool tiruan beresolusi detik dengan likuiditas; token B20 tiruan untuk fork |
| `script/uji-fork.sh` | Dipatok ke blok; kolom baru |
| `script/RiwayatLens.sol` | Baru: alat baca riwayat pool dan jeda (simulasi `eth_call`, tidak pernah dipasang) |

