import { keepPreviousData } from '@tanstack/react-query'
import { useAccount, useBlock, useReadContracts } from 'wagmi'
import type { Address } from 'viem'
import { pintuAbi } from '../abi/PintuCuaca'
import { erc20Abi, hubAbi, spokeAbi } from '../abi/luar'
import { JARINGAN } from '../konfigurasi'
import { keadaanPernyataan, sisaRuang, type KeadaanPernyataan } from './dompet'

export type Dompet = {
  alamat: Address
  /** Posisi USDC di Aave Mag-7 Spoke: Spoke.getUserSuppliedAssets(7, wallet). */
  posisi: bigint
  /** Saldo USDC di wallet: USDC.balanceOf(wallet). */
  saldo: bigint
  /** Sisa ruang setoran di Spoke (Hub.getSpokeConfig.addCap dan Hub.getSpokeAddedAssets). null = tanpa batas. */
  ruang: bigint | null
  spokeAktif: boolean
  spokeBerhenti: boolean
  /** USDC yang saat ini bisa ditarik dari Hub (Hub.getAssetLiquidity(7)). Sisanya sedang dipinjamkan. */
  likuiditas: bigint
  /** Pintu.bolehSetor(wallet). */
  boleh: boolean
  siaga: boolean
  pernyataanBerlaku: boolean
  /** Pintu.pernyataan(wallet), dibandingkan dengan waktu blok terbaru (bukan jam komputer). */
  pernyataan: KeadaanPernyataan
  waktuChain: number
}

export type DataDompet =
  | { keadaan: 'tidak-tersambung' }
  | { keadaan: 'belum-dipasang' }
  | { keadaan: 'memuat' }
  | { keadaan: 'gagal'; pesan: string }
  | { keadaan: 'siap'; d: Dompet; muatUlang: () => Promise<unknown> }

/** Apakah kunci kueri lama memuat alamat wallet ini (bigint diubah ke teks supaya bisa dibandingkan). */
export function kunciMemuat(kunci: unknown, alamat: string): boolean {
  if (!kunci) return false
  const teks = JSON.stringify(kunci, (_, v) => (typeof v === 'bigint' ? v.toString() : v))
  return teks.toLowerCase().includes(alamat.toLowerCase())
}

/** Membaca semua angka cuaca dompet dalam satu permintaan. Diperbarui tiap blok baru. */
export function useDompet(): DataDompet {
  const { address, isConnected } = useAccount()
  const pintu = JARINGAN.pintu
  const aktif = isConnected && !!address && pintu !== null
  // `enabled: true` wajib (lihat useIndeks.ts): tanpa itu hitung mundur tidak pernah bergerak.
  // `emitMissed: false`: lihat useIndeks.ts (blok 0,2 detik; jangan ambil setiap blok yang terlewat).
  const blok = useBlock({ watch: { enabled: aktif, pollingInterval: 2_000, emitMissed: false }, query: { enabled: aktif } })
  const j = JARINGAN
  const baca = useReadContracts({
    allowFailure: false,
    contracts:
      aktif && address && pintu
        ? ([
            { address: j.mag7Spoke, abi: spokeAbi, functionName: 'getUserSuppliedAssets', args: [j.reserveUsdc, address] },
            { address: j.usdc, abi: erc20Abi, functionName: 'balanceOf', args: [address] },
            { address: j.equitiesHub, abi: hubAbi, functionName: 'getSpokeConfig', args: [j.assetIdUsdc, j.mag7Spoke] },
            { address: j.equitiesHub, abi: hubAbi, functionName: 'getSpokeAddedAssets', args: [j.assetIdUsdc, j.mag7Spoke] },
            { address: j.equitiesHub, abi: hubAbi, functionName: 'getAssetLiquidity', args: [j.assetIdUsdc] },
            { address: pintu, abi: pintuAbi, functionName: 'bolehSetor', args: [address] },
            { address: pintu, abi: pintuAbi, functionName: 'pernyataan', args: [address] },
          ] as const)
        : undefined,
    // Dibaca ulang setiap ada blok baru, supaya hitung mundur dan bolehSetor selalu sesuai waktu blockchain.
    blockNumber: blok.data?.number,
    // Angka lama tetap tampil sampai angka blok baru terbaca (supaya formulir tidak dibangun ulang tiap blok).
    // Hanya untuk wallet yang SAMA: angka wallet lain tidak pernah ditampilkan dengan alamat baru.
    query: {
      enabled: aktif && blok.data !== undefined,
      placeholderData: (lama, kueriLama) => (address && kunciMemuat(kueriLama?.queryKey, address) ? keepPreviousData(lama) : undefined),
    },
  })

  if (!isConnected || !address) return { keadaan: 'tidak-tersambung' }
  if (pintu === null) return { keadaan: 'belum-dipasang' }
  if (baca.error || blok.error) return { keadaan: 'gagal', pesan: String((baca.error ?? blok.error)?.message ?? '') }
  if (!baca.data || !blok.data) return { keadaan: 'memuat' }
  const [posisi, saldo, config, terisi, likuiditas, boleh, p] = baca.data
  const waktuChain = Number(blok.data.timestamp)
  return {
    keadaan: 'siap',
    muatUlang: () => Promise.all([blok.refetch(), baca.refetch()]),
    d: {
      alamat: address,
      posisi,
      saldo,
      ruang: sisaRuang(BigInt(config.addCap), terisi),
      spokeAktif: config.active,
      spokeBerhenti: config.halted,
      likuiditas,
      boleh: boleh[0],
      siaga: boleh[1],
      pernyataanBerlaku: boleh[2],
      pernyataan: keadaanPernyataan(Number(p[0]), Number(p[1]), waktuChain),
      waktuChain,
    },
  }
}
