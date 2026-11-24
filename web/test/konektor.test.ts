// @vitest-environment jsdom
// KEAMANAN: di mode fork, HANYA dua wallet simulasi yang boleh muncul. Wallet peramban yang
// mengumumkan dirinya lewat EIP-6963 (MetaMask, Coinbase Wallet, dan lain-lain) TIDAK boleh ikut masuk,
// karena wallet itu mengirim transaksi sungguhan ke Base (nomor jaringan yang sama dengan fork).
import { describe, expect, it } from 'vitest'
import { createConfig, http } from 'wagmi'
import { JARINGAN } from '../src/konfigurasi'
import { buatKonektor, ID_KONEKTOR, rantai, wagmiConfig } from '../src/lib/wagmi'

/** Wallet palsu yang mengumumkan dirinya seperti ekstensi peramban (EIP-6963). */
function umumkanWalletPeramban(rdns: string) {
  const info = { uuid: crypto.randomUUID(), name: `Wallet ${rdns}`, icon: 'data:image/svg+xml,<svg/>', rdns }
  const provider = { request: async () => null, on: () => {}, removeListener: () => {} }
  window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: Object.freeze({ info, provider }) }))
}

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Penyimpanan keadaan wagmi (bagian internal, tidak diberi tipe publik). */
type Persist = { rehydrate: () => Promise<void>; hasHydrated: () => boolean }
const persist = (c: { _internal: unknown }) => (c._internal as { store: { persist: Persist } }).store.persist

describe('daftar wallet di mode fork', () => {
  it('konfigurasi aktif adalah fork lokal', () => {
    expect(JARINGAN.simulasi).toBe(true)
  })

  it('hanya dua wallet simulasi, tanpa Base Account dan tanpa wallet peramban', () => {
    expect(wagmiConfig.connectors.map((c) => c.id)).toEqual([ID_KONEKTOR.simulasi, ID_KONEKTOR.simulasiNonAtomik])
  })

  it('wallet peramban yang mengumumkan diri (EIP-6963) TIDAK ikut masuk', async () => {
    // Seperti di aplikasi (WagmiProvider): pulihkan keadaan dulu. Tanpa langkah ini wagmi mengabaikan wallet
    // temuan, sehingga uji ini akan lulus palsu.
    await persist(wagmiConfig).rehydrate()
    expect(persist(wagmiConfig).hasHydrated()).toBe(true)
    umumkanWalletPeramban('io.metamask')
    umumkanWalletPeramban('com.coinbase.wallet')
    window.dispatchEvent(new Event('eip6963:requestProvider'))
    await tunggu(50)
    const id = wagmiConfig.connectors.map((c) => c.id)
    expect(id).toHaveLength(2)
    expect(id).not.toContain('io.metamask')
    expect(id).not.toContain('com.coinbase.wallet')
  })

  it('pembanding: kalau penemuan otomatis DINYALAKAN, wallet peramban memang ikut masuk (uji ini peka)', async () => {
    const pembanding = createConfig({
      chains: [rantai],
      connectors: buatKonektor(true),
      transports: { [rantai.id]: http(JARINGAN.rpc) },
      multiInjectedProviderDiscovery: true,
    })
    await persist(pembanding).rehydrate()
    umumkanWalletPeramban('io.metamask')
    await tunggu(50)
    expect(pembanding.connectors.map((c) => c.id)).toContain('io.metamask')
  })
})

describe('daftar wallet di mode mainnet', () => {
  it('Base Account lebih dulu, lalu satu "wallet lain"', () => {
    expect(buatKonektor(false).length).toBe(2)
    const c = createConfig({
      chains: [rantai],
      connectors: buatKonektor(false),
      transports: { [rantai.id]: http(JARINGAN.rpc) },
      multiInjectedProviderDiscovery: false,
    })
    expect(c.connectors.map((k) => k.id)).toEqual([ID_KONEKTOR.baseAccount, ID_KONEKTOR.lain])
  })
})
