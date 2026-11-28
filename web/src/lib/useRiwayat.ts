import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createPublicClient, http, type Address, type PublicClient } from 'viem'
import { usePublicClient } from 'wagmi'
import { indeksAbi } from '../abi/IndeksCuaca'
import { JARINGAN } from '../konfigurasi'
import { susunRiwayat, type ButirRiwayat, type EventSiaga, type EventUpdate } from './visual'

export type DataRiwayat =
  | { keadaan: 'tidak-tersedia' }
  | { keadaan: 'memuat' }
  | { keadaan: 'gagal'; pesan: string }
  | { keadaan: 'siap'; butir: ButirRiwayat[]; jumlahUpdate: number }

/** Berapa update terakhir yang digambar (32 update = ±16 jam bursa). */
export const MAKS_RIWAYAT = 32

/** Bagian klien yang dipakai pembaca riwayat (supaya bisa diuji dengan klien tiruan). */
export type KlienLog = Pick<PublicClient, 'getBlockNumber' | 'getContractEvents'>

/**
 * Membaca event indeks MUNDUR dari blok terbaru, per potongan `rentang` blok, sampai terkumpul `maks` update atau
 * sampai `blokAwal` (blok pemasangan). Alasan: RPC membatasi rentang eth_getLogs (PublicNode: < 50.000 blok), dan
 * riwayat terus bertambah. Satu permintaan per potongan memuat SEMUA event indeks; yang dipakai hanya
 * `IndeksDiperbarui` dan `SiagaBerubah` (keduanya dari transaksi update yang sama, jadi tidak terbelah potongan).
 */
export async function bacaEventBertahap(
  klien: KlienLog,
  alamat: Address,
  blokAwal: bigint,
  rentang: bigint,
  maks: number,
): Promise<{ updates: EventUpdate[]; ubah: EventSiaga[]; jumlahPermintaan: number }> {
  if (rentang < 1n) throw new Error('rentang log tidak sah')
  const updates: EventUpdate[] = []
  const ubah: EventSiaga[] = []
  let sampai = await klien.getBlockNumber()
  let jumlahPermintaan = 0
  while (sampai >= blokAwal && updates.length < maks) {
    const dari = sampai - rentang + 1n > blokAwal ? sampai - rentang + 1n : blokAwal
    const log = await klien.getContractEvents({ address: alamat, abi: indeksAbi, fromBlock: dari, toBlock: sampai })
    jumlahPermintaan++
    for (const l of log) {
      if (l.eventName === 'IndeksDiperbarui') {
        updates.push({ nomorUpdate: Number(l.args.nomorUpdate), waktu: Number(l.args.waktu), skor: Number(l.args.skor), status: Number(l.args.status) })
      } else if (l.eventName === 'SiagaBerubah') {
        ubah.push({ nomorUpdate: Number(l.args.nomorUpdate), aktif: Boolean(l.args.aktif) })
      }
    }
    sampai = dari - 1n
  }
  return { updates, ubah, jumlahPermintaan }
}

// Klien khusus event, hanya kalau RPC log berbeda dari RPC utama (mainnet). Di fork: klien wagmi biasa.
let klienLogTerpisah: PublicClient | null = null
function klienLog(utama: PublicClient | undefined): KlienLog | undefined {
  if (JARINGAN.rpcLog === JARINGAN.rpc) return utama
  klienLogTerpisah ??= createPublicClient({ transport: http(JARINGAN.rpcLog, { retryCount: 2 }) }) as PublicClient
  return klienLogTerpisah
}

/**
 * Riwayat skor dari BLOCKCHAIN: event `IndeksDiperbarui` (skor, status, tiap update) dan `SiagaBerubah`
 * (sakelar menyala/padam) milik kontrak indeks. Tidak ada angka yang dikarang: kalau event tidak bisa dibaca,
 * layar mengatakannya terus terang.
 * `kunci` = waktu update terakhir: riwayat dibaca ulang hanya kalau ada update baru.
 */
export function useRiwayat(kunci: number): DataRiwayat {
  const client = klienLog(usePublicClient() as PublicClient | undefined)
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
      const { updates, ubah } = await bacaEventBertahap(client, alamat, blokAwal, JARINGAN.rentangLog, MAKS_RIWAYAT)
      return { butir: susunRiwayat(updates, ubah, MAKS_RIWAYAT), jumlahUpdate: Math.min(updates.length, MAKS_RIWAYAT) }
    },
  })
  if (!tersedia) return { keadaan: 'tidak-tersedia' }
  if (q.error) return { keadaan: 'gagal', pesan: String(q.error.message ?? '') }
  if (!q.data) return { keadaan: 'memuat' }
  return { keadaan: 'siap', ...q.data }
}
