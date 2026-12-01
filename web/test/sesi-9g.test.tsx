// @vitest-environment jsdom
// UJI SESI 9G: (1) spanduk SIMULASI besar di mode fork, Inggris dan Indonesia, ikut menempel di atas;
// (2) spanduk itu TIDAK ADA di mode mainnet, dan kalimatnya menjadi teks kosong saat situs dibangun untuk mainnet;
// (3) skrip simulasi sirene (scripts/simulasi-sirene.mjs): alamat RPC dikunci ke komputer ini, enam saham yang
//     didorong, dan hitungan batas harga 4% di bawah harga Chainlink.
// Tidak ada jaringan, tidak ada kunci, tidak ada transaksi.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const sini = dirname(fileURLToPath(import.meta.url))
const gaya = readFileSync(join(sini, '..', 'src', 'gaya.css'), 'utf8')

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.doUnmock('../src/konfigurasi')
  vi.resetModules()
})

async function tampilkanAtas(bahasa: 'en' | 'id') {
  const { AtasLengket } = await import('../src/komponen/Kepala')
  const { PenyediaBahasa } = await import('../src/lib/bahasa')
  const { PenyediaTema } = await import('../src/lib/tema')
  const { wagmiConfig } = await import('../src/lib/wagmi')
  const { WagmiProvider } = await import('wagmi')
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query')
  render(
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={new QueryClient()}>
        <PenyediaTema awal="terang">
          <PenyediaBahasa awal={bahasa}>
            <AtasLengket />
          </PenyediaBahasa>
        </PenyediaTema>
      </QueryClientProvider>
    </WagmiProvider>,
  )
}

describe('1. spanduk simulasi besar di mode fork', () => {
  it('Inggris: "SIMULATION · local fork of Base, not mainnet", di dalam bagian yang menempel, paling atas', async () => {
    await tampilkanAtas('en')
    const lengket = screen.getByTestId('atas-lengket')
    const spanduk = within(lengket).getByTestId('spanduk-simulasi')
    expect(within(spanduk).getByTestId('spanduk-label').textContent).toBe('SIMULATION · local fork of Base, not mainnet')
    expect(lengket.firstElementChild).toBe(spanduk)
    expect(spanduk.getAttribute('role')).toBe('status')
  })

  it('Indonesia: "SIMULASI · salinan lokal Base, bukan mainnet"', async () => {
    await tampilkanAtas('id')
    expect(screen.getByTestId('spanduk-label').textContent).toBe('SIMULASI · salinan lokal Base, bukan mainnet')
  })

  it('gaya: tulisan besar (paling kecil 1 rem, sampai 1,625 rem), tebal, di barisnya sendiri; bagian atas menempel', () => {
    const label = gaya.match(/\n\.spanduk-label \{[^}]*\}/)?.[0] ?? ''
    expect(label).toMatch(/display:\s*block/)
    expect(label).toMatch(/font-size:\s*clamp\(1rem, [^)]*, 1\.625rem\)/)
    expect(label).toMatch(/font-weight:\s*700/)
    expect(gaya.match(/\n\.atas-lengket \{[^}]*\}/)?.[0] ?? '').toMatch(/position:\s*sticky;\s*top:\s*0/)
    // di layar sempit tulisan besar boleh turun baris (tidak terpotong); tidak pernah disembunyikan
    expect(gaya).toMatch(/\.spanduk-label \{\s*white-space:\s*normal;\s*\}/)
    expect(gaya).not.toMatch(/\.spanduk-label \{[^}]*(display:\s*none|clip-path|visibility:\s*hidden)/)
  })

  it('kalimatnya tidak memuat janji keamanan atau ajakan menyetor', async () => {
    const { en } = await import('../src/teks/en')
    const { id } = await import('../src/teks/id')
    for (const kalimat of [en.simulasi.label, id.simulasi.label]) {
      expect(kalimat).not.toMatch(/safe|aman|guarantee|dijamin|deposit now|setor sekarang/i)
    }
  })
})

describe('2. mode MAINNET: tidak ada spanduk simulasi', () => {
  it('konfigurasi mainnet: SpandukSimulasi tidak merender apa pun, dan bagian atas hanya berisi kepala halaman', async () => {
    vi.doMock('../src/konfigurasi', async (asli) => {
      const m = await asli<typeof import('../src/konfigurasi')>()
      return { ...m, JARINGAN_AKTIF: 'base-mainnet', JARINGAN: { ...m.DAFTAR_JARINGAN['base-mainnet'], indeks: null, pintu: null, blokAwalLog: null } }
    })
    vi.resetModules()
    await tampilkanAtas('en')
    const { JARINGAN } = await import('../src/konfigurasi')
    expect(JARINGAN.simulasi).toBe(false)
    expect(screen.queryByTestId('spanduk-simulasi')).toBeNull()
    expect(screen.queryByTestId('spanduk-label')).toBeNull()
    const lengket = screen.getByTestId('atas-lengket')
    expect(lengket.firstElementChild).toBe(screen.getByTestId('kepala'))
    expect(document.body.textContent ?? '').not.toMatch(/SIMULATION|SIMULASI|local fork|salinan lokal/i)
  })

  it('dibangun dengan mode mainnet: kalimat spanduk menjadi teks kosong di kedua bahasa (tidak ikut ke hasil build)', async () => {
    vi.stubEnv('MODE', 'mainnet')
    vi.resetModules()
    const { en } = await import('../src/teks/en')
    const { id } = await import('../src/teks/id')
    expect(en.simulasi.label).toBe('')
    expect(id.simulasi.label).toBe('')
  })
})

describe('3. skrip simulasi sirene (hanya fork lokal)', () => {
  // Jalur lewat variabel supaya TypeScript tidak mencoba memeriksa berkas .mjs.
  const jalur = '../scripts/simulasi-sirene.mjs'
  it('alamat RPC dikunci ke 127.0.0.1; enam saham yang didorong; sasaran 4% (aturan kontrak: 3% atau lebih)', async () => {
    const m = await import(/* @vite-ignore */ jalur)
    expect(m.RPC).toMatch(/^http:\/\/127\.0\.0\.1:\d{1,5}$/)
    expect(m.DIDORONG.map((i: number) => m.SIMBOL[i])).toEqual(['AMZNc', 'GOOGLc', 'METAc', 'MSFTc', 'NVDAc', 'TSLAc'])
    expect(m.DISKON_SASARAN_BPS).toBe(400n)
    const isi = readFileSync(join(sini, '..', 'scripts', 'simulasi-sirene.mjs'), 'utf8')
    // tidak ada alamat jaringan sungguhan dan tidak ada kunci di skrip
    expect(isi).not.toMatch(/https?:\/\/(?!127\.0\.0\.1)/)
    expect(isi).not.toMatch(/0x[0-9a-fA-F]{64}/)
  })

  it('batas harga: harga pool yang dihasilkan = 96% harga Chainlink (meleset kurang dari 0,0001%)', async () => {
    const m = await import(/* @vite-ignore */ jalur)
    for (const hargaCl of [15753970126n, 25514499999n, 59235781900n]) {
      const sqrt: bigint = m.batasSqrtHarga(hargaCl, 400n)
      // harga pool = token1 (saham, 8 desimal) per token0 (USDC, 6 desimal); USDC per saham = 2^192 / sqrt^2
      const usdcPerSaham8 = Number((10n ** 16n << 192n) / (sqrt * sqrt)) / 1e6 // dalam satuan 8 desimal
      const rasio = usdcPerSaham8 / Number(hargaCl)
      expect(Math.abs(rasio - 0.96)).toBeLessThan(1e-6)
    }
  })
})
