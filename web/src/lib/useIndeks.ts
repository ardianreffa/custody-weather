import { useBlock, useReadContracts } from 'wagmi'
import { indeksAbi } from '../abi/IndeksCuaca'
import { JARINGAN, SAHAM } from '../konfigurasi'
import { bacaRincian, bacaRingkasan, type Rincian, type Ringkasan } from './indeks'

export type DataIndeks =
  | { keadaan: 'belum-dipasang' }
  | { keadaan: 'memuat' }
  | { keadaan: 'gagal'; pesan: string }
  | { keadaan: 'siap'; ringkasan: Ringkasan; rincian: Rincian[]; bursaTutup: boolean; waktuBlok: number }

/** Membaca IndeksCuaca: ringkasan(), semuaRincian(), dan bursaTutup(waktu blok terbaru). Diperbarui tiap blok. */
export function useIndeks(): DataIndeks {
  const alamat = JARINGAN.indeks
  const blok = useBlock({ watch: { pollingInterval: 4_000 }, query: { enabled: alamat !== null } })
  const waktuBlok = blok.data ? Number(blok.data.timestamp) : 0
  const baca = useReadContracts({
    allowFailure: false,
    contracts: alamat
      ? ([
          { address: alamat, abi: indeksAbi, functionName: 'ringkasan' },
          { address: alamat, abi: indeksAbi, functionName: 'semuaRincian' },
          { address: alamat, abi: indeksAbi, functionName: 'bursaTutup', args: [BigInt(waktuBlok)] },
        ] as const)
      : undefined,
    query: { enabled: alamat !== null && waktuBlok > 0, refetchInterval: 8_000 },
  })

  if (alamat === null) return { keadaan: 'belum-dipasang' }
  if (baca.error || blok.error) return { keadaan: 'gagal', pesan: String((baca.error ?? blok.error)?.message ?? '') }
  if (!baca.data || !waktuBlok) return { keadaan: 'memuat' }
  const [r, semua, tutup] = baca.data
  return {
    keadaan: 'siap',
    ringkasan: bacaRingkasan(r),
    rincian: bacaRincian(semua[0], semua[1], SAHAM),
    bursaTutup: tutup,
    waktuBlok,
  }
}
