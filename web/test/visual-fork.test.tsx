// @vitest-environment jsdom
// UJI VISUAL UJUNG KE UJUNG terhadap fork lokal (dilewati kalau fork tidak berjalan): visual membaca data
// BLOCKCHAIN (fungsi baca dan event kontrak), dalam keadaan Clear lalu Alert. Setiap uji kembali ke "foto" awal.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { createPublicClient, http, type Hex } from 'viem'
import { indeksAbi } from '../src/abi/IndeksCuaca'
import { JARINGAN } from '../src/konfigurasi'
import { wagmiConfig } from '../src/lib/wagmi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { App } from '../src/App'
import { buatSiaga } from '../src/simulasi/kendali'

const klien = createPublicClient({ transport: http(JARINGAN.rpc) })
const rpc = (method: string, params: unknown[] = []) => klien.request({ method: method as never, params: params as never })
let forkJalan = false
let foto: Hex | undefined

beforeAll(async () => {
  try {
    forkJalan = JARINGAN.simulasi && (await klien.getChainId()) === 8453 && (await klien.getCode({ address: JARINGAN.indeks! })) !== undefined
  } catch {
    forkJalan = false
  }
})
beforeEach(async (ctx) => {
  if (!forkJalan) ctx.skip()
  foto = (await rpc('evm_snapshot')) as Hex
})
afterEach(async () => {
  cleanup()
  if (forkJalan && foto) await rpc('evm_revert', [foto])
})

const TUNGGU = { timeout: 60_000 }

function tampilkan() {
  return render(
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
}

async function jumlahUpdateDiChain() {
  const log = await klien.getContractEvents({ address: JARINGAN.indeks!, abi: indeksAbi, eventName: 'IndeksDiperbarui', fromBlock: JARINGAN.blokAwalLog!, toBlock: 'latest' })
  return log.length
}

describe('visual di fork lokal', { timeout: 300_000 }, () => {
  it('tiga kelompok + navigasi; visual tampil dari data kontrak; riwayat = event di blockchain', async () => {
    tampilkan()
    await screen.findByTestId('nama-status', {}, TUNGGU)
    for (const k of ['cuaca', 'posisi', 'tentang']) expect(screen.getByTestId(`kelompok-${k}`).id).toBe(k)
    expect(screen.getByTestId('navigasi')).toBeTruthy()
    // spanduk simulasi dan panel simulasi tetap ada
    expect(screen.getByTestId('spanduk-simulasi')).toBeTruthy()
    expect(screen.getByTestId('panel-simulasi')).toBeTruthy()
    // tanda simulasi yang selalu terlihat: spanduk ikut menempel bersama kepala halaman (dulu cap di baris menu)
    expect(within(screen.getByTestId('atas-lengket')).getByTestId('spanduk-simulasi').textContent).toMatch(/SIMULATION · local fork of Base, not mainnet/)
    expect(within(screen.getByTestId('atas-lengket')).getByTestId('navigasi')).toBeTruthy()
    // kertas milimeter di SELURUH aplikasi: tepat dua (Score history dan penutup); tidak di pembuka, tabel saham,
    // Your position, atau About
    await waitFor(() => expect(document.querySelectorAll('.kertas-milimeter')).toHaveLength(2), TUNGGU)
    expect(screen.getByTestId('kertas-milimeter').closest('#riwayat')).toBeTruthy()
    expect(screen.getByTestId('kertas-penutup').closest('[data-testid="penutup"]')).toBeTruthy()
    for (const wadah of ['.pembuka', '#saham', '#posisi', '#tentang']) {
      expect(document.querySelector(wadah), wadah).toBeTruthy()
      expect(document.querySelector(wadah)!.querySelector('.kertas-milimeter'), wadah).toBeNull()
    }
    // garis angin latar hanya ada satu, di halaman pembuka
    expect(screen.getAllByTestId('latar-angin')).toHaveLength(1)
    expect(screen.getByTestId('latar-angin').closest('.pembuka')).toBeTruthy()

    const r = await klien.readContract({ address: JARINGAN.indeks!, abi: indeksAbi, functionName: 'ringkasan' })
    expect(screen.getByTestId('barometer-skor').textContent).toBe(String(r[0]))
    expect(screen.getByTestId('hitungan-siaga').dataset.nyala).toBe(String(r[5]))
    // 10 baris batang; saham yang tidak dihitung tidak diberi batang
    const batang = within(screen.getByTestId('batang-selisih')).getAllByTestId(/^batang-/)
    expect(batang).toHaveLength(10)
    for (const b of batang) if (b.dataset.jenis !== 'biasa') expect(b.querySelector('.batang-isi')).toBeNull()
    // riwayat: jumlah titik + celah Unknown = jumlah event IndeksDiperbarui
    const n = await jumlahUpdateDiChain()
    await waitFor(() => expect(screen.getByTestId('riwayat-skor').dataset.keadaan).toBe('siap'), TUNGGU)
    expect(screen.getAllByTestId('titik-riwayat').length).toBeLessThanOrEqual(n)
    expect(screen.getAllByTestId('titik-riwayat').length).toBeGreaterThan(0)
    // cara kerja ada di "About"
    expect(within(screen.getByTestId('kelompok-tentang')).getByTestId('cara-kerja')).toBeTruthy()
  })

  it('keadaan Siaga: lampu berganti "Toward all-clear", penanda "Alert ON" di riwayat, status Alert', async () => {
    tampilkan()
    await screen.findByTestId('nama-status', {}, TUNGGU)
    expect(await buatSiaga(JARINGAN)).toBe(true)
    await waitFor(() => expect(screen.getByTestId('nama-status').textContent).toBe('Alert'), TUNGGU)
    await waitFor(() => expect(screen.getByTestId('hitungan-padam')).toBeTruthy(), TUNGGU)
    expect(screen.queryByTestId('hitungan-siaga')).toBeNull()
    await waitFor(() => expect(screen.getAllByTestId('penanda-siaga').map((p) => p.dataset.ubah)).toContain('nyala'), TUNGGU)
    expect(screen.getByTestId('grafik-riwayat').textContent).toContain('Alert ON')
    // 5 token dijeda: batang tetap ada dengan tulisan PAUSED
    expect(screen.getByTestId('batang-AAPLc')).toBeTruthy()
    expect(screen.getByTestId('baris-AAPLc').textContent).toContain('PAUSED') // batang ada di dalam baris tabel
    // jarum menunjuk skor dari kontrak
    const r = await klien.readContract({ address: JARINGAN.indeks!, abi: indeksAbi, functionName: 'ringkasan' })
    expect(screen.getByTestId('barometer-skor').textContent).toBe(String(r[0]))
    expect(Number(r[0])).toBeGreaterThanOrEqual(50)
  })
})
