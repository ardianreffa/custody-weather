// @vitest-environment jsdom
// Dokumen untuk juri (known weaknesses, audit summary) tampil sebagai HALAMAN di dalam situs, bukan file .md mentah,
// dan tidak pernah memuat huruf rusak seperti "â€”" (tanda pisah yang dibaca dengan penyandian yang salah).
import { afterEach, describe, expect, it } from 'vitest'
import indexHtml from '../index.html?raw'
import { cleanup, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { wagmiConfig } from '../src/lib/wagmi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { App } from '../src/App'
import { HalamanDokumen, ISI_DOKUMEN, htmlDokumen } from '../src/komponen/HalamanDokumen'
import { Kaki, Tentang } from '../src/komponen/Tentang'
import { RUTE_DOKUMEN, dokumenDariHash } from '../src/lib/rute'

afterEach(() => {
  cleanup()
  window.location.hash = ''
})

/** Pola huruf rusak: UTF-8 yang dibaca sebagai Windows-1252 ("â€”", "â€¦", "â€œ", "Ã©", …). */
const RUSAK = /â€|Ã[\u0080-¿]|Â[ -¿]|�/

function bungkus(isi: React.ReactNode, bahasa: 'en' | 'id' = 'en') {
  return render(
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={new QueryClient()}>
        <PenyediaTema awal="gelap">
          <PenyediaBahasa awal={bahasa}>{isi}</PenyediaBahasa>
        </PenyediaTema>
      </QueryClientProvider>
    </WagmiProvider>,
  )
}

describe('isi dokumen (sumber)', () => {
  it('pembanding: pola huruf rusak memang menangkap "â€”" dan "â€¦" (uji ini peka)', () => {
    const rusak = new TextDecoder('windows-1252').decode(new TextEncoder().encode('a — b … c'))
    expect(rusak).toContain('â€')
    expect(rusak).toMatch(RUSAK)
    expect('a — b … c').not.toMatch(RUSAK)
  })

  for (const nama of ['kelemahan', 'audit'] as const) {
    it(`${nama}: UTF-8 bersih, memuat tanda pisah dan titik tiga yang benar`, () => {
      expect(ISI_DOKUMEN[nama]).not.toMatch(RUSAK)
      expect(ISI_DOKUMEN[nama]).toContain('—')
      expect(ISI_DOKUMEN[nama]).toContain('…')
    })
  }
})

describe('halaman dokumen di dalam situs', () => {
  it('known weaknesses: judul, tabel/daftar, tanpa "â€"', () => {
    bungkus(<HalamanDokumen nama="kelemahan" />)
    const hal = screen.getByTestId('dokumen-kelemahan')
    expect(hal.textContent).not.toMatch(RUSAK)
    expect(hal.textContent).toContain('—')
    expect(within(hal).getByRole('heading', { level: 1 }).textContent).toMatch(/^Known weaknesses — Custody Weather/)
    expect(within(hal).getByText('A.9 Everything is locked forever')).toBeTruthy()
    // Markdown benar-benar diubah menjadi HTML (bukan teks mentah).
    expect(hal.innerHTML).not.toMatch(/^#{1,3} /m)
    expect(hal.querySelectorAll('h2, h3').length).toBeGreaterThan(10)
  })

  it('audit summary: tabel tampil sebagai tabel, tanpa "â€"', () => {
    bungkus(<HalamanDokumen nama="audit" />)
    const hal = screen.getByTestId('dokumen-audit')
    expect(hal.textContent).not.toMatch(RUSAK)
    expect(hal.querySelectorAll('table').length).toBeGreaterThan(0)
    expect(hal.textContent).toMatch(/S-1/)
  })

  it('HTML hasil olahan tidak memuat "â€" untuk kedua dokumen', () => {
    expect(htmlDokumen('kelemahan')).not.toMatch(RUSAK)
    expect(htmlDokumen('audit')).not.toMatch(RUSAK)
  })

  it('mengikuti gaya situs: berada di dalam halaman yang sama (kepala, kaki, tema)', () => {
    window.location.hash = RUTE_DOKUMEN.kelemahan
    bungkus(<App />)
    expect(screen.getByTestId('dokumen-kelemahan')).toBeTruthy()
    expect(screen.getByTestId('kaki')).toBeTruthy()
    // "Not financial advice…" tetap tepat sekali di halaman dokumen, di atas garis kaki; tanpa daftar alamat
    expect(screen.getAllByTestId('bukan-nasihat')).toHaveLength(1)
    expect((document.body.textContent ?? '').split('Not financial advice. This is an experimental project').length - 1).toBe(1)
    expect(
      screen.getByTestId('bukan-nasihat').compareDocumentPosition(screen.getByTestId('garis-kaki')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.queryByTestId('daftar-alamat')).toBeNull()
    // kertas milimeter penutup ada juga di halaman dokumen: tepat satu, di penutup, sebelum garis kaki, hiasan saja
    expect(document.querySelectorAll('.kertas-milimeter')).toHaveLength(1)
    const kertas = screen.getByTestId('kertas-penutup')
    expect(kertas.getAttribute('aria-hidden')).toBe('true')
    expect(kertas.closest('[data-testid="penutup"]')).toBeTruthy()
    expect(kertas.compareDocumentPosition(screen.getByTestId('garis-kaki')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByTestId('dokumen-kelemahan').querySelector('.kertas-milimeter')).toBeNull()
    // garis kaki selebar layar juga di halaman dokumen: kaki halaman di luar wadah berlebar tetap
    expect(screen.getByTestId('kaki').closest('.halaman')).toBeNull()
    expect(screen.getByTestId('tombol-tema')).toBeTruthy()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.queryByTestId('tabel-saham')).toBeNull()
  })

  it('versi Indonesia memberi tahu bahwa dokumennya berbahasa Inggris', () => {
    bungkus(<HalamanDokumen nama="audit" />, 'id')
    expect(screen.getByTestId('dokumen-audit').textContent).toMatch(/Dokumen ini berbahasa Inggris/)
  })
})

describe('tautan dan rute', () => {
  it('"Tentang" dan kaki halaman menautkan ke halaman di dalam situs, bukan ke file .md', () => {
    bungkus(
      <>
        <Tentang />
        <Kaki />
      </>,
    )
    const tautan = within(screen.getByTestId('dokumen-lengkap')).getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(tautan).toEqual([RUTE_DOKUMEN.kelemahan, RUTE_DOKUMEN.audit])
    for (const a of document.querySelectorAll('a')) expect(a.getAttribute('href') ?? '').not.toMatch(/\.md$/)
  })

  it('alamat #/docs/... dikenali; alamat lain = halaman utama', () => {
    expect(dokumenDariHash('#/docs/known-weaknesses')).toBe('kelemahan')
    expect(dokumenDariHash('#/docs/audit-summary')).toBe('audit')
    expect(dokumenDariHash('#tentang')).toBeNull()
    expect(dokumenDariHash('')).toBeNull()
  })

  it('tidak ada lagi file .md yang disajikan mentah dari folder public/', () => {
    expect(Object.keys(import.meta.glob('../public/**/*.md'))).toEqual([])
    expect(Object.keys(import.meta.glob('../public/**/*'))).toContain('../public/logo.svg') // pembanding: pencarian berjalan
  })

  it('index.html menyatakan penyandian UTF-8', () => {
    expect(indexHtml).toMatch(/<meta charset="UTF-8"/i)
  })
})
