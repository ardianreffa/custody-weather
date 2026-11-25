// @vitest-environment jsdom
// BUILDER CODE (ERC-8021), sesi 6A. Kode proyek bc_mbd243sv harus ikut di SETIAP transaksi yang dikirim situs.
// Cara resmi (docs.base.org/apps/builder-codes/app-developers dan .../specifications/builder-codes/overview):
// - paket atomik (wallet_sendCalls): kemampuan `dataSuffix: { value, optional: true }` di tingkat atas permintaan;
//   wallet yang menempelkan akhiran di ujung data transaksi;
// - transaksi biasa (writeContract): `dataSuffix` di setiap panggilan; akhiran ditempel di ujung data panggilan.
// Bagian A tanpa jaringan. Bagian B memakai fork lokal dan wallet SIMULASI bawaan fork (dilewati kalau fork mati);
// setiap uji kembali ke "foto" awal.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { createPublicClient, decodeFunctionData, encodeFunctionData, hexToString, http, type Hex } from 'viem'
import { Attribution } from 'ox/erc8021'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUILDER_CODE, FORK_WALLET_UJI, JARINGAN } from '../src/konfigurasi'
import { DATA_SUFFIX, wagmiConfig } from '../src/lib/wagmi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { App } from '../src/App'
import { indeksAbi } from '../src/abi/IndeksCuaca'
import { spokeAbi } from '../src/abi/luar'
import { pintuAbi } from '../src/abi/PintuCuaca'
import { smartWalletAbi } from '../src/abi/luar'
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
describe('A. akhiran builder code (tanpa jaringan)', () => {
  it('kode proyek dari Base Dashboard terisi', () => {
    expect(BUILDER_CODE).toBe('bc_mbd243sv')
  })

  it('akhiran dibuat dengan cara resmi (ox/erc8021 Attribution.toDataSuffix) dan susunan bytenya benar', () => {
    expect(DATA_SUFFIX).toBe(Attribution.toDataSuffix({ codes: ['bc_mbd243sv'] }))
    expect(DATA_SUFFIX).toBe(AKHIRAN)
    // 16 byte terakhir = 8021 berulang
    expect(DATA_SUFFIX!.slice(-32)).toBe(PENANDA)
    expect(Attribution.ercSuffix).toBe(`0x${PENANDA}`)
    // skema 0, panjang 11, lalu kodenya dalam ASCII
    expect(DATA_SUFFIX!.slice(-34, -32)).toBe('00')
    expect(DATA_SUFFIX!.slice(-36, -34)).toBe('0b')
    expect(hexToString(`0x${DATA_SUFFIX!.slice(2, -36)}`)).toBe('bc_mbd243sv')
    // dibaca balik oleh pembaca resmi dari ujung data panggilan apa pun
    const panggilan = encodeFunctionData({ abi: indeksAbi, functionName: 'update' })
    expect(Attribution.fromData(`${panggilan}${DATA_SUFFIX!.slice(2)}` as Hex)).toEqual({ codes: ['bc_mbd243sv'], id: 0 })
    expect(Attribution.fromData(panggilan)).toBeUndefined() // pembanding: tanpa akhiran tidak terbaca apa-apa
  })

  it('di kode sumber: SETIAP jalur pengiriman transaksi membawa akhiran, dengan cara yang benar untuk jenisnya', () => {
    const setor = baca('lib/setor.ts')
    const lanjutan = baca('komponen/Lanjutan.tsx')
    // paket atomik: kemampuan dataSuffix, optional: true, di tingkat atas sendCalls (bukan per panggilan)
    expect(setor).toMatch(/sendCalls\(config, \{[\s\S]*?capabilities: \{ dataSuffix: \{ value: DATA_SUFFIX, optional: true \} \}/)
    // transaksi biasa: dataSuffix di setiap writeContract (pernyataan dan tarik), dan di tombol update
    const tulis = [...setor.matchAll(/writeContract\(config, \{([\s\S]*?)\}\)/g)].map((m) => m[1])
    expect(tulis).toHaveLength(2)
    for (const isi of tulis) expect(isi).toMatch(/dataSuffix: DATA_SUFFIX/)
    expect(tulis.some((isi) => /functionName: 'nyatakanPahamRisiko'/.test(isi))).toBe(true)
    expect(tulis.some((isi) => /functionName: 'withdraw'/.test(isi))).toBe(true)
    expect(lanjutan).toMatch(/writeContract\(\{[\s\S]*?functionName: 'update',[\s\S]*?dataSuffix: DATA_SUFFIX/)
    // tidak ada jalur pengiriman lain di komponen dan lib (kendali.ts = tombol simulasi khusus fork, bukan wallet pengguna)
    const semua = ['App.tsx', 'lib/setor.ts', 'komponen/Lanjutan.tsx', 'komponen/Setor.tsx', 'komponen/Tarik.tsx', 'komponen/Kepala.tsx', 'komponen/WalletPosisi.tsx', 'komponen/JendelaWallet.tsx', 'lib/useDompet.ts', 'lib/atomik.ts']
    let jumlah = 0
    for (const b of semua) jumlah += [...baca(b).matchAll(/\b(writeContract|sendCalls|sendTransaction|writeContractAsync|sendCallsAsync|sendTransactionAsync)\(/g)].length
    expect(jumlah).toBe(4) // sendCalls (setor), writeContract ×2 (pernyataan, tarik), writeContract (update)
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

async function sambungWalletSimulasi() {
  fireEvent.click(await screen.findByTestId('tombol-hubungkan', {}, TUNGGU))
  fireEvent.click(screen.getByTestId('pilih-simulasi-smart-wallet'))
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

/** Transaksi biasa lewat smart wallet simulasi = execute(tujuan, nilai, data). Data yang dikirim SITUS ada di
 *  argumen ketiga. */
function dataDariSitus(input: Hex) {
  const d = decodeFunctionData({ abi: smartWalletAbi, data: input })
  expect(d.functionName).toBe('execute')
  return { tujuan: String(d.args![0]).toLowerCase(), data: d.args![2] as Hex }
}

/** Pemeriksaan bersama: data berakhir dengan akhiran builder code, 16 byte terakhir 8021 berulang, terbaca resmi. */
function periksaAkhiran(data: Hex) {
  expect(data.slice(-32)).toBe(PENANDA)
  expect(data.endsWith(AKHIRAN.slice(2))).toBe(true)
  expect(Attribution.fromData(data)?.codes).toContain('bc_mbd243sv')
}

describe('B. di fork lokal, lewat layar, dengan wallet simulasi', { timeout: 300_000 }, () => {
  it('fork: SETORAN (paket atomik): 16 byte terakhir data transaksi = 8021 berulang, dan kodenya bc_mbd243sv', async () => {
    tampilkan()
    await sambungWalletSimulasi()
    await setorLewatLayar('1')
    const tx = await transaksiTerakhir()
    // transaksinya: satu executeBatch ke smart wallet, dengan akhiran yang ditempel wallet di UJUNG data transaksi
    expect(tx.to?.toLowerCase()).toBe(FORK_WALLET_UJI.toLowerCase())
    expect(decodeFunctionData({ abi: smartWalletAbi, data: tx.input }).functionName).toBe('executeBatch')
    periksaAkhiran(tx.input)
    expect(Attribution.fromData(tx.input)).toEqual({ codes: ['bc_mbd243sv'], id: 0 })
    await putuskan()
  })

  it('fork: TARIK: data yang dikirim situs ke wallet berakhir dengan akhiran builder code', async () => {
    tampilkan()
    await sambungWalletSimulasi()
    await setorLewatLayar('2')
    await waitFor(() => expect(screen.getByTestId('bagian-tarik').textContent).toMatch(/2\.00 USDC|1\.99 USDC/), TUNGGU)
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '1' } })
    await waitFor(() => expect((screen.getByTestId('tombol-tarik') as HTMLButtonElement).disabled).toBe(false), TUNGGU)
    fireEvent.click(screen.getByTestId('tombol-tarik'))
    await waitFor(() => expect(screen.getByTestId('hasil-tarik').dataset.pesan).toBe('berhasil'), TUNGGU)
    const tx = await transaksiTerakhir()
    const situs = dataDariSitus(tx.input)
    expect(situs.tujuan).toBe(JARINGAN.mag7Spoke.toLowerCase())
    expect(decodeFunctionData({ abi: spokeAbi, data: situs.data }).functionName).toBe('withdraw')
    periksaAkhiran(situs.data)
    // PERILAKU YANG DIKETAHUI (dilaporkan ke pemilik, sesi 6A): smart wallet membungkus data situs di dalam
    // execute(…, bytes) yang diberi bantalan nol sampai kelipatan 32 byte, jadi transaksi di rantai TIDAK berakhir
    // dengan penanda. Wallet biasa (EOA) mengirim data situs apa adanya, jadi di sana penandanya di paling akhir.
    expect(tx.input.slice(-32)).not.toBe(PENANDA)
    await putuskan()
  })

  it('fork: PERNYATAAN PAHAM RISIKO (saat Siaga): data yang dikirim situs berakhir dengan akhiran builder code', async () => {
    expect(await buatSiaga(JARINGAN)).toBe(true)
    tampilkan()
    await sambungWalletSimulasi()
    await screen.findByTestId('panel-risiko', {}, TUNGGU)
    fireEvent.click(screen.getByTestId('centang-risiko'))
    fireEvent.click(screen.getByTestId('tombol-pernyataan'))
    await screen.findByTestId('hitung-mundur', {}, TUNGGU)
    const situs = dataDariSitus((await transaksiTerakhir()).input)
    expect(situs.tujuan).toBe(JARINGAN.pintu!.toLowerCase())
    expect(decodeFunctionData({ abi: pintuAbi, data: situs.data }).functionName).toBe('nyatakanPahamRisiko')
    periksaAkhiran(situs.data)
    await putuskan()
  })

  it('fork: UPDATE INDEKS dari menu Lanjutan: data yang dikirim situs berakhir dengan akhiran builder code', async () => {
    await majukanWaktu(JARINGAN, 30 * 60)
    tampilkan()
    await sambungWalletSimulasi()
    const tombol = (await screen.findByTestId('tombol-update', {}, TUNGGU)) as HTMLButtonElement
    await waitFor(() => expect(tombol.disabled).toBe(false), TUNGGU)
    const sebelum = await klien.getBlockNumber()
    fireEvent.click(tombol)
    await screen.findByText(en.lanjutan.terkirim, {}, TUNGGU)
    await waitFor(async () => expect(await klien.getBlockNumber()).toBeGreaterThan(sebelum), TUNGGU)
    const tx = await transaksiTerakhir()
    expect((await klien.getTransactionReceipt({ hash: tx.hash })).status).toBe('success')
    const situs = dataDariSitus(tx.input)
    expect(situs.tujuan).toBe(JARINGAN.indeks!.toLowerCase())
    expect(situs.data.startsWith(encodeFunctionData({ abi: indeksAbi, functionName: 'update' }))).toBe(true)
    periksaAkhiran(situs.data)
    await putuskan()
  })
})
