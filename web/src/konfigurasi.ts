// =====================================================================================
// SATU-SATUNYA FILE KONFIGURASI TAMPILAN WEB.
// Jaringan dipilih saat situs dijalankan/dibangun (lihat JARINGAN_AKTIF): bawaan fork lokal;
// `npm run dev:mainnet` / `npm run build:mainnet` = Base mainnet (kontrak terpasang 28 Nov 2026).
// File ini TIDAK berisi rahasia apa pun. Semua isinya boleh dilihat publik.
// =====================================================================================
import type { Address } from 'viem'

export type NamaJaringan = 'fork-lokal' | 'base-mainnet'

/** Jaringan yang dipakai web. Bawaan 'fork-lokal' = simulasi di komputer sendiri (web/scripts/fork-lokal.sh),
 *  juga untuk semua uji. 'base-mainnet' hanya kalau Vite dijalankan dengan `--mode mainnet` (dipakai
 *  `npm run dev:mainnet` dan `npm run build:mainnet`). Mode lain apa pun = fork lokal. */
export const JARINGAN_AKTIF: NamaJaringan = import.meta.env.MODE === 'mainnet' ? 'base-mainnet' : 'fork-lokal'

/**
 * Builder Code proyek ini dari Base Dashboard (Settings → Project Settings → Builder Code), diisi sesi 6A.
 * Cara resmi: docs.base.org/apps/builder-codes/app-developers dan docs.base.org/specifications/builder-codes/overview
 * (ERC-8021). Kode ini diubah menjadi akhiran data transaksi di lib/wagmi.ts (DATA_SUFFIX) dan ditempel di setiap
 * transaksi yang dikirim situs: setoran (paket atomik, lewat kemampuan dataSuffix wallet_sendCalls), pernyataan
 * paham risiko, tarik, dan update indeks (lewat dataSuffix biasa). Bukan rahasia: kode ini terbaca di setiap
 * transaksi. null = tanpa builder code (web tetap berjalan).
 */
export const BUILDER_CODE: string | null = 'bc_mbd243sv'

/**
 * SATU gambar utama buatan pemilik, tampil di bawah kalimat pembuka. null = belum ada (tidak tampil apa-apa).
 * Cara mengisi: taruh berkas di web/public/ (misalnya web/public/gambar-utama.jpg, sebaiknya lebar 2240 px,
 * perbandingan 21:9), lalu tulis: { berkas: './gambar-utama.jpg', alt: 'keterangan gambar dalam bahasa Inggris' }.
 */
export const GAMBAR_UTAMA: { berkas: string; alt: string } | null = null as { berkas: string; alt: string } | null

/** Logo berupa tulisan di kepala halaman: nama merek, tanpa spasi, TIDAK diterjemahkan (sama di semua bahasa). */
export const NAMA_MEREK = 'CustodyWeather'

/** Nama aplikasi yang ditampilkan wallet saat menyambung. */
export const NAMA_APLIKASI = 'Custody Weather'

export type Jaringan = {
  nama: NamaJaringan
  /** true = data dari fork lokal: web menampilkan label "simulation / local fork" dan
   *  HANYA mengizinkan wallet simulasi (supaya tidak ada transaksi sungguhan). */
  simulasi: boolean
  chainId: number
  rpc: string
  /** RPC khusus untuk membaca event (riwayat skor, eth_getLogs). Di mainnet BERBEDA dari `rpc`: RPC publik Base
   *  menolak semua eth_getLogs (HTTP 429, diuji 28 Nov 2026; web/TODO-akhir.md bagian 3b). */
  rpcLog: string
  /** Rentang blok paling besar per permintaan eth_getLogs. Riwayat dibaca mundur per potongan sebesar ini. */
  rentangLog: bigint
  penjelajah: string | null
  /** Kontrak kita. null = belum dipasang di jaringan ini. */
  indeks: Address | null
  pintu: Address | null
  /** Blok tempat IndeksCuaca dipasang: riwayat skor dibaca dari event mulai blok ini. null = belum diketahui
   *  (riwayat tidak ditampilkan, dan layar mengatakannya). */
  blokAwalLog: bigint | null
  /** Kontrak pihak lain (sumber: aave-address-book src/AaveV4Base.sol; USDC dari docs.base.org). */
  usdc: Address
  mag7Spoke: Address
  equitiesHub: Address
  /** Nomor reserve USDC di Mag-7 Spoke (dicek on-chain, cek-teknis.md Bagian 1) dan nomor aset di Hub. */
  reserveUsdc: bigint
  assetIdUsdc: bigint
}

const ALAMAT_BERSAMA = {
  chainId: 8453, // Base mainnet; fork lokal memakai nomor yang sama
  usdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  mag7Spoke: '0x17905Db0e4A3514467539956c084180616AE7B8D',
  equitiesHub: '0xa4d5947Eb727A052bae69C593FfC84247EC9864E',
  reserveUsdc: 7n,
  assetIdUsdc: 7n,
} as const

export const DAFTAR_JARINGAN: Record<NamaJaringan, Jaringan> = {
  'fork-lokal': {
    ...ALAMAT_BERSAMA,
    nama: 'fork-lokal',
    simulasi: true,
    rpc: 'http://127.0.0.1:8545',
    rpcLog: 'http://127.0.0.1:8545',
    rentangLog: 100_000n,
    penjelajah: null,
    // Alamat pasti yang dihasilkan web/scripts/fork-lokal.sh (skrip itu memeriksa kecocokannya).
    indeks: '0xe7043B8095D51285734643E7a7811aDE60eF5F1D',
    pintu: '0xEf4157E2F714616e49109928e18De834079f0Fc5',
    // fork-lokal.sh mematok fork di blok 61.620.000 dan memasang kontrak di blok sesudahnya. Membaca mulai
    // blok berikutnya juga mencegah anvil meneruskan permintaan log ke RPC Base sungguhan.
    blokAwalLog: 61_620_001n,
  },
  'base-mainnet': {
    ...ALAMAT_BERSAMA,
    nama: 'base-mainnet',
    simulasi: false,
    rpc: 'https://mainnet.base.org',
    // PublicNode (gratis, tanpa kunci): menerima eth_getLogs sampai 49.999 blok sekaligus (50.000 ditolak), dan
    // mengizinkan dipanggil dari situs mana pun (CORS *). Diuji 28 Nov 2026. Hanya untuk membaca event.
    rpcLog: 'https://base-rpc.publicnode.com',
    rentangLog: 49_999n,
    penjelajah: 'https://basescan.org',
    // TERPASANG 28 Nov 2026 dan terverifikasi di Basescan (persiapan-deploy.md bagian 11).
    indeks: '0x36DbBf8e5D376A537d69Da99b076ABffb51A9151', // tx 0xba3c6bd2…3848be8, blok 63.311.800
    pintu: '0x2cfa3a1202677aCf555F03a51A52fB2978D08c57', // tx 0x73749983…4c76e3, blok 63.312.064
    // Blok transaksi pasang IndeksCuaca: tidak ada event sebelum blok ini.
    blokAwalLog: 63_311_800n,
  },
}

export const JARINGAN: Jaringan = DAFTAR_JARINGAN[JARINGAN_AKTIF]

/** Khusus fork lokal: Coinbase Smart Wallet uji yang dibuat web/scripts/fork-lokal.sh, dan pemiliknya
 *  (akun uji bawaan anvil nomor 0; kuncinya publik dan TIDAK dipakai — anvil meniru pengirimnya). */
export const FORK_WALLET_UJI: Address = '0x3Fb567EcF2dc0cBf475a0CB92685Bc0cD0D155BF'
export const FORK_PEMILIK_UJI: Address = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'
/** Khusus fork lokal: alamat uji untuk "wallet tanpa paket atomik" (harus ditolak web). */
export const FORK_WALLET_NON_ATOMIK: Address = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'

/** Daftar 10 saham, urutannya sama dengan script/DaftarSaham.sol (dan dengan semuaRincian()). */
export const SAHAM: readonly { simbol: string; token: Address }[] = [
  { simbol: 'AAPLc', token: '0xb200000000000000000000C2e324d24d7eEcd1fb' },
  { simbol: 'AMZNc', token: '0xb200000000000000000000d9192b6B456483C2E8' },
  { simbol: 'GOOGLc', token: '0xb2000000000000000000002D0BA3164cc74f58B7' },
  { simbol: 'METAc', token: '0xb2000000000000000000008bC8786B856E61707C' },
  { simbol: 'MSFTc', token: '0xB200000000000000000000Ab99cFa739E253872B' },
  { simbol: 'MSTRc', token: '0xb2000000000000000000004884b426556b92883d' },
  { simbol: 'NVDAc', token: '0xb20000000000000000000078ee7ce2fE4908108C' },
  { simbol: 'SNDKc', token: '0xb200000000000000000000397293Cb8cda9a10c5' },
  { simbol: 'SPCXc', token: '0xb2000000000000000000007b9fcbd005511aCBd5' },
  { simbol: 'TSLAc', token: '0xb2000000000000000000001e800a7f5189430cD0' },
]

/** Tautan ke dokumen kelemahan di repo (diisi saat repo publik; sementara jalur relatif). */
export const TAUTAN_KELEMAHAN = 'rancangan-indeks.md#6-kelemahan-ditulis-apa-adanya'
