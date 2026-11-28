import { keepPreviousData } from '@tanstack/react-query'
import { useBlock, useReadContracts } from 'wagmi'
import { indeksAbi } from '../abi/IndeksCuaca'
import { JARINGAN, SAHAM } from '../konfigurasi'
import { bacaRincian, bacaRingkasan, type Rincian, type Ringkasan } from './indeks'

export type DataIndeks =
  | { keadaan: 'belum-dipasang' }
  | { keadaan: 'memuat' }
  | { keadaan: 'gagal'; pesan: string }
  | {
      keadaan: 'siap'
      ringkasan: Ringkasan
      rincian: Rincian[]
      bursaTutup: boolean
      waktuBlok: number
      /** waktuNilaiTerakhir(): update terakhir yang BISA DINILAI. Lebih lama dari waktu update terakhir =
       *  update terakhir tidak bisa dinilai (hitungan menuju Siaga dibekukan). */
      waktuNilaiTerakhir: number
    }

/** Membaca IndeksCuaca: ringkasan(), semuaRincian(), bursaTutup(waktu blok terbaru), dan waktuNilaiTerakhir().
 *  Diperbarui tiap blok. */
export function useIndeks(): DataIndeks {
  const alamat = JARINGAN.indeks
  // `enabled: true` WAJIB ditulis: di wagmi, `watch` berbentuk objek tanpa `enabled` berarti TIDAK memantau
  // (wagmi src/hooks/useBlock.ts). Tanpa ini, waktu blok di layar tidak pernah maju.
  // `emitMissed: false` (sesi 7D): blok Base mainnet sekarang tiap 0,2 detik (viem base.blockTime = 200), jadi
  // tanpa ini viem mengambil SETIAP blok yang terlewat (±20 per 4 detik) dan RPC publik membalas 429. Yang
  // dibutuhkan hanya waktu blok terbaru.
  const blok = useBlock({ watch: { enabled: true, pollingInterval: 4_000, emitMissed: false }, query: { enabled: alamat !== null } })
  const waktuBlok = blok.data ? Number(blok.data.timestamp) : 0
  const baca = useReadContracts({
    allowFailure: false,
    contracts: alamat
      ? ([
          { address: alamat, abi: indeksAbi, functionName: 'ringkasan' },
          { address: alamat, abi: indeksAbi, functionName: 'semuaRincian' },
          { address: alamat, abi: indeksAbi, functionName: 'bursaTutup', args: [BigInt(waktuBlok)] },
          { address: alamat, abi: indeksAbi, functionName: 'waktuNilaiTerakhir' },
        ] as const)
      : undefined,
    // keepPreviousData: saat blok baru datang, angka lama tetap tampil sampai angka baru terbaca. Tanpa ini,
    // seluruh papan (termasuk formulir setor dan pesannya) sempat hilang dan dibangun ulang di setiap blok.
    query: { enabled: alamat !== null && waktuBlok > 0, refetchInterval: 8_000, placeholderData: keepPreviousData },
  })

  if (alamat === null) return { keadaan: 'belum-dipasang' }
  if (baca.error || blok.error) return { keadaan: 'gagal', pesan: String((baca.error ?? blok.error)?.message ?? '') }
  if (!baca.data || !waktuBlok) return { keadaan: 'memuat' }
  const [r, semua, tutup, nilaiTerakhir] = baca.data
  return {
    keadaan: 'siap',
    ringkasan: bacaRingkasan(r),
    rincian: bacaRincian(semua[0], semua[1], SAHAM),
    bursaTutup: tutup,
    waktuBlok,
    waktuNilaiTerakhir: Number(nilaiTerakhir),
  }
}
