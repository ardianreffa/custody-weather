// @vitest-environment jsdom
// UJI LATAR BAGIAN (sesi poles 5): kertas milimeter hanya di "Score history"; blok jingga hanya di "About" dan
// berakhir di kartu "Contract addresses"; seluruh isi About berada di kartu catatan (lembar putih).
// jsdom tidak menggambar tata letak, jadi yang diperiksa adalah susunan elemen dan aturan gayanya. Bukti di layar:
// tangkapan web/tangkapan/sesudah-5/ dan angka yang dicetak scripts/tangkap-halaman.mjs --tengah=kartu-tentang-alamat.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PenyediaBahasa } from '../src/lib/bahasa'
import type { Rincian, Ringkasan } from '../src/lib/indeks'
import { garisTenang } from '../src/lib/peta'
import type { DataRiwayat } from '../src/lib/useRiwayat'
import { SAHAM } from '../src/konfigurasi'
import { PapanCuaca } from '../src/komponen/PapanCuaca'
import { TabelSaham } from '../src/komponen/TabelSaham'
import { RiwayatSkor } from '../src/komponen/RiwayatSkor'
import { Kaki, Tentang } from '../src/komponen/Tentang'

afterEach(cleanup)

const sini = dirname(fileURLToPath(import.meta.url))
const gaya = readFileSync(join(sini, '..', 'src', 'gaya.css'), 'utf8')
const cekKontras = readFileSync(join(sini, '..', 'scripts', 'cek-kontras.mjs'), 'utf8')
/** Isi satu aturan CSS (di antara kurung kurawal) untuk sebuah selektor. */
const aturan = (selektor: string) => new RegExp(`(?:^|\\n)${selektor.replace(/[.:#]/g, '\\$&')} \\{([^}]*)\\}`).exec(gaya)?.[1] ?? ''
const berapaKali = (teks: string) => gaya.split(teks).length - 1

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
const rincian: Rincian[] = SAHAM.map((s) => ({
  simbol: s.simbol,
  token: s.token,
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
}))
const bungkus = (isi: React.ReactNode, bahasa = 'en') => <PenyediaBahasa awal={bahasa}>{isi}</PenyediaBahasa>

// ===================================================================================================
describe('A. kertas milimeter di "Score history"', () => {
  it('ada di bagian riwayat, hanya hiasan (disembunyikan dari pembaca layar), di setiap keadaan data', () => {
    const keadaan: DataRiwayat[] = [{ keadaan: 'tidak-tersedia' }, { keadaan: 'memuat' }, { keadaan: 'siap', butir: [], jumlahUpdate: 0 }]
    for (const data of keadaan) {
      render(bungkus(<RiwayatSkor data={data} />))
      const kertas = within(screen.getByTestId('riwayat-skor')).getByTestId('kertas-milimeter')
      expect(kertas.getAttribute('aria-hidden')).toBe('true')
      expect(kertas.textContent).toBe('')
      cleanup()
    }
  })

  it('HANYA di bagian riwayat: halaman pembuka, tabel saham, About, dan kaki halaman tidak punya kisi itu', () => {
    render(
      bungkus(
        <>
          <PapanCuaca r={ringkasan} bursaTutup={false} waktuBlok={SENIN} rincian={rincian} />
          <TabelSaham rincian={rincian} waktuBlok={SENIN} />
          <Tentang />
          <Kaki />
        </>,
      ),
    )
    expect(screen.queryByTestId('kertas-milimeter')).toBeNull()
    expect(berapaKali('.kertas-milimeter {')).toBeGreaterThan(0)
  })

  it('gaya: garis halus tiap 8 px, garis lebih tegas tiap 40 px (5 kotak), warna keluarga kertas, selebar layar', () => {
    const k = aturan('.kertas-milimeter')
    expect(k).toMatch(/linear-gradient\(var\(--kisi\) 1px, transparent 1px\) 0 0 \/ 8px 8px/)
    expect(k).toMatch(/linear-gradient\(90deg, var\(--kisi\) 1px, transparent 1px\) 0 0 \/ 8px 8px/)
    expect(k).toMatch(/linear-gradient\(var\(--garis\) 1px, transparent 1px\) 0 0 \/ 40px 40px/)
    expect(k).toMatch(/linear-gradient\(90deg, var\(--garis\) 1px, transparent 1px\) 0 0 \/ 40px 40px/)
    // tepi ke tepi: jauh melewati wadah di kiri dan kanan (dipotong oleh tepi layar)
    expect(k).toMatch(/left:\s*-3000px/)
    expect(k).toMatch(/right:\s*-3000px/)
    // di belakang isi, dan tidak memakai jingga atau warna status
    expect(k).toMatch(/z-index:\s*-1/)
    expect(k).not.toMatch(/aksen|jingga|siaga|waspada|cerah/)
    // makin samar di belakang tulisan kolom kiri
    expect(k).toMatch(/mask-image/)
  })
})

// ===================================================================================================
describe('B. blok jingga dan kartu catatan di "About"', () => {
  const tampil = (bahasa = 'en') => render(bungkus(<Tentang />, bahasa))

  it('blok jingga hanya satu, di dalam About; berisi judul "About" dan empat kartu pertama', () => {
    tampil()
    expect(screen.getAllByTestId('blok-jingga')).toHaveLength(1)
    const jingga = screen.getByTestId('blok-jingga')
    expect(jingga.closest('#tentang')).toBe(screen.getByTestId('kelompok-tentang'))
    expect(jingga.parentElement).toBe(screen.getByTestId('kelompok-tentang'))
    expect(jingga.parentElement?.firstElementChild).toBe(jingga) // mulai dari paling atas bagian About
    expect(within(jingga).getByRole('heading', { level: 2 }).textContent).toBe('About')
    expect([...jingga.querySelectorAll('.kartu-tentang')].map((k) => (k as HTMLElement).dataset.kartu)).toEqual([
      'cara-kerja',
      'tentang',
      'kelemahan',
      'dokumen',
    ])
  })

  it('blok jingga BERAKHIR di kartu "Contract addresses": kartu itu ada di pita belah tepat sesudahnya', () => {
    tampil()
    const jingga = screen.getByTestId('blok-jingga')
    const belah = screen.getByTestId('pita-belah')
    expect(jingga.nextElementSibling).toBe(belah)
    expect(within(jingga).queryByTestId('daftar-alamat')).toBeNull()
    const kartu = within(belah).getByTestId('kartu-tentang-alamat')
    expect(belah.querySelectorAll('.kartu-tentang')).toHaveLength(1)
    expect(within(kartu).getByRole('heading', { level: 3 }).textContent).toBe('Contract addresses')
    expect(within(kartu).getByTestId('daftar-alamat').querySelectorAll('li')).toHaveLength(4)
    // sesudah pita belah tidak ada jingga lagi: hanya baris versi kontrak di atas kertas
    expect(belah.nextElementSibling).toBe(screen.getByTestId('versi-kontrak'))
    expect(screen.getByTestId('versi-kontrak').nextElementSibling).toBeNull()
  })

  it('gaya: jingga penuh di pita pertama; di pita belah jingga tepat sampai 50% (tengah kartu), lalu kertas', () => {
    expect(aturan('.pita-jingga::before')).toMatch(/background:\s*var\(--jingga-merek\)/)
    expect(aturan('.pita-belah::before')).toMatch(/linear-gradient\(to bottom, var\(--jingga-merek\) 50%, transparent 50%\)/)
    const latar = aturan('.pita::before')
    expect(latar).toMatch(/left:\s*-3000px/)
    expect(latar).toMatch(/right:\s*-3000px/)
    // pita belah tidak punya jarak atas/bawah sendiri, jadi 50% tingginya = tengah kartu alamat
    expect(aturan('.pita-belah')).toBe('')
    // judul "About" = tinta khusus di atas jingga
    expect(aturan('.pita-jingga > .judul-kelompok')).toMatch(/color:\s*var\(--jingga-teks\)/)
  })

  it('permukaan jingga HANYA di About: token latar jingga dipakai tepat di dua aturan itu', () => {
    expect(berapaKali('var(--jingga-merek)')).toBe(2)
    expect(berapaKali('var(--jingga-garis)')).toBe(1) // garis angin hiasan di atas jingga
    expect(berapaKali('var(--jingga-teks)')).toBe(1) // judul "About"
    // jingga ajakan (--aksen) tidak menjadi latar bagian mana pun: hanya tombol utama dan garis menu aktif
    const pemakai = [...gaya.matchAll(/\n([^\n{}]+) \{[^}]*var\(--aksen\)[^}]*\}/g)].map((m) => m[1].trim())
    // (aturan cincin stasiun punya dua selektor; yang tertangkap adalah baris selektor terakhirnya)
    expect(pemakai.sort()).toEqual(
      ['.cincin-pilih', '.navigasi a[aria-current]', ".stasiun[aria-pressed='true'] .ikon-bentuk", '.tombol-utama', '.tombol-utama:hover:not(:disabled)'].sort(),
    )
    // dan halaman lain tidak punya blok jingga
    cleanup()
    render(
      bungkus(
        <>
          <PapanCuaca r={ringkasan} bursaTutup={false} waktuBlok={SENIN} rincian={rincian} />
          <TabelSaham rincian={rincian} waktuBlok={SENIN} />
          <RiwayatSkor data={{ keadaan: 'tidak-tersedia' }} />
          <Kaki />
        </>,
      ),
    )
    expect(screen.queryByTestId('blok-jingga')).toBeNull()
    expect(screen.queryByTestId('pita-belah')).toBeNull()
    expect(document.querySelector('.pita, .kartu-tentang')).toBeNull()
  })

  it('SEMUA isi About ada di dalam kartu catatan: kepala tinta berisi sub-judul <h3>, badan = lembar putih', () => {
    tampil()
    const kartu = [...screen.getByTestId('kelompok-tentang').querySelectorAll('.kartu-tentang')] as HTMLElement[]
    expect(kartu.map((k) => k.dataset.kartu)).toEqual(['cara-kerja', 'tentang', 'kelemahan', 'dokumen', 'alamat'])
    for (const k of kartu) {
      const kepala = k.querySelector(':scope > .kepala-catatan')
      const badan = k.querySelector(':scope > .badan-kartu')
      expect(kepala, k.dataset.kartu).toBeTruthy()
      expect(badan, k.dataset.kartu).toBeTruthy()
      expect(k.children).toHaveLength(2)
      const judul = kepala!.querySelector('h3')!
      expect(judul.textContent!.length).toBeGreaterThan(5)
      expect(k.getAttribute('aria-labelledby')).toBe(judul.id)
      expect(badan!.textContent!.length).toBeGreaterThan(20)
    }
    expect(kartu.map((k) => k.querySelector('h3')!.textContent)).toEqual([
      'How it works',
      'About and known weaknesses',
      'Known weaknesses (summary)',
      'Full documents (English translations of the Indonesian originals)',
      'Contract addresses',
    ])
    // isi yang sudah ada sejak dulu, sekarang semuanya di dalam badan kartu
    for (const id of ['daftar-kelemahan', 'dokumen-lengkap', 'daftar-alamat', 'langkah-1', 'langkah-2', 'langkah-3'])
      expect(screen.getByTestId(id).closest('.badan-kartu'), id).toBeTruthy()
    // di luar kartu hanya ada judul "About" dan baris versi kontrak
    const tentang = screen.getByTestId('kelompok-tentang')
    const diLuar = [...tentang.querySelectorAll('h2, h3, p, li')].filter((e) => !e.closest('.kartu-tentang'))
    expect(diLuar.map((e) => e.textContent)).toEqual(['About', 'Contracts: v1-locked'])
  })

  it('tautan pagar tetap bekerja: #cara-kerja dan #kelemahan adalah judul di kepala kartu; kaki tetap menaut ke sana', () => {
    tampil()
    for (const id of ['cara-kerja', 'kelemahan', 'judul-tentang']) {
      const el = document.getElementById(id)!
      expect(el.tagName, id).toBe('H3')
      expect(el.closest('.kepala-catatan'), id).toBeTruthy()
    }
    expect(screen.getByTestId('cara-kerja').dataset.kartu).toBe('cara-kerja')
    cleanup()
    render(bungkus(<Kaki />))
    expect(within(screen.getByTestId('kaki')).getByText('Known weaknesses').getAttribute('href')).toBe('#kelemahan')
  })

  it('gaya kartu sama dengan kartu "Market weather": sudut, cincin tinta tipis, bayangan; kisi badan sangat samar', () => {
    const tentang = aturan('.kartu-tentang')
    const pasar = aturan('.kartu-catatan')
    for (const baris of ['border-radius: var(--sudut-catatan)', 'background: var(--kartu)', 'box-shadow: 0 0 0 1px var(--teks), var(--bayangan-angkat)']) {
      expect(tentang).toContain(baris)
      expect(pasar).toContain(baris)
    }
    // kepala kartu: blok tinta dengan tulisan warna kertas (aturan bersama .kepala-catatan)
    expect(aturan('.kepala-catatan')).toMatch(/background:\s*var\(--teks\)/)
    expect(aturan('.kepala-catatan')).toMatch(/color:\s*var\(--latar\)/)
    // kisi di badan kartu dicampur 35% saja ke warna lembar, jauh lebih samar daripada kisi kartu Market weather
    expect(aturan('.badan-kartu')).toMatch(/color-mix\(in oklab, var\(--kisi\) 35%, var\(--kartu\)\)/)
  })

  it('garis angin di atas jingga: hiasan, tenang (selalu maju ke timur), tanpa pusaran', () => {
    tampil()
    const angin = within(screen.getByTestId('blok-jingga')).getByTestId('angin-jingga')
    expect(angin.getAttribute('aria-hidden')).toBe('true')
    expect(angin.querySelectorAll('path').length).toBeGreaterThan(30)
    expect(angin.querySelector('.tertangkap, .mata-pusaran, [data-testid^="pusaran-"]')).toBeNull()
    for (const g of garisTenang(2600, 2400, 40, 24)) for (let i = 1; i < g.length; i++) expect(g[i][0]).toBeGreaterThan(g[i - 1][0])
    // tidak bergerak: tidak ada animasi pada garis di atas jingga
    expect(aturan('.angin-jingga path')).not.toMatch(/animation/)
  })

  it('dua bahasa: versi Indonesia punya susunan kartu yang sama', () => {
    tampil('id')
    const kartu = [...screen.getByTestId('kelompok-tentang').querySelectorAll('.kartu-tentang')] as HTMLElement[]
    expect(kartu.map((k) => k.dataset.kartu)).toEqual(['cara-kerja', 'tentang', 'kelemahan', 'dokumen', 'alamat'])
    expect(within(screen.getByTestId('blok-jingga')).getByRole('heading', { level: 2 }).textContent).toBe('Tentang')
  })
})

// ===================================================================================================
describe('C. warna baru diukur', () => {
  it('pasangan warna baru masuk ke scripts/cek-kontras.mjs, dan tokennya ada untuk terang DAN gelap', () => {
    expect(cekKontras).toContain("['jingga-teks', 'jingga-merek']")
    expect(cekKontras).toContain("['redup', 'latar']")
    // token ada di tiga blok: terang, gelap (dipilih), gelap (ikut pengaturan komputer)
    for (const token of ['--jingga-merek:', '--jingga-teks:', '--jingga-garis:']) expect(berapaKali(token), token).toBe(3)
    // mode gelap: jingga diredam (terakota), lebih gelap dan kurang menyala daripada jingga terang
    const nilai = [...gaya.matchAll(/--jingga-merek: oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)/g)].map((m) => [Number(m[1]), Number(m[2])])
    expect(nilai[0]).toEqual([70, 0.19])
    expect(nilai[1][0]).toBeLessThan(50)
    expect(nilai[1][1]).toBeLessThan(0.15)
    expect(nilai[2]).toEqual(nilai[1])
  })
})
