// Pembaca riwayat bertahap (sesi 7D): RPC membatasi rentang eth_getLogs, jadi event dibaca mundur per potongan.
// Klien tiruan: mencatat setiap rentang yang diminta dan MENOLAK rentang yang lebih besar dari batas.
import { describe, expect, it } from 'vitest'
import { bacaEventBertahap, type KlienLog } from '../src/lib/useRiwayat'
import { DAFTAR_JARINGAN, JARINGAN_AKTIF } from '../src/konfigurasi'

const ALAMAT = '0x36DbBf8e5D376A537d69Da99b076ABffb51A9151'

function klienTiruan(ujung: bigint, batas: bigint, event: { blok: bigint; nama: string; args: Record<string, unknown> }[]) {
  const diminta: [bigint, bigint][] = []
  const klien = {
    getBlockNumber: async () => ujung,
    getContractEvents: async ({ fromBlock, toBlock }: { fromBlock: bigint; toBlock: bigint }) => {
      if (toBlock - fromBlock + 1n > batas) throw new Error('exceed maximum block range')
      diminta.push([fromBlock, toBlock])
      return event.filter((e) => e.blok >= fromBlock && e.blok <= toBlock).map((e) => ({ eventName: e.nama, args: e.args }))
    },
  } as unknown as KlienLog
  return { klien, diminta }
}

const upd = (blok: bigint, n: number) => ({ blok, nama: 'IndeksDiperbarui', args: { nomorUpdate: n, waktu: 1000 + n, skor: 90, status: 0 } })

describe('bacaEventBertahap', () => {
  it('tanpa event: membaca mundur sampai blok awal, tiap potongan dalam batas, tanpa celah atau tumpang', async () => {
    const { klien, diminta } = klienTiruan(250_000n, 49_999n, [])
    const h = await bacaEventBertahap(klien, ALAMAT, 100_000n, 49_999n, 32)
    expect(h.updates).toEqual([])
    expect(diminta[0][1]).toBe(250_000n)
    expect(diminta[diminta.length - 1][0]).toBe(100_000n)
    for (let i = 1; i < diminta.length; i++) expect(diminta[i][1]).toBe(diminta[i - 1][0] - 1n)
    expect(h.jumlahPermintaan).toBe(4) // 150.001 blok / 49.999
  })

  it('berhenti setelah cukup update; SiagaBerubah ikut; event lain diabaikan', async () => {
    const ev = [
      ...Array.from({ length: 40 }, (_, i) => upd(200_000n + BigInt(i) * 1_000n, i + 1)),
      { blok: 239_000n, nama: 'SiagaBerubah', args: { nomorUpdate: 40, aktif: true } },
      { blok: 239_000n, nama: 'SahamDiperiksa', args: {} },
    ]
    const { klien, diminta } = klienTiruan(240_000n, 10_000n, ev)
    const h = await bacaEventBertahap(klien, ALAMAT, 100_000n, 10_000n, 32)
    expect(h.updates.length).toBeGreaterThanOrEqual(32)
    expect(Math.max(...h.updates.map((u) => u.nomorUpdate))).toBe(40)
    expect(h.ubah).toEqual([{ nomorUpdate: 40, aktif: true }])
    expect(diminta[diminta.length - 1][0]).toBeGreaterThan(100_000n) // tidak membaca sampai blok awal
  })

  it('blok terbaru sebelum blok awal: tidak ada permintaan', async () => {
    const { klien, diminta } = klienTiruan(5n, 100n, [])
    const h = await bacaEventBertahap(klien, ALAMAT, 10n, 100n, 32)
    expect(h.jumlahPermintaan).toBe(0)
    expect(diminta).toEqual([])
  })
})

describe('konfigurasi jaringan (sesi 7D)', () => {
  it('uji berjalan di fork lokal; fork membaca log dari RPC fork', () => {
    expect(JARINGAN_AKTIF).toBe('fork-lokal')
    const f = DAFTAR_JARINGAN['fork-lokal']
    expect(f.rpcLog).toBe(f.rpc)
  })

  it('mainnet berisi alamat terpasang dan blok pasang IndeksCuaca', () => {
    const m = DAFTAR_JARINGAN['base-mainnet']
    expect(m.indeks).toBe('0x36DbBf8e5D376A537d69Da99b076ABffb51A9151')
    expect(m.pintu).toBe('0x2cfa3a1202677aCf555F03a51A52fB2978D08c57')
    expect(m.blokAwalLog).toBe(63_311_800n)
    expect(m.rentangLog).toBeLessThan(50_000n)
    expect(m.rpcLog).not.toBe(m.rpc) // RPC publik Base menolak eth_getLogs
  })
})
