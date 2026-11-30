// @vitest-environment jsdom
// UJI SESI 9E: (1) wallet diminta pindah ke Base saat tombol aksi ditekan, dan peringatan "jaringan salah" di baris
// status wallet; (2) penanda upgrade EIP-7702 (atomic "ready") TERPISAH dari nilaiAtomik; (3) galat wallet yang tidak
// dikenali (misalnya -32602) diberi penjelasan baru, pesan asli wallet tetap ada; (4) contoh wallet di pesan
// penolakan paket. Memakai wallet tiruan (tanpa jaringan, tanpa kunci, tanpa transaksi sungguhan).
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { createConfig, createConnector, connect, http } from '@wagmi/core'
import {
  BaseError,
  ContractFunctionExecutionError,
  ContractFunctionRevertedError,
  InvalidParamsRpcError,
  UserRejectedRequestError,
  numberToHex,
  type Address,
} from 'viem'
import { rantai } from '../src/lib/wagmi'
import { kirimPaketSetor, kirimPernyataan, kirimTarik, kirimUpdate } from '../src/lib/setor'
import { GalatPindahJaringan, jaringanSalah, namaJaringan, pastikanBase } from '../src/lib/jaringan'
import { nilaiAtomik, perluUpgrade } from '../src/lib/atomik'
import { kenaliGalat } from '../src/lib/dompet'
import { indeksAbi } from '../src/abi/IndeksCuaca'
import { StatusAtomik } from '../src/komponen/WalletPosisi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

const PENGGUNA: Address = '0x00000000000000000000000000000000000A11cE'

afterEach(() => cleanup())

/**
 * Wallet tiruan dengan jaringan yang bisa diatur. `pindah`: 'setuju' (wallet pindah ke jaringan yang diminta),
 * 'tolak' (pengguna menolak, kode 4001), atau 'pura-pura' (menjawab berhasil, tetapi tetap di jaringan lama).
 * Setiap permintaan dicatat, termasuk permintaan pindah jaringan.
 */
function walletTiruan(p: { chainAwal: number; pindah?: 'setuju' | 'tolak' | 'pura-pura'; kemampuan?: unknown; galatKirim?: unknown }) {
  let chainId = p.chainAwal
  const catatan: { method: string; params?: any }[] = []
  const provider = {
    async request({ method, params }: { method: string; params?: any }) {
      catatan.push({ method, params })
      switch (method) {
        case 'eth_chainId':
          return numberToHex(chainId)
        case 'eth_accounts':
        case 'eth_requestAccounts':
          return [PENGGUNA]
        case 'wallet_getCapabilities':
          return p.kemampuan ?? {}
        case 'wallet_sendCalls':
          if (p.galatKirim) throw p.galatKirim
          return { id: '0xabc' }
        case 'wallet_getCallsStatus':
          return { version: '2.0.0', id: '0xabc', chainId: numberToHex(chainId), atomic: true, status: 200, receipts: [] }
        default:
          throw new Error(`tidak diharapkan: ${method}`)
      }
    },
  }
  const konektor = createConnector((config) => ({
    id: 'tiruan',
    name: 'Tiruan',
    type: 'tiruan',
    async connect() {
      return { accounts: [PENGGUNA] as never, chainId }
    },
    async disconnect() {},
    async getAccounts() {
      return [PENGGUNA]
    },
    async getChainId() {
      return chainId
    },
    async getProvider() {
      return provider
    },
    async isAuthorized() {
      return true
    },
    async switchChain({ chainId: baru }) {
      catatan.push({ method: 'wallet_switchEthereumChain', params: [{ chainId: numberToHex(baru) }] })
      if (p.pindah === 'tolak') throw new UserRejectedRequestError(new Error('User rejected the request.'))
      if (p.pindah !== 'pura-pura') {
        chainId = baru
        config.emitter.emit('change', { chainId: baru })
      }
      return rantai
    },
    onAccountsChanged() {},
    onChainChanged() {},
    onDisconnect() {},
  }))
  const config = createConfig({ chains: [rantai], connectors: [konektor], transports: { [rantai.id]: http('http://127.0.0.1:1') } })
  return { config, catatan }
}

const kirimanKeWallet = (c: { method: string }[]) => c.filter((x) => ['wallet_sendCalls', 'eth_sendTransaction'].includes(x.method))

// ===================================================================================================
describe('1. jaringan: wallet diminta pindah ke Base saat tombol aksi ditekan', () => {
  it('wallet sudah di Base (seperti Base Account): TIDAK ada permintaan pindah jaringan sama sekali', async () => {
    const { config, catatan } = walletTiruan({ chainAwal: 8453 })
    await connect(config, { connector: config.connectors[0] } as never)
    await kirimUpdate(config, { atomik: 'ya', gas: 9_000_000n })
    expect(catatan.some((c) => c.method === 'wallet_switchEthereumChain')).toBe(false)
    expect(kirimanKeWallet(catatan)).toHaveLength(1)
  })

  it('wallet di Ethereum (1), pengguna setuju: SATU permintaan pindah ke 0x2105, LALU paket dikirim ke Base', async () => {
    const { config, catatan } = walletTiruan({ chainAwal: 1, pindah: 'setuju' })
    await connect(config, { connector: config.connectors[0] } as never)
    const h = await kirimUpdate(config, { atomik: 'ya', gas: 9_000_000n })
    expect(h.berhasil).toBe(true)
    const urutan = catatan.map((c) => c.method).filter((m) => m === 'wallet_switchEthereumChain' || m === 'wallet_sendCalls')
    expect(urutan).toEqual(['wallet_switchEthereumChain', 'wallet_sendCalls'])
    expect(catatan.find((c) => c.method === 'wallet_switchEthereumChain')!.params[0].chainId).toBe('0x2105')
    expect(catatan.find((c) => c.method === 'wallet_sendCalls')!.params[0].calls[0].data).toBe(
      // update() tanpa argumen
      '0x' + (await import('viem')).toFunctionSelector(indeksAbi.find((x) => x.type === 'function' && x.name === 'update') as never).slice(2),
    )
  })

  it('pengguna MENOLAK pindah: GalatPindahJaringan, tidak ada yang dikirim; dijelaskan "jaringan-ditolak" (bukan "dibatalkan")', async () => {
    const { config, catatan } = walletTiruan({ chainAwal: 1, pindah: 'tolak' })
    await connect(config, { connector: config.connectors[0] } as never)
    let galat: unknown
    try {
      await kirimUpdate(config, { atomik: 'ya', gas: 9_000_000n })
    } catch (e) {
      galat = e
    }
    expect(galat).toBeInstanceOf(GalatPindahJaringan)
    expect(kirimanKeWallet(catatan)).toEqual([])
    const g = kenaliGalat(galat)
    expect(g.kode).toBe('jaringan-ditolak')
    expect(g.rincian).toMatch(/rejected/i)
  })

  it('wallet menjawab "berhasil" tetapi tidak pindah: tetap ditolak, tidak ada yang dikirim', async () => {
    const { config, catatan } = walletTiruan({ chainAwal: 1, pindah: 'pura-pura' })
    await connect(config, { connector: config.connectors[0] } as never)
    await expect(pastikanBase(config)).rejects.toBeInstanceOf(GalatPindahJaringan)
    await expect(kirimUpdate(config, { atomik: 'ya', gas: 9_000_000n })).rejects.toBeInstanceOf(GalatPindahJaringan)
    expect(kirimanKeWallet(catatan)).toEqual([])
  })

  it('setor, tarik, dan pernyataan juga memeriksa jaringan LEBIH DULU (sebelum simulasi atau wallet)', async () => {
    for (const aksi of ['setor', 'tarik', 'pernyataan'] as const) {
      const { config, catatan } = walletTiruan({ chainAwal: 10, pindah: 'tolak' })
      await connect(config, { connector: config.connectors[0] } as never)
      const jalan =
        aksi === 'setor'
          ? kirimPaketSetor(config, { jumlah: 1_000_000n, pengguna: PENGGUNA, atomik: 'ya' })
          : aksi === 'tarik'
            ? kirimTarik(config, { jumlah: 1n, pengguna: PENGGUNA, atomik: 'ya' })
            : kirimPernyataan(config, PENGGUNA, 'ya')
      // RPC di config ini mati (127.0.0.1:1): kalau simulasi berjalan duluan, galatnya BUKAN GalatPindahJaringan.
      await expect(jalan, aksi).rejects.toBeInstanceOf(GalatPindahJaringan)
      expect(kirimanKeWallet(catatan), aksi).toEqual([])
    }
  })

  it('komponen memanggil pastikanBase lewat lib/setor.ts (dan setor memanggilnya di awal, sebelum membaca gerbang)', async () => {
    const { readFileSync } = await import('node:fs')
    const { join, dirname } = await import('node:path')
    const { fileURLToPath } = await import('node:url')
    const akar = join(dirname(fileURLToPath(import.meta.url)), '..', 'src')
    const setor = readFileSync(join(akar, 'lib', 'setor.ts'), 'utf8')
    expect([...setor.matchAll(/await pastikanBase\(config/g)]).toHaveLength(4)
    const komponen = readFileSync(join(akar, 'komponen', 'Setor.tsx'), 'utf8')
    expect(komponen.indexOf('await pastikanBase(config)')).toBeGreaterThan(-1)
    expect(komponen.indexOf('await pastikanBase(config)')).toBeLessThan(komponen.indexOf("functionName: 'bolehSetor'"))
    // tidak dipanggil saat halaman dibuka (tidak ada di efek/hook)
    for (const b of ['App.tsx', 'komponen/Kepala.tsx', 'komponen/WalletPosisi.tsx', 'lib/atomik.ts', 'lib/useDompet.ts'])
      expect(readFileSync(join(akar, b), 'utf8'), b).not.toMatch(/pastikanBase|switchChain/)
  })

  it('nama jaringan dan deteksi jaringan salah', () => {
    expect(namaJaringan(1)).toBe('Ethereum')
    expect(namaJaringan(42161)).toBe('Arbitrum One')
    expect(namaJaringan(999999)).toBe('chain ID 999999')
    expect(jaringanSalah(1, 8453)).toBe(true)
    expect(jaringanSalah(8453, 8453)).toBe(false)
    expect(jaringanSalah(undefined, 8453)).toBe(false)
  })

  it('teks persis (Inggris dan Indonesia)', () => {
    expect(en.wallet.jaringanSalah('Ethereum')).toBe('Wrong network: Ethereum. This site only works on Base.')
    expect(id.wallet.jaringanSalah('Ethereum')).toBe('Jaringan salah: Ethereum. Situs ini hanya bekerja di Base.')
    expect(en.galat['jaringan-ditolak']).toBe('The switch to Base was not approved. Switch your wallet to Base and try again.')
    expect(id.galat['jaringan-ditolak']).toBe('Perpindahan ke Base tidak disetujui. Pindahkan wallet Anda ke Base, lalu coba lagi.')
  })
})

// ===================================================================================================
describe('2. penanda upgrade EIP-7702 (atomic "ready"), terpisah dari nilaiAtomik', () => {
  it('ready: nilaiAtomik tetap "ya" (perbandingan === "ya" utuh), perluUpgrade true', () => {
    const k = { 8453: { atomic: { status: 'ready' } } }
    expect(nilaiAtomik(k, 8453)).toBe('ya')
    expect(perluUpgrade(k, 8453)).toBe(true)
  })
  it('supported, unsupported, kosong: perluUpgrade false', () => {
    expect(perluUpgrade({ 8453: { atomic: { status: 'supported' } } }, 8453)).toBe(false)
    expect(perluUpgrade({ 8453: { atomic: { status: 'unsupported' } } }, 8453)).toBe(false)
    expect(perluUpgrade({ 1: { atomic: { status: 'ready' } } }, 8453)).toBe(false)
    expect(perluUpgrade(undefined, 8453)).toBe(false)
    expect(perluUpgrade({ '0x2105': { atomic: { status: 'ready' } } }, 8453)).toBe(true)
  })
  it('teks persis (Inggris dan Indonesia)', () => {
    expect(en.wallet.perluUpgrade).toBe(
      'Your wallet reports that it must upgrade your account (EIP-7702) before it can run the steps as one package. Your wallet will ask you to approve that upgrade first. The upgrade is offered and run by your wallet, not by this site, and it changes how your account works onchain. Read your wallet’s explanation before you decide.',
    )
    expect(id.wallet.perluUpgrade).toMatch(/^Wallet Anda melaporkan bahwa akun Anda harus di-upgrade \(EIP-7702\)/)
    expect(id.wallet.perluUpgrade).toMatch(/Bacalah penjelasan dari wallet Anda sebelum memutuskan\.$/)
  })
})

// ===================================================================================================
describe('baris status wallet (StatusAtomik) dengan wallet tiruan', () => {
  function tampil(config: ReturnType<typeof walletTiruan>['config'], bahasa = 'en') {
    return render(
      <WagmiProvider config={config as never}>
        <QueryClientProvider client={new QueryClient()}>
          <PenyediaTema awal="terang">
            <PenyediaBahasa awal={bahasa}>
              <StatusAtomik />
            </PenyediaBahasa>
          </PenyediaTema>
        </QueryClientProvider>
      </WagmiProvider>,
    )
  }

  it('jaringan salah (Ethereum): peringatan tampil, dan TIDAK ada permintaan pindah saat halaman dibuka', async () => {
    const { config, catatan } = walletTiruan({ chainAwal: 1, pindah: 'setuju' })
    await connect(config, { connector: config.connectors[0] } as never)
    tampil(config)
    const p = await screen.findByTestId('status-jaringan')
    expect(p.textContent).toBe('Wrong network: Ethereum. This site only works on Base.')
    expect(p.getAttribute('role')).toBe('alert')
    expect(catatan.some((c) => c.method === 'wallet_switchEthereumChain')).toBe(false)
  })

  it('jaringan salah, bahasa Indonesia', async () => {
    const { config } = walletTiruan({ chainAwal: 137 })
    await connect(config, { connector: config.connectors[0] } as never)
    tampil(config, 'id')
    expect((await screen.findByTestId('status-jaringan')).textContent).toBe('Jaringan salah: Polygon. Situs ini hanya bekerja di Base.')
  })

  it('di Base dengan atomic "ready": teks upgrade tampil, tanpa peringatan jaringan', async () => {
    const { config } = walletTiruan({ chainAwal: 8453, kemampuan: { '0x2105': { atomic: { status: 'ready' } } } })
    await connect(config, { connector: config.connectors[0] } as never)
    tampil(config)
    await waitFor(() => expect(screen.getByTestId('status-atomik').getAttribute('data-hasil')).toBe('ya'))
    expect(screen.getByTestId('status-upgrade').textContent).toBe(en.wallet.perluUpgrade)
    expect(screen.queryByTestId('status-jaringan')).toBeNull()
  })

  it('di Base dengan atomic "supported" (seperti Base Account): TIDAK ada teks upgrade, tidak ada peringatan', async () => {
    const { config } = walletTiruan({ chainAwal: 8453, kemampuan: { '0x2105': { atomic: { status: 'supported' } } } })
    await connect(config, { connector: config.connectors[0] } as never)
    tampil(config)
    await waitFor(() => expect(screen.getByTestId('status-atomik').getAttribute('data-hasil')).toBe('ya'))
    expect(screen.queryByTestId('status-upgrade')).toBeNull()
    expect(screen.queryByTestId('status-jaringan')).toBeNull()
  })
})

// ===================================================================================================
describe('3. galat wallet yang tidak dikenali (misalnya -32602 Invalid params)', () => {
  it('-32602 langsung dari wallet -> wallet-tidak-menerima, pesan asli tetap jadi rincian', () => {
    const g = kenaliGalat({ code: -32602, message: 'Invalid parameters were provided to the RPC method.' })
    expect(g).toEqual({ kode: 'wallet-tidak-menerima', rincian: 'Invalid parameters were provided to the RPC method.' })
  })
  it('-32602 dibungkus viem (InvalidParamsRpcError) -> wallet-tidak-menerima', () => {
    const e = new InvalidParamsRpcError(new BaseError('Invalid params'))
    expect(kenaliGalat(e).kode).toBe('wallet-tidak-menerima')
  })
  it('dari wallet tiruan yang menjawab -32602 saat wallet_sendCalls', async () => {
    const { config } = walletTiruan({ chainAwal: 8453, galatKirim: { code: -32602, message: 'Invalid parameters were provided to the RPC method.' } })
    await connect(config, { connector: config.connectors[0] } as never)
    let galat: unknown
    try {
      await kirimUpdate(config, { atomik: 'ya', gas: 9_000_000n })
    } catch (e) {
      galat = e
    }
    const g = kenaliGalat(galat)
    expect(g.kode).toBe('wallet-tidak-menerima')
    expect(g.rincian.length).toBeGreaterThan(0)
  })
  it('galat yang sudah punya teks khusus TIDAK berubah: 4001 tetap ditolak-pengguna; revert kontrak tidak dianggap galat wallet', () => {
    expect(kenaliGalat({ code: 4001, message: 'x' }).kode).toBe('ditolak-pengguna')
    expect(kenaliGalat(new UserRejectedRequestError(new Error('no'))).kode).toBe('ditolak-pengguna')
    const revert = new ContractFunctionExecutionError(new ContractFunctionRevertedError({ abi: indeksAbi, functionName: 'update' }), {
      abi: indeksAbi,
      functionName: 'update',
    })
    expect(kenaliGalat(revert).kode).toBe('tidak-diketahui')
    expect(kenaliGalat({ code: 3, message: 'execution reverted' }).kode).toBe('tidak-diketahui')
    expect(kenaliGalat(new Error('something odd')).kode).toBe('tidak-diketahui')
  })
  it('teks persis (Inggris dan Indonesia); teks lama tetap untuk galat yang bukan dari wallet', () => {
    expect(en.galat['wallet-tidak-menerima']).toBe(
      'Your wallet did not accept the request. Check that your wallet is on Base, then try again. The wallet’s own message is below.',
    )
    expect(id.galat['wallet-tidak-menerima']).toBe(
      'Wallet Anda tidak menerima permintaan ini. Pastikan wallet Anda berada di jaringan Base, lalu coba lagi. Pesan asli dari wallet ada di bawah.',
    )
  })
})

// ===================================================================================================
describe('4. contoh wallet di pesan penolakan paket', () => {
  it('menyebut Coinbase Wallet (Base Account) DAN MetaMask (sesudah upgrade smart account)', () => {
    expect(en.setor.ditolakAtomik).toContain('such as Coinbase Wallet (Base Account) or MetaMask (after its smart account upgrade)')
    expect(id.setor.ditolakAtomik).toContain('misalnya Coinbase Wallet (Base Account) atau MetaMask (sesudah upgrade smart account-nya)')
  })
})
