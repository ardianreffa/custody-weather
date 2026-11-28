import { createConfig, http } from 'wagmi'
import { mock } from '@wagmi/core'
import { baseAccount, injected } from '@wagmi/connectors'
import { base } from 'viem/chains'
import { Attribution } from 'ox/erc8021'
import type { Hex } from 'viem'
import { BUILDER_CODE, FORK_WALLET_NON_ATOMIK, JARINGAN, NAMA_APLIKASI } from '../konfigurasi'
import { walletSimulasi } from './walletSimulasi'

/** Base mainnet, dengan alamat RPC dari konfigurasi (fork lokal atau mainnet). */
export const rantai = {
  ...base,
  rpcUrls: { default: { http: [JARINGAN.rpc] } },
} as typeof base

/** Nomor pengenal konektor, dipakai jendela pilihan wallet. */
export const ID_KONEKTOR = {
  simulasi: 'simulasi-smart-wallet',
  simulasiNonAtomik: 'mock',
  baseAccount: 'baseAccount',
  lain: 'injected',
} as const

/**
 * Wallet yang ditawarkan:
 * - FORK LOKAL: HANYA dua wallet simulasi. Base Account dan wallet peramban TIDAK ditawarkan, karena fork
 *   memakai nomor jaringan yang sama dengan Base sungguhan (8453) dan mereka akan mengirim transaksi
 *   SUNGGUHAN. "Wallet tanpa paket atomik" (konektor tiruan resmi wagmi) disediakan untuk menguji penolakan.
 * - MAINNET: Base Account (jalur utama) dan satu "wallet lain" (wallet peramban). Wallet lain hanya bisa
 *   menyetor kalau melaporkan atomic "supported" atau "ready" (EIP-5792).
 */
export function buatKonektor(simulasi: boolean) {
  return simulasi
    ? [walletSimulasi(), mock({ accounts: [FORK_WALLET_NON_ATOMIK] })]
    : [baseAccount({ appName: NAMA_APLIKASI, preference: PREFERENSI_BASE_ACCOUNT }), injected()]
}

/**
 * ANALITIK SDK DIMATIKAN (sesi 8B). Tanpa pengaturan ini, paket resmi @base-org/account 2.6.0 memuat skrip analitik
 * Coinbase dan mengirim data penggunaan ke https://cca-lite.coinbase.com saat halaman dibuka, juga tanpa wallet
 * tersambung (temuan sesi 8A). Opsi resminya `preference.telemetry` ("Whether to enable functional telemetry.
 * @default true"), di node_modules/@base-org/account/dist/core/provider/interface.d.ts (tipe Preference); dibaca di
 * dist/interface/builder/core/createBaseAccountSDK.js: `if (options.preference.telemetry !== false)
 * initializeTelemetryOnce()`. Konektor wagmi meneruskan `preference` apa adanya. Diuji di test/konektor.test.ts dan
 * dibuktikan dengan Playwright (scripts/tangkap-8b.mjs --mainnet: tidak ada permintaan ke cca-lite.coinbase.com).
 */
export const PREFERENSI_BASE_ACCOUNT = { telemetry: false } as const

export const wagmiConfig = createConfig({
  chains: [rantai],
  connectors: buatKonektor(JARINGAN.simulasi),
  transports: { [rantai.id]: http(JARINGAN.rpc) },
  // KEAMANAN: penemuan wallet otomatis (EIP-6963) DIMATIKAN. Kalau menyala, wagmi diam-diam menambahkan
  // setiap wallet yang terpasang di peramban (MetaMask, Coinbase Wallet, dan lain-lain) ke daftar pilihan,
  // juga di mode fork, padahal wallet itu mengirim transaksi SUNGGUHAN. Diuji di test/konektor.test.ts.
  multiInjectedProviderDiscovery: false,
})

/**
 * Builder Code (ERC-8021) — cara resmi docs.base.org/apps/builder-codes/app-developers:
 * `Attribution.toDataSuffix({ codes: [...] })` dari `ox/erc8021`. Harus dikirim di SETIAP panggilan
 * (wagmi tidak meneruskan dataSuffix dari createConfig ke wallet yang tersambung, issue #5248):
 * - paket atomik (wallet_sendCalls): `capabilities: { dataSuffix: { value: DATA_SUFFIX, optional: true } }`, wallet
 *   yang menempelkannya (lib/setor.ts kirimPaketSetor);
 * - transaksi biasa (writeContract): `dataSuffix: DATA_SUFFIX`, ditempel di ujung data panggilan (lib/setor.ts
 *   kirimPernyataan dan kirimTarik, komponen/Lanjutan.tsx update).
 * Susunan byte (dibaca dari belakang): 16 byte penanda 0x8021…8021, 1 byte nomor skema (0), 1 byte panjang, lalu
 * kode dalam ASCII. Untuk bc_mbd243sv: 0x62635f6d626432343373760b0080218021802180218021802180218021.
 */
export const DATA_SUFFIX: Hex | undefined = BUILDER_CODE
  ? (Attribution.toDataSuffix({ codes: [BUILDER_CODE] }) as Hex)
  : undefined

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig
  }
}
