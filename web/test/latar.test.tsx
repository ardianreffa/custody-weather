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
import { JARINGAN, SAHAM } from '../src/konfigurasi'
import { PapanCuaca } from '../src/komponen/PapanCuaca'
import { TabelSaham } from '../src/komponen/TabelSaham'
import { RiwayatSkor } from '../src/komponen/RiwayatSkor'
import { Kaki, Tentang } from '../src/komponen/Tentang'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

afterEach(cleanup)

const sini = dirname(fileURLToPath(import.meta.url))
const gaya = readFileSync(join(sini, '..', 'src', 'gaya.css'), 'utf8')
const cekKontras = readFileSync(join(sini, '..', 'scripts', 'cek-kontras.mjs'), 'utf8')
/** Isi satu aturan CSS (di antara kurung kurawal) untuk sebuah selektor. */
const aturan = (selektor: string) => new RegExp(`(?:^|\\n)${selektor.replace(/[.:#]/g, '\\$&')} \\{([^}]*)\\}`).exec(gaya)?.[1] ?? ''
const berapaKali = (teks: string) => gaya.split(teks).length - 1
/** Isi blok @media untuk layar lebar (desktop). */
const desktop = /@media \(min-width: 961px\) \{([\s\S]*?)\n\}\n/.exec(gaya)?.[1] ?? ''
/** Seluruh gaya DI LUAR blok layar lebar itu (aturan dasar + aturan ponsel/layar sempit). */
const selainDesktop = gaya.replace(desktop, '')
/** Isi satu aturan di dalam blok desktop itu. */
const aturanDesktop = (selektor: string) =>
  new RegExp(`\\n  ${selektor.replace(/[.*+?^$()|[\]\\:#]/g, '\\$&')} \\{([^}]*)\\}`).exec(desktop)?.[1] ?? ''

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

  // Sejak sesi poles 5B blok jingga tidak lagi membelah kartu alamat: ia berakhir sedikit di bawah kartu
  // "Full documents", dan daftar alamat pindah ke penutup di atas kertas (lihat bagian D di bawah).
  it('blok jingga BERAKHIR di bawah kartu "Full documents": itu kartu terakhirnya, dan sesudahnya tidak ada jingga lagi', () => {
    tampil()
    const jingga = screen.getByTestId('blok-jingga')
    const kartu = [...jingga.querySelectorAll('.kartu-tentang')] as HTMLElement[]
    const terakhir = kartu[kartu.length - 1]
    expect(terakhir.dataset.kartu).toBe('dokumen')
    expect(within(terakhir).getByRole('heading', { level: 3 }).textContent).toBe(
      'Full documents (English translations of the Indonesian originals)',
    )
    expect(within(terakhir).getByTestId('dokumen-lengkap').querySelectorAll('a')).toHaveLength(2)
    // blok jingga adalah elemen terakhir bagian About: tidak ada pita lain, tidak ada pita belah
    expect(jingga.nextElementSibling).toBeNull()
    expect(jingga.parentElement?.lastElementChild).toBe(jingga)
    expect(screen.queryByTestId('pita-belah')).toBeNull()
    expect(document.querySelectorAll('.pita')).toHaveLength(1)
    // daftar alamat tidak di atas jingga, dan tidak ada kartu alamat lagi
    expect(within(jingga).queryByTestId('daftar-alamat')).toBeNull()
    expect(screen.queryByTestId('kartu-tentang-alamat')).toBeNull()
  })

  it('gaya: jingga penuh selebar layar, dengan sisa jingga 4,5 rem di bawah kartu terakhir; tidak ada pita belah', () => {
    expect(aturan('.pita-jingga::before')).toMatch(/background:\s*var\(--jingga-merek\)/)
    const latar = aturan('.pita::before')
    expect(latar).toMatch(/left:\s*-3000px/)
    expect(latar).toMatch(/right:\s*-3000px/)
    expect(latar).toMatch(/top:\s*0/)
    expect(latar).toMatch(/bottom:\s*0/)
    // jarak bawah pita = sisa jingga di bawah kartu "Full documents" (permintaan: kira-kira 4–5 rem)
    expect(aturan('.pita-jingga')).toMatch(/padding:\s*5rem 0 4\.5rem/)
    // tidak ada lagi aturan gaya untuk pita belah (kata itu hanya tersisa di catatan Hallmark di awal berkas)
    expect(berapaKali('.pita-belah')).toBe(0)
    expect(gaya).not.toMatch(/var\(--jingga-merek\) 50%/)
    // bagian About sendiri tidak menambah jarak, jadi kertas mulai tepat di akhir pita
    expect(aturan('#tentang')).toMatch(/padding:\s*0;/)
    // judul "About" = tinta khusus di atas jingga
    expect(aturan('.pita-jingga > .judul-kelompok')).toMatch(/color:\s*var\(--jingga-teks\)/)
  })

  it('permukaan jingga HANYA di About: token latar jingga dipakai tepat di SATU aturan (pita jingga)', () => {
    expect(berapaKali('var(--jingga-merek)')).toBe(1)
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
    expect(kartu.map((k) => k.dataset.kartu)).toEqual(['cara-kerja', 'tentang', 'kelemahan', 'dokumen'])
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
    ])
    // isi yang sudah ada sejak dulu, sekarang semuanya di dalam badan kartu
    for (const id of ['daftar-kelemahan', 'dokumen-lengkap', 'langkah-1', 'langkah-2', 'langkah-3'])
      expect(screen.getByTestId(id).closest('.badan-kartu'), id).toBeTruthy()
    // di luar kartu hanya ada judul "About" (alamat dan versi kontrak ada di penutup; lihat bagian D)
    const tentang = screen.getByTestId('kelompok-tentang')
    const diLuar = [...tentang.querySelectorAll('h2, h3, p, li')].filter((e) => !e.closest('.kartu-tentang'))
    expect(diLuar.map((e) => e.textContent)).toEqual(['About'])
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
    expect(kartu.map((k) => k.dataset.kartu)).toEqual(['cara-kerja', 'tentang', 'kelemahan', 'dokumen'])
    expect(within(screen.getByTestId('blok-jingga')).getByRole('heading', { level: 2 }).textContent).toBe('Tentang')
  })
})

// ===================================================================================================
describe('D. penutup di atas kertas, tepat di atas garis kaki halaman (sesi poles 5B)', () => {
  /** true kalau `a` muncul lebih dulu daripada `b` di halaman. */
  const sebelum = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  const KALIMAT = {
    en: 'Not financial advice. This is an experimental project that has not been audited by a third party.',
    id: id.kaki.bukanNasihat,
  }

  it('halaman utama: kalimat "Not financial advice…" tepat sekali, ditulis besar, SEBELUM garis kaki halaman', () => {
    render(
      bungkus(
        <>
          <Tentang />
          <Kaki alamat />
        </>,
      ),
    )
    expect(screen.getAllByTestId('bukan-nasihat')).toHaveLength(1)
    const kalimat = screen.getByTestId('bukan-nasihat')
    expect(kalimat.textContent).toBe(KALIMAT.en)
    expect(kalimat.className).toContain('kalimat-penutup')
    const garis = screen.getByTestId('garis-kaki')
    expect(sebelum(kalimat, garis)).toBe(true)
    expect(garis.textContent).not.toMatch(/Not financial advice/)
    // tetap di dalam kaki halaman (komponen yang dirender di semua halaman), dan sesudah blok jingga
    expect(kalimat.closest('[data-testid="kaki"]')).toBeTruthy()
    expect(sebelum(screen.getByTestId('blok-jingga'), kalimat)).toBe(true)
    expect(kalimat.closest('.pita, .kartu-tentang')).toBeNull()
    // seluruh teks halaman memuat kalimat itu tepat sekali
    expect((document.body.textContent ?? '').split('Not financial advice').length - 1).toBe(1)
  })

  it('teks kalimat tidak berubah di kedua bahasa', () => {
    expect(en.kaki.bukanNasihat).toBe(KALIMAT.en)
    render(bungkus(<Kaki alamat />, 'id'))
    expect(screen.getByTestId('bukan-nasihat').textContent).toBe(KALIMAT.id)
    expect(KALIMAT.id).toMatch(/^Bukan nasihat keuangan\./)
  })

  it('daftar alamat TIDAK di dalam kartu dan TIDAK di atas jingga: judul kecil + teks biasa, sebelum garis kaki', () => {
    render(
      bungkus(
        <>
          <Tentang />
          <Kaki alamat />
        </>,
      ),
    )
    const alamat = screen.getByTestId('alamat-kontrak')
    const daftar = within(alamat).getByTestId('daftar-alamat')
    expect(daftar.closest('.kartu-tentang, .badan-kartu, .kepala-catatan')).toBeNull()
    expect(daftar.closest('.pita, [data-testid="blok-jingga"]')).toBeNull()
    expect(alamat.querySelector('.kepala-catatan, table')).toBeNull()
    expect(alamat.closest('[data-testid="penutup"]')).toBe(screen.getByTestId('bukan-nasihat').parentElement)
    expect(sebelum(alamat, screen.getByTestId('garis-kaki'))).toBe(true)
    expect(sebelum(screen.getByTestId('bukan-nasihat'), alamat)).toBe(true) // ponsel: kalimat dulu, lalu alamat
    // judul tetap elemen judul untuk pembaca layar, dan menamai daftarnya
    const judul = within(alamat).getByRole('heading', { level: 3 })
    // Sejak sesi poles 5D "(local fork)" ditulis SEKALI di judul (khusus fork), tidak diulang di tiap baris.
    expect(JARINGAN.simulasi).toBe(true)
    expect(judul.textContent).toBe('Contract addresses (local fork)')
    expect(within(judul).getByTestId('tanda-fork').textContent).toBe(en.tentang.alamatFork)
    expect((alamat.textContent ?? '').split('(local fork)').length - 1).toBe(1)
    expect(daftar.getAttribute('aria-labelledby')).toBe(judul.id)
    // empat baris: nama di atas, alamat dengan huruf mono di bawah; tanpa "(local fork)" di baris
    const baris = [...daftar.querySelectorAll('li')]
    expect(baris.map((li) => li.firstElementChild?.textContent)).toEqual(['IndeksCuaca', 'PintuCuaca', 'USDC', 'Aave V4 Mag-7 Spoke'])
    for (const li of baris) {
      expect(li.querySelector('.mono')?.textContent).toMatch(/^0x[0-9a-fA-F]{40}$/)
      expect(li.textContent).not.toMatch(/local fork/)
      expect(li.children).toHaveLength(2) // nama dan alamat saja
    }
    // versi kontrak pindah ke bawah daftar ini, dan tetap ada di bawah garis kaki halaman
    expect(daftar.nextElementSibling).toBe(screen.getByTestId('versi-kontrak'))
    expect(screen.getByTestId('versi-kontrak').textContent).toBe('Contracts: v1-locked')
    expect(screen.getByTestId('garis-kaki').textContent).toMatch(/Contracts: v1-locked/)
  })

  it('halaman dokumen (kaki tanpa alamat): kalimat tetap tepat sekali dan sebelum garis; tanpa daftar alamat', () => {
    render(bungkus(<Kaki />))
    expect(screen.getAllByTestId('bukan-nasihat')).toHaveLength(1)
    expect(sebelum(screen.getByTestId('bukan-nasihat'), screen.getByTestId('garis-kaki'))).toBe(true)
    expect(screen.queryByTestId('daftar-alamat')).toBeNull()
    expect(screen.queryByTestId('alamat-kontrak')).toBeNull()
    expect(screen.getByTestId('penutup').className).not.toContain('dengan-alamat')
    expect(screen.getByTestId('penutup').children).toHaveLength(1) // hanya kalimat besar, lalu garis
    // di bawah garis tetap: tidak berafiliasi, tautan kelemahan dan ringkasan audit, versi kontrak
    const garis = screen.getByTestId('garis-kaki')
    expect(garis.textContent).toMatch(/Not affiliated with/)
    expect(within(garis).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Known weaknesses', '#kelemahan'],
      ['Audit summary', '#/docs/audit-summary'],
    ])
    expect(garis.textContent).toMatch(/Contracts: v1-locked/)
  })

  // Sejak sesi poles 5C penutup tidak lagi dua kolom berdampingan, melainkan "tangga" (lihat bagian E).
  it('gaya: kalimat besar huruf judul 600 tinta, rata kiri; garis tinta di bawah penutup; alamat tanpa garis', () => {
    const kalimat = aturan('.kalimat-penutup')
    expect(kalimat).toMatch(/font-family:\s*var\(--huruf-judul\)/)
    expect(kalimat).toMatch(/font-weight:\s*600/)
    expect(kalimat).toMatch(/color:\s*var\(--teks\)/)
    // sebesar judul "About": token ukuran yang sama (lihat bagian F), bukan angka sendiri
    expect(kalimat).toMatch(/font-size:\s*var\(--ukuran-kelompok\)/)
    expect(kalimat).not.toMatch(/text-align:\s*(center|right)/)
    expect(aturan('.kaki-bawah')).toMatch(/border-top:\s*2px solid var\(--teks\)/)
    expect(aturan('.kaki')).not.toMatch(/border/)
    // daftar alamat: tanpa garis, tanpa latar, tanpa bayangan (bukan kartu, bukan tabel), juga di antara barisnya
    for (const s of ['.daftar-alamat', '.daftar-alamat li', '.alamat-kontrak', '.alamat-kontrak h3'])
      expect(aturan(s), s).not.toMatch(/border|box-shadow|background/)
    // nama di atas alamat, supaya alamat panjang tidak meluber
    expect(aturan('.daftar-alamat li > span:first-child')).toMatch(/display:\s*block/)
    // tidak ada warna baru: penutup hanya memakai tinta
    const penutup = ['.penutup', '.kalimat-penutup', '.alamat-kontrak h3', '.daftar-alamat', '.kaki-bawah'].map(aturan).join('\n')
    expect(penutup).not.toMatch(/jingga|aksen|siaga|waspada|cerah|oklch/)
  })
})

// ===================================================================================================
describe('E. penutup "tangga" dan garis kaki selebar layar (sesi poles 5C)', () => {
  // (`desktop` dan `aturanDesktop` ada di awal berkas, karena dipakai juga oleh bagian F dan G)

  // Sejak sesi poles 5D kalimat memakai lebar penuh isi halaman dan alamat tidak lagi rata kanan (lihat bagian F).
  it('kalimat besar di baris atas, alamat di baris bawah, satu kelompok penutup', () => {
    render(bungkus(<Kaki alamat />))
    const penutup = screen.getByTestId('penutup')
    // dua anak, berurutan: kalimat dulu, lalu alamat (di ponsel urutan ini juga yang tampil)
    expect([...penutup.children].map((e) => (e as HTMLElement).dataset.testid)).toEqual(['bukan-nasihat', 'alamat-kontrak'])
    expect(penutup.className).toContain('dengan-alamat')
    // satu kolom saja: kalimat dan alamat bertumpuk (bukan berdampingan)
    expect(aturan('.penutup')).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/)
    expect(desktop).not.toMatch(/\.penutup[^{]*\{[^}]*grid-template-columns/)
    expect(aturan('.kalimat-penutup')).not.toMatch(/max-width/) // lebar penuh isi halaman
    // jarak lega antara dua baris itu
    expect(aturan('.penutup')).toMatch(/gap:\s*3\.5rem/)
  })

  it('daftar alamat DUA kolom SAMA LEBAR di desktop (kolom 1: IndeksCuaca, PintuCuaca; kolom 2: USDC, Aave)', () => {
    const daftar = aturanDesktop('.daftar-alamat')
    // dua kolom sama lebar yang mengisi lebar isi halaman (1fr dan 1fr), bukan selebar isinya
    expect(daftar).toMatch(/grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/)
    // mengisi kolom dulu, dua baris per kolom: butir 1–2 di kolom pertama, butir 3–4 di kolom kedua
    expect(daftar).toMatch(/grid-template-rows:\s*repeat\(2, auto\)/)
    expect(daftar).toMatch(/grid-auto-flow:\s*column/)
    // Sejak sesi poles 5E: rata kanan HANYA untuk kolom kedua (butir ke-3 dan ke-4) dan HANYA di blok layar lebar.
    expect(aturanDesktop('.daftar-alamat li:nth-child(n + 3)')).toMatch(/^\s*text-align:\s*right;\s*$/)
    // blok alamatnya sendiri, judulnya, dan versi kontrak tetap rata kiri (tidak digeser ke kanan)
    expect(aturanDesktop('.alamat-kontrak')).toBe('')
    for (const s of ['.alamat-kontrak', '.alamat-kontrak h3', '.daftar-alamat', '.daftar-alamat li', '.versi-kontrak'])
      expect(aturan(s), s).not.toMatch(/justify-self|text-align|margin-left|float/)
    expect(gaya).not.toMatch(/\.alamat-kontrak[^{]*\{[^}]*justify-self:\s*end/)
    // satu-satunya "text-align: right" di seluruh gaya penutup adalah aturan kolom kedua itu
    expect([...desktop.matchAll(/\n  ([^\n{}]*(?:alamat|penutup|kaki)[^\n{}]*) \{[^}]*text-align:\s*right/g)].map((m) => m[1])).toEqual([
      '.daftar-alamat li:nth-child(n + 3)',
    ])
    // di ponsel (dan di mana pun di luar blok layar lebar) TIDAK ada rata kanan untuk alamat sama sekali
    expect(selainDesktop).not.toMatch(/(?:alamat|penutup)[^{}]*\{[^}]*text-align:\s*(right|end)/)
    expect(selainDesktop).not.toMatch(/nth-child\(n \+ 3\)/)
    // urutan butir di halaman tetap IndeksCuaca, PintuCuaca, USDC, Aave V4 Mag-7 Spoke
    render(bungkus(<Kaki alamat />))
    expect([...screen.getByTestId('daftar-alamat').querySelectorAll('li')].map((li) => li.firstElementChild?.textContent)).toEqual([
      'IndeksCuaca',
      'PintuCuaca',
      'USDC',
      'Aave V4 Mag-7 Spoke',
    ])
  })

  it('daftar alamat SATU kolom di ponsel: aturan dasarnya satu kolom, dan dua kolom hanya ada di blok layar lebar', () => {
    const dasar = aturan('.daftar-alamat')
    expect(dasar).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/)
    expect(dasar).not.toMatch(/grid-auto-flow/)
    expect(aturan('.alamat-kontrak')).not.toMatch(/justify-self/) // mengisi lebar, mulai dari tepi kiri
    // aturan dua kolom tidak muncul di tempat lain selain blok @media (min-width: 961px)
    expect(berapaKali('grid-auto-flow: column')).toBe(1)
    expect(desktop).toContain('grid-auto-flow: column')
    // "(local fork)" tidak lagi ada di dalam baris (pindah ke judul), jadi tidak ada lagi yang bisa meluber di sana
    render(bungkus(<Kaki alamat />))
    expect(screen.getByTestId('daftar-alamat').querySelector('.catatan')).toBeNull()
  })

  it('garis kaki halaman SELEBAR LAYAR: elemen bergaris tidak dibatasi lebarnya; isinya yang dibatasi', () => {
    render(bungkus(<Kaki alamat />))
    const garis = screen.getByTestId('garis-kaki')
    const isi = screen.getByTestId('isi-kaki-bawah')
    expect(garis.className).toBe('kaki-bawah')
    expect(isi.parentElement).toBe(garis)
    expect(isi.className).toContain('isi-kaki')
    expect(screen.getByTestId('penutup').className).toContain('isi-kaki')
    // garis ada di elemen luar (tanpa batas lebar dan tanpa tepi samping), tebalnya tetap 2 px
    const luar = aturan('.kaki-bawah')
    expect(luar).toMatch(/border-top:\s*2px solid var\(--teks\)/)
    expect(luar).not.toMatch(/max-width|margin|padding-left|padding-right/)
    expect(aturan('.kaki')).not.toMatch(/max-width|margin/)
    // isi di bawah garis rata dengan isi halaman: batas lebar dan tepi yang sama dengan .halaman dan .kepala
    const dalam = aturan('.isi-kaki')
    expect(dalam).toMatch(/max-width:\s*1240px/)
    expect(dalam).toMatch(/margin:\s*0 auto/)
    expect(dalam).toMatch(/padding-left:\s*20px/)
    expect(aturan('.halaman')).toMatch(/max-width:\s*1240px/)
    // isi di bawah garis tetap lengkap
    expect(isi.textContent).toMatch(/Not affiliated with/)
    expect(within(isi).getAllByRole('link')).toHaveLength(2)
    expect(isi.textContent).toMatch(/Contracts: v1-locked/)
  })
})

// ===================================================================================================
describe('F. kalimat penutup sebesar judul "About"; alamat satu tepi kiri (sesi poles 5D)', () => {
  it('kalimat memakai TOKEN ukuran yang sama dengan judul "About" (--ukuran-kelompok), bukan angka sendiri', () => {
    const kalimat = aturan('.kalimat-penutup')
    // judul "About" = .judul-kelompok (aturan bersama dengan .judul-lembar)
    const judul = /\.judul-lembar,\n\.judul-kelompok \{([^}]*)\}/.exec(gaya)?.[1] ?? ''
    expect(judul).toMatch(/font-size:\s*var\(--ukuran-kelompok\)/)
    expect(kalimat).toMatch(/font-size:\s*var\(--ukuran-kelompok\)/)
    // tidak ada ukuran lain untuk kalimat ini di mana pun (misalnya di aturan ponsel)
    expect([...gaya.matchAll(/\.kalimat-penutup \{([^}]*)\}/g)].filter((m) => /font-size/.test(m[1]))).toHaveLength(1)
    expect(kalimat).not.toMatch(/clamp|rem;|px;/)
    // token itu sendiri hanya didefinisikan sekali
    expect(berapaKali('--ukuran-kelompok:')).toBe(1)
  })

  it('jenis huruf, tebal, jarak antarhuruf, dan tinggi baris sama dengan judul "About"', () => {
    const kalimat = aturan('.kalimat-penutup')
    const judul = /\.judul-lembar,\n\.judul-kelompok \{([^}]*)\}/.exec(gaya)?.[1] ?? ''
    const semuaJudul = /\nh1,\nh2,\nh3 \{([^}]*)\}/.exec(gaya)?.[1] ?? '' // judul "About" adalah <h2>
    const nilai = (isi: string, sifat: string) => new RegExp(`${sifat}:\\s*([^;]+);`).exec(isi)?.[1]
    for (const sifat of ['font-family', 'font-weight', 'letter-spacing']) {
      expect(nilai(semuaJudul, sifat), sifat).toBeTruthy()
      expect(nilai(kalimat, sifat), sifat).toBe(nilai(semuaJudul, sifat))
    }
    expect(nilai(kalimat, 'font-family')).toBe('var(--huruf-judul)')
    expect(nilai(kalimat, 'font-weight')).toBe('600')
    expect(nilai(kalimat, 'letter-spacing')).toBe('var(--rapat-judul)')
    expect(nilai(kalimat, 'line-height')).toBe(nilai(judul, 'line-height'))
    // tinta di atas kertas, lebar penuh isi halaman
    expect(nilai(kalimat, 'color')).toBe('var(--teks)')
    expect(kalimat).not.toMatch(/max-width/)
  })

  // Sejak sesi poles 5E "baris seimbang" dihapus: kalimat mentok kanan (rata kiri-kanan) di layar lebar.
  it('kalimat rata kiri-kanan HANYA di blok layar lebar; ponsel rata kiri; tanpa pemenggalan kata; bukan "balance"', () => {
    const kalimat = aturan('.kalimat-penutup')
    // aturan dasar (berlaku di ponsel): tidak ada perataan khusus = rata kiri biasa
    expect(kalimat).not.toMatch(/text-align/)
    expect(kalimat).toMatch(/hyphens:\s*none/)
    expect(kalimat).not.toMatch(/balance/)
    // baris terakhir tidak boleh satu kata saja
    expect(kalimat).toMatch(/text-wrap:\s*pretty/)
    // layar lebar: rata kiri-kanan, dan hanya itu yang diubah di sana (ukuran huruf tidak disentuh)
    expect(aturanDesktop('.kalimat-penutup')).toMatch(/^\s*text-align:\s*justify;\s*$/)
    // di luar blok layar lebar tidak ada rata kiri-kanan untuk kalimat ini
    expect(selainDesktop).not.toMatch(/\.kalimat-penutup \{[^}]*text-align/)
    expect([...gaya.matchAll(/\.kalimat-penutup \{([^}]*)\}/g)]).toHaveLength(2) // aturan dasar + aturan layar lebar
    // tidak ada pemenggalan dengan tanda hubung di mana pun untuk kalimat ini
    expect(gaya).not.toMatch(/\.kalimat-penutup \{[^}]*hyphens:\s*(auto|manual)/)
  })

  it('"(local fork)" sekali di judul memakai teks alamatFork di kedua bahasa; elemen judul tetap <h3>', () => {
    for (const [bahasa, teks] of [
      ['en', en],
      ['id', id],
    ] as const) {
      render(bungkus(<Kaki alamat />, bahasa))
      const judul = screen.getByTestId('judul-alamat')
      expect(judul.tagName).toBe('H3')
      expect(judul.textContent).toBe(`${teks.tentang.alamat} ${teks.tentang.alamatFork}`)
      expect((screen.getByTestId('kaki').textContent ?? '').split(teks.tentang.alamatFork).length - 1).toBe(1)
      cleanup()
    }
    expect(en.tentang.alamatFork).toBe('(local fork)')
    expect(id.tentang.alamatFork).toBe('(fork lokal)')
  })

  it('jarak penutup memakai kelipatan 8 px', () => {
    // 1 rem = 16 px, jadi kelipatan 0,5 rem = kelipatan 8 px
    const kelipatan8 = (teks: string) => [...teks.matchAll(/(\d*\.?\d+)rem/g)].every((m) => (Number(m[1]) * 16) % 8 === 0)
    const sifat = (isi: string, nama: string) => new RegExp(`\\n\\s*${nama}:\\s*([^;]+);`).exec(isi)?.[1] ?? ''
    for (const nama of ['gap', 'padding-top', 'padding-bottom']) {
      expect(sifat(aturan('.penutup'), nama), nama).toMatch(/rem/)
      expect(kelipatan8(sifat(aturan('.penutup'), nama)), nama).toBe(true)
    }
    for (const [s, nama] of [
      ['.alamat-kontrak h3', 'margin'],
      ['.daftar-alamat', 'gap'],
      ['.versi-kontrak', 'margin'],
    ] as const) {
      expect(sifat(aturan(s), nama), s).toMatch(/rem/)
      expect(kelipatan8(sifat(aturan(s), nama)), s).toBe(true)
    }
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
