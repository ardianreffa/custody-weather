import { describe, expect, it } from 'vitest'
import {
  bacaRingkasan,
  bolehUpdate,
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

describe('selisih harga', () => {
  it('3% lebih murah', () => expect(selisihBps(100_00000000n, 97_00000000n)).toBe(-300))
  it('lebih mahal', () => expect(formatPersen(selisihBps(100_00000000n, 100_50000000n))).toBe('+0.50%'))
  it('harga tidak sah', () => expect(selisihBps(100n, 0n)).toBeNull())
})
