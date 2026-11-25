// @vitest-environment node
// Apa yang BENAR-BENAR diminta web kepada wallet saat menyetor. Memakai wallet perekam (tanpa jaringan):
// setiap permintaan ke wallet dicatat, lalu diperiksa.
import { describe, expect, it } from 'vitest'
import { createConfig, createConnector, connect, http } from '@wagmi/core'
import type { Address, Hex } from 'viem'
import { DAFTAR_JARINGAN } from '../src/konfigurasi'
import { rantai } from '../src/lib/wagmi'
import { susunPaketSetor } from '../src/lib/dompet'
import { kirimPaketSetor, kirimUpdate } from '../src/lib/setor'
import { encodeFunctionData } from 'viem'
import { indeksAbi } from '../src/abi/IndeksCuaca'

const PENGGUNA: Address = '0x00000000000000000000000000000000000A11cE'
/** Akhiran ERC-8021 untuk builder code bc_mbd243sv (dihitung terpisah, lihat test/builder-code.test.tsx). */
const AKHIRAN_BC: Hex = '0x62635f6d626432343373760b0080218021802180218021802180218021'

function walletPerekam() {
  const catatan: { method: string; params: any }[] = []
  const provider = {
    async request({ method, params }: { method: string; params?: any }) {
      catatan.push({ method, params })
      switch (method) {
        case 'eth_chainId':
          return '0x2105'
        case 'eth_accounts':
        case 'eth_requestAccounts':
          return [PENGGUNA]
        case 'wallet_sendCalls':
          return { id: '0xabc' }
        case 'wallet_getCallsStatus':
          return { version: '2.0.0', id: '0xabc', chainId: '0x2105', atomic: true, status: 200, receipts: [] }
        default:
          throw new Error(`tidak diharapkan: ${method}`)
      }
    },
  }
  const konektor = createConnector(() => ({
    id: 'perekam',
    name: 'Perekam',
    type: 'perekam',
    async connect() {
      return { accounts: [PENGGUNA] as never, chainId: 8453 }
    },
    async disconnect() {},
    async getAccounts() {
      return [PENGGUNA]
    },
    async getChainId() {
      return 8453
    },
    async getProvider() {
      return provider
    },
    async isAuthorized() {
      return true
    },
    onAccountsChanged() {},
    onChainChanged() {},
    onDisconnect() {},
  }))
  const config = createConfig({ chains: [rantai], connectors: [konektor], transports: { [rantai.id]: http('http://127.0.0.1:1') } })
  return { config, catatan }
}

describe('kirimPaketSetor', () => {
  it('SATU wallet_sendCalls dengan atomicRequired: true dan tiga panggilan yang persis', async () => {
    const { config, catatan } = walletPerekam()
    await connect(config, { connector: config.connectors[0] } as never)
    const hasil = await kirimPaketSetor(config, { jumlah: 1_000_000n, pengguna: PENGGUNA, atomik: 'ya' })
    expect(hasil.berhasil).toBe(true)
    const kirim = catatan.filter((c) => c.method === 'wallet_sendCalls')
    expect(kirim).toHaveLength(1)
    const p = kirim[0].params[0]
    expect(p.atomicRequired).toBe(true)
    expect(p.chainId).toBe('0x2105')
    const harapan = susunPaketSetor(DAFTAR_JARINGAN['fork-lokal'], 1_000_000n, PENGGUNA)
    expect(p.calls.map((c: { to: Address; data: Hex }) => ({ to: c.to, data: c.data }))).toEqual(harapan)
    // Tidak ada transaksi satu per satu.
    expect(catatan.some((c) => c.method === 'eth_sendTransaction')).toBe(false)
    // Builder code (sesi 6A): dikirim SEKALI untuk seluruh paket, sebagai kemampuan dataSuffix di tingkat atas
    // permintaan (bukan per panggilan), optional: true, persis seperti contoh docs.base.org.
    expect(p.capabilities).toEqual({ dataSuffix: { value: AKHIRAN_BC, optional: true } })
    for (const c of p.calls) expect(String(c.data).endsWith(AKHIRAN_BC.slice(2))).toBe(false) // tidak ditempel per panggilan
  })

  it('update dari menu Lanjutan, wallet MENDUKUNG paket (sesi 6B): SATU wallet_sendCalls berisi SATU panggilan update(), cap builder code sebagai kemampuan dataSuffix, status ditunggu lewat wallet_getCallsStatus', async () => {
    const { config, catatan } = walletPerekam()
    await connect(config, { connector: config.connectors[0] } as never)
    const hasil = await kirimUpdate(config, { atomik: 'ya', gas: 9_000_000n })
    expect(hasil.berhasil).toBe(true)
    const kirim = catatan.filter((c) => c.method === 'wallet_sendCalls')
    expect(kirim).toHaveLength(1)
    const p = kirim[0].params[0]
    expect(p.calls).toHaveLength(1)
    expect(p.calls[0].to.toLowerCase()).toBe(DAFTAR_JARINGAN['fork-lokal'].indeks!.toLowerCase())
    expect(p.calls[0].data).toBe(encodeFunctionData({ abi: indeksAbi, functionName: 'update' }))
    expect(p.capabilities).toEqual({ dataSuffix: { value: AKHIRAN_BC, optional: true } })
    expect(catatan.some((c) => c.method === 'wallet_getCallsStatus')).toBe(true)
    expect(catatan.some((c) => c.method === 'eth_sendTransaction')).toBe(false)
  })

  it('wallet tanpa paket atomik (atau belum diperiksa): DITOLAK sebelum wallet dihubungi sama sekali', async () => {
    for (const atomik of ['tidak', 'memeriksa', null] as const) {
      const { config, catatan } = walletPerekam()
      await connect(config, { connector: config.connectors[0] } as never)
      const sebelum = catatan.length
      await expect(kirimPaketSetor(config, { jumlah: 1_000_000n, pengguna: PENGGUNA, atomik })).rejects.toThrow(/ATOMIK_WAJIB/)
      expect(catatan.slice(sebelum)).toEqual([])
    }
  })
})
