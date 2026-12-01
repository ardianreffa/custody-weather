// @vitest-environment jsdom
// UJI VISUAL (tanpa fork): barometer, batang selisih, lampu menuju sirene, riwayat skor, cara kerja, navigasi,
// perubahan status, dan "kurangi gerakan". Data dibuat-buat; yang diuji adalah bahwa gambar mengikuti data kontrak.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import { PenyediaBahasa } from '../src/lib/bahasa'
import type { Rincian, Ringkasan } from '../src/lib/indeks'
import {
  keadaanLampu,
  posisiBps,
  ruasGaris,
  sudutJarum,
  susunBatang,
  susunRiwayat,
  titikBusur,
  bursaTutupPada,
  type EventUpdate,
} from '../src/lib/visual'
import { Barometer } from '../src/komponen/Barometer'
import { TabelSaham } from '../src/komponen/TabelSaham'
import { LampuSirene } from '../src/komponen/LampuSirene'
import { RiwayatSkor } from '../src/komponen/RiwayatSkor'
import { CaraKerja } from '../src/komponen/CaraKerja'
import { Navigasi } from '../src/komponen/Navigasi'
import { SpandukSimulasi } from '../src/komponen/Kepala'
import { PapanCuaca } from '../src/komponen/PapanCuaca'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

afterEach(() => {
  cleanup()
  // @ts-expect-error: kembalikan jsdom ke keadaan tanpa matchMedia
  delete window.matchMedia
})

/** Tiru pengaturan "kurangi gerakan" di komputer pengguna. */
function aturKurangiGerak(aktif: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: aktif && q.includes('prefers-reduced-motion: reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

// Senin 23 Nov 2026 15:00 UTC (hari bursa)
const SENIN = Date.UTC(2026, 10, 23, 15, 0) / 1000
const dasar: Ringkasan = {
  skor: 0,
  status: 'Cerah',
  waktuUpdateTerakhir: SENIN,
  jumlahBermasalah: 0,
  jumlahSegar: 9,
  hitunganSiaga: 0,
  hitunganPadam: 1,
  siagaAktif: false,
  jumlahPoolLemah: 0,
  pasarBuka: true,
}

const bungkus = (isi: React.ReactNode, bahasa: 'en' | 'id' = 'en') => <PenyediaBahasa awal={bahasa}>{isi}</PenyediaBahasa>

// ===================================================================================================
describe('1. barometer skor', () => {
  it('sudut jarum sesuai skor: 0 = kiri, 25 = -45°, 50 = tegak, 100 = kanan; di luar 0–100 dipotong', () => {
    expect(sudutJarum(0)).toBe(-90)
    expect(sudutJarum(25)).toBe(-45)
    expect(sudutJarum(50)).toBe(0)
    expect(sudutJarum(100)).toBe(90)
    expect(sudutJarum(37)).toBeCloseTo(-23.4)
    expect(sudutJarum(140)).toBe(90)
    expect(sudutJarum(-5)).toBe(-90)
    // titik busur: skor 0 di kiri pusat, 50 tepat di atas, 100 di kanan
    expect(titikBusur(0, 80)).toEqual({ x: 20, y: 100 })
    expect(titikBusur(50, 80)).toEqual({ x: 100, y: 20 })
    expect(titikBusur(100, 80)).toEqual({ x: 180, y: 100 })
  })

  it('jarum di layar diputar sesuai skor, angka skor tertulis, dan ada label untuk pembaca layar', () => {
    render(bungkus(<Barometer r={{ ...dasar, status: 'Waspada', skor: 33 }} />))
    const jarum = screen.getByTestId('jarum')
    expect(jarum.style.transform).toBe(`rotate(${sudutJarum(33)}deg)`)
    expect(Number(jarum.dataset.sudut)).toBeCloseTo(-30.6)
    expect(screen.getByTestId('barometer-skor').textContent).toBe('33')
    const svg = screen.getByTestId('barometer-svg')
    expect(svg.getAttribute('role')).toBe('img')
    expect(svg.getAttribute('aria-label')).toBe('Score 33 out of 100. Caution starts at 25. The alert line is at 50.')
  })

  it('batas 25 (Caution) dan 50 (Alert line) tergambar dengan TULISAN, bukan hanya warna', () => {
    render(bungkus(<Barometer r={dasar} />))
    const teks = screen.getByTestId('barometer-svg').textContent ?? ''
    expect(teks).toContain('25 Caution')
    expect(teks).toContain('50 Alert line')
  })

  it('status Unknown: jarum redup + tulisan "tidak menilai"; skor lama TIDAK tampil sebagai bacaan berlaku', () => {
    render(bungkus(<Barometer r={{ ...dasar, status: 'TidakDiketahui', skor: 12 }} />))
    const b = screen.getByTestId('barometer')
    expect(b.dataset.tidakMenilai).toBe('true')
    expect(b.className).toContain('tidak-menilai')
    expect(screen.getByTestId('barometer-tidak-menilai').textContent).toBe('Not judging now')
    expect(b.textContent).toContain('Last score 12 is not a current reading.')
    expect(screen.queryByTestId('barometer-skor')).toBeNull()
    expect(screen.getByTestId('barometer-svg').getAttribute('aria-label')).toMatch(/not judging right now/)
  })

  it('Bahasa Indonesia', () => {
    render(bungkus(<Barometer r={{ ...dasar, status: 'TidakDiketahui', skor: 12 }} />, 'id'))
    expect(screen.getByTestId('barometer-tidak-menilai').textContent).toBe('Sedang tidak menilai')
  })
})

// ===================================================================================================
// Sejak sesi poles 2, batang selisih berada DI DALAM baris tabel saham (kolom "Difference"), bukan bagian tersendiri.
// Yang diperiksa tetap sama; tanda tertulis ("discounted ≥3%", "PAUSED") sekarang dicari di baris yang sama.
function BatangSelisih({ rincian }: { rincian: Rincian[] }) {
  return <TabelSaham rincian={rincian} waktuBlok={SENIN} />
}

describe('2. batang selisih per saham', () => {
  const saham = (ubah: Partial<Rincian>): Rincian => ({
    simbol: 'NVDAc',
    token: '0x' + Math.random().toString(16).slice(2).padEnd(40, '0'),
    hargaResmi: 100_00000000n,
    waktuResmi: SENIN - 60,
    hargaPasar: 101_00000000n,
    kedalaman: 9_000_000000n,
    totalPasokan: 0n,
    dihitung: true,
    murah: false,
    dijeda: false,
    bermasalah: false,
    poolLemah: false,
    ...ubah,
  })

  it('garis −3% ada di posisi yang benar pada skala ±6%', () => {
    expect(posisiBps(-300)).toBe(25)
    expect(posisiBps(0)).toBe(50)
    expect(posisiBps(600)).toBe(100)
    expect(posisiBps(-2000)).toBe(0) // dipotong
  })

  it('saham "not counted" dan "data pool lemah" TIDAK diberi batang biasa; ada keterangan teks', () => {
    render(
      bungkus(
        <BatangSelisih
          rincian={[
            saham({ simbol: 'AAPLc', dihitung: false, hargaPasar: 90_00000000n }), // walau harga pool ada, tetap tanpa batang
            saham({ simbol: 'TSLAc', poolLemah: true, hargaPasar: 0n }),
            saham({ simbol: 'NVDAc' }),
          ]}
        />,
      ),
    )
    const aapl = screen.getByTestId('batang-AAPLc')
    expect(aapl.dataset.jenis).toBe('tidak-dihitung')
    expect(screen.queryByTestId('isi-AAPLc')).toBeNull()
    expect(aapl.querySelector('.batang-isi')).toBeNull()
    expect(aapl.textContent).toMatch(/Not counted by the contract/)

    const tsla = screen.getByTestId('batang-TSLAc')
    expect(tsla.dataset.jenis).toBe('pool-lemah')
    expect(tsla.querySelector('.batang-isi')).toBeNull()
    expect(tsla.textContent).toMatch(/Weak pool reading/)

    expect(screen.getByTestId('batang-NVDAc').dataset.jenis).toBe('biasa')
    expect(screen.getByTestId('isi-NVDAc')).toBeTruthy()
    expect(screen.getByTestId('batang-NVDAc').textContent).toContain('+1.00%')
  })

  it('warna "murah" mengikuti tanda KONTRAK, bukan hitungan peramban (dua arah)', () => {
    render(
      bungkus(
        <BatangSelisih
          rincian={[
            // peramban menghitung −3,50%, tetapi kontrak TIDAK menandai murah → tidak merah
            saham({ simbol: 'AAPLc', hargaPasar: 96_50000000n, murah: false }),
            // peramban menghitung −2,90%, tetapi kontrak menandai murah → merah
            saham({ simbol: 'MSFTc', hargaPasar: 97_10000000n, murah: true, bermasalah: true }),
          ]}
        />,
      ),
    )
    expect(screen.getByTestId('isi-AAPLc').className).not.toContain('murah')
    expect(screen.getByTestId('batang-AAPLc').dataset.murah).toBe('false')
    expect(screen.getByTestId('isi-MSFTc').className).toContain('murah')
    expect(screen.getByTestId('batang-MSFTc').dataset.murah).toBe('true')
    expect(screen.getByTestId('baris-MSFTc').textContent).toContain('discounted ≥3%') // juga tertulis di baris itu, bukan hanya warna
    expect(screen.getByTestId('baris-AAPLc').textContent).not.toContain('discounted ≥3%')
  })

  it('panjang batang sesuai selisih; nilai di luar skala dipotong tetapi angkanya lengkap', () => {
    const b = susunBatang(saham({ hargaPasar: 97_00000000n }))
    expect(b.bps).toBe(-300)
    expect(b.dari).toBe(25)
    expect(b.sampai).toBe(50)
    const jauh = susunBatang(saham({ hargaPasar: 80_00000000n }))
    expect(jauh.terpotong).toBe(true)
    expect(jauh.dari).toBe(0)
    render(bungkus(<BatangSelisih rincian={[saham({ simbol: 'SNDKc', hargaPasar: 80_00000000n })]} />))
    expect(screen.getByTestId('batang-SNDKc').textContent).toContain('-20.00%')
    expect(screen.getByTestId('batang-SNDKc').textContent).toContain('beyond scale')
  })

  it('saham dijeda tetap diberi tulisan PAUSED', () => {
    render(bungkus(<BatangSelisih rincian={[saham({ simbol: 'METAc', dijeda: true, bermasalah: true })]} />))
    expect(screen.getByTestId('batang-METAc')).toBeTruthy() // batangnya tetap ada
    expect(screen.getByTestId('baris-METAc').textContent).toContain('PAUSED')
  })

  it('saringan (All / Flagged / Weak pool / Not counted) hanya menyembunyikan baris, dan jumlahnya tertulis', () => {
    render(
      bungkus(
        <BatangSelisih
          rincian={[
            saham({ simbol: 'AAPLc', dihitung: false }),
            saham({ simbol: 'TSLAc', poolLemah: true, hargaPasar: 0n }),
            saham({ simbol: 'METAc', dijeda: true, bermasalah: true }),
            saham({ simbol: 'NVDAc' }),
          ]}
        />,
      ),
    )
    const baris = () => within(screen.getByTestId('tabel-saham')).getAllByRole('rowheader').map((e) => e.textContent)
    expect(baris()).toEqual(['AAPLc', 'TSLAc', 'METAc', 'NVDAc'])
    expect(screen.getByTestId('saring-semua').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('saring-semua').textContent).toBe('All 4')
    expect(screen.getByTestId('saring-bertanda').textContent).toBe('Flagged 1')
    act(() => screen.getByTestId('saring-bertanda').click())
    expect(baris()).toEqual(['METAc'])
    act(() => screen.getByTestId('saring-lemah').click())
    expect(baris()).toEqual(['TSLAc'])
    act(() => screen.getByTestId('saring-tidakDihitung').click())
    expect(baris()).toEqual(['AAPLc'])
    act(() => screen.getByTestId('saring-semua').click())
    expect(baris()).toHaveLength(4)
  })

  it('saringan tanpa hasil menulis keterangan, bukan tabel kosong', () => {
    render(bungkus(<BatangSelisih rincian={[saham({ simbol: 'NVDAc' })]} />))
    act(() => screen.getByTestId('saring-lemah').click())
    expect(screen.getByTestId('saring-kosong').textContent).toBe('No stock matches this filter right now.')
  })
})

// ===================================================================================================
describe('3. lampu menuju sirene', () => {
  const lampuNyala = () => [0, 1, 2, 3].map((i) => screen.getByTestId(`lampu-${i}`).dataset.nyala)

  it('jumlah lampu menyala = hitungan kontrak; selalu 4 lampu; hitungan tertulis', () => {
    render(bungkus(<LampuSirene r={{ ...dasar, hitunganSiaga: 2 }} waktuNilaiTerakhir={SENIN} waktuBlok={SENIN + 60} />))
    expect(lampuNyala()).toEqual(['true', 'true', 'false', 'false'])
    const kotak = screen.getByTestId('hitungan-siaga')
    expect(kotak.textContent).toMatch(/Toward alert.*2 of 4 updates/)
    expect(screen.queryByTestId('hitungan-padam')).toBeNull()
    expect(screen.queryByTestId('lampu-keterangan')).toBeNull()
  })

  it('sirene menyala: diganti 4 lampu "Toward all-clear" dari hitungan menuju padam', () => {
    render(
      bungkus(
        <LampuSirene r={{ ...dasar, status: 'Siaga', siagaAktif: true, hitunganSiaga: 4, hitunganPadam: 1 }} waktuNilaiTerakhir={SENIN} waktuBlok={SENIN} />,
      ),
    )
    expect(screen.queryByTestId('hitungan-siaga')).toBeNull()
    expect(screen.getByTestId('hitungan-padam').textContent).toMatch(/Toward all-clear.*1 of 4 updates/)
    expect(lampuNyala()).toEqual(['true', 'false', 'false', 'false'])
  })

  it('hitungan dibekukan (update terakhir tidak bisa dinilai): ikon jam + "frozen, up to 2 hours" + batas waktunya', () => {
    const nilai = SENIN - 3600
    render(bungkus(<LampuSirene r={{ ...dasar, hitunganSiaga: 3 }} waktuNilaiTerakhir={nilai} waktuBlok={SENIN + 60} />))
    const kotak = screen.getByTestId('hitungan-siaga')
    expect(kotak.dataset.beku).toBe('true')
    expect(screen.getByTestId('ikon-jam')).toBeTruthy()
    expect(screen.getByTestId('lampu-beku').textContent).toMatch(/Frozen, up to 2 hours/)
    expect(screen.getByTestId('lampu-keterangan').textContent).toContain('2026-11-23 16:00 UTC') // nilai + 2 jam
    expect(lampuNyala()).toEqual(['true', 'true', 'true', 'false']) // ditahan, bukan diulang
  })

  it('sudah lewat 2 jam sejak update yang bisa dinilai: ditulis bahwa hitungan mulai dari nol di update berikutnya', () => {
    const k = keadaanLampu({ ...dasar, hitunganSiaga: 2 }, SENIN - 3 * 3600, SENIN + 60)
    expect(k.akanDiulang).toBe(true)
    render(bungkus(<LampuSirene r={{ ...dasar, hitunganSiaga: 2 }} waktuNilaiTerakhir={SENIN - 3 * 3600} waktuBlok={SENIN + 60} />))
    expect(screen.getByTestId('lampu-keterangan').textContent).toMatch(/restarts from zero at the next update/)
  })

  it('sirene menyala + update tidak bisa dinilai: ditulis bahwa hitungan menuju padam diulang', () => {
    const k = keadaanLampu({ ...dasar, siagaAktif: true, status: 'TidakDiketahui', hitunganPadam: 0 }, SENIN - 1800, SENIN)
    expect(k.tidakDinilai).toBe(true)
    expect(k.beku).toBe(false)
    render(
      bungkus(<LampuSirene r={{ ...dasar, siagaAktif: true, status: 'TidakDiketahui', hitunganPadam: 0 }} waktuNilaiTerakhir={SENIN - 1800} waktuBlok={SENIN} />),
    )
    expect(screen.getByTestId('lampu-keterangan').textContent).toMatch(/all-clear count restarted from zero/)
  })

  it('di papan cuaca: lampu dan barometer ikut tampil, jumlah pool lemah tetap di samping status', () => {
    render(bungkus(<PapanCuaca r={{ ...dasar, hitunganSiaga: 1, jumlahPoolLemah: 2 }} bursaTutup={false} waktuBlok={SENIN + 60} />))
    expect(screen.getByTestId('barometer')).toBeTruthy()
    expect(screen.getByTestId('hitungan-siaga').dataset.nyala).toBe('1')
    expect(within(screen.getByTestId('kartu-status')).getByTestId('jumlah-pool-lemah').textContent).toBe('2 weak pool readings')
  })
})

// ===================================================================================================
describe('4. riwayat skor', () => {
  const u = (nomorUpdate: number, waktu: number, skor: number, status: number): EventUpdate => ({ nomorUpdate, waktu, skor, status })
  const JUMAT = Date.UTC(2026, 10, 20, 20, 0) / 1000 // Jumat 20 Nov 2026 20:00 UTC

  it('kalender akhir pekan sama dengan kontrak: Sabtu 00:00 – Senin 01:30 UTC', () => {
    expect(bursaTutupPada(Date.UTC(2026, 10, 21, 0, 0) / 1000)).toBe(true) // Sabtu 00:00
    expect(bursaTutupPada(Date.UTC(2026, 10, 20, 23, 59) / 1000)).toBe(false) // Jumat 23:59
    expect(bursaTutupPada(Date.UTC(2026, 10, 23, 1, 29) / 1000)).toBe(true) // Senin 01:29
    expect(bursaTutupPada(Date.UTC(2026, 10, 23, 1, 30) / 1000)).toBe(false) // Senin 01:30
  })

  it('celah untuk akhir pekan, untuk jeda > 2 jam, dan untuk status Unknown (berturut-turut digabung)', () => {
    const butir = susunRiwayat(
      [
        u(1, JUMAT - 1800, 10, 1),
        u(2, JUMAT, 30, 2),
        u(3, SENIN, 30, 2), // setelah akhir pekan
        u(4, SENIN + 1800, 0, 0), // Unknown
        u(5, SENIN + 3600, 0, 0), // Unknown (digabung)
        u(6, SENIN + 5400, 55, 2),
        u(7, SENIN + 5400 + 3 * 3600, 60, 3), // jeda 3 jam di hari kerja
      ],
      [{ nomorUpdate: 7, aktif: true }],
    )
    expect(butir.map((b) => (b.jenis === 'titik' ? `#${b.nomor}` : b.alasan))).toEqual([
      '#1',
      '#2',
      'akhir-pekan',
      '#3',
      'tidak-diketahui',
      '#6',
      'tanpa-update',
      '#7',
    ])
    const unknown = butir[4]
    expect(unknown.jenis === 'celah' && unknown.update.map((x) => x.nomor)).toEqual([4, 5])
    const akhir = butir[7]
    expect(akhir.jenis === 'titik' && akhir.siaga).toBe('nyala')
    // garis terputus di setiap celah
    expect(ruasGaris(butir)).toEqual([[0, 1], [3], [5], [7]])
  })

  it('hanya `maks` update terakhir yang diambil, urut menurut nomor update', () => {
    const banyak = Array.from({ length: 50 }, (_, i) => u(50 - i, SENIN + (50 - i) * 1800, i, 1))
    const butir = susunRiwayat(banyak, [], 32)
    expect(butir).toHaveLength(32)
    expect(butir[0].jenis === 'titik' && butir[0].nomor).toBe(19)
  })

  it('grafik: titik, ruas garis terputus, celah berarsir, penanda sakelar, dan tabel teks', () => {
    const butir = susunRiwayat(
      [u(1, JUMAT, 10, 1), u(2, SENIN, 20, 1), u(3, SENIN + 1800, 0, 0), u(4, SENIN + 3600, 55, 3), u(5, SENIN + 5400, 10, 1)],
      [
        { nomorUpdate: 4, aktif: true },
        { nomorUpdate: 5, aktif: false },
      ],
    )
    render(bungkus(<RiwayatSkor data={{ keadaan: 'siap', butir, jumlahUpdate: 5 }} />))
    expect(screen.getAllByTestId('titik-riwayat')).toHaveLength(4)
    const celah = screen.getAllByTestId('celah-riwayat').map((c) => c.dataset.alasan)
    expect(celah).toEqual(['akhir-pekan', 'tidak-diketahui'])
    expect(screen.getAllByTestId('ruas-garis')).toHaveLength(1) // hanya #4–#5 yang bersambung
    expect(screen.getAllByTestId('penanda-siaga').map((p) => p.dataset.ubah)).toEqual(['nyala', 'padam'])
    expect(screen.getByTestId('grafik-riwayat').textContent).toContain('Alert ON')
    expect(screen.getByTestId('grafik-riwayat').getAttribute('aria-label')).toMatch(/bands at 25 and 50/)
    // pita 25 dan 50 berlabel
    const label = [...screen.getByTestId('grafik-riwayat').querySelectorAll('.label-sumbu')].map((e) => e.textContent)
    expect(label).toEqual(expect.arrayContaining(['25', '50']))
    // padanan teks: tabel berisi setiap update dan setiap celah
    const tabel = screen.getByTestId('tabel-riwayat')
    expect(within(tabel).getAllByRole('row')).toHaveLength(1 + 6)
    expect(tabel.textContent).toContain('weekend')
    expect(tabel.textContent).toContain('Unknown (not judging)')
  })

  it('data tidak tersedia / gagal dikatakan terus terang, tidak ada grafik karangan', () => {
    render(bungkus(<RiwayatSkor data={{ keadaan: 'tidak-tersedia' }} />))
    expect(screen.getByTestId('riwayat-skor').textContent).toMatch(/not available/)
    expect(screen.queryByTestId('grafik-riwayat')).toBeNull()
    cleanup()
    render(bungkus(<RiwayatSkor data={{ keadaan: 'gagal', pesan: 'range too large' }} />))
    expect(screen.getByTestId('riwayat-skor').textContent).toMatch(/Could not read the history/)
    expect(screen.queryByTestId('grafik-riwayat')).toBeNull()
  })

  it('baru satu update: ada keterangan bahwa garis muncul mulai update kedua', () => {
    render(bungkus(<RiwayatSkor data={{ keadaan: 'siap', butir: susunRiwayat([u(1, SENIN, 0, 1)], []), jumlahUpdate: 1 }} />))
    expect(screen.getAllByTestId('titik-riwayat')).toHaveLength(1)
    expect(screen.getByTestId('riwayat-skor').textContent).toMatch(/Only one update so far/)
  })
})

// ===================================================================================================
describe('5. cara kerja (3 langkah)', () => {
  it('stasiun cuaca (10 alat ukur) → sirene (4 update) → penjaga pintu (pernyataan paham risiko)', () => {
    render(bungkus(<CaraKerja />))
    expect(screen.getByTestId('langkah-1').textContent).toMatch(/10 instruments/)
    expect(screen.getByTestId('langkah-2').textContent).toMatch(/4 updates in a row/)
    expect(screen.getByTestId('langkah-3').textContent).toMatch(/I understand the risk.*60 seconds.*24 hours/)
    expect(screen.getByTestId('langkah-3').textContent).toMatch(/not a guarantee of safety/)
    // gambar hanya hiasan penjelas; teksnya yang dibaca pembaca layar
    for (const i of [1, 2, 3]) expect(screen.getByTestId(`langkah-${i}`).querySelector('[aria-hidden="true"] svg')).toBeTruthy()
  })
})

// ===================================================================================================
describe('6. navigasi tiga bagian', () => {
  // Sejak sesi poles 4, tanda SIMULATION tidak lagi berupa cap di baris menu: spanduk tinta di atas kepala ikut
  // menempel (diuji di test/kepala.test.tsx dan test/visual-fork.test.tsx).
  it('tiga tautan pagar biasa (situs tetap statis); tanda SIMULATION ada di spanduk, bukan di baris menu', () => {
    render(bungkus(<Navigasi />))
    const nav = screen.getByTestId('navigasi')
    expect(within(nav).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Weather', '#cuaca'],
      ['Your position', '#posisi'],
      ['About', '#tentang'],
    ])
    expect(screen.queryByTestId('nav-simulasi')).toBeNull()
    cleanup()
    render(bungkus(<SpandukSimulasi />))
    expect(screen.getByTestId('spanduk-simulasi').textContent).toMatch(/^SIMULATION · local fork of Base, not mainnet/)
  })
})

// ===================================================================================================
describe('7. gerak halus dan "kurangi gerakan"', () => {
  it('tanpa "kurangi gerakan": jarum, lampu, dan batang punya transisi', () => {
    aturKurangiGerak(false)
    render(bungkus(<PapanCuaca r={{ ...dasar, hitunganSiaga: 2 }} bursaTutup={false} waktuBlok={SENIN} />))
    expect(screen.getByTestId('jarum').style.transition).toContain('transform')
    expect(screen.getByTestId('lampu-0').style.transition).toContain('background-color')
    expect(screen.getByTestId('barometer').dataset.gerak).toBe('aktif')
  })

  it('dengan "kurangi gerakan": semua transisi mati', () => {
    aturKurangiGerak(true)
    render(
      bungkus(
        <>
          <PapanCuaca r={{ ...dasar, hitunganSiaga: 2 }} bursaTutup={false} waktuBlok={SENIN} />
          <BatangSelisih
            rincian={[
              {
                simbol: 'NVDAc',
                token: '0x1',
                hargaResmi: 100n,
                waktuResmi: SENIN,
                hargaPasar: 99n,
                kedalaman: 1n,
                totalPasokan: 0n,
                dihitung: true,
                murah: false,
                dijeda: false,
                bermasalah: false,
                poolLemah: false,
              },
            ]}
          />
        </>,
      ),
    )
    expect(screen.getByTestId('jarum').style.transition).toBe('none')
    for (const i of [0, 1, 2, 3]) expect(screen.getByTestId(`lampu-${i}`).style.transition).toBe('none')
    expect(screen.getByTestId('isi-NVDAc').style.transition).toBe('none')
    expect(screen.getByTestId('barometer').dataset.gerak).toBe('mati')
    expect(screen.getByTestId('hitungan-siaga').dataset.gerak).toBe('mati')
    expect(screen.getByTestId('batang-selisih').dataset.gerak).toBe('mati')
  })

  it('perubahan status terasa (sorotan singkat + pengumuman); dengan "kurangi gerakan" tanpa sorotan, pengumuman tetap', () => {
    vi.useFakeTimers()
    try {
      for (const kurangi of [false, true]) {
        aturKurangiGerak(kurangi)
        const { rerender } = render(bungkus(<PapanCuaca r={dasar} bursaTutup={false} waktuBlok={SENIN} />))
        expect(screen.getByTestId('status-berubah').textContent).toBe('') // tidak ada pengumuman saat pertama dimuat
        rerender(bungkus(<PapanCuaca r={{ ...dasar, status: 'Siaga', siagaAktif: true, skor: 55 }} bursaTutup={false} waktuBlok={SENIN} />))
        expect(screen.getByTestId('status-berubah').textContent).toBe('Status changed: Clear → Alert')
        expect(screen.getByTestId('status-berubah').getAttribute('aria-live')).toBe('polite')
        expect(screen.getByTestId('kartu-status').className.includes('baru-berubah')).toBe(!kurangi)
        act(() => {
          vi.advanceTimersByTime(6500)
        })
        expect(screen.getByTestId('status-berubah').textContent).toBe('')
        cleanup()
      }
    } finally {
      vi.useRealTimers()
    }
  })

  it('jarum bergerak ke skor baru (sudut ikut berubah)', () => {
    const { rerender } = render(bungkus(<Barometer r={{ ...dasar, skor: 10 }} />))
    expect(screen.getByTestId('jarum').dataset.sudut).toBe(String(sudutJarum(10)))
    rerender(bungkus(<Barometer r={{ ...dasar, skor: 60, status: 'Waspada' }} />))
    expect(screen.getByTestId('jarum').dataset.sudut).toBe(String(sudutJarum(60)))
  })
})

// ===================================================================================================
describe('teks visual dua bahasa', () => {
  it('kunci teks baru ada di EN dan ID', () => {
    for (const grup of ['navigasi', 'barometer', 'lampu', 'batang', 'riwayat', 'caraKerja'] as const) {
      expect(Object.keys(id[grup]).sort()).toEqual(Object.keys(en[grup]).sort())
    }
  })
})
