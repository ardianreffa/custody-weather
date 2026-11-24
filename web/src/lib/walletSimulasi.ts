// =====================================================================================
// WALLET SIMULASI — HANYA UNTUK FORK LOKAL.
// Meniru smart wallet yang mendukung paket atomik (EIP-5792), memakai Coinbase Smart Wallet
// SUNGGUHAN yang dibuat di fork lokal oleh web/scripts/fork-lokal.sh.
// - wallet_sendCalls  -> satu transaksi `executeBatch(calls)` ke smart wallet itu. Jadi bagi kontrak
//   pintu, `msg.sender` = smart wallet, persis seperti di jaringan sungguhan.
// - eth_sendTransaction -> `execute(to, value, data)` ke smart wallet itu.
// - Transaksi "dikirim" dari pemilik uji (akun uji anvil nomor 0). Anvil berjalan dengan
//   --auto-impersonate, jadi TIDAK ADA kunci yang dipakai.
// Konektor ini menolak bekerja kalau konfigurasi bukan fork lokal.
// =====================================================================================
import { createConnector } from '@wagmi/core'
import {
  type Address,
  type Hex,
  concatHex,
  encodeFunctionData,
  numberToHex,
  type EIP1193RequestFn,
} from 'viem'
import { smartWalletAbi } from '../abi/luar'
import { FORK_PEMILIK_UJI, FORK_WALLET_UJI, JARINGAN } from '../konfigurasi'

type Panggilan = { to: Address; data?: Hex; value?: Hex }

async function rpc(method: string, params: unknown[] = []): Promise<any> {
  const res = await fetch(JARINGAN.rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
  })
  const j = await res.json()
  if (j.error) {
    const e = new Error(j.error.message) as Error & { code?: number; data?: unknown }
    e.code = j.error.code
    e.data = j.error.data
    throw e
  }
  return j.result
}

/** Kirim transaksi dari pemilik uji ke smart wallet. Gas ditulis tetap supaya transaksi yang batal
 *  tetap tercatat di blok sebagai "gagal" (seperti di jaringan sungguhan), bukan ditolak di awal. */
async function kirimDariPemilik(data: Hex): Promise<Hex> {
  return rpc('eth_sendTransaction', [{ from: FORK_PEMILIK_UJI, to: FORK_WALLET_UJI, data, gas: numberToHex(3_000_000) }])
}

export function buatPenyediaSimulasi(): { request: EIP1193RequestFn } {
  const request = (async ({ method, params }: { method: string; params?: any }) => {
    if (!JARINGAN.simulasi) throw new Error('Wallet simulasi hanya boleh dipakai di fork lokal.')
    const chainHex = numberToHex(JARINGAN.chainId)
    switch (method) {
      case 'eth_requestAccounts':
      case 'eth_accounts':
        return [FORK_WALLET_UJI]
      case 'eth_chainId':
        return chainHex
      case 'wallet_switchEthereumChain':
        return null
      case 'wallet_getCapabilities':
        return { [chainHex]: { atomic: { status: 'supported' }, dataSuffix: { supported: true } } }
      case 'wallet_sendCalls': {
        const p = params[0] as { calls: Panggilan[]; capabilities?: { dataSuffix?: { value: Hex } } }
        let data = encodeFunctionData({
          abi: smartWalletAbi,
          functionName: 'executeBatch',
          args: [p.calls.map((c) => ({ target: c.to, value: BigInt(c.value ?? '0x0'), data: c.data ?? '0x' }))],
        })
        // Seperti wallet yang mendukung kemampuan dataSuffix: tempel builder code di ujung data.
        if (p.capabilities?.dataSuffix?.value) data = concatHex([data, p.capabilities.dataSuffix.value])
        const hash = await kirimDariPemilik(data)
        return { id: hash }
      }
      case 'wallet_getCallsStatus': {
        const id = params[0] as Hex
        const r = await rpc('eth_getTransactionReceipt', [id])
        if (!r) return { version: '2.0.0', id, chainId: chainHex, atomic: true, status: 100 }
        return {
          version: '2.0.0',
          id,
          chainId: chainHex,
          atomic: true,
          status: r.status === '0x1' ? 200 : 500, // 500 = batal seluruhnya, tidak ada efek
          receipts: [r],
        }
      }
      case 'eth_sendTransaction': {
        const tx = params[0] as Panggilan
        const data = encodeFunctionData({
          abi: smartWalletAbi,
          functionName: 'execute',
          args: [tx.to, BigInt(tx.value ?? '0x0'), tx.data ?? '0x'],
        })
        return kirimDariPemilik(data)
      }
      case 'personal_sign':
      case 'eth_signTypedData_v4':
        throw new Error('Wallet simulasi tidak menandatangani pesan.')
      default:
        return rpc(method, params ?? [])
    }
  }) as EIP1193RequestFn
  return { request }
}

/** Konektor wagmi untuk wallet simulasi (fork lokal). */
export function walletSimulasi() {
  const penyedia = buatPenyediaSimulasi()
  return createConnector((config) => ({
    id: 'simulasi-smart-wallet',
    name: 'Simulated smart wallet (local fork)',
    type: 'simulasi',
    async connect(params?: { chainId?: number; withCapabilities?: boolean }) {
      if (!JARINGAN.simulasi) throw new Error('Wallet simulasi hanya boleh dipakai di fork lokal.')
      const accounts = [FORK_WALLET_UJI] as const
      return {
        accounts: (params?.withCapabilities
          ? accounts.map((address) => ({ address, capabilities: {} }))
          : accounts) as never,
        chainId: JARINGAN.chainId,
      }
    },
    async disconnect() {},
    async getAccounts() {
      return [FORK_WALLET_UJI]
    },
    async getChainId() {
      return JARINGAN.chainId
    },
    async getProvider() {
      return penyedia
    },
    async isAuthorized() {
      return false
    },
    async switchChain({ chainId }) {
      const chain = config.chains.find((c) => c.id === chainId)
      if (!chain) throw new Error('Jaringan tidak dikenal')
      return chain
    },
    onAccountsChanged() {},
    onChainChanged() {},
    onDisconnect() {},
  }))
}
