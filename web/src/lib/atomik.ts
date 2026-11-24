import { useAccount, useCapabilities } from 'wagmi'
import { JARINGAN } from '../konfigurasi'

export type HasilAtomik = 'memeriksa' | 'ya' | 'tidak'

/**
 * EIP-5792: wallet melaporkan kemampuan `atomic` per jaringan dengan status "supported", "ready",
 * atau "unsupported". Yang diterima hanya "supported" dan "ready" ("ready" = wallet wajib meng-upgrade
 * dirinya sebelum menjalankan paket dengan atomicRequired: true). Selain itu, termasuk tidak melapor
 * apa-apa atau gagal ditanya: DITOLAK.
 */
export function nilaiAtomik(kemampuan: unknown, chainId: number): 'ya' | 'tidak' {
  if (!kemampuan || typeof kemampuan !== 'object') return 'tidak'
  const semua = kemampuan as Record<string | number, { atomic?: { status?: unknown } } | undefined>
  const perJaringan = semua[chainId] ?? semua[`0x${chainId.toString(16)}`]
  const status = perJaringan?.atomic?.status
  return status === 'supported' || status === 'ready' ? 'ya' : 'tidak'
}

/** Kemampuan paket atomik wallet yang sedang tersambung, untuk jaringan di konfigurasi. */
export function useAtomik(): HasilAtomik | null {
  const { isConnected } = useAccount()
  const k = useCapabilities({ chainId: JARINGAN.chainId, query: { enabled: isConnected, retry: false } })
  if (!isConnected) return null
  if (k.isPending && !k.isError) return 'memeriksa'
  if (k.isError) return 'tidak'
  // useCapabilities dengan chainId mengembalikan kemampuan jaringan itu saja.
  return nilaiAtomik({ [JARINGAN.chainId]: k.data }, JARINGAN.chainId)
}
