// @vitest-environment jsdom
// Merender SELURUH aplikasi, terhubung ke fork lokal yang sedang berjalan (dilewati kalau fork mati).
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider, createConfig, http } from 'wagmi'
import { createPublicClient, http as httpViem } from 'viem'
import { buatKonektor, rantai, wagmiConfig } from '../src/lib/wagmi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { App } from '../src/App'
import { JendelaWallet } from '../src/komponen/JendelaWallet'
import { JARINGAN } from '../src/konfigurasi'

let forkJalan = false
beforeAll(async () => {
  try {
    forkJalan = (await createPublicClient({ transport: httpViem(JARINGAN.rpc) }).getChainId()) === 8453
  } catch {
    forkJalan = false
  }
})
afterEach(cleanup)

function tampilkan(config = wagmiConfig, isi = <App />) {
  return render(
    <WagmiProvider config={config}>
      <QueryClientProvider client={new QueryClient()}>
        <PenyediaTema awal="terang">
          <PenyediaBahasa awal="en">{isi}</PenyediaBahasa>
        </PenyediaTema>
      </QueryClientProvider>
    </WagmiProvider>,
  )
}

describe('aplikasi lengkap terhadap fork lokal', { timeout: 60_000 }, () => {
  it('menampilkan label simulasi, status, jumlah pool lemah, tabel 10 saham, versi, dan kaki halaman', async (ctx) => {
    if (!forkJalan) ctx.skip()
    tampilkan()
    expect(screen.getByTestId('spanduk-simulasi').textContent).toMatch(/SIMULATION · local fork of Base, not mainnet/)
    await waitFor(() => expect(screen.getByTestId('nama-status')).toBeTruthy(), { timeout: 30_000 })
    const kartu = screen.getByTestId('kartu-status')
    expect(within(kartu).getByTestId('jumlah-pool-lemah').textContent).toMatch(/weak pool reading/)
    expect(screen.getByTestId('bermasalah').textContent).toMatch(/of 9 counted/)
    const baris = within(screen.getByTestId('tabel-saham')).getAllByRole('row')
    expect(baris).toHaveLength(11) // judul + 10 saham
    expect(within(baris[1]).getAllByRole('rowheader')[0].textContent).toBe('AAPLc') // nama saham di kolom paling kiri
    expect(screen.getByTestId('basi-AAPLc').textContent).toBe('stale')
    expect(screen.getAllByText(/v1-locked/).length).toBeGreaterThan(0)
    expect(screen.getByTestId('kaki').textContent).toMatch(/Not financial advice/)
    // Sejak sesi poles 5D "(local fork)" ditulis sekali di judul daftar alamat, tidak diulang di keempat baris.
    expect(screen.getByTestId('judul-alamat').textContent).toBe('Contract addresses (local fork)')
    expect(within(screen.getByTestId('kelompok-tentang')).getAllByText('(local fork)').length).toBe(1)
    expect(within(screen.getByTestId('daftar-alamat')).queryByText('(local fork)')).toBeNull()
    expect(screen.getByTestId('daftar-alamat').querySelectorAll('li')).toHaveLength(4)
    expect(screen.queryByTestId('hitungan-padam')).toBeNull() // sirene padam: "Toward all-clear" tidak tampil
  })

  it('biaya "Update now" di fork: diberi label tidak mewakili Base, ditambah hasil ukur mainnet dan sumbernya', async (ctx) => {
    if (!forkJalan) ctx.skip()
    tampilkan()
    await waitFor(() => expect(screen.getByTestId('biaya-update').textContent).toMatch(/Local fork estimate/), { timeout: 30_000 })
    const biaya = screen.getByTestId('biaya-update').textContent ?? ''
    expect(biaya).toMatch(/does NOT represent Base/)
    expect(biaya).toMatch(/≈ \$\d{1,3}(,\d{3})*\.\d{2}\./) // dolar dengan tepat 2 desimal
    expect(biaya).toMatch(/× \d+(\.\d{1,3})? gwei/) // gwei secukupnya, bukan angka panjang
    const terukur = screen.getByTestId('biaya-terukur')
    // Sesi 9E: rentang jujur (30–60 menit), biaya nyata per update di mainnet, dan angka fork sebagai pembanding.
    expect(terukur.textContent).toMatch(/about 0\.000052–0\.000057 ETH each/)
    expect(terukur.textContent).toMatch(/every 30 to 60 minutes depending on the gas budget, so roughly 23–46 updates per trading day/)
    expect(terukur.textContent).toMatch(/at most one update per 30 minutes/)
    expect(terukur.textContent).toMatch(/fork measurement was about \$0\.10 per update/)
    expect(terukur.textContent).not.toMatch(/48 updates|one every 30 minutes/)
    expect(terukur.textContent).toMatch(/rancangan-indeks\.md, section 5/)
    expect(within(terukur).getByRole('link').getAttribute('href')).toBe('#/docs/audit-summary')
  })

  it('satu tombol "Connect wallet"; jendelanya di fork hanya berisi dua wallet simulasi', async (ctx) => {
    if (!forkJalan) ctx.skip()
    tampilkan()
    const hubungkan = screen.getAllByTestId('tombol-hubungkan')
    expect(hubungkan).toHaveLength(1)
    expect(hubungkan[0].textContent).toBe('Connect wallet')
    fireEvent.click(hubungkan[0])
    const jendela = screen.getByTestId('jendela-wallet')
    const pilihan = within(jendela).getAllByRole('listitem').map((li) => li.textContent ?? '')
    expect(pilihan).toHaveLength(2)
    expect(pilihan[0]).toMatch(/Simulated smart wallet/)
    expect(pilihan[1]).toMatch(/Simulated wallet WITHOUT atomic batches/)
    expect(jendela.textContent).not.toMatch(/Base Account|Sign in with Base|Other wallet/)
    expect(within(jendela).queryByTestId('pilihan-base-account')).toBeNull()
  })

  it('wallet simulasi tersambung: alamat singkat + Disconnect, dan paket atomik didukung', async (ctx) => {
    if (!forkJalan) ctx.skip()
    tampilkan()
    fireEvent.click(screen.getByTestId('tombol-hubungkan'))
    fireEvent.click(screen.getByTestId('pilih-simulasi-smart-wallet'))
    const tersambung = await screen.findByTestId('wallet-tersambung', {}, { timeout: 10_000 })
    expect(tersambung.textContent).toMatch(/0x3Fb5…55BF/)
    expect(within(tersambung).getByRole('button').textContent).toBe('Disconnect')
    await waitFor(() => expect(screen.getByTestId('status-atomik').dataset.hasil).toBe('ya'), { timeout: 10_000 })
    fireEvent.click(within(tersambung).getByRole('button'))
    await waitFor(() => expect(screen.getByTestId('tombol-hubungkan')).toBeTruthy())
  })

  it('wallet tanpa paket atomik: ditolak dengan pesan jelas', async (ctx) => {
    if (!forkJalan) ctx.skip()
    tampilkan()
    fireEvent.click(screen.getByTestId('tombol-hubungkan'))
    fireEvent.click(screen.getByTestId('pilih-mock'))
    await waitFor(() => expect(screen.getByTestId('status-atomik').dataset.hasil).toBe('tidak'), { timeout: 10_000 })
    expect(screen.getByTestId('status-atomik').textContent).toMatch(/Deposits are disabled for this wallet/)
    fireEvent.click(within(screen.getByTestId('wallet-tersambung')).getByRole('button'))
  })
})

describe('tombol mode gelap/terang', () => {
  it('mengganti atribut tema halaman dan mengingat pilihannya', () => {
    tampilkan()
    expect(document.documentElement.dataset.theme).toBe('light')
    fireEvent.click(screen.getByTestId('tombol-tema'))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('cuaca-tema')).toBe('gelap')
    fireEvent.click(screen.getByTestId('tombol-tema'))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('cuaca-tema')).toBe('terang')
  })
})

describe('jendela wallet di mode MAINNET (hanya tampilan; tidak ada yang disambungkan)', () => {
  const configMainnet = createConfig({
    chains: [rantai],
    connectors: buatKonektor(false),
    transports: { [rantai.id]: http('http://127.0.0.1:1') },
    multiInjectedProviderDiscovery: false,
  })

  it('Base Account lebih dulu (tombol RESMI dari @base-org/account-ui), lalu satu "Other wallet"', async () => {
    tampilkan(configMainnet, <JendelaWallet simulasi={false} tutup={() => {}} />)
    const jendela = screen.getByTestId('jendela-wallet')
    const base = within(jendela).getByTestId('pilihan-base-account')
    // Tombol resmi dirender oleh paket Base sendiri (berisi logo SVG resmi dan tulisannya).
    await waitFor(() => expect(base.querySelector('svg')).toBeTruthy())
    expect(base.textContent).toMatch(/Sign in with Base/)
    const lain = within(jendela).getAllByRole('listitem')
    expect(lain).toHaveLength(1)
    expect(lain[0].textContent).toMatch(/Other wallet/)
    expect(lain[0].textContent).toMatch(/atomic batches/)
    // Base Account tampil sebelum "Other wallet".
    expect(base.compareDocumentPosition(lain[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(jendela.textContent).not.toMatch(/Simulated/)
  })
})
