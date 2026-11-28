// @vitest-environment jsdom
// BUKTI: panel "Simulation controls" TIDAK ADA SAMA SEKALI di mode mainnet, dan kendali simulasi tidak
// pernah bisa mengirim ke jaringan sungguhan.
// File ini mengganti konfigurasi menjadi 'base-mainnet' (vi.mock), lalu merender SELURUH aplikasi.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { createPublicClient, http } from 'viem'

// JARINGAN = SALINAN konfigurasi mainnet. Uji ketiga mengubah salinan itu (alamat kontrak dan RPC fork lokal),
// supaya papan cuaca benar-benar tampil penuh dalam mode mainnet. Konfigurasi asli tidak tersentuh.
vi.mock('../src/konfigurasi', async (asli) => {
  const m = await asli<typeof import('../src/konfigurasi')>()
  // Sejak sesi 7D konfigurasi mainnet berisi alamat sungguhan. Uji TIDAK boleh membaca mainnet (jaringan luar,
  // hasil berubah-ubah), jadi salinan ini dimulai dalam keadaan "belum dipasang".
  return {
    ...m,
    JARINGAN_AKTIF: 'base-mainnet',
    JARINGAN: { ...m.DAFTAR_JARINGAN['base-mainnet'], indeks: null, pintu: null, blokAwalLog: null },
  }
})

afterEach(cleanup)

async function muatAplikasi() {
  vi.resetModules()
  const { App } = await import('../src/App')
  const { wagmiConfig } = await import('../src/lib/wagmi')
  const { PenyediaBahasa } = await import('../src/lib/bahasa')
  const { PenyediaTema } = await import('../src/lib/tema')
  const { JARINGAN } = await import('../src/konfigurasi')
  render(
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={new QueryClient()}>
        <PenyediaTema awal="terang">
          <PenyediaBahasa awal="en">
            <App />
          </PenyediaBahasa>
        </PenyediaTema>
      </QueryClientProvider>
    </WagmiProvider>,
  )
  return { JARINGAN, wagmiConfig }
}

function tanpaJejakSimulasi() {
  expect(screen.queryByTestId('panel-simulasi')).toBeNull()
  expect(screen.queryByTestId('spanduk-simulasi')).toBeNull()
  const teks = document.body.textContent ?? ''
  expect(teks).not.toMatch(/Simulation controls/i)
  expect(teks).not.toMatch(/Advance 30 minutes|Advance 60 seconds|Create Alert state|Reset to initial state/)
}

describe('mode MAINNET', () => {
  it('konfigurasi uji ini memang mainnet (bukan simulasi)', async () => {
    const { JARINGAN, wagmiConfig } = await muatAplikasi()
    expect(JARINGAN.simulasi).toBe(false)
    expect(wagmiConfig.connectors.map((c) => c.id)).toEqual(['baseAccount', 'injected'])
  })

  it('kontrak belum dipasang: halaman tampil, panel simulasi TIDAK ada', async () => {
    await muatAplikasi()
    expect(screen.getByText(/not deployed on this network yet/)).toBeTruthy()
    tanpaJejakSimulasi()
    // kepala halaman yang menempel tetap ada di mainnet, TANPA spanduk simulasi di dalamnya
    const lengket = screen.getByTestId('atas-lengket')
    expect(lengket.querySelector('[data-testid="kepala"]')).toBeTruthy()
    expect(lengket.querySelector('[data-testid="spanduk-simulasi"]')).toBeNull()
    expect(lengket.firstElementChild).toBe(screen.getByTestId('kepala'))
    expect(screen.getByTestId('logo-teks').textContent).toBe('CustodyWeather')
    // halaman utama (seluruh aplikasi): "Not financial advice…" tepat sekali, di atas garis kaki halaman;
    // sejak sesi poles 5F daftar alamat kembali di dalam bagian About (bukan di penutup), tanpa kartu, tanpa jingga
    expect(screen.getAllByTestId('bukan-nasihat')).toHaveLength(1)
    expect((document.body.textContent ?? '').split('Not financial advice').length - 1).toBe(1)
    expect(
      screen.getByTestId('bukan-nasihat').compareDocumentPosition(screen.getByTestId('garis-kaki')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const daftar = screen.getByTestId('daftar-alamat')
    expect(daftar.closest('.kartu-tentang, .pita')).toBeNull()
    expect(daftar.closest('#tentang')).toBe(screen.getByTestId('kelompok-tentang'))
    expect(daftar.closest('[data-testid="penutup"], [data-testid="kaki"]')).toBeNull()
    expect(daftar.compareDocumentPosition(screen.getByTestId('bukan-nasihat')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // blok jingga dan kartu About sudah tidak ada di seluruh aplikasi
    expect(screen.queryByTestId('blok-jingga')).toBeNull()
    expect(document.querySelector('.pita, .kartu-tentang, [data-testid^="kartu-tentang-"]')).toBeNull()
    // di mainnet judul daftar alamat TANPA "(local fork)", dan tulisan itu tidak ada di mana pun di halaman
    expect(screen.getByTestId('judul-alamat').textContent).toBe('Contract addresses')
    expect(screen.queryByTestId('tanda-fork')).toBeNull()
    expect(document.body.textContent ?? '').not.toMatch(/\(local fork\)/)
    // kaki halaman berada di luar wadah berlebar tetap, supaya garis tintanya membentang selebar layar
    expect(screen.getByTestId('kaki').closest('.halaman')).toBeNull()
    expect(document.querySelector('.halaman')?.nextElementSibling).toBe(screen.getByTestId('kaki'))
  })

  it('walaupun papan cuaca tampil penuh (data dibaca dari fork), panel simulasi TETAP tidak ada', async (ctx) => {
    let forkJalan = false
    try {
      forkJalan = (await createPublicClient({ transport: http('http://127.0.0.1:8545') }).getChainId()) === 8453
    } catch {
      forkJalan = false
    }
    if (!forkJalan) ctx.skip()
    const k = await import('../src/konfigurasi')
    const fork = k.DAFTAR_JARINGAN['fork-lokal']
    const semula = { ...k.JARINGAN }
    Object.assign(k.JARINGAN, { rpc: fork.rpc, rpcLog: fork.rpcLog, indeks: fork.indeks, pintu: fork.pintu })
    try {
      const { JARINGAN } = await muatAplikasi()
      expect(JARINGAN.simulasi).toBe(false)
      expect(JARINGAN.indeks).toBe(fork.indeks)
      await waitFor(() => expect(screen.getByTestId('nama-status')).toBeTruthy(), { timeout: 30_000 })
      expect(screen.getByTestId('bagian-setor')).toBeTruthy()
      tanpaJejakSimulasi()
      // Biaya: di mainnet tidak ada label "fork".
      expect(document.body.textContent).not.toMatch(/Local fork estimate/)
    } finally {
      Object.assign(k.JARINGAN, semula)
    }
  }, 60_000)
})

describe('kendali simulasi menolak jaringan sungguhan SEBELUM mengirim apa pun', () => {
  let kendali: typeof import('../src/simulasi/kendali')
  let daftar: typeof import('../src/konfigurasi')['DAFTAR_JARINGAN']
  beforeAll(async () => {
    kendali = await vi.importActual('../src/simulasi/kendali')
    daftar = (await vi.importActual<typeof import('../src/konfigurasi')>('../src/konfigurasi')).DAFTAR_JARINGAN
  })

  it('konfigurasi mainnet ditolak, dan fetch tidak pernah dipanggil', async () => {
    const fetchMata = vi.spyOn(globalThis, 'fetch')
    const mainnet = daftar['base-mainnet']
    expect(() => kendali.pastikanForkLokal(mainnet)).toThrow(/hanya untuk fork lokal/)
    await expect(kendali.majukanWaktu(mainnet, 60)).rejects.toThrow()
    await expect(kendali.panggilUpdate({ ...mainnet, indeks: '0x0000000000000000000000000000000000000001' })).rejects.toThrow()
    await expect(kendali.buatSiaga({ ...mainnet, indeks: '0x0000000000000000000000000000000000000001' })).rejects.toThrow()
    await expect(kendali.kembalikanAwal(mainnet)).rejects.toThrow()
    expect(fetchMata).not.toHaveBeenCalled()
    fetchMata.mockRestore()
  })

  it('walau ditandai "simulasi", alamat RPC selain komputer ini ditolak', () => {
    const fork = daftar['fork-lokal']
    for (const rpc of [
      'https://mainnet.base.org',
      'http://127.0.0.1.contoh.com:8545',
      'http://localhost@contoh.com',
      'https://127.0.0.1:8545',
      'http://10.0.0.5:8545',
    ]) {
      expect(() => kendali.pastikanForkLokal({ ...fork, rpc }), rpc).toThrow(/bukan komputer ini/)
    }
    expect(() => kendali.pastikanForkLokal(fork)).not.toThrow()
    expect(() => kendali.pastikanForkLokal({ ...fork, rpc: 'http://localhost:8545' })).not.toThrow()
  })

  it('komponen PanelSimulasi dengan konfigurasi mainnet tidak merender apa pun', async () => {
    const { PanelSimulasi } = await vi.importActual<typeof import('../src/komponen/PanelSimulasi')>('../src/komponen/PanelSimulasi')
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <PanelSimulasi jaringan={daftar['base-mainnet']} />
      </QueryClientProvider>,
    )
    expect(container.innerHTML).toBe('')
  })
})
