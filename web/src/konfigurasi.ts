// =====================================================================================
// SATU-SATUNYA FILE KONFIGURASI TAMPILAN WEB.
// Untuk pindah dari fork lokal ke Base mainnet, ubah JARINGAN_AKTIF di bawah dan isi alamat
// IndeksCuaca dan PintuCuaca mainnet (setelah dipasang — BELUM diizinkan pemilik).
// File ini TIDAK berisi rahasia apa pun. Semua isinya boleh dilihat publik.
// =====================================================================================
import type { Address } from 'viem'

export type NamaJaringan = 'fork-lokal' | 'base-mainnet'

/** Jaringan yang dipakai web. 'fork-lokal' = simulasi di komputer sendiri (web/scripts/fork-lokal.sh). */
export const JARINGAN_AKTIF: NamaJaringan = 'fork-lokal'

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
    penjelajah: 'https://basescan.org',
    indeks: null, // BELUM DIPASANG. Pemasangan ke mainnet belum diizinkan.
    pintu: null, // BELUM DIPASANG.
    // Isi dengan nomor blok pemasangan IndeksCuaca. BELUM DIPASTIKAN: berapa rentang blok yang boleh diminta
    // sekaligus dari RPC publik Base (eth_getLogs); mungkin perlu dibaca bertahap.
    blokAwalLog: null,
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
