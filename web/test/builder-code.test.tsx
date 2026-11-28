// @vitest-environment jsdom
// BUILDER CODE (ERC-8021), sesi 6A dan 6B. Kode proyek bc_mbd243sv harus ikut di SETIAP transaksi yang dikirim situs.
// Cara resmi (docs.base.org/apps/builder-codes/app-developers dan .../specifications/builder-codes/overview):
// - paket (wallet_sendCalls): kemampuan `dataSuffix: { value, optional: true }` di tingkat atas permintaan; wallet yang
//   menempelkan akhiran di ujung transaksinya;
// - transaksi biasa (writeContract): `dataSuffix` di setiap panggilan; akhiran ditempel di ujung data panggilan.
// Keputusan pemilik sesi 6B: setor SELALU lewat paket; pernyataan, tarik, dan update lewat paket berisi SATU
// panggilan kalau wallet mendukung paket, dan lewat writeContract (cadangan) kalau tidak.
// Bagian A tanpa jaringan. Bagian B dan C memakai fork lokal dan wallet SIMULASI bawaan fork (dilewati kalau fork
// mati); setiap uji kembali ke "foto" awal.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { connect, disconnect, getAccount } from '@wagmi/core'
import { createPublicClient, decodeFunctionData, encodeFunctionData, hexToString, http, type Hex } from 'viem'
import { Attribution } from 'ox/erc8021'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUILDER_CODE, FORK_WALLET_NON_ATOMIK, FORK_WALLET_UJI, JARINGAN } from '../src/konfigurasi'
import { DATA_SUFFIX, wagmiConfig } from '../src/lib/wagmi'
import { kirimPaketSetor, kirimPernyataan, kirimTarik, pilihJalur } from '../src/lib/setor'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { App } from '../src/App'
import { indeksAbi } from '../src/abi/IndeksCuaca'
import { smartWalletAbi, spokeAbi } from '../src/abi/luar'
import { pintuAbi } from '../src/abi/PintuCuaca'
import { buatSiaga, majukanWaktu } from '../src/simulasi/kendali'
import { en } from '../src/teks/en'

const sini = dirname(fileURLToPath(import.meta.url))
const baca = (berkas: string) => readFileSync(join(sini, '..', 'src', berkas), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')

/** Penanda ERC-8021: 16 byte "8021" berulang, selalu di paling akhir data. */
const PENANDA = '80218021802180218021802180218021'
/** Akhiran yang diharapkan untuk bc_mbd243sv, ditulis tangan dari susunan byte di docs.base.org:
 *  kode ASCII "bc_mbd243sv" (11 byte) | panjang 0x0b | skema 0x00 | penanda 16 byte. */
const AKHIRAN = ('0x' + '62635f6d626432343373' + '76' + '0b' + '00' + PENANDA) as Hex

// ===================================================================================================
describe('A. akhiran builder code dan pilihan jalur (tanpa jaringan)', () => {
  it('kode proyek dari Base Dashboard terisi', () => {
    expect(BUILDER_CODE).toBe('bc_mbd243sv')
  })

  it('akhiran dibuat dengan cara resmi (ox/erc8021 Attribution.toDataSuffix) dan susunan bytenya benar', () => {
    expect(DATA_SUFFIX).toBe(Attribution.toDataSuffix({ codes: ['bc_mbd243sv'] }))
    expect(DATA_SUFFIX).toBe(AKHIRAN)
    expect(DATA_SUFFIX!.slice(-32)).toBe(PENANDA)
    expect(Attribution.ercSuffix).toBe(`0x${PENANDA}`)
    expect(DATA_SUFFIX!.slice(-34, -32)).toBe('00') // skema 0
    expect(DATA_SUFFIX!.slice(-36, -34)).toBe('0b') // panjang 11
    expect(hexToString(`0x${DATA_SUFFIX!.slice(2, -36)}`)).toBe('bc_mbd243sv')
    const panggilan = encodeFunctionData({ abi: indeksAbi, functionName: 'update' })
    expect(Attribution.fromData(`${panggilan}${DATA_SUFFIX!.slice(2)}` as Hex)).toEqual({ codes: ['bc_mbd243sv'], id: 0 })
    expect(Attribution.fromData(panggilan)).toBeUndefined() // pembanding: tanpa akhiran tidak terbaca apa-apa
  })

  it('pilihan jalur: paket HANYA kalau wallet terbukti mendukung paket (atomik "ya"); selain itu transaksi biasa', () => {
    expect(pilihJalur('ya')).toBe('paket')
    expect(pilihJalur('tidak')).toBe('biasa')
    expect(pilihJalur('memeriksa')).toBe('biasa')
    expect(pilihJalur(null)).toBe('biasa')
  })

  it('di kode sumber: SETIAP jalur pengiriman membawa akhiran, dengan cara yang benar untuk jenisnya', () => {
    const setor = baca('lib/setor.ts')
    // semua sendCalls (setoran dan paket satu panggilan): kemampuan dataSuffix, optional: true, di tingkat atas
    const paket = [...setor.matchAll(/sendCalls\(config, \{([\s\S]*?)\n  \}\)/g)].map((m) => m[1])
    expect(paket).toHaveLength(2)
    for (const isi of paket) expect(isi).toMatch(/capabilities: \{ dataSuffix: \{ value: DATA_SUFFIX, optional: true \} \}/)
    // semua writeContract (cadangan untuk pernyataan, tarik, update): dataSuffix di setiap panggilan
    const tulis = [...setor.matchAll(/writeContract\(config, \{([\s\S]*?)\}\)/g)].map((m) => m[1])
    expect(tulis).toHaveLength(3)
    for (const isi of tulis) expect(isi).toMatch(/dataSuffix: DATA_SUFFIX/)
    for (const fn of ['nyatakanPahamRisiko', 'withdraw', 'update']) expect(tulis.some((isi) => isi.includes(`functionName: '${fn}'`))).toBe(true)
    // ketiga transaksi biasa memilih jalur dengan aturan yang sama, dan memakai paket SATU panggilan
    expect([...setor.matchAll(/if \(pilihJalur\(/g)]).toHaveLength(3)
    expect([...setor.matchAll(/return kirimSatuLewatPaket\(config, \{ to: /g)]).toHaveLength(3)
    // paket satu panggilan menunggu statusnya lewat wallet_getCallsStatus
    expect(setor).toMatch(/async function kirimSatuLewatPaket[\s\S]*?waitForCallsStatus\(config/)
    // komponen tidak mengirim sendiri: semuanya lewat lib/setor.ts, dan meneruskan hasil pemeriksaan paket
    expect(baca('komponen/Lanjutan.tsx')).toMatch(/kirimUpdate\(config, \{ atomik, gas \}\)/)
    expect(baca('komponen/Tarik.tsx')).toMatch(/kirimTarik\(config, \{[^}]*atomik \}\)/)
    expect(baca('komponen/Setor.tsx')).toMatch(/kirimPernyataan\(config, d\.alamat, atomik\)/)
    const semua = ['App.tsx', 'komponen/Lanjutan.tsx', 'komponen/Setor.tsx', 'komponen/Tarik.tsx', 'komponen/Kepala.tsx', 'komponen/WalletPosisi.tsx', 'komponen/JendelaWallet.tsx', 'lib/useDompet.ts', 'lib/atomik.ts']
    for (const b of semua) expect(baca(b), b).not.toMatch(/\b(writeContract|sendCalls|sendTransaction)(Async)?\(/)
    expect([...setor.matchAll(/\b(writeContract|sendCalls|sendTransaction)\(/g)]).toHaveLength(5)
  })
})

// ===================================================================================================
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
  if (!ctx.task.name.startsWith('fork:')) return
  if (!forkJalan) ctx.skip()
  foto = (await rpc('evm_snapshot')) as Hex
})
afterEach(async () => {
  cleanup()
  if (getAccount(wagmiConfig).isConnected) await disconnect(wagmiConfig)
  if (forkJalan && foto) await rpc('evm_revert', [foto])
  foto = undefined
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

async function sambungLewatLayar(id = 'simulasi-smart-wallet') {
  fireEvent.click(await screen.findByTestId('tombol-hubungkan', {}, TUNGGU))
  fireEvent.click(screen.getByTestId(`pilih-${id}`))
  await screen.findByTestId('wallet-tersambung', {}, TUNGGU)
}
async function putuskan() {
  const w = screen.queryByTestId('wallet-tersambung')
  if (w) fireEvent.click(within(w).getByRole('button'))
}

async function setorLewatLayar(jumlah: string) {
  const masukan = await screen.findByTestId('masukan-setor', {}, TUNGGU)
  fireEvent.change(masukan, { target: { value: jumlah } })
  await waitFor(() => expect((screen.getByTestId('tombol-setor') as HTMLButtonElement).disabled).toBe(false), TUNGGU)
  fireEvent.click(screen.getByTestId('tombol-setor'))
  await waitFor(() => expect(screen.getByTestId('hasil-setor').dataset.pesan).toBe('berhasil'), TUNGGU)
}

/** Transaksi terakhir di blok terbaru (yang baru saja dikirim lewat situs). */
async function transaksiTerakhir() {
  const blok = await klien.getBlock({ includeTransactions: true })
  return blok.transactions[blok.transactions.length - 1]
}

/** Pemeriksaan bersama untuk data transaksi DI RANTAI: 16 byte terakhir 8021 berulang, berakhir dengan akhiran
 *  bc_mbd243sv, dan pembaca resmi Attribution.fromData membaca kodenya. */
function periksaDiRantai(input: Hex) {
  expect(input.slice(-32)).toBe(PENANDA)
  expect(input.endsWith(AKHIRAN.slice(2))).toBe(true)
  expect(Attribution.fromData(input)).toEqual({ codes: ['bc_mbd243sv'], id: 0 })
}

/** Transaksi jalur paket lewat smart wallet simulasi: SATU executeBatch berisi SATU panggilan ke tujuan itu. */
function satuPanggilanDalamPaket(input: Hex, tujuan: string) {
  const d = decodeFunctionData({ abi: smartWalletAbi, data: input })
  expect(d.functionName).toBe('executeBatch')
  const isi = d.args![0] as readonly { target: string; data: Hex }[]
  expect(isi).toHaveLength(1)
  expect(isi[0].target.toLowerCase()).toBe(tujuan.toLowerCase())
  // di dalam panggilan tidak ada akhiran: wallet yang menempelkannya sekali di ujung transaksi
  expect(isi[0].data.endsWith(AKHIRAN.slice(2))).toBe(false)
  return isi[0].data
}

describe('B. jalur paket: di fork, lewat layar, dengan wallet simulasi (smart wallet yang mendukung paket)', { timeout: 300_000 }, () => {
  it('fork: SETORAN: 16 byte terakhir transaksi di rantai = 8021 berulang, dan kodenya bc_mbd243sv', async () => {
    tampilkan()
    await sambungLewatLayar()
    await setorLewatLayar('1')
    const tx = await transaksiTerakhir()
    expect(tx.to?.toLowerCase()).toBe(FORK_WALLET_UJI.toLowerCase())
    const d = decodeFunctionData({ abi: smartWalletAbi, data: tx.input })
    expect(d.functionName).toBe('executeBatch')
    expect((d.args![0] as readonly unknown[]).length).toBe(3)
    periksaDiRantai(tx.input)
    await putuskan()
  })

  it('fork: TARIK: paket satu panggilan withdraw; 16 byte terakhir transaksi di rantai = 8021 berulang', async () => {
    tampilkan()
    await sambungLewatLayar()
    await setorLewatLayar('2')
    await waitFor(() => expect(screen.getByTestId('bagian-tarik').textContent).toMatch(/2\.00 USDC|1\.99\d{0,4} USDC/), TUNGGU)
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '1' } })
    await waitFor(() => expect((screen.getByTestId('tombol-tarik') as HTMLButtonElement).disabled).toBe(false), TUNGGU)
    fireEvent.click(screen.getByTestId('tombol-tarik'))
    await waitFor(() => expect(screen.getByTestId('hasil-tarik').dataset.pesan).toBe('berhasil'), TUNGGU)
    // pesan berhasil yang sama seperti sebelumnya, dengan nomor transaksi
    expect(screen.getByTestId('hasil-tarik').textContent).toMatch(/Transaction: 0x/)
    const tx = await transaksiTerakhir()
    const dalam = satuPanggilanDalamPaket(tx.input, JARINGAN.mag7Spoke)
    expect(decodeFunctionData({ abi: spokeAbi, data: dalam })).toEqual({ functionName: 'withdraw', args: [7n, 1_000_000n, FORK_WALLET_UJI] })
    periksaDiRantai(tx.input)
    await putuskan()
  })

  it('fork: PERNYATAAN PAHAM RISIKO (saat Siaga): paket satu panggilan; 16 byte terakhir transaksi = 8021 berulang', async () => {
    expect(await buatSiaga(JARINGAN)).toBe(true)
    tampilkan()
    await sambungLewatLayar()
    await screen.findByTestId('panel-risiko', {}, TUNGGU)
    fireEvent.click(screen.getByTestId('centang-risiko'))
    fireEvent.click(screen.getByTestId('tombol-pernyataan'))
    // tampilan sesudahnya sama seperti sebelumnya: hitung mundur dari waktu blockchain
    const hitung = await screen.findByTestId('hitung-mundur', {}, TUNGGU)
    expect(hitung.textContent).toMatch(/blockchain time/)
    const tx = await transaksiTerakhir()
    const dalam = satuPanggilanDalamPaket(tx.input, JARINGAN.pintu!)
    expect(decodeFunctionData({ abi: pintuAbi, data: dalam }).functionName).toBe('nyatakanPahamRisiko')
    periksaDiRantai(tx.input)
    await putuskan()
  })

  it('fork: UPDATE INDEKS dari menu Lanjutan: paket satu panggilan; 16 byte terakhir transaksi = 8021 berulang', async () => {
    await majukanWaktu(JARINGAN, 30 * 60)
    tampilkan()
    await sambungLewatLayar()
    const tombol = (await screen.findByTestId('tombol-update', {}, TUNGGU)) as HTMLButtonElement
    await waitFor(() => expect(tombol.disabled).toBe(false), TUNGGU)
    fireEvent.click(tombol)
    await screen.findByText(en.lanjutan.terkirim, {}, TUNGGU) // tulisan yang sama seperti sebelumnya
    const tx = await transaksiTerakhir()
    expect((await klien.getTransactionReceipt({ hash: tx.hash })).status).toBe('success')
    const dalam = satuPanggilanDalamPaket(tx.input, JARINGAN.indeks!)
    expect(dalam).toBe(encodeFunctionData({ abi: indeksAbi, functionName: 'update' }))
    periksaDiRantai(tx.input)
    await putuskan()
  })
})

describe('C. jalur cadangan (writeContract dengan dataSuffix)', { timeout: 300_000 }, () => {
  it('fork: wallet TANPA paket (wallet tiruan, akun biasa): UPDATE lewat layar = transaksi biasa; 16 byte terakhir di rantai = 8021 berulang', async () => {
    await majukanWaktu(JARINGAN, 30 * 60)
    tampilkan()
    await sambungLewatLayar('mock')
    const tombol = (await screen.findByTestId('tombol-update', {}, TUNGGU)) as HTMLButtonElement
    await waitFor(() => expect(tombol.disabled).toBe(false), TUNGGU)
    fireEvent.click(tombol)
    await screen.findByText(en.lanjutan.terkirim, {}, TUNGGU)
    const tx = await transaksiTerakhir()
    // transaksi biasa langsung dari akun itu ke kontrak indeks (bukan paket), data = update() + akhiran
    expect(tx.from.toLowerCase()).toBe(FORK_WALLET_NON_ATOMIK.toLowerCase())
    expect(tx.to?.toLowerCase()).toBe(JARINGAN.indeks!.toLowerCase())
    expect(tx.input).toBe(`${encodeFunctionData({ abi: indeksAbi, functionName: 'update' })}${AKHIRAN.slice(2)}`)
    periksaDiRantai(tx.input)
    await putuskan()
  })

  it('fork: cadangan dipaksa lewat smart wallet: TARIK dan PERNYATAAN memakai writeContract, akhiran ada di ujung data dari situs', async () => {
    await connect(wagmiConfig, { connector: wagmiConfig.connectors[0] })
    // posisi untuk ditarik (setoran selalu lewat paket)
    expect((await kirimPaketSetor(wagmiConfig, { jumlah: 2_000_000n, pengguna: FORK_WALLET_UJI, atomik: 'ya' })).berhasil).toBe(true)
    const tarik = await kirimTarik(wagmiConfig, { jumlah: 1_000_000n, pengguna: FORK_WALLET_UJI, atomik: 'tidak' })
    expect(tarik.berhasil).toBe(true)
    // smart wallet simulasi menerima transaksi biasa sebagai execute(tujuan, nilai, data dari situs)
    const t1 = await transaksiTerakhir()
    expect(t1.hash).toBe(tarik.hash)
    const d1 = decodeFunctionData({ abi: smartWalletAbi, data: t1.input })
    expect(d1.functionName).toBe('execute')
    const dataSitus1 = d1.args![2] as Hex
    expect(dataSitus1.slice(-32)).toBe(PENANDA)
    expect(Attribution.fromData(dataSitus1)?.codes).toEqual(['bc_mbd243sv'])
    // inilah alasan jalur paket dipilih untuk smart wallet: di jalur cadangan, akhiran terkubur di dalam execute(…)
    // yang diberi bantalan nol, sehingga transaksi di rantai TIDAK berakhir dengan penanda
    expect(t1.input.slice(-32)).not.toBe(PENANDA)
    expect(Attribution.fromData(t1.input)).toBeUndefined()

    expect(await buatSiaga(JARINGAN)).toBe(true)
    const nyata = await kirimPernyataan(wagmiConfig, FORK_WALLET_UJI, 'tidak')
    expect(nyata.berhasil).toBe(true)
    const t2 = await transaksiTerakhir()
    const d2 = decodeFunctionData({ abi: smartWalletAbi, data: t2.input })
    expect(d2.functionName).toBe('execute')
    expect(String(d2.args![0]).toLowerCase()).toBe(JARINGAN.pintu!.toLowerCase())
    expect(d2.args![2]).toBe(`${encodeFunctionData({ abi: pintuAbi, functionName: 'nyatakanPahamRisiko' })}${AKHIRAN.slice(2)}`)
  })
})
