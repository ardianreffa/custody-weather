// Mengirim ke wallet pengguna: paket setoran lewat pintu, pernyataan paham risiko, dan penarikan dari Aave.
// Memakai aksi resmi wagmi (@wagmi/core) dan viem. Tidak ada kunci di sini: wallet pengguna yang menandatangani.
import {
  getPublicClient,
  sendCalls,
  simulateContract,
  waitForCallsStatus,
  waitForTransactionReceipt,
  writeContract,
  type Config,
} from '@wagmi/core'
import { simulateCalls } from 'viem/actions'
import type { Address, Hex } from 'viem'
import { pintuAbi } from '../abi/PintuCuaca'
import { spokeAbi } from '../abi/luar'
import { JARINGAN, type Jaringan } from '../konfigurasi'
import { kenaliGalat, susunPaketSetor, type KodeGalat, type Panggilan } from './dompet'
import { DATA_SUFFIX } from './wagmi'
import type { HasilAtomik } from './atomik'

export type HasilSimulasi = { jenis: 'lolos' } | { jenis: 'gagal'; kode: KodeGalat; rincian: string } | { jenis: 'tidak-tersedia' }

/**
 * Simulasi seluruh paket dari alamat wallet (eth_simulateV1 lewat viem `simulateCalls`), tanpa mengirim apa pun.
 * Kalau RPC tidak mendukung simulasi, hasilnya 'tidak-tersedia' dan langkah ini dilewati (wallet tetap memeriksa).
 */
export async function simulasikanPaket(config: Config, calls: Panggilan[], pengguna: Address): Promise<HasilSimulasi> {
  const klien = getPublicClient(config)
  if (!klien) return { jenis: 'tidak-tersedia' }
  let hasil
  try {
    hasil = await simulateCalls(klien, { account: pengguna, calls })
  } catch {
    return { jenis: 'tidak-tersedia' }
  }
  const gagal = hasil.results.find((r) => r.status !== 'success')
  if (!gagal) return { jenis: 'lolos' }
  const g = kenaliGalat(gagal.error ?? new Error('simulation failed'))
  // Data revert mentah juga dicoba (kalau viem tidak bisa menamai galatnya).
  if (g.kode === 'tidak-diketahui' && 'data' in gagal) {
    const g2 = kenaliGalat({ data: (gagal as { data?: Hex }).data })
    if (g2.kode !== 'tidak-diketahui') return { jenis: 'gagal', kode: g2.kode, rincian: g.rincian }
  }
  return { jenis: 'gagal', kode: g.kode, rincian: g.rincian }
}

export type HasilKirim = { id: string; berhasil: boolean; hashTransaksi: Hex | null }

/**
 * Mengirim paket setoran sebagai SATU permintaan wallet_sendCalls dengan atomicRequired: true.
 * - Menolak SEBELUM menghubungi wallet kalau wallet tidak terbukti mendukung paket atomik.
 * - forceAtomic: true dan TANPA experimental_fallback: viem tidak pernah memecah paket menjadi
 *   transaksi satu per satu.
 */
export async function kirimPaketSetor(
  config: Config,
  p: { jumlah: bigint; pengguna: Address; atomik: HasilAtomik | null; jaringan?: Jaringan; terkirim?: (id: string) => void },
): Promise<HasilKirim> {
  if (p.atomik !== 'ya') throw new Error('ATOMIK_WAJIB: wallet ini tidak mendukung paket atomik; tidak ada yang dikirim.')
  const j = p.jaringan ?? JARINGAN
  const calls = susunPaketSetor(j, p.jumlah, p.pengguna)
  const { id } = await sendCalls(config, {
    calls,
    chainId: j.chainId as never,
    forceAtomic: true,
    ...(DATA_SUFFIX ? { capabilities: { dataSuffix: { value: DATA_SUFFIX, optional: true } } } : {}),
  })
  p.terkirim?.(id)
  const status = await waitForCallsStatus(config, { id, timeout: 180_000 })
  const hash = status.receipts?.[status.receipts.length - 1]?.transactionHash ?? null
  return { id, berhasil: status.status === 'success', hashTransaksi: hash }
}

/** Transaksi TERSENDIRI: Pintu.nyatakanPahamRisiko(). Disimulasikan dulu dari alamat wallet. */
export async function kirimPernyataan(config: Config, pengguna: Address): Promise<{ berhasil: boolean; hash: Hex }> {
  const pintu = JARINGAN.pintu
  if (!pintu) throw new Error('PintuCuaca belum dipasang.')
  await simulateContract(config, { account: pengguna, address: pintu, abi: pintuAbi, functionName: 'nyatakanPahamRisiko' })
  const hash = await writeContract(config, {
    address: pintu,
    abi: pintuAbi,
    functionName: 'nyatakanPahamRisiko',
    chainId: JARINGAN.chainId as never,
    dataSuffix: DATA_SUFFIX,
  })
  const r = await waitForTransactionReceipt(config, { hash })
  return { berhasil: r.status === 'success', hash }
}

/**
 * Tarik dana LANGSUNG dari Aave Mag-7 Spoke (tidak lewat pintu): Spoke.withdraw(7, jumlah, pengguna),
 * fungsi resmi dari aave/aave-v4 (ISpoke.sol). USDC dikirim ke pemanggil (wallet pengguna).
 * Disimulasikan dulu, supaya kegagalan (misalnya likuiditas Aave terpakai) terlihat sebelum membayar gas.
 */
export async function kirimTarik(config: Config, p: { jumlah: bigint; pengguna: Address }): Promise<{ berhasil: boolean; hash: Hex }> {
  const args = [JARINGAN.reserveUsdc, p.jumlah, p.pengguna] as const
  await simulateContract(config, { account: p.pengguna, address: JARINGAN.mag7Spoke, abi: spokeAbi, functionName: 'withdraw', args })
  const hash = await writeContract(config, {
    address: JARINGAN.mag7Spoke,
    abi: spokeAbi,
    functionName: 'withdraw',
    args,
    chainId: JARINGAN.chainId as never,
    dataSuffix: DATA_SUFFIX,
  })
  const r = await waitForTransactionReceipt(config, { hash })
  return { berhasil: r.status === 'success', hash }
}
