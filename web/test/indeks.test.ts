import { describe, expect, it } from 'vitest'
import { en } from '../src/teks/en'
import { biayaDolar } from '../src/komponen/Lanjutan'
import {
  BIAYA_TERUKUR_MAINNET,
  bacaRingkasan,
  bolehUpdate,
  formatDolar,
  formatGwei,
  formatPersen,
  keadaanPasar,
  selisihBps,
  varianStatus,
  type Ringkasan,
} from '../src/lib/indeks'

const dasar: Ringkasan = {
  skor: 0,
  status: 'Cerah',
  waktuUpdateTerakhir: 1_000_000,
  jumlahBermasalah: 0,
  jumlahSegar: 10,
  hitunganSiaga: 0,
  hitunganPadam: 1,
  siagaAktif: false,
  jumlahPoolLemah: 0,
  pasarBuka: true,
}

describe('bacaRingkasan', () => {
  it('mengikuti urutan ringkasan() di kontrak', () => {
    const r = bacaRingkasan([60, 3, 1_795_514_376n, 6, 10, 4, 0, true, 2, true])
    expect(r).toEqual({
      skor: 60,
      status: 'Siaga',
      waktuUpdateTerakhir: 1_795_514_376,
      jumlahBermasalah: 6,
      jumlahSegar: 10,
      hitunganSiaga: 4,
      hitunganPadam: 0,
      siagaAktif: true,
      jumlahPoolLemah: 2,
      pasarBuka: true,
    })
  })
})

describe('varianStatus: "Cerah dengan pool lemah" berbeda dari "Cerah"', () => {
  it('Cerah tanpa pool lemah', () => expect(varianStatus(dasar)).toBe('cerah'))
  it('Cerah dengan pool lemah', () => expect(varianStatus({ ...dasar, jumlahPoolLemah: 1 })).toBe('cerah-lemah'))
  it('Waspada dengan pool lemah', () =>
    expect(varianStatus({ ...dasar, status: 'Waspada', jumlahPoolLemah: 3 })).toBe('waspada-lemah'))
  it('Siaga tetap Siaga', () => expect(varianStatus({ ...dasar, status: 'Siaga', jumlahPoolLemah: 4 })).toBe('siaga'))
  it('Tidak diketahui', () => expect(varianStatus({ ...dasar, status: 'TidakDiketahui' })).toBe('tidak-diketahui'))
})

describe('keadaanPasar', () => {
  it('akhir pekan menang atas pasarBuka', () => expect(keadaanPasar(dasar, true)).toBe('tutup-akhir-pekan'))
  it('feed diam', () => expect(keadaanPasar({ ...dasar, pasarBuka: false }, false)).toBe('tutup-feed'))
  it('buka', () => expect(keadaanPasar(dasar, false)).toBe('buka'))
})

describe('bolehUpdate: aturan tombol "Update now"', () => {
  it('ditolak saat akhir pekan', () => expect(bolehUpdate(0, 5, true)).toEqual({ boleh: false, alasan: 'akhir-pekan' }))
  it('ditolak sebelum 30 menit', () =>
    expect(bolehUpdate(1000, 1000 + 29 * 60, false)).toEqual({ boleh: false, alasan: 'terlalu-cepat', sisaMenit: 1 }))
  it('boleh tepat 30 menit', () => expect(bolehUpdate(1000, 1000 + 30 * 60, false)).toEqual({ boleh: true }))
  it('boleh kalau belum pernah update', () => expect(bolehUpdate(0, 5, false)).toEqual({ boleh: true }))
})

describe('format biaya: dolar 2 desimal, gwei secukupnya', () => {
  it('dolar', () => {
    expect(formatDolar(0.0959)).toBe('$0.10')
    expect(formatDolar(4.6)).toBe('$4.60')
    expect(formatDolar(16)).toBe('$16.00')
    expect(formatDolar(1234.5)).toBe('$1,234.50')
  })
  it('gwei', () => {
    expect(formatGwei(1_000_000_000n)).toBe('1')
    expect(formatGwei(6_000_000n)).toBe('0.006')
    expect(formatGwei(1_234_567_890n)).toBe('1.23')
    expect(formatGwei(12_345_678n)).toBe('0.0123')
  })
  it('hasil ukur mainnet: 9,5 juta gas × 0,006 gwei × ETH $1.681,67 ≈ $0.10 per update; ×48 ≈ $4.60 per hari bursa', () => {
    const satu = biayaDolar(9_516_737n, 6_000_000n, 168_167_000_000n)
    expect(formatDolar(satu)).toBe(formatDolar(BIAYA_TERUKUR_MAINNET.perUpdate))
    // Dokumen menulis "±$4,6" (dibulatkan); hitungan persisnya $4,61.
    expect(Math.abs(satu * 48 - BIAYA_TERUKUR_MAINNET.perHariBursa)).toBeLessThan(0.05)
  })
  it('harga gas fork (±1 gwei) memberi angka menyesatkan ±$16: itulah sebabnya diberi label', () => {
    expect(formatDolar(biayaDolar(9_516_737n, 1_000_000_000n, 168_167_000_000n))).toBe('$16.00')
  })
})

describe('bentuk tunggal/jamak "minute"', () => {
  it('1 minute, 2 minutes', () => {
    expect(en.lanjutan.belum30Menit(1)).toBe('Not yet allowed: wait about 1 more minute.')
    expect(en.lanjutan.belum30Menit(2)).toBe('Not yet allowed: wait about 2 more minutes.')
    expect(en.lanjutan.belum30Menit(30)).not.toMatch(/\(s\)/)
  })
})

describe('selisih harga', () => {
  it('3% lebih murah', () => expect(selisihBps(100_00000000n, 97_00000000n)).toBe(-300))
  it('lebih mahal', () => expect(formatPersen(selisihBps(100_00000000n, 100_50000000n))).toBe('+0.50%'))
  it('harga tidak sah', () => expect(selisihBps(100n, 0n)).toBeNull())
})
