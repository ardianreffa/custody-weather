import { useAccount, useCapabilities } from 'wagmi'
import { JARINGAN } from '../konfigurasi'

export type HasilAtomik = 'memeriksa' | 'ya' | 'tidak'

/** Status `atomic` mentah yang dilaporkan wallet untuk satu jaringan (EIP-5792), atau undefined. */
function statusAtomik(kemampuan: unknown, chainId: number): unknown {
  if (!kemampuan || typeof kemampuan !== 'object') return undefined
  const semua = kemampuan as Record<string | number, { atomic?: { status?: unknown } } | undefined>
  const perJaringan = semua[chainId] ?? semua[`0x${chainId.toString(16)}`]
  return perJaringan?.atomic?.status
}

/**
 * EIP-5792: wallet melaporkan kemampuan `atomic` per jaringan dengan status "supported", "ready",
 * atau "unsupported". Yang diterima hanya "supported" dan "ready" ("ready" = wallet wajib meng-upgrade
 * dirinya sebelum menjalankan paket dengan atomicRequired: true). Selain itu, termasuk tidak melapor
 * apa-apa atau gagal ditanya: DITOLAK.
 */
export function nilaiAtomik(kemampuan: unknown, chainId: number): 'ya' | 'tidak' {
  const status = statusAtomik(kemampuan, chainId)
  return status === 'supported' || status === 'ready' ? 'ya' : 'tidak'
}

/**
 * PENANDA TAMBAHAN (sesi 9E), terpisah dari nilaiAtomik supaya semua perbandingan `=== 'ya'` tetap utuh:
 * true hanya kalau wallet melapor atomic "ready", artinya wallet akan meminta upgrade akun (EIP-7702, misalnya
 * MetaMask yang mengubah akun menjadi smart account miliknya) sebelum bisa menjalankan paket. Hanya untuk teks
 * penjelasan di baris status wallet; tidak mengubah apa yang boleh atau tidak boleh dikirim.
 */
export function perluUpgrade(kemampuan: unknown, chainId: number): boolean {
  return statusAtomik(kemampuan, chainId) === 'ready'
}

export type RincianAtomik = { hasil: HasilAtomik; perluUpgrade: boolean }

/** Kemampuan paket atomik wallet yang tersambung, beserta penanda upgrade. null = tidak ada wallet tersambung. */
export function useRincianAtomik(): RincianAtomik | null {
  const { isConnected } = useAccount()
  const k = useCapabilities({ chainId: JARINGAN.chainId, query: { enabled: isConnected, retry: false } })
  if (!isConnected) return null
  if (k.isPending && !k.isError) return { hasil: 'memeriksa', perluUpgrade: false }
  if (k.isError) return { hasil: 'tidak', perluUpgrade: false }
  // useCapabilities dengan chainId mengembalikan kemampuan jaringan itu saja.
  const semua = { [JARINGAN.chainId]: k.data }
  return { hasil: nilaiAtomik(semua, JARINGAN.chainId), perluUpgrade: perluUpgrade(semua, JARINGAN.chainId) }
}

/** Kemampuan paket atomik wallet yang sedang tersambung, untuk jaringan di konfigurasi. */
export function useAtomik(): HasilAtomik | null {
  return useRincianAtomik()?.hasil ?? null
}
