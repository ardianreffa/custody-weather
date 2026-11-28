// @vitest-environment jsdom
// UJI UJUNG KE UJUNG lewat TAMPILAN, terhadap fork lokal yang sedang berjalan (web/scripts/fork-lokal.sh).
// Dilewati (skipped) kalau fork tidak berjalan. Setiap uji mengambil "foto" keadaan anvil dan kembali ke foto itu.
// Hanya lokal: wallet simulasi (Coinbase Smart Wallet sungguhan di fork), tanpa kunci, tanpa uang sungguhan.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { createPublicClient, decodeFunctionData, http, parseAbi, type Hex } from 'viem'
import { indeksAbi } from '../src/abi/IndeksCuaca'
import { pintuAbi } from '../src/abi/PintuCuaca'
import { erc20Abi, smartWalletAbi, spokeAbi } from '../src/abi/luar'
import { FORK_WALLET_UJI, JARINGAN, SAHAM } from '../src/konfigurasi'
import { wagmiConfig } from '../src/lib/wagmi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { App } from '../src/App'
import { susunPaketSetor } from '../src/lib/dompet'
import { FORK_PENCATAT, buatSiaga, kembalikanAwal, majukanWaktu, panggilUpdate } from '../src/simulasi/kendali'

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

const LAMA = { timeout: 240_000 }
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

async function sambungWalletSimulasi(id = 'simulasi-smart-wallet') {
  fireEvent.click(await screen.findByTestId('tombol-hubungkan', {}, TUNGGU))
  fireEvent.click(screen.getByTestId(`pilih-${id}`))
  await screen.findByTestId('wallet-tersambung', {}, TUNGGU)
}

async function putuskan() {
  const w = screen.queryByTestId('wallet-tersambung')
  if (w) fireEvent.click(within(w).getByRole('button'))
}

const posisi = () =>
  klien.readContract({ address: JARINGAN.mag7Spoke, abi: spokeAbi, functionName: 'getUserSuppliedAssets', args: [7n, FORK_WALLET_UJI] })
const saldo = () => klien.readContract({ address: JARINGAN.usdc, abi: erc20Abi, functionName: 'balanceOf', args: [FORK_WALLET_UJI] })

async function setorLewatLayar(jumlah: string) {
  const masukan = await screen.findByTestId('masukan-setor', {}, TUNGGU)
  fireEvent.change(masukan, { target: { value: jumlah } })
  await waitFor(() => expect((screen.getByTestId('tombol-setor') as HTMLButtonElement).disabled).toBe(false), TUNGGU)
  fireEvent.click(screen.getByTestId('tombol-setor'))
  await waitFor(() => {
    const h = screen.getByTestId('hasil-setor')
    expect(h.dataset.pesan, h.textContent ?? '').toBe('berhasil')
  }, TUNGGU)
}

describe('cuaca dompet dan setor lewat pintu (sirene padam)', LAMA, () => {
  it('posisi Aave tampil berdampingan dengan status; setor 100 USDC lewat SATU paket atomik', async () => {
    tampilkan()
    await sambungWalletSimulasi()
    const dompet = await screen.findByTestId('cuaca-dompet', {}, TUNGGU)
    await waitFor(() => expect(within(dompet).getByTestId('saldo-usdc').textContent).toBe('10,000.00 USDC'), TUNGGU)
    expect(within(dompet).getByTestId('posisi-aave').textContent).toBe('0.00 USDC')
    // Sesi 8B: cuaca + gerbang dalam satu baris di atas meja kasir; rincian gerbang di "See details" tab Setor.
    expect(within(dompet).getByTestId('baris-cuaca-meja').textContent).toBe('Weather now: Clear · , gate open (the alert switch is off)')
    expect(screen.getByTestId('boleh-setor').dataset.boleh).toBe('true')
    expect(screen.getByTestId('keadaan-pernyataan').dataset.jenis).toBe('belum')
    // Berdampingan: kartu status dan kartu dompet berada di wadah yang sama.
    expect(screen.getByTestId('kartu-status').closest('.berdampingan')).toBe(dompet.closest('.berdampingan'))
    // Di dekat tombol setor: status, skor, saham bermasalah, pool lemah, dan kalimat "bukan jaminan".
    expect(screen.getByTestId('ringkas-setor').textContent).toMatch(/Status.*Clear.*Score.*Stocks with a warning sign.*Weak pool readings/)
    expect(screen.getByTestId('bukan-jaminan').textContent).toMatch(/Passing the gate is not a guarantee of safety/)
    expect(screen.queryByTestId('panel-risiko')).toBeNull()

    await setorLewatLayar('100')
    expect(await posisi()).toBeGreaterThanOrEqual(99_999_998n)
    expect(await saldo()).toBe(9_900_000_000n)
    // Sesi 8B: ketiga langkah selesai, lalu kartu hasil berisi jumlah, posisi baru, dan nomor transaksi.
    expect([...screen.getByTestId('langkah-setor').querySelectorAll('li')].map((li) => li.dataset.keadaan)).toEqual(['selesai', 'selesai', 'selesai'])
    const kartu = screen.getByTestId('kartu-hasil-setor')
    expect(kartu.textContent).toContain('Amount100.00 USDC')
    expect(within(kartu).getByTestId('kartu-hasil-setor-posisi').textContent).toMatch(/^(99\.99\d{0,4}|100\.00) USDC$/)
    expect(kartu.textContent).toMatch(/Transaction: 0x/)

    // Transaksi terakhir = SATU executeBatch berisi persis [cek(), approve pas, supply] tanpa perantara.
    const blok = await klien.getBlock({ includeTransactions: true })
    const tx = blok.transactions[blok.transactions.length - 1]
    expect(tx.to?.toLowerCase()).toBe(FORK_WALLET_UJI.toLowerCase())
    const d = decodeFunctionData({ abi: smartWalletAbi, data: tx.input })
    expect(d.functionName).toBe('executeBatch')
    const panggilan = (d.args![0] as readonly { target: string; data: Hex }[]).map((c) => ({ to: c.target, data: c.data }))
    expect(panggilan).toEqual(susunPaketSetor(JARINGAN, 100_000_000n, FORK_WALLET_UJI))
    // Sejak sesi 8A posisi ditulis teliti (sampai 6 desimal): 99.999999 atau 100.00.
    await waitFor(() => expect(within(dompet).getByTestId('posisi-aave').textContent).toMatch(/^(99\.99\d{0,4}|100\.00) USDC$/), TUNGGU)
    await putuskan()
  })

  it('jumlah melebihi saldo: tombol mati dan alasannya ditulis; tidak ada yang dikirim', async () => {
    tampilkan()
    await sambungWalletSimulasi()
    const masukan = await screen.findByTestId('masukan-setor', {}, TUNGGU)
    const nonceAwal = await klien.getTransactionCount({ address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' })
    fireEvent.change(masukan, { target: { value: '20000' } })
    expect((screen.getByTestId('tombol-setor') as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByTestId('alasan-setor').textContent).toMatch(/more than the USDC in your wallet/)
    fireEvent.change(masukan, { target: { value: '1,000' } })
    expect(screen.getByTestId('alasan-setor').textContent).toMatch(/dot for decimals/)
    expect(await klien.getTransactionCount({ address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' })).toBe(nonceAwal)
    await putuskan()
  })
})

describe('alur sirene menyala: penjelasan risiko -> pernyataan (transaksi tersendiri) -> hitung mundur 60 detik -> setor', LAMA, () => {
  it('berjalan lengkap, dan hitung mundur dibaca dari waktu blockchain', async () => {
    expect(await buatSiaga(JARINGAN)).toBe(true)
    tampilkan()
    await sambungWalletSimulasi()
    const risiko = await screen.findByTestId('panel-risiko', {}, TUNGGU)
    expect(risiko.textContent).toMatch(/Alert means: half or more of the counted stocks/)
    expect(risiko.textContent).toMatch(/Right now: score \d+, 5 of \d+ counted stocks with a warning sign, \d+ weak pool reading/)
    expect(risiko.textContent).toMatch(/wrong in both directions/)
    expect(risiko.textContent).toMatch(/recorded publicly .* valid for 24 hours/)
    expect(risiko.textContent).toMatch(/not financial advice/)
    expect(screen.getByTestId('boleh-setor').dataset.boleh).toBe('false')
    expect(screen.getByTestId('baris-cuaca-meja').dataset.gerbang).toBe('tertutup')

    // Tombol setor mati selama belum ada pernyataan yang berlaku.
    fireEvent.change(await screen.findByTestId('masukan-setor', {}, TUNGGU), { target: { value: '50' } })
    expect((screen.getByTestId('tombol-setor') as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByTestId('alasan-setor').textContent).toMatch(/alert switch is ON/)

    // Pernyataan: kotak centang dulu, lalu transaksi tersendiri.
    const tombol = screen.getByTestId('tombol-pernyataan') as HTMLButtonElement
    expect(tombol.disabled).toBe(true)
    fireEvent.click(screen.getByTestId('centang-risiko'))
    expect(tombol.disabled).toBe(false)
    const posisiAwal = await posisi()
    fireEvent.click(tombol)
    const hitung = await screen.findByTestId('hitung-mundur', {}, TUNGGU)
    const sisa = Number(hitung.dataset.sisa)
    expect(sisa).toBeGreaterThan(0)
    expect(sisa).toBeLessThanOrEqual(60)
    expect(hitung.textContent).toMatch(/blockchain time/)
    expect(await posisi()).toBe(posisiAwal) // pernyataan tidak memindahkan dana
    // Transaksi pernyataan TERSENDIRI (bukan bagian paket setoran): sejak sesi 6B dikirim sebagai paket berisi SATU
    // panggilan PintuCuaca.nyatakanPahamRisiko() (supaya cap builder code ada di ujung transaksi), tanpa setoran.
    const blok = await klien.getBlock({ includeTransactions: true })
    const d = decodeFunctionData({ abi: smartWalletAbi, data: blok.transactions[blok.transactions.length - 1].input })
    expect(d.functionName).toBe('executeBatch')
    const isiPernyataan = d.args![0] as readonly { target: string; data: Hex }[]
    expect(isiPernyataan).toHaveLength(1)
    expect(isiPernyataan[0].target.toLowerCase()).toBe(JARINGAN.pintu!.toLowerCase())
    expect(decodeFunctionData({ abi: pintuAbi, data: isiPernyataan[0].data }).functionName).toBe('nyatakanPahamRisiko')

    // Waktu blockchain dimajukan 60 detik (di Base: cukup menunggu). Hitung mundur selesai, pintu terbuka.
    await majukanWaktu(JARINGAN, 60)
    await screen.findByTestId('pernyataan-berlaku', {}, TUNGGU)
    await waitFor(() => expect(screen.getByTestId('boleh-setor').dataset.boleh).toBe('true'), TUNGGU)

    await setorLewatLayar('50')
    expect((await posisi()) - posisiAwal).toBeGreaterThanOrEqual(49_999_998n)
    await putuskan()
  })
})

describe('tarik dana langsung dari Aave (tanpa pintu)', LAMA, () => {
  it('tarik sebagian, lalu tarik semua; selalu ada penjelasan jujur bahwa penarikan bisa gagal', async () => {
    tampilkan()
    await sambungWalletSimulasi()
    await setorLewatLayar('100')
    // Sesi 8B: tarik ada di tab kedua meja kasir.
    fireEvent.click(screen.getByTestId('tab-tarik'))
    expect(screen.getByTestId('bagian-tarik').hidden).toBe(false)
    const jujur = await screen.findByTestId('tarik-bisa-gagal', {}, TUNGGU)
    expect(jujur.textContent).toMatch(/A withdrawal can fail/)
    expect(jujur.textContent).toMatch(/lent out \(free to withdraw right now: [\d,]+\.\d{2} USDC\)/)

    await waitFor(() => expect(screen.getByTestId('bagian-tarik').textContent).toMatch(/(99\.99\d{0,4}|100\.00) USDC/), TUNGGU)
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '40' } })
    await waitFor(() => expect((screen.getByTestId('tombol-tarik') as HTMLButtonElement).disabled).toBe(false), TUNGGU)
    fireEvent.click(screen.getByTestId('tombol-tarik'))
    await waitFor(() => expect(screen.getByTestId('hasil-tarik').dataset.pesan).toBe('berhasil'), TUNGGU)
    expect(screen.getByTestId('kartu-hasil-tarik').textContent).toContain('Amount40.00 USDC')
    expect([...screen.getByTestId('langkah-tarik').querySelectorAll('li')].map((li) => li.dataset.keadaan)).toEqual(['selesai', 'selesai', 'selesai'])
    const p1 = await posisi()
    expect(p1).toBeGreaterThanOrEqual(59_999_997n)
    expect(p1).toBeLessThanOrEqual(60_000_001n)

    // Penarikan langsung ke Spoke: transaksi terakhir = paket berisi SATU panggilan withdraw(7, 40 USDC, wallet) ke
    // Mag7Spoke (sejak sesi 6B lewat paket, supaya cap builder code ada di ujung transaksi). Pintu tidak terlibat.
    const blok = await klien.getBlock({ includeTransactions: true })
    const d = decodeFunctionData({ abi: smartWalletAbi, data: blok.transactions[blok.transactions.length - 1].input })
    expect(d.functionName).toBe('executeBatch')
    const isiTarik = d.args![0] as readonly { target: string; data: Hex }[]
    expect(isiTarik).toHaveLength(1)
    expect(isiTarik[0].target.toLowerCase()).toBe(JARINGAN.mag7Spoke.toLowerCase())
    expect(isiTarik.some((c) => c.target.toLowerCase() === JARINGAN.pintu!.toLowerCase())).toBe(false)
    const dalam = decodeFunctionData({ abi: spokeAbi, data: isiTarik[0].data })
    expect(dalam).toEqual({ functionName: 'withdraw', args: [7n, 40_000_000n, FORK_WALLET_UJI] })

    await waitFor(() => expect((screen.getByTestId('tombol-tarik') as HTMLButtonElement).disabled).toBe(true), TUNGGU)
    fireEvent.click(screen.getByTestId('tarik-semua'))
    await waitFor(() => expect((screen.getByTestId('tombol-tarik') as HTMLButtonElement).disabled).toBe(false), TUNGGU)
    fireEvent.click(screen.getByTestId('tombol-tarik'))
    await waitFor(() => expect(screen.getByTestId('hasil-tarik').dataset.pesan).toBe('berhasil'), TUNGGU)
    expect(screen.getByTestId('kartu-hasil-tarik').textContent).toContain('AmountEverything (position + interest)')
    expect(await posisi()).toBe(0n)
    expect(await saldo()).toBeGreaterThanOrEqual(9_999_999_990n)
    await putuskan()
  })
})

describe('wallet tanpa paket atomik', LAMA, () => {
  it('ditolak sejak awal: tidak ada formulir setor, pesan jelas', async () => {
    tampilkan()
    await sambungWalletSimulasi('mock')
    const tolak = await screen.findByTestId('setor-ditolak-atomik', {}, TUNGGU)
    expect(tolak.textContent).toMatch(/deposits are disabled for this wallet/)
    expect(screen.queryByTestId('masukan-setor')).toBeNull()
    expect(screen.queryByTestId('tombol-setor')).toBeNull()
    await putuskan()
  })
})

describe('panel simulasi (fork lokal)', LAMA, () => {
  it('ada di layar fork, dengan penjelasan jujur apa yang dipalsukan', async () => {
    tampilkan()
    const panel = await screen.findByTestId('panel-simulasi', {}, TUNGGU)
    expect(panel.textContent).toMatch(/Simulation controls \(local fork only\)/)
    expect(panel.textContent).toMatch(/Sends only to http:\/\/127\.0\.0\.1:8545/)
    const palsu = within(panel).getByTestId('yang-dipalsukan').textContent ?? ''
    expect(palsu).toMatch(/borrowed without its key/)
    expect(palsu).toMatch(/pauses TRANSFER on 5 tokens: AAPLc, AMZNc, GOOGLc, METAc, MSFTc/)
    expect(palsu).toMatch(/Nothing like this is possible on mainnet/)
    const awal = Number((await klien.getBlock()).timestamp)
    fireEvent.click(within(panel).getByTestId('simulasi-maju-60'))
    await waitFor(() => expect(within(panel).getByTestId('log-simulasi').textContent).toBe('Done.'), TUNGGU)
    expect(Number((await klien.getBlock()).timestamp)).toBeGreaterThanOrEqual(awal + 60)
  })

  it('maju 30 menit + update(), buat Siaga, lalu kembali ke keadaan awal (kode token, waktu, dan sakelar pulih)', async () => {
    const awal = await klien.getBlock()
    const dijeda = (i: number) =>
      klien.readContract({ address: SAHAM[i].token, abi: parseAbi(['function isPaused(uint8) view returns (bool)']), functionName: 'isPaused', args: [0] })
    expect(await dijeda(0)).toBe(false)
    await majukanWaktu(JARINGAN, 30 * 60)
    expect(await panggilUpdate(JARINGAN)).toBe(true)
    expect(await buatSiaga(JARINGAN)).toBe(true)
    for (let i = 0; i < 5; i++) expect(await dijeda(i)).toBe(true)
    expect(await dijeda(5)).toBe(false) // hanya 5 token
    const r = await klien.readContract({ address: JARINGAN.indeks!, abi: indeksAbi, functionName: 'ringkasan' })
    expect(r[1]).toBe(3) // Siaga
    expect(r[3]).toBe(5) // 5 saham bermasalah (jeda)

    await kembalikanAwal(JARINGAN)
    const sesudah = await klien.getBlock()
    expect(sesudah.number).toBe(awal.number)
    expect(await dijeda(0)).toBe(false)
    expect(await klien.readContract({ address: JARINGAN.indeks!, abi: indeksAbi, functionName: 'siagaAktif' })).toBe(false)
    expect(await klien.readContract({ address: JARINGAN.indeks!, abi: indeksAbi, functionName: 'nomorUpdate' })).toBe(1)
    // Catatan nomor foto diperbarui, jadi "Reset" bisa dipakai berkali-kali.
    expect(BigInt(await klien.getStorageAt({ address: FORK_PENCATAT, slot: '0x0' }) ?? '0x0')).toBeGreaterThan(0n)
    await majukanWaktu(JARINGAN, 60)
    await kembalikanAwal(JARINGAN)
    expect((await klien.getBlock()).number).toBe(awal.number)
  })
})
