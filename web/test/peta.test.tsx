// @vitest-environment jsdom
// UJI PETA CUACA STASIUN (halaman pembuka, sesi poles 3). Tanpa fork: data dibuat-buat; yang diuji adalah bahwa
// bentuk, warna, kartu, dan pusaran mengikuti tanda DARI KONTRAK, dan bahwa gerak mati saat "kurangi gerakan".
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { PenyediaBahasa } from '../src/lib/bahasa'
import type { Rincian, Ringkasan } from '../src/lib/indeks'
import { LATAR, PAPAN, arahAngin, garisAngin, garisLatar, jenisStasiun, titikPapan } from '../src/lib/peta'
import { TabelSaham } from '../src/komponen/TabelSaham'
import { RiwayatSkor } from '../src/komponen/RiwayatSkor'
import { KANTOR_PUSAT } from '../src/data/kantor-pusat'
import { JALUR_AS, LEBAR_PETA, TINGGI_PETA } from '../src/data/peta-as'
import { SAHAM } from '../src/konfigurasi'
import { PapanCuaca } from '../src/komponen/PapanCuaca'
import { DAERAH_KARTU, susunStasiun } from '../src/komponen/PetaStasiun'
import { SpandukSimulasi } from '../src/komponen/Kepala'
import { en } from '../src/teks/en'

afterEach(() => {
  cleanup()
  // @ts-expect-error: kembalikan jsdom ke keadaan tanpa matchMedia
  delete window.matchMedia
})

function aturKurangiGerak(aktif: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: aktif && q.includes('prefers-reduced-motion: reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

const SENIN = Date.UTC(2026, 10, 23, 15, 0) / 1000
const ringkasan: Ringkasan = {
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
const saham = (simbol: string, ubah: Partial<Rincian> = {}): Rincian => ({
  simbol,
  token: '0x' + simbol,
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
/** Kesepuluh saham; `ubah` mengganti sebagian. */
const sepuluh = (ubah: Record<string, Partial<Rincian>> = {}) => SAHAM.map((s) => saham(s.simbol, ubah[s.simbol]))
const tampil = (rincian: Rincian[], r: Ringkasan = ringkasan) =>
  render(
    <PenyediaBahasa awal="en">
      <PapanCuaca r={r} bursaTutup={false} waktuBlok={SENIN} rincian={rincian} />
    </PenyediaBahasa>,
  )
const halaman = () => screen.getByTestId('kartu-catatan').dataset.halaman

// ===================================================================================================
describe('1. data peta dan kota kantor pusat', () => {
  it('garis tepi Amerika Serikat ada di dalam situs (bukan dari server luar), dengan ukuran kotak yang wajar', () => {
    expect(JALUR_AS.length).toBeGreaterThan(5000)
    expect(JALUR_AS).toMatch(/^M[\d.]+ [\d.]+L/)
    expect(LEBAR_PETA).toBe(1000)
    expect(TINGGI_PETA).toBeGreaterThan(550)
    expect(TINGGI_PETA).toBeLessThan(700)
  })

  it('kesepuluh saham punya kota kantor pusat dengan sumber resmi (SEC), dan semuanya di dalam papan', () => {
    for (const { simbol } of SAHAM) {
      const k = KANTOR_PUSAT[simbol]
      expect(k, simbol).toBeTruthy()
      expect(k.kota).toMatch(/, (California|Washington|Texas|Virginia)$/)
      if (k.dipastikan) expect(k.sumber).toMatch(/https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\//)
      const p = titikPapan(k.bujur, k.lintang)
      expect(p.x).toBeGreaterThan(0)
      expect(p.x).toBeLessThan(PAPAN.lebar)
      expect(p.y).toBeGreaterThan(0)
      expect(p.y).toBeLessThan(PAPAN.tinggi)
    }
  })

  it('proyeksi masuk akal: Seattle di barat laut Austin; Tysons di timur; lima kota Teluk San Francisco berdekatan', () => {
    const p = (s: string) => titikPapan(KANTOR_PUSAT[s].bujur, KANTOR_PUSAT[s].lintang)
    expect(p('AMZNc').x).toBeLessThan(p('TSLAc').x)
    expect(p('AMZNc').y).toBeLessThan(p('TSLAc').y)
    expect(p('MSTRc').x).toBeGreaterThan(p('TSLAc').x)
    expect(p('SPCXc').y).toBeGreaterThan(p('TSLAc').y)
    for (const s of ['GOOGLc', 'METAc', 'NVDAc', 'SNDKc']) expect(Math.hypot(p(s).x - p('AAPLc').x, p(s).y - p('AAPLc').y)).toBeLessThan(4)
  })

  it('tidak ada stasiun (titik kota maupun tombolnya) yang tertutup kartu catatan', () => {
    const tertutup = (t: { x: number; y: number }) => t.x >= DAERAH_KARTU.kiri && t.y <= DAERAH_KARTU.bawah
    for (const st of susunStasiun(sepuluh())) {
      expect(tertutup(st), `titik kota ${st.s.simbol}`).toBe(false)
      if (st.tata.tombol) expect(tertutup(st.tata.tombol), `tombol ${st.s.simbol}`).toBe(false)
    }
  })
})

// ===================================================================================================
describe('2. bentuk dan warna stasiun mengikuti tanda kontrak', () => {
  it('jenisStasiun: bertanda → segitiga; tidak dihitung atau pool lemah → putus-putus; selebihnya → lingkaran', () => {
    expect(jenisStasiun(saham('X'))).toBe('biasa')
    expect(jenisStasiun(saham('X', { bermasalah: true, murah: true }))).toBe('bertanda')
    expect(jenisStasiun(saham('X', { bermasalah: true, dijeda: true }))).toBe('bertanda')
    expect(jenisStasiun(saham('X', { dihitung: false }))).toBe('tanpa')
    expect(jenisStasiun(saham('X', { poolLemah: true }))).toBe('tanpa')
    // tanda kontrak menang: dijeda + pool lemah tetap segitiga
    expect(jenisStasiun(saham('X', { bermasalah: true, dijeda: true, poolLemah: true }))).toBe('bertanda')
  })

  it('10 stasiun = 10 tombol berlabel; bentuk + tulisan sesuai keadaan; "not counted" dan pool lemah TIDAK PERNAH hijau', () => {
    tampil(
      sepuluh({
        AAPLc: { dihitung: false },
        TSLAc: { poolLemah: true, hargaPasar: 0n },
        METAc: { dijeda: true, bermasalah: true },
        MSFTc: { murah: true, bermasalah: true, hargaPasar: 96_00000000n },
      }),
    )
    const tombol = within(screen.getByTestId('peta-stasiun')).getAllByRole('button')
    expect(tombol).toHaveLength(10)
    for (const b of tombol) expect(b.getAttribute('aria-label')).toMatch(/^Station [A-Z]+c, .+\. /)

    const st = (s: string) => screen.getByTestId(`stasiun-${s}`)
    // dihitung dan tidak bermasalah: lingkaran hijau, dengan angka selisih
    expect(st('NVDAc').dataset.jenis).toBe('biasa')
    expect(st('NVDAc').querySelector('circle.bentuk-biasa')).toBeTruthy()
    expect(st('NVDAc').textContent).toBe('NVDAc +1.00%')
    expect(st('NVDAc').getAttribute('aria-label')).toBe('Station NVDAc, Santa Clara, California. Counted, no warning sign. +1.00%')
    // tidak dihitung dan pool lemah: lingkaran putus-putus abu, tidak pernah bentuk/warna hijau, tanpa angka selisih
    for (const s of ['AAPLc', 'TSLAc']) {
      expect(st(s).dataset.jenis).toBe('tanpa')
      expect(st(s).querySelector('circle.bentuk-tanpa')).toBeTruthy()
      expect(st(s).querySelector('.bentuk-biasa')).toBeNull()
      expect(st(s).textContent).not.toMatch(/%/)
      expect(st(s).getAttribute('aria-label')).toMatch(/Not counted or weak pool reading/)
    }
    expect(st('AAPLc').textContent).toBe('AAPLc not counted')
    expect(st('TSLAc').textContent).toBe('TSLAc weak pool')
    // ditandai kontrak: segitiga (path), dengan tulisan
    for (const s of ['METAc', 'MSFTc']) {
      expect(st(s).dataset.jenis).toBe('bertanda')
      expect(st(s).querySelector('path.bentuk-bertanda')).toBeTruthy()
      expect(st(s).querySelector('.bentuk-biasa')).toBeNull()
      expect(st(s).getAttribute('aria-label')).toMatch(/Flagged by the contract/)
    }
    expect(st('METAc').textContent).toBe('METAc PAUSED')
    expect(st('MSFTc').textContent).toBe('MSFTc -4.00%')
  })

  it('warna hijau TIDAK mengikuti hitungan peramban: selisih kecil tetapi tidak dihitung tetap putus-putus', () => {
    tampil(sepuluh({ GOOGLc: { dihitung: false, hargaPasar: 100_00000000n } }))
    expect(screen.getByTestId('stasiun-GOOGLc').dataset.jenis).toBe('tanpa')
  })

  it('keterangan jujur dan legenda tertulis; gambar SVG disembunyikan dari pembaca layar', () => {
    tampil(sepuluh())
    expect(screen.getByTestId('keterangan-pin').textContent).toBe(
      'Pins mark company headquarters, for orientation only. Location is not part of the index.',
    )
    expect(screen.getByTestId('keterangan-angin').textContent).toBe('Wind lines redraw the same flags as a picture; they are not market data.')
    const peta = screen.getByTestId('peta-stasiun')
    for (const k of [en.peta.legendaBertanda, en.peta.legendaBiasa, en.peta.legendaTanpa]) expect(peta.textContent).toContain(k)
    expect(screen.getByTestId('peta-gambar').getAttribute('aria-hidden')).toBe('true')
  })
})

// ===================================================================================================
describe('3. kartu catatan berganti halaman', () => {
  it('awalnya ringkasan "Market weather": skor, saham bertanda, pasar, sakelar, lampu', () => {
    tampil(sepuluh())
    expect(halaman()).toBe('ringkasan')
    const kartu = within(screen.getByTestId('kartu-catatan'))
    for (const id of ['skor', 'bermasalah', 'pasar', 'sakelar', 'hitungan-siaga', 'update-terakhir']) expect(kartu.getByTestId(id)).toBeTruthy()
    expect(screen.getByTestId('halaman-kartu').textContent).toBe('Summary')
    expect(screen.queryByTestId('rincian-stasiun')).toBeNull()
  })

  it('kursor di atas stasiun: kartu berganti ke rincian saham itu; kursor pergi: kembali ke ringkasan', () => {
    tampil(sepuluh({ NVDAc: { hargaResmi: 157_54000000n, hargaPasar: 158_91000000n, kedalaman: 9_767_000000n } }))
    fireEvent.pointerEnter(screen.getByTestId('stasiun-NVDAc'))
    expect(halaman()).toBe('NVDAc')
    const kartu = within(screen.getByTestId('kartu-catatan'))
    expect(kartu.getByTestId('rincian-stasiun').dataset.simbol).toBe('NVDAc')
    expect(kartu.getByTestId('kartu-harga-resmi').textContent).toBe('$157.54')
    expect(kartu.getByTestId('kartu-harga-pool').textContent).toBe('$158.91')
    expect(kartu.getByTestId('kartu-selisih').textContent).toBe('+0.87%')
    expect(kartu.getByTestId('kartu-kedalaman').textContent).toBe('9,767 USDC')
    expect(kartu.getByTestId('kartu-tanda').textContent).toBe('no flag')
    expect(kartu.getByTestId('kartu-kota').textContent).toBe('Santa Clara, California')
    expect(screen.getByTestId('halaman-kartu').textContent).toBe('Station 7 of 10')
    // kaca pembesar pindah ke stasiun itu, dan stasiun aktif ditandai
    expect(screen.getByTestId('kaca-pembesar').dataset.stasiun).toBe('NVDAc')
    expect(screen.getByTestId('kaca-pembesar').dataset.aktif).toBe('true')
    expect(screen.getByTestId('kaca-pembesar').querySelectorAll('.cincin-pilih')).toHaveLength(1)
    expect(screen.getByTestId('stasiun-NVDAc').dataset.aktif).toBe('true')
    fireEvent.pointerLeave(screen.getByTestId('stasiun-NVDAc'))
    expect(halaman()).toBe('ringkasan')
    expect(screen.getByTestId('kaca-pembesar').dataset.aktif).toBe('false')
    expect(screen.getByTestId('kaca-pembesar').querySelector('.cincin-pilih')).toBeNull()
  })

  it('tanda dari kontrak tertulis di kartu: discounted, PAUSED, weak pool, not counted', () => {
    tampil(
      sepuluh({
        AAPLc: { dihitung: false },
        TSLAc: { poolLemah: true, hargaPasar: 0n },
        METAc: { dijeda: true, bermasalah: true },
        MSFTc: { murah: true, bermasalah: true, hargaPasar: 96_00000000n },
      }),
    )
    const tanda = (s: string) => {
      fireEvent.pointerEnter(screen.getByTestId(`stasiun-${s}`))
      const teks = screen.getByTestId('kartu-tanda').textContent
      fireEvent.pointerLeave(screen.getByTestId(`stasiun-${s}`))
      return teks
    }
    expect(tanda('MSFTc')).toBe('discounted ≥3%')
    expect(tanda('METAc')).toBe('PAUSED')
    expect(tanda('TSLAc')).toBe('weak pool')
    expect(tanda('AAPLc')).toBe('not counted')
    // pool lemah dan tidak dihitung: selisih tidak ditulis sebagai angka
    fireEvent.pointerEnter(screen.getByTestId('stasiun-TSLAc'))
    expect(screen.getByTestId('kartu-selisih').textContent).toBe('—')
    expect(screen.getByTestId('kartu-harga-pool').textContent).toBe('—')
  })

  it('keyboard: Tab (fokus) menampilkan rincian; Enter/klik memilih dan menetap setelah fokus pergi; klik lagi melepas', () => {
    tampil(sepuluh())
    const amzn = screen.getByTestId('stasiun-AMZNc')
    fireEvent.focus(amzn)
    expect(halaman()).toBe('AMZNc')
    fireEvent.blur(amzn)
    expect(halaman()).toBe('ringkasan')
    // Enter atau Spasi pada <button> = klik
    fireEvent.focus(amzn)
    fireEvent.click(amzn)
    fireEvent.blur(amzn)
    expect(halaman()).toBe('AMZNc')
    expect(amzn.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(amzn)
    expect(halaman()).toBe('ringkasan')
    expect(amzn.getAttribute('aria-pressed')).toBe('false')
  })

  it('tombol ‹ ›: ringkasan → stasiun 1 → … → stasiun 10 → ringkasan, dan mundur', () => {
    tampil(sepuluh())
    const maju = screen.getByTestId('kartu-berikutnya')
    const mundur = screen.getByTestId('kartu-sebelumnya')
    expect(maju.getAttribute('aria-label')).toBe('Next station')
    expect(mundur.getAttribute('aria-label')).toBe('Previous station')
    const urutan: (string | undefined)[] = []
    for (let i = 0; i < 11; i++) {
      fireEvent.click(maju)
      urutan.push(halaman())
    }
    expect(urutan).toEqual([...SAHAM.map((s) => s.simbol), 'ringkasan'])
    fireEvent.click(mundur)
    expect(halaman()).toBe('TSLAc')
    expect(screen.getByTestId('halaman-kartu').textContent).toBe('Station 10 of 10')
    expect(screen.getByTestId('stasiun-TSLAc').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(mundur)
    expect(halaman()).toBe('SPCXc')
    for (let i = 0; i < 9; i++) fireEvent.click(mundur)
    expect(halaman()).toBe('ringkasan')
  })
})

// ===================================================================================================
describe('4. garis angin dan pusaran', () => {
  it('tanpa stasiun bertanda: arus tenang ke timur, tidak ada pusaran', () => {
    const garis = garisAngin([])
    expect(garis.length).toBeGreaterThan(15)
    for (const g of garis) {
      expect(g.berakhirDi).toBeNull()
      for (let i = 1; i < g.titik.length; i++) expect(g.titik[i][0]).toBeGreaterThan(g.titik[i - 1][0]) // selalu maju ke timur
      expect(g.titik[g.titik.length - 1][0]).toBeGreaterThan(PAPAN.lebar)
    }
    tampil(sepuluh())
    expect(screen.getByTestId('peta-stasiun').dataset.pusaran).toBe('0')
    expect(screen.queryAllByTestId(/^pusaran-/)).toHaveLength(0)
    expect(screen.getByTestId('garis-angin').querySelector('.tertangkap')).toBeNull()
  })

  it('dengan pusaran: arah angin berputar di sekitarnya, dan ada garis yang tertangkap', () => {
    const pusat = { x: 300, y: 300, kuat: 1 }
    // di utara pusat angin berbalik ke barat; di selatan tetap ke timur (putaran berlawanan arah jarum jam)
    expect(arahAngin(300, 280, [pusat])[0]).toBeLessThan(0)
    expect(arahAngin(300, 320, [pusat])[0]).toBeGreaterThan(0)
    // jauh dari pusat: kembali tenang ke timur
    expect(arahAngin(40, 40, [pusat])[0]).toBeGreaterThan(0.9)
    const garis = garisAngin([pusat])
    expect(garis.some((g) => g.berakhirDi === 0)).toBe(true)
    expect(garis.some((g) => g.berakhirDi === null)).toBe(true)
  })

  it('pusaran HANYA di stasiun yang ditandai kontrak (bukan di "not counted" atau pool lemah)', () => {
    tampil(
      sepuluh({
        AMZNc: { dijeda: true, bermasalah: true },
        TSLAc: { murah: true, bermasalah: true, hargaPasar: 95_00000000n },
        AAPLc: { dihitung: false },
        NVDAc: { poolLemah: true, hargaPasar: 0n },
      }),
    )
    expect(screen.getAllByTestId(/^pusaran-/).map((e) => e.dataset.testid)).toEqual(['pusaran-AMZNc', 'pusaran-TSLAc'])
    expect(screen.getByTestId('peta-stasiun').dataset.pusaran).toBe('2') // Seattle dan Austin: dua lokasi
    expect(screen.getByTestId('garis-angin').querySelector('.tertangkap')).toBeTruthy()
  })

  it('stasiun bertanda di kota yang berimpit digabung menjadi satu pusaran', () => {
    tampil(sepuluh({ AAPLc: { dijeda: true, bermasalah: true }, GOOGLc: { dijeda: true, bermasalah: true }, NVDAc: { dijeda: true, bermasalah: true } }))
    expect(screen.getAllByTestId(/^pusaran-/)).toHaveLength(3)
    expect(screen.getByTestId('peta-stasiun').dataset.pusaran).toBe('1') // tiga stasiun, satu lokasi (Teluk San Francisco)
  })
})

// ===================================================================================================
describe('4b. garis angin LATAR halaman pembuka (sesi poles 4)', () => {
  it('tenang: setiap garis selalu maju ke timur; fungsinya tidak menerima pusaran sama sekali', () => {
    const garis = garisLatar()
    expect(garis.length).toBeGreaterThan(30)
    expect(garisLatar.length).toBe(0) // tidak ada parameter wajib: tidak ada cara memasukkan pusaran
    for (const g of garis) for (let i = 1; i < g.length; i++) expect(g[i][0]).toBeGreaterThan(g[i - 1][0])
    // membentang jauh di kiri dan kanan papan peta (selebar layar)
    expect(Math.min(...garis.flat().map((t) => t[0]))).toBeLessThanOrEqual(LATAR.kiri)
    expect(Math.max(...garis.flat().map((t) => t[0]))).toBeGreaterThanOrEqual(LATAR.kanan)
  })

  it('bersambung dengan garis peta: garis latar berakhir tepat di titik awal garis peta (tepi kiri papan)', () => {
    const awalPeta = garisAngin([]).map((g) => g.titik[0])
    const ujungLatar = garisLatar()
      .map((g) => g[g.length - 1])
      .filter(([x]) => x === 0)
    for (const [x, y] of awalPeta) expect(ujungLatar.some(([lx, ly]) => lx === x && ly === y)).toBe(true)
    // dan di dalam papan sendiri garis latar tidak digambar (di sana garis peta yang bercerita)
    for (const g of garisLatar()) for (const [x, y] of g) if (y > 30 && y < PAPAN.tinggi - 30) expect(x <= 0 || x >= PAPAN.lebar).toBe(true)
  })

  it('ada di halaman pembuka, hanya hiasan, tanpa pusaran, dan TIDAK berubah oleh tanda apa pun', () => {
    tampil(sepuluh())
    const latar = screen.getByTestId('latar-angin')
    expect(latar.closest('.pembuka')).toBeTruthy()
    expect(latar.getAttribute('aria-hidden')).toBe('true')
    const tenang = [...latar.querySelectorAll('path')].map((p) => p.getAttribute('d'))
    expect(tenang.length).toBeGreaterThan(30)
    cleanup()
    tampil(sepuluh({ AMZNc: { dijeda: true, bermasalah: true }, TSLAc: { murah: true, bermasalah: true }, AAPLc: { dijeda: true, bermasalah: true } }))
    const latar2 = screen.getByTestId('latar-angin')
    expect([...latar2.querySelectorAll('path')].map((p) => p.getAttribute('d'))).toEqual(tenang)
    expect(latar2.querySelector('.tertangkap, .mata-pusaran, [data-testid^="pusaran-"]')).toBeNull()
    // pusaran tetap hanya di peta
    expect(screen.getByTestId('peta-gambar').querySelectorAll('[data-testid^="pusaran-"]')).toHaveLength(3)
  })

  it('halaman 2 dan 3 (tabel saham, riwayat) tetap kertas polos: tidak ada garis latar', () => {
    render(
      <PenyediaBahasa awal="en">
        <TabelSaham rincian={sepuluh()} waktuBlok={SENIN} />
        <RiwayatSkor data={{ keadaan: 'tidak-tersedia' }} />
      </PenyediaBahasa>,
    )
    expect(screen.queryByTestId('latar-angin')).toBeNull()
  })

  it('diam total saat "kurangi gerakan": garis latar ikut kelas gerak peta yang sama', () => {
    aturKurangiGerak(true)
    tampil(sepuluh())
    const peta = screen.getByTestId('peta-stasiun')
    expect(peta.contains(screen.getByTestId('latar-angin'))).toBe(true)
    expect(peta.className).not.toContain('jalan')
    expect(peta.dataset.jalan).toBe('false')
    cleanup()
    aturKurangiGerak(false)
    tampil(sepuluh())
    expect(screen.getByTestId('peta-stasiun').className).toContain('jalan')
  })
})

// ===================================================================================================
describe('5. gerak dan simulasi', () => {
  it('tanpa "kurangi gerakan": garis angin berjalan', () => {
    aturKurangiGerak(false)
    tampil(sepuluh())
    const peta = screen.getByTestId('peta-stasiun')
    expect(peta.dataset.gerak).toBe('aktif')
    expect(peta.dataset.jalan).toBe('true')
    expect(peta.className).toContain('jalan')
  })

  it('dengan "kurangi gerakan": garis angin diam total, jarum dan lampu tanpa transisi', () => {
    aturKurangiGerak(true)
    tampil(sepuluh({ AMZNc: { dijeda: true, bermasalah: true } }), { ...ringkasan, hitunganSiaga: 2 })
    const peta = screen.getByTestId('peta-stasiun')
    expect(peta.dataset.gerak).toBe('mati')
    expect(peta.dataset.jalan).toBe('false')
    expect(peta.className).not.toContain('jalan')
    expect(screen.getByTestId('jarum').style.transition).toBe('none')
    for (const i of [0, 1, 2, 3]) expect(screen.getByTestId(`lampu-${i}`).style.transition).toBe('none')
    // gambar tetap ada (pusaran tetap tergambar, hanya tidak bergerak)
    expect(screen.getByTestId('pusaran-AMZNc')).toBeTruthy()
  })

  it('spanduk simulasi tetap ada dan berbunyi SIMULATION (sejak sesi 9G: "SIMULATION · local fork of Base, not mainnet")', () => {
    render(
      <PenyediaBahasa awal="en">
        <SpandukSimulasi />
      </PenyediaBahasa>,
    )
    expect(screen.getByTestId('spanduk-simulasi').textContent).toMatch(/^SIMULATION · local fork of Base, not mainnet /)
    expect(screen.getByTestId('spanduk-simulasi').getAttribute('role')).toBe('status')
  })
})
