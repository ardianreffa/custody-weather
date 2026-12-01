// @vitest-environment jsdom
// UJI KEPALA HALAMAN (sesi poles 4): logo tulisan, menu, ikon tanpa kotak, MENU BAHASA, spanduk simulasi yang ikut
// menempel, dan versi kontrak yang pindah ke kaki halaman. Tanpa fork (tidak ada data yang dibaca dari jaringan).
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { wagmiConfig } from '../src/lib/wagmi'
import { DAFTAR_BAHASA, PenyediaBahasa, susunDaftarBahasa, terjemahanLengkap } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { AtasLengket } from '../src/komponen/Kepala'
import { Kaki, Tentang } from '../src/komponen/Tentang'
import { JARINGAN } from '../src/konfigurasi'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Isi berkas gaya, dibaca apa adanya (lingkungan uji tidak memproses CSS). */
const gaya = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'gaya.css'), 'utf8')

afterEach(() => {
  cleanup()
  localStorage.clear()
})

function tampil(bahasa = 'en', isi: React.ReactNode = <AtasLengket />) {
  return render(
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={new QueryClient()}>
        <PenyediaTema awal="terang">
          <PenyediaBahasa awal={bahasa}>
            {isi}
            <p data-testid="di-luar">di luar kepala</p>
          </PenyediaBahasa>
        </PenyediaTema>
      </QueryClientProvider>
    </WagmiProvider>,
  )
}
const buka = () => fireEvent.click(screen.getByTestId('tombol-bahasa'))
const terbuka = () => screen.queryByTestId('daftar-bahasa') !== null

// ===================================================================================================
describe('1. kepala satu baris', () => {
  it('logo berupa tulisan "CustodyWeather" (tanpa gambar), sama di semua bahasa, menaut ke atas halaman pembuka', () => {
    for (const bahasa of ['en', 'id']) {
      tampil(bahasa)
      const logo = screen.getByTestId('logo-teks')
      expect(logo.textContent).toBe('CustodyWeather')
      expect(logo.getAttribute('href')).toBe('#cuaca')
      expect(logo.querySelector('svg, img')).toBeNull()
      cleanup()
    }
  })

  it('menu Weather / Your position / About ada di dalam kepala; cap simulasi di baris menu sudah tidak ada', () => {
    tampil()
    const nav = within(screen.getByTestId('kepala')).getByTestId('navigasi')
    expect(within(nav).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Weather', '#cuaca'],
      ['Your position', '#posisi'],
      ['About', '#tentang'],
    ])
    expect(screen.queryByTestId('nav-simulasi')).toBeNull()
    expect(within(screen.getByTestId('kepala')).getByTestId('tombol-hubungkan').textContent).toBe('Connect wallet')
  })

  it('ikon tanpa tulisan (bahasa, gelap/terang) punya label pembaca layar DAN keterangan saat diarahkan', () => {
    tampil()
    const bahasa = screen.getByTestId('tombol-bahasa')
    expect(bahasa.textContent).toBe('')
    expect(bahasa.getAttribute('aria-label')).toBe('Language: English')
    expect(bahasa.getAttribute('title')).toBe('Language: English')
    expect(bahasa.className).toContain('tombol-polos')
    const tema = screen.getByTestId('tombol-tema')
    expect(tema.textContent).toBe('')
    expect(tema.getAttribute('aria-label')).toBe('Switch to dark mode')
    expect(tema.getAttribute('title')).toBe('Switch to dark mode')
    expect(tema.className).toContain('tombol-polos')
    fireEvent.click(tema)
    expect(tema.getAttribute('aria-label')).toBe('Switch to light mode')
  })

  it('"Contracts: v1-locked" tidak lagi di kepala; ada di kaki halaman dan di About', () => {
    tampil()
    expect(screen.getByTestId('atas-lengket').textContent).not.toMatch(/v1-locked/)
    cleanup()
    tampil('en', <Kaki />)
    expect(screen.getByTestId('kaki').textContent).toMatch(/Contracts: v1-locked/)
    cleanup()
    // Sejak sesi poles 5F, versi kontrak kembali di akhir bagian About, tepat di bawah daftar alamat.
    tampil('en', <Tentang />)
    expect(screen.getByTestId('versi-kontrak').textContent).toBe('Contracts: v1-locked')
    expect(screen.getByTestId('versi-kontrak').closest('#tentang')).toBeTruthy()
    // sejak sesi 8E bagian Bukti berada di antara daftar alamat dan versi kontrak
    expect(screen.getByTestId('daftar-alamat').nextElementSibling).toBe(screen.getByTestId('bukti'))
    expect(screen.getByTestId('bukti').nextElementSibling).toBe(screen.getByTestId('versi-kontrak'))
  })
})

// ===================================================================================================
describe('2. menu bahasa', () => {
  it('awalnya tertutup; klik ikon bola dunia membuka daftar; tiap bahasa ditulis dalam bahasanya sendiri', () => {
    tampil()
    expect(terbuka()).toBe(false)
    expect(screen.getByTestId('tombol-bahasa').getAttribute('aria-expanded')).toBe('false')
    buka()
    expect(screen.getByTestId('tombol-bahasa').getAttribute('aria-expanded')).toBe('true')
    const butir = within(screen.getByTestId('daftar-bahasa')).getAllByRole('menuitemradio')
    expect(butir.map((b) => [b.textContent, b.getAttribute('lang'), b.getAttribute('aria-checked')])).toEqual([
      ['English', 'en', 'true'],
      ['Bahasa Indonesia', 'id', 'false'],
    ])
    // tanda (centang) hanya pada bahasa yang aktif
    expect(butir[0].querySelector('svg')).toBeTruthy()
    expect(butir[1].querySelector('svg')).toBeNull()
    // fokus langsung ke bahasa yang aktif
    expect(document.activeElement).toBe(butir[0])
  })

  it('keyboard: panah berpindah, Esc menutup dan mengembalikan fokus ke tombol', () => {
    tampil()
    buka()
    const [inggris, indonesia] = within(screen.getByTestId('daftar-bahasa')).getAllByRole('menuitemradio')
    fireEvent.keyDown(inggris, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(indonesia)
    fireEvent.keyDown(indonesia, { key: 'ArrowDown' }) // dari yang terakhir kembali ke yang pertama
    expect(document.activeElement).toBe(inggris)
    fireEvent.keyDown(inggris, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(indonesia)
    fireEvent.keyDown(indonesia, { key: 'Home' })
    expect(document.activeElement).toBe(inggris)
    fireEvent.keyDown(inggris, { key: 'Escape' })
    expect(terbuka()).toBe(false)
    expect(document.activeElement).toBe(screen.getByTestId('tombol-bahasa'))
    // tidak ada yang berubah karena Esc
    expect(screen.getByTestId('nav-cuaca').textContent).toBe('Weather')
  })

  it('klik di luar menu menutupnya; klik ikon lagi juga menutup', () => {
    tampil()
    buka()
    expect(terbuka()).toBe(true)
    fireEvent.mouseDown(screen.getByTestId('di-luar'))
    expect(terbuka()).toBe(false)
    buka()
    fireEvent.mouseDown(screen.getByTestId('bahasa-id')) // klik DI DALAM menu tidak menutup
    expect(terbuka()).toBe(true)
    buka()
    expect(terbuka()).toBe(false)
  })

  it('memilih bahasa: seluruh tulisan berganti, pilihan diingat, menu tertutup, nama merek tidak berubah', () => {
    tampil()
    buka()
    fireEvent.click(screen.getByTestId('bahasa-id'))
    expect(terbuka()).toBe(false)
    expect(screen.getByTestId('nav-cuaca').textContent).toBe('Cuaca')
    expect(screen.getByTestId('tombol-hubungkan').textContent).toBe('Sambungkan wallet')
    expect(screen.getByTestId('tombol-bahasa').getAttribute('aria-label')).toBe('Bahasa: Bahasa Indonesia')
    expect(screen.getByTestId('logo-teks').textContent).toBe('CustodyWeather')
    expect(localStorage.getItem('cuaca-bahasa')).toBe('id')
    expect(document.documentElement.lang).toBe('id')
    // dan kembali
    buka()
    expect(screen.getByTestId('bahasa-id').getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByTestId('bahasa-en'))
    expect(screen.getByTestId('nav-cuaca').textContent).toBe('Weather')
    expect(localStorage.getItem('cuaca-bahasa')).toBe('en')
  })

  it('hanya bahasa yang terjemahannya LENGKAP yang tampil: English dan Bahasa Indonesia', () => {
    expect(DAFTAR_BAHASA.map((b) => [b.kode, b.nama])).toEqual([
      ['en', 'English'],
      ['id', 'Bahasa Indonesia'],
    ])
    expect(terjemahanLengkap(en)).toBe(true)
    expect(terjemahanLengkap(id)).toBe(true)
  })

  it('menambah bahasa = menambah SATU berkas terjemahan; berkas yang belum lengkap tidak ditampilkan', () => {
    // Berkas tiruan (bukan terjemahan sungguhan, hanya untuk menguji mekanisme pendaftaran).
    const lengkap = { bahasa: { kode: 'xx', nama: 'Tiruan lengkap', teks: en } }
    const setengah = { bahasa: { kode: 'yy', nama: 'Tiruan setengah', teks: { ...en, tabel: { judul: 'x' } } as unknown as typeof en } }
    const tanpaDaftar = {}
    const daftar = susunDaftarBahasa({
      './en.ts': { bahasa: { kode: 'en', nama: 'English', teks: en } },
      './xx.ts': lengkap,
      './yy.ts': setengah,
      './zz.ts': tanpaDaftar,
    })
    expect(daftar.map((b) => b.kode)).toEqual(['en', 'xx'])
    expect(terjemahanLengkap(setengah.bahasa.teks)).toBe(false)
  })

  it('pilihan bahasa tersimpan yang tidak dikenal diabaikan (kembali ke English)', () => {
    localStorage.setItem('cuaca-bahasa', 'zz')
    render(
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={new QueryClient()}>
          <PenyediaTema awal="terang">
            <PenyediaBahasa>
              <AtasLengket />
            </PenyediaBahasa>
          </PenyediaTema>
        </QueryClientProvider>
      </WagmiProvider>,
    )
    expect(screen.getByTestId('nav-cuaca').textContent).toBe('Weather')
  })
})

// ===================================================================================================
describe('3. menempel di atas, bersama spanduk simulasi', () => {
  it('di fork: spanduk simulasi ada, berada DI DALAM bagian yang menempel, di atas kepala', () => {
    expect(JARINGAN.simulasi).toBe(true)
    tampil()
    const lengket = screen.getByTestId('atas-lengket')
    const spanduk = within(lengket).getByTestId('spanduk-simulasi')
    expect(spanduk.textContent).toMatch(/^SIMULATION · local fork of Base, not mainnet Data comes from a local copy of Base/)
    expect(within(lengket).getByTestId('kepala')).toBeTruthy()
    expect(lengket.firstElementChild).toBe(spanduk)
    expect(lengket.lastElementChild).toBe(screen.getByTestId('kepala'))
  })

  it('gaya: bagian itu menempel (position: sticky; top: 0) dan punya garis bawah selebar layar', () => {
    // jsdom tidak menggambar tata letak, jadi yang diperiksa adalah aturannya. Bukti di layar: tangkapan
    // "arsip/sesudah-4/…-gulir-halaman-2.png" dan angka posisi yang dicetak scripts/tangkap-halaman.mjs.
    const aturan = /\.atas-lengket \{([^}]*)\}/.exec(gaya)?.[1] ?? ''
    expect(aturan).toMatch(/position:\s*sticky/)
    expect(aturan).toMatch(/top:\s*0/)
    expect(aturan).toMatch(/border-bottom:\s*1px solid var\(--teks\)/)
    // lebarnya tidak dibatasi (batas lebar ada di .kepala di dalamnya), supaya garis membentang penuh
    expect(aturan).not.toMatch(/max-width/)
    expect(/\.kepala \{([^}]*)\}/.exec(gaya)?.[1]).toMatch(/max-width:\s*1240px/)
  })

  it('ikon tanpa kotak: area sentuh 44 px dan cincin fokus tetap ada', () => {
    const polos = /\.tombol-polos \{([^}]*)\}/.exec(gaya)?.[1] ?? ''
    expect(polos).toMatch(/width:\s*44px/)
    expect(polos).toMatch(/min-height:\s*44px/)
    expect(polos).toMatch(/border:\s*none/)
    expect(polos).toMatch(/background:\s*none/)
    expect(polos).not.toMatch(/outline/)
    expect(gaya).toMatch(/button:focus-visible,[\s\S]{0,120}outline:\s*3px solid var\(--fokus\)/)
  })
})
