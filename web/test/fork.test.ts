// @vitest-environment node
// Uji terhadap FORK LOKAL yang sedang berjalan (web/scripts/fork-lokal.sh). Kalau fork tidak berjalan,
// uji ini DILEWATI (terlihat sebagai "skipped", bukan "passed").
// Setiap uji mengambil "foto" keadaan anvil (evm_snapshot) dan mengembalikannya di akhir.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createPublicClient, encodeFunctionData, http, parseUnits, type Hex } from 'viem'
import { indeksAbi } from '../src/abi/IndeksCuaca'
import { pintuAbi } from '../src/abi/PintuCuaca'
import { erc20Abi, hubAbi, spokeAbi } from '../src/abi/luar'
import { FORK_WALLET_UJI, JARINGAN, SAHAM } from '../src/konfigurasi'
import { bacaRincian, bacaRingkasan } from '../src/lib/indeks'
import { buatPenyediaSimulasi } from '../src/lib/walletSimulasi'

const klien = createPublicClient({ transport: http(JARINGAN.rpc) })
let forkJalan = false
let foto: Hex | undefined

async function rpc(method: string, params: unknown[] = []) {
  return klien.request({ method: method as never, params: params as never })
}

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
  if (forkJalan && foto) await rpc('evm_revert', [foto])
})

// Pertama kali, fork mengunduh data dari Base, jadi satu uji bisa butuh lebih dari satu menit.
const LAMA = { timeout: 300_000 }

describe('fork lokal: data yang dibaca web', LAMA, () => {
  it('ringkasan() dan semuaRincian() terbaca dan masuk akal', async () => {
    const r = bacaRingkasan(await klien.readContract({ address: JARINGAN.indeks!, abi: indeksAbi, functionName: 'ringkasan' }))
    expect(r.status).toBe('Cerah')
    expect(r.jumlahSegar).toBe(9)
    expect(r.jumlahPoolLemah).toBe(0)
    expect(r.pasarBuka).toBe(true)
    const [saham, rincian] = await klien.readContract({ address: JARINGAN.indeks!, abi: indeksAbi, functionName: 'semuaRincian' })
    const baris = bacaRincian(saham, rincian, SAHAM)
    expect(baris.map((b) => b.simbol)).toEqual(SAHAM.map((s) => s.simbol))
    expect(baris[0].dihitung).toBe(false) // AAPLc: harga resmi basi di blok patokan
    expect(baris.filter((b) => b.dihitung).length).toBe(9)
  })

  it('alamat pintu di konfigurasi menunjuk ke indeks di konfigurasi', async () => {
    const indeks = await klien.readContract({ address: JARINGAN.pintu!, abi: pintuAbi, functionName: 'INDEKS' })
    expect(indeks.toLowerCase()).toBe(JARINGAN.indeks!.toLowerCase())
  })

  it('reserve Aave nomor 7 adalah USDC, dan Hub-nya sesuai konfigurasi', async () => {
    const res = await klien.readContract({ address: JARINGAN.mag7Spoke, abi: spokeAbi, functionName: 'getReserve', args: [JARINGAN.reserveUsdc] })
    expect(res.underlying.toLowerCase()).toBe(JARINGAN.usdc.toLowerCase())
    expect(res.hub.toLowerCase()).toBe(JARINGAN.equitiesHub.toLowerCase())
    expect(BigInt(res.assetId)).toBe(JARINGAN.assetIdUsdc)
    const likuiditas = await klien.readContract({ address: JARINGAN.equitiesHub, abi: hubAbi, functionName: 'getAssetLiquidity', args: [JARINGAN.assetIdUsdc] })
    expect(likuiditas).toBeGreaterThan(0n)
  })
})

describe('fork lokal: wallet simulasi', LAMA, () => {
  const penyedia = buatPenyediaSimulasi()
  const minta = (method: string, params?: unknown[]) => penyedia.request({ method, params } as never) as Promise<any>
  const jumlah = parseUnits('100', 6)

  const paket = () => [
    { to: JARINGAN.pintu!, data: encodeFunctionData({ abi: pintuAbi, functionName: 'cek' }) },
    { to: JARINGAN.usdc, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [JARINGAN.mag7Spoke, jumlah] }) },
    {
      to: JARINGAN.mag7Spoke,
      data: encodeFunctionData({ abi: spokeAbi, functionName: 'supply', args: [JARINGAN.reserveUsdc, jumlah, FORK_WALLET_UJI] }),
    },
  ]

  async function tunggu(id: Hex) {
    for (let i = 0; i < 50; i++) {
      const s = await minta('wallet_getCallsStatus', [id])
      if (s.status !== 100) return s
      await new Promise((r) => setTimeout(r, 200))
    }
    throw new Error('waktu habis')
  }

  it('melaporkan atomic "supported" untuk Base (0x2105)', async () => {
    const k = await minta('wallet_getCapabilities', [FORK_WALLET_UJI])
    expect(k['0x2105'].atomic.status).toBe('supported')
  })

  it('paket [cek, approve pas, supply] berjalan sebagai SATU transaksi dari smart wallet', async () => {
    const posisiAwal = await klien.readContract({ address: JARINGAN.mag7Spoke, abi: spokeAbi, functionName: 'getUserSuppliedAssets', args: [7n, FORK_WALLET_UJI] })
    const { id } = await minta('wallet_sendCalls', [{ version: '2.0.0', chainId: '0x2105', from: FORK_WALLET_UJI, atomicRequired: true, calls: paket() }])
    const s = await tunggu(id)
    expect(s.status).toBe(200)
    expect(s.atomic).toBe(true)
    expect(s.receipts).toHaveLength(1)
    const posisi = await klien.readContract({ address: JARINGAN.mag7Spoke, abi: spokeAbi, functionName: 'getUserSuppliedAssets', args: [7n, FORK_WALLET_UJI] })
    expect(posisi - posisiAwal).toBeGreaterThanOrEqual(jumlah - 2n)
    const sisaIzin = await klien.readContract({ address: JARINGAN.usdc, abi: erc20Abi, functionName: 'allowance', args: [FORK_WALLET_UJI, JARINGAN.mag7Spoke] })
    expect(sisaIzin).toBe(0n)
  })

  it('kalau satu langkah gagal, SELURUH paket batal (status 500) dan USDC tidak berpindah', async () => {
    const saldoAwal = await klien.readContract({ address: JARINGAN.usdc, abi: erc20Abi, functionName: 'balanceOf', args: [FORK_WALLET_UJI] })
    const p = paket()
    // approve terlalu kecil -> supply gagal -> semua batal
    p[1] = { to: JARINGAN.usdc, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [JARINGAN.mag7Spoke, 1n] }) }
    const { id } = await minta('wallet_sendCalls', [{ version: '2.0.0', chainId: '0x2105', from: FORK_WALLET_UJI, atomicRequired: true, calls: p }])
    const s = await tunggu(id)
    expect(s.status).toBe(500)
    const saldo = await klien.readContract({ address: JARINGAN.usdc, abi: erc20Abi, functionName: 'balanceOf', args: [FORK_WALLET_UJI] })
    expect(saldo).toBe(saldoAwal)
    const izin = await klien.readContract({ address: JARINGAN.usdc, abi: erc20Abi, functionName: 'allowance', args: [FORK_WALLET_UJI, JARINGAN.mag7Spoke] })
    expect(izin).toBe(0n) // approve ikut batal
  })

  it('builder code (dataSuffix) ditempel di ujung data transaksi', async () => {
    const suffix = '0x62635f62376b33703964610b0080218021802180218021802180218021' as Hex // contoh resmi docs.base.org
    const { id } = await minta('wallet_sendCalls', [
      { version: '2.0.0', chainId: '0x2105', from: FORK_WALLET_UJI, atomicRequired: true, calls: paket(), capabilities: { dataSuffix: { value: suffix, optional: true } } },
    ])
    await tunggu(id)
    const tx = await klien.getTransaction({ hash: id })
    expect(tx.input.endsWith('80218021802180218021802180218021')).toBe(true)
    expect(tx.input.endsWith(suffix.slice(2))).toBe(true)
  })

  it('di fork, update() bisa dikirim lewat wallet simulasi setelah 30 menit', async () => {
    await rpc('evm_increaseTime', [1800])
    await rpc('evm_mine')
    const hash = await minta('eth_sendTransaction', [{ to: JARINGAN.indeks!, data: encodeFunctionData({ abi: indeksAbi, functionName: 'update' }) }])
    const r = await klien.waitForTransactionReceipt({ hash })
    expect(r.status).toBe('success')
    expect(await klien.readContract({ address: JARINGAN.indeks!, abi: indeksAbi, functionName: 'nomorUpdate' })).toBe(2)
  })
})
