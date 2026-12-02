// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PapanCuaca } from '../src/komponen/PapanCuaca'
import { TabelSaham } from '../src/komponen/TabelSaham'
import { Kaki } from '../src/komponen/Tentang'
import type { Rincian, Ringkasan } from '../src/lib/indeks'

afterEach(cleanup)

const WAKTU = 1_795_514_376
const dasar: Ringkasan = {
  skor: 0,
  status: 'Cerah',
  waktuUpdateTerakhir: WAKTU,
  jumlahBermasalah: 0,
  jumlahSegar: 9,
  hitunganSiaga: 0,
  hitunganPadam: 1,
  siagaAktif: false,
  jumlahPoolLemah: 0,
  pasarBuka: true,
}

function papan(r: Ringkasan, opsi: { tutup?: boolean; waktu?: number; bahasa?: 'en' | 'id' } = {}) {
  return render(
    <PenyediaBahasa awal={opsi.bahasa ?? 'en'}>
      <PapanCuaca r={r} bursaTutup={opsi.tutup ?? false} waktuBlok={opsi.waktu ?? WAKTU + 120} />
    </PenyediaBahasa>,
  )
}

describe('Papan cuaca', () => {
  it('jumlah data pool lemah SELALU terlihat di samping status, walau 0', () => {
    papan(dasar)
    const kartu = screen.getByTestId('kartu-status')
    expect(within(kartu).getByTestId('jumlah-pool-lemah').textContent).toBe('0 weak pool readings')
    expect(within(kartu).getByTestId('nama-status').textContent).toBe('Clear')
  })

  it('"Cerah dengan pool lemah" tampil berbeda dari "Cerah" biasa', () => {
    papan({ ...dasar, jumlahPoolLemah: 2 })
    const kartu = screen.getByTestId('kartu-status')
    expect(kartu.dataset.varian).toBe('cerah-lemah')
    expect(kartu.className).toContain('varian-cerah-lemah')
    expect(screen.getByTestId('nama-status').textContent).toBe('Clear — with 2 weak pool readings')
    expect(screen.getByTestId('peringatan-lemah')).toBeTruthy()
  })

  it('sesi 9K: umur update negatif (jam blok situs tertinggal) tampil "just now", bukan "never"', () => {
    papan(dasar, { waktu: WAKTU - 1800 })
    expect(screen.getByTestId('update-terakhir').textContent).toBe('just now')
    cleanup()
    papan(dasar, { waktu: WAKTU - 1800, bahasa: 'id' })
    expect(screen.getByTestId('update-terakhir').textContent).toBe('baru saja')
  })

  it('sesi 9K: "never" hanya kalau belum pernah ada update', () => {
    papan({ ...dasar, waktuUpdateTerakhir: 0 })
    expect(screen.getByTestId('update-terakhir').textContent).toContain('never')
    cleanup()
    papan({ ...dasar, waktuUpdateTerakhir: 0 }, { bahasa: 'id' })
    expect(screen.getByTestId('update-terakhir').textContent).toContain('belum pernah')
  })

  it('"Cerah" biasa tidak punya peringatan pool lemah', () => {
    papan(dasar)
    expect(screen.getByTestId('kartu-status').dataset.varian).toBe('cerah')
    expect(screen.queryByTestId('peringatan-lemah')).toBeNull()
  })

  it('skor dan jumlah saham bermasalah tetap terlihat saat sirene padam (keputusan pemilik nomor 5)', () => {
    papan({ ...dasar, status: 'Waspada', skor: 60, jumlahBermasalah: 6, jumlahSegar: 10, hitunganSiaga: 3 })
    expect(screen.getByTestId('skor').textContent).toBe('60')
    expect(screen.getByTestId('bermasalah').textContent).toBe('6 of 10 counted')
    expect(screen.getByTestId('sakelar').textContent).toBe('off')
  })

  it('Siaga: sakelar menyala, dan "Toward all-clear" tampil', () => {
    papan({ ...dasar, status: 'Siaga', siagaAktif: true, skor: 50, jumlahBermasalah: 5, hitunganPadam: 2 })
    expect(screen.getByTestId('kartu-status').dataset.varian).toBe('siaga')
    expect(screen.getByTestId('sakelar').textContent).toBe('ON')
    expect(screen.getByTestId('hitungan-padam').textContent).toMatch(/Toward all-clear.*2 of 4 updates/)
  })

  it('"Toward all-clear" TIDAK tampil saat sirene padam', () => {
    papan(dasar)
    expect(screen.queryByTestId('hitungan-padam')).toBeNull()
  })

  it('label "Stocks with a warning sign", dan status memakai teks + ikon (bukan hanya warna)', () => {
    papan({ ...dasar, status: 'Waspada', skor: 30, jumlahBermasalah: 3 })
    expect(screen.getByText('Stocks with a warning sign')).toBeTruthy()
    expect(screen.getByTestId('nama-status').textContent).toBe('Caution')
    expect(screen.getByTestId('kartu-status').querySelector('.ikon-status svg')).toBeTruthy()
  })

  it('akhir pekan dan hari libur dibedakan', () => {
    papan({ ...dasar, status: 'TidakDiketahui' }, { tutup: true })
    expect(screen.getByTestId('pasar').textContent).toBe('Closed (weekend)')
    cleanup()
    papan({ ...dasar, status: 'TidakDiketahui', pasarBuka: false })
    expect(screen.getByTestId('pasar').textContent).toMatch(/reference prices not moving/)
  })

  it('update terakhir lebih dari 2 jam ditandai basi', () => {
    papan(dasar, { waktu: WAKTU + 2 * 3600 + 60 })
    expect(screen.getByTestId('update-terakhir').textContent).toMatch(/stale/)
  })

  it('Bahasa Indonesia', () => {
    papan({ ...dasar, jumlahPoolLemah: 1 }, { bahasa: 'id' })
    expect(screen.getByTestId('nama-status').textContent).toBe('Cerah — dengan 1 data pool lemah')
  })
})

describe('Tabel per saham', () => {
  const baris = (ubah: Partial<Rincian>): Rincian => ({
    simbol: 'NVDAc',
    token: '0xb20000000000000000000078ee7ce2fE4908108C',
    hargaResmi: 157_54000000n,
    waktuResmi: WAKTU - 180,
    hargaPasar: 158_91000000n,
    kedalaman: 9_767_000000n,
    totalPasokan: 0n,
    dihitung: true,
    murah: false,
    dijeda: false,
    bermasalah: false,
    poolLemah: false,
    ...ubah,
  })

  it('menampilkan tanda pool lemah dan tanda jeda', () => {
    render(
      <PenyediaBahasa awal="en">
        <TabelSaham
          rincian={[baris({ poolLemah: true }), baris({ simbol: 'AAPLc', token: '0x1', dijeda: true, bermasalah: true })]}
          waktuBlok={WAKTU}
        />
      </PenyediaBahasa>,
    )
    expect(screen.getByTestId('lemah-NVDAc').textContent).toBe('weak pool')
    expect(within(screen.getByTestId('baris-NVDAc')).getAllByText('—').length).toBeGreaterThan(0)
    expect(screen.getByTestId('jeda-AAPLc').textContent).toBe('PAUSED')
  })
})

describe('Kaki halaman', () => {
  it('selalu memuat "bukan nasihat keuangan", pernyataan tidak berafiliasi, dan tautan kelemahan', () => {
    render(
      <PenyediaBahasa awal="en">
        <Kaki />
      </PenyediaBahasa>,
    )
    const kaki = screen.getByTestId('kaki')
    expect(kaki.textContent).toMatch(/Not financial advice/)
    expect(kaki.textContent).toMatch(/Not affiliated with/)
    expect(within(kaki).getByText('Known weaknesses').getAttribute('href')).toBe('#kelemahan')
  })
})
