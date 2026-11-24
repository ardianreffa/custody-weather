import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { indeksAbi } from '../abi/IndeksCuaca'
import { JARINGAN } from '../konfigurasi'
import { susunRiwayat, type ButirRiwayat } from './visual'

export type DataRiwayat =
  | { keadaan: 'tidak-tersedia' }
  | { keadaan: 'memuat' }
  | { keadaan: 'gagal'; pesan: string }
  | { keadaan: 'siap'; butir: ButirRiwayat[]; jumlahUpdate: number }

/** Berapa update terakhir yang digambar (32 update = ±16 jam bursa). */
export const MAKS_RIWAYAT = 32

/**
 * Riwayat skor dari BLOCKCHAIN: event `IndeksDiperbarui` (skor, status, tiap update) dan `SiagaBerubah`
 * (sakelar menyala/padam) milik kontrak indeks. Tidak ada angka yang dikarang: kalau event tidak bisa dibaca,
 * layar mengatakannya terus terang.
 * `kunci` = waktu update terakhir: riwayat dibaca ulang hanya kalau ada update baru.
 */
export function useRiwayat(kunci: number): DataRiwayat {
  const client = usePublicClient()
  const alamat = JARINGAN.indeks
  const blokAwal = JARINGAN.blokAwalLog
  const tersedia = alamat !== null && blokAwal !== null
  const q = useQuery({
    queryKey: ['riwayat', JARINGAN.nama, alamat, kunci],
    enabled: tersedia && !!client,
    placeholderData: keepPreviousData,
    retry: 1,
    queryFn: async () => {
      if (!client || !alamat || blokAwal === null) throw new Error('tidak tersedia')
      const [diperbarui, siaga] = await Promise.all([
        client.getContractEvents({ address: alamat, abi: indeksAbi, eventName: 'IndeksDiperbarui', fromBlock: blokAwal, toBlock: 'latest' }),
        client.getContractEvents({ address: alamat, abi: indeksAbi, eventName: 'SiagaBerubah', fromBlock: blokAwal, toBlock: 'latest' }),
      ])
      const updates = diperbarui.map((l) => ({
        nomorUpdate: Number(l.args.nomorUpdate),
        waktu: Number(l.args.waktu),
        skor: Number(l.args.skor),
        status: Number(l.args.status),
      }))
      const ubah = siaga.map((l) => ({ nomorUpdate: Number(l.args.nomorUpdate), aktif: Boolean(l.args.aktif) }))
      return { butir: susunRiwayat(updates, ubah, MAKS_RIWAYAT), jumlahUpdate: Math.min(updates.length, MAKS_RIWAYAT) }
    },
  })
  if (!tersedia) return { keadaan: 'tidak-tersedia' }
  if (q.error) return { keadaan: 'gagal', pesan: String(q.error.message ?? '') }
  if (!q.data) return { keadaan: 'memuat' }
  return { keadaan: 'siap', ...q.data }
}
