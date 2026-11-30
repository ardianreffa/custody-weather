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
import { encodeFunctionData, type Address, type Hex } from 'viem'
import { indeksAbi } from '../abi/IndeksCuaca'
import { pintuAbi } from '../abi/PintuCuaca'
import { spokeAbi } from '../abi/luar'
import { JARINGAN, type Jaringan } from '../konfigurasi'
import { kenaliGalat, susunPaketSetor, type KodeGalat, type Panggilan } from './dompet'
import { DATA_SUFFIX } from './wagmi'
import { pastikanBase } from './jaringan'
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
  const g0 = kenaliGalat(gagal.error ?? new Error('simulation failed'))
  // Simulasi berjalan di RPC publik, bukan di wallet: galat di sini tidak pernah "ditolak wallet".
  const g = g0.kode === 'wallet-tidak-menerima' ? { ...g0, kode: 'tidak-diketahui' as const } : g0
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
  await pastikanBase(config, j.chainId)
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

/** Hasil satu transaksi biasa: berhasil di rantai atau tidak, dan nomor transaksinya (null kalau wallet tidak
 *  melaporkannya untuk jalur paket). */
export type HasilTransaksi = { berhasil: boolean; hash: Hex | null }

/** Jalur pengiriman transaksi biasa (sesi 6B). 'paket' = wallet_sendCalls berisi SATU panggilan dengan kemampuan
 *  dataSuffix; 'biasa' = writeContract dengan dataSuffix. */
export type JalurKirim = 'paket' | 'biasa'

/**
 * Memilih jalur pengiriman untuk transaksi biasa (pernyataan, tarik, update).
 * Jalur 'paket' hanya kalau wallet TERBUKTI mendukung paket EIP-5792 dengan benar (melaporkan paket atomik
 * "supported" atau "ready", pemeriksaan yang sama dengan setoran). Di jalur itu wallet yang menempelkan cap builder
 * code di UJUNG transaksinya, jadi cap tetap terbaca juga untuk smart wallet (yang membungkus transaksi biasa di
 * dalam execute(…) sehingga cap dari dataSuffix biasa terkubur di tengah).
 * Selain itu (wallet tanpa paket, atau masih diperiksa): jalur 'biasa'. Alasannya: wallet yang menerima
 * wallet_sendCalls tanpa benar-benar mendukungnya (misalnya mengirim panggilan satu per satu, seperti konektor tiruan
 * wagmi) mengabaikan kemampuan dataSuffix, sehingga transaksinya malah tanpa cap sama sekali.
 */
export function pilihJalur(atomik: HasilAtomik | null): JalurKirim {
  return atomik === 'ya' ? 'paket' : 'biasa'
}

/** Kirim SATU panggilan sebagai paket wallet_sendCalls dengan kemampuan dataSuffix (optional: true, seperti setoran),
 *  lalu tunggu statusnya sampai selesai lewat wallet_getCallsStatus. */
async function kirimSatuLewatPaket(config: Config, panggilan: Panggilan, j: Jaringan, terkirim?: () => void): Promise<HasilTransaksi> {
  const { id } = await sendCalls(config, {
    calls: [panggilan],
    chainId: j.chainId as never,
    ...(DATA_SUFFIX ? { capabilities: { dataSuffix: { value: DATA_SUFFIX, optional: true } } } : {}),
  })
  terkirim?.()
  const status = await waitForCallsStatus(config, { id, timeout: 180_000 })
  const hash = status.receipts?.[status.receipts.length - 1]?.transactionHash ?? null
  return { berhasil: status.status === 'success', hash }
}

/** Transaksi TERSENDIRI: Pintu.nyatakanPahamRisiko(). Disimulasikan dulu dari alamat wallet. */
export async function kirimPernyataan(config: Config, pengguna: Address, atomik: HasilAtomik | null = null): Promise<HasilTransaksi> {
  const pintu = JARINGAN.pintu
  if (!pintu) throw new Error('PintuCuaca belum dipasang.')
  await pastikanBase(config)
  await simulateContract(config, { account: pengguna, address: pintu, abi: pintuAbi, functionName: 'nyatakanPahamRisiko' })
  if (pilihJalur(atomik) === 'paket')
    return kirimSatuLewatPaket(config, { to: pintu, data: encodeFunctionData({ abi: pintuAbi, functionName: 'nyatakanPahamRisiko' }) }, JARINGAN)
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
export async function kirimTarik(
  config: Config,
  // `tahap` (sesi 8B): memberi tahu layar langkah mana yang sedang berjalan: simulasi selesai → 'wallet' (menunggu
  // tanda tangan), wallet sudah mengirim → 'rantai' (menunggu tercatat di blockchain).
  p: { jumlah: bigint; pengguna: Address; atomik?: HasilAtomik | null; tahap?: (t: 'wallet' | 'rantai') => void },
): Promise<HasilTransaksi> {
  const args = [JARINGAN.reserveUsdc, p.jumlah, p.pengguna] as const
  await pastikanBase(config)
  await simulateContract(config, { account: p.pengguna, address: JARINGAN.mag7Spoke, abi: spokeAbi, functionName: 'withdraw', args })
  p.tahap?.('wallet')
  if (pilihJalur(p.atomik ?? null) === 'paket')
    return kirimSatuLewatPaket(config, { to: JARINGAN.mag7Spoke, data: encodeFunctionData({ abi: spokeAbi, functionName: 'withdraw', args }) }, JARINGAN, () => p.tahap?.('rantai'))
  const hash = await writeContract(config, {
    address: JARINGAN.mag7Spoke,
    abi: spokeAbi,
    functionName: 'withdraw',
    args,
    chainId: JARINGAN.chainId as never,
    dataSuffix: DATA_SUFFIX,
  })
  p.tahap?.('rantai')
  const r = await waitForTransactionReceipt(config, { hash })
  return { berhasil: r.status === 'success', hash }
}

/**
 * IndeksCuaca.update() dari menu Lanjutan (siapa saja boleh memanggil). Jalur 'biasa' memakai batas gas dari
 * perkiraan (+20%), seperti sebelumnya; di jalur 'paket' wallet yang memperkirakan gas.
 */
export async function kirimUpdate(config: Config, p: { atomik: HasilAtomik | null; gas: bigint }): Promise<HasilTransaksi> {
  const indeks = JARINGAN.indeks
  if (!indeks) throw new Error('IndeksCuaca belum dipasang.')
  await pastikanBase(config)
  if (pilihJalur(p.atomik) === 'paket')
    return kirimSatuLewatPaket(config, { to: indeks, data: encodeFunctionData({ abi: indeksAbi, functionName: 'update' }) }, JARINGAN)
  const hash = await writeContract(config, {
    address: indeks,
    abi: indeksAbi,
    functionName: 'update',
    gas: (p.gas * 12n) / 10n,
    chainId: JARINGAN.chainId as never,
    dataSuffix: DATA_SUFFIX,
  })
  const r = await waitForTransactionReceipt(config, { hash })
  return { berhasil: r.status === 'success', hash }
}
