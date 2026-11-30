// Sesi 9E: memastikan wallet berada di Base SEBELUM aksi dikirim (setor, tarik, pernyataan risiko, update manual).
// Tidak dijalankan saat halaman dibuka: hanya saat tombol aksi ditekan. Kalau wallet sudah di Base (misalnya Base
// Account, yang selalu tersambung di Base), tidak ada permintaan apa pun ke wallet.
import { getConnection, switchChain, type Config } from '@wagmi/core'
import { JARINGAN } from '../konfigurasi'

/** Galat khusus: wallet tidak pindah ke Base (ditolak pengguna, tidak didukung, atau gagal). */
export class GalatPindahJaringan extends Error {
  override name = 'GalatPindahJaringan'
  constructor(sebab?: unknown) {
    const o = sebab as { shortMessage?: unknown; message?: unknown } | undefined
    const teks = typeof o?.shortMessage === 'string' ? o.shortMessage : typeof o?.message === 'string' ? o.message : 'wallet did not switch to Base'
    super(teks)
  }
}

/** Minta wallet pindah ke Base kalau belum. Melempar GalatPindahJaringan kalau tidak berhasil. */
export async function pastikanBase(config: Config, chainId: number = JARINGAN.chainId): Promise<void> {
  const k = getConnection(config)
  if (k.status !== 'connected' || k.chainId === chainId) return
  try {
    await switchChain(config, { chainId: chainId as never })
  } catch (e) {
    throw new GalatPindahJaringan(e)
  }
  // Diperiksa ulang: ada wallet yang menjawab "berhasil" tanpa benar-benar pindah.
  let sekarang: number | undefined = getConnection(config).chainId
  try {
    sekarang = (await k.connector?.getChainId()) ?? sekarang
  } catch {
    /* pakai angka dari keadaan wagmi */
  }
  if (sekarang !== chainId) throw new GalatPindahJaringan()
}

/** Nama jaringan yang umum, untuk peringatan "jaringan salah". Selain itu: "chain ID n". */
const NAMA_JARINGAN: Record<number, string> = {
  1: 'Ethereum',
  10: 'OP Mainnet',
  56: 'BNB Smart Chain',
  100: 'Gnosis',
  137: 'Polygon',
  324: 'zkSync Era',
  8453: 'Base',
  42161: 'Arbitrum One',
  43114: 'Avalanche',
  59144: 'Linea',
  84532: 'Base Sepolia',
  11155111: 'Sepolia',
}

export function namaJaringan(chainId: number): string {
  return NAMA_JARINGAN[chainId] ?? `chain ID ${chainId}`
}

/** true = wallet tersambung di jaringan lain (bukan jaringan situs). */
export function jaringanSalah(chainId: number | undefined, harus: number = JARINGAN.chainId): boolean {
  return chainId !== undefined && chainId !== harus
}
