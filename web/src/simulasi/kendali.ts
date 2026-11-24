// =====================================================================================
// KENDALI SIMULASI — HANYA UNTUK FORK LOKAL (latihan dan video demo).
// Semua fungsi di sini memakai perintah khusus anvil (evm_increaseTime, anvil_setCode, evm_snapshot, ...)
// yang tidak ada di jaringan sungguhan. Dua penjaga sebelum SETIAP permintaan:
//   1. konfigurasi harus `simulasi: true`;
//   2. alamat RPC harus komputer ini sendiri (127.0.0.1 atau localhost).
// Kalau salah satu tidak terpenuhi, fungsi menolak SEBELUM mengirim apa pun.
// Pengirim transaksi di sini adalah alamat tanpa kunci khusus fork (anvil --auto-impersonate).
// =====================================================================================
import { decodeFunctionResult, encodeFunctionData, numberToHex, pad, parseAbi, toHex, type Address, type Hex } from 'viem'
import { indeksAbi } from '../abi/IndeksCuaca'
import { SAHAM, type Jaringan } from '../konfigurasi'

/** Alamat tanpa kunci yang memasang kontrak di fork (sama dengan web/scripts/fork-lokal.sh). */
export const FORK_PEMASANG: Address = '0x000000000000000000000000000000000000de91'
/** Alamat "buku catatan" di fork: slot 0 menyimpan (nomor snapshot keadaan awal + 1). Hanya ada di fork. */
export const FORK_PENCATAT: Address = '0x000000000000000000000000000000000000de92'
/** 5 token yang dijeda untuk membuat Siaga: 5 pertama di daftar, sama seperti uji fork kontrak (ForkDasar.sol). */
export const TOKEN_DIJEDA = SAHAM.slice(0, 5)
/**
 * Pemegang DEFAULT_ADMIN_ROLE kelima token itu di Base. Sumber: log publik RoleGranted(0x00…, akun ini) saat token
 * AMZNc dibuat (blok 49.145.336, transaksi 0x1d9c2cf0…f6e1), dan hasRole(DEFAULT_ADMIN_ROLE, akun ini) = true untuk
 * kelima token di blok patokan fork. Di fork, akun ini "dipinjam" TANPA kunci (anvil --auto-impersonate).
 * Hal ini mustahil di mainnet.
 */
export const FORK_ADMIN_TOKEN: Address = '0x38467bE00970af18076fd08F6b4Cf38Ba91572B1'

/** Fungsi token B20 yang dipakai. Sumber: github.com/base/base-std, src/interfaces/IB20.sol (commit b97145b). */
const b20Abi = parseAbi([
  'function PAUSE_ROLE() view returns (bytes32)',
  'function DEFAULT_ADMIN_ROLE() view returns (bytes32)',
  'function hasRole(bytes32 role, address account) view returns (bool)',
  'function grantRole(bytes32 role, address account)',
  'function pause(uint8[] features)',
])
/** IB20.PausableFeature.TRANSFER */
const FITUR_TRANSFER = 0

const RPC_LOKAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/.*)?$/

/** Penjaga: menolak kalau bukan fork lokal di komputer ini. */
export function pastikanForkLokal(j: Jaringan): void {
  if (!j.simulasi) throw new Error('Kendali simulasi hanya untuk fork lokal (konfigurasi bukan simulasi).')
  if (!RPC_LOKAL.test(j.rpc)) throw new Error(`Kendali simulasi menolak alamat RPC yang bukan komputer ini: ${j.rpc}`)
}

export async function rpcFork<T = unknown>(j: Jaringan, method: string, params: unknown[] = []): Promise<T> {
  pastikanForkLokal(j)
  const res = await fetch(j.rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
  })
  const hasil = await res.json()
  if (hasil.error) throw new Error(`${method}: ${hasil.error.message}`)
  return hasil.result as T
}

async function kirimDanTunggu(j: Jaringan, tx: { from: Address; to: Address; data: Hex }): Promise<boolean> {
  const hash = await rpcFork<Hex>(j, 'eth_sendTransaction', [{ ...tx, gas: numberToHex(30_000_000) }])
  for (let i = 0; i < 600; i++) {
    const r = await rpcFork<{ status: Hex } | null>(j, 'eth_getTransactionReceipt', [hash])
    if (r) return r.status === '0x1'
    await new Promise((s) => setTimeout(s, 200))
  }
  throw new Error('Transaksi fork tidak selesai dalam 2 menit.')
}

/** Memajukan waktu blockchain fork, lalu membuat satu blok baru supaya waktu itu terlihat. */
export async function majukanWaktu(j: Jaringan, detik: number): Promise<void> {
  await rpcFork(j, 'evm_increaseTime', [detik])
  await rpcFork(j, 'evm_mine')
}

/** Memanggil IndeksCuaca.update() dari alamat pemasang fork. Mengembalikan true kalau berhasil. */
export async function panggilUpdate(j: Jaringan): Promise<boolean> {
  if (!j.indeks) throw new Error('IndeksCuaca belum dipasang.')
  return kirimDanTunggu(j, { from: FORK_PEMASANG, to: j.indeks, data: encodeFunctionData({ abi: indeksAbi, functionName: 'update' }) })
}

async function bacaToken<T>(j: Jaringan, token: Address, functionName: 'PAUSE_ROLE' | 'DEFAULT_ADMIN_ROLE' | 'hasRole', args?: readonly unknown[]): Promise<T> {
  const data = encodeFunctionData({ abi: b20Abi, functionName, args } as never)
  const hasil = await rpcFork<Hex>(j, 'eth_call', [{ to: token, data }, 'latest'])
  return decodeFunctionResult({ abi: b20Abi, functionName, data: hasil } as never) as T
}

/**
 * Membuat keadaan Siaga di fork. Yang DIPALSUKAN hanya satu hal: SIAPA yang menjeda token.
 *  - Token saham (B20) dijalankan anvil dengan aturan aslinya. Fungsi jeda resminya (`pause`) hanya boleh dipanggil
 *    pemegang PAUSE_ROLE. Di fork, akun admin token (FORK_ADMIN_TOKEN) dipinjam tanpa kunci untuk memberi
 *    PAUSE_ROLE ke alamat khusus fork (FORK_PEMASANG), lalu alamat itu menjeda TRANSFER pada 5 token.
 *  - YANG ASLI: kontrak IndeksCuaca dan PintuCuaca yang dikunci, token B20, feed Chainlink, dan pool Aerodrome
 *    seperti pada blok patokan.
 *  - Lalu 4 kali: waktu dimajukan 30 menit dan update() dipanggil. Indeks sendiri yang menilai dan menyalakan sirene.
 * Mengembalikan siagaAktif() setelahnya.
 */
export async function buatSiaga(j: Jaringan, laporan: (langkah: string) => void = () => {}): Promise<boolean> {
  if (!j.indeks) throw new Error('IndeksCuaca belum dipasang.')
  pastikanForkLokal(j)
  await rpcFork(j, 'anvil_setBalance', [FORK_ADMIN_TOKEN, numberToHex(10n ** 18n)])
  for (const s of TOKEN_DIJEDA) {
    const adminRole = await bacaToken<Hex>(j, s.token, 'DEFAULT_ADMIN_ROLE')
    if (!(await bacaToken<boolean>(j, s.token, 'hasRole', [adminRole, FORK_ADMIN_TOKEN])))
      throw new Error(`${s.simbol}: akun admin token tidak dikenal di fork ini.`)
    const peranJeda = await bacaToken<Hex>(j, s.token, 'PAUSE_ROLE')
    const beri = await kirimDanTunggu(j, {
      from: FORK_ADMIN_TOKEN,
      to: s.token,
      data: encodeFunctionData({ abi: b20Abi, functionName: 'grantRole', args: [peranJeda, FORK_PEMASANG] }),
    })
    const jeda = await kirimDanTunggu(j, {
      from: FORK_PEMASANG,
      to: s.token,
      data: encodeFunctionData({ abi: b20Abi, functionName: 'pause', args: [[FITUR_TRANSFER]] }),
    })
    if (!beri || !jeda) throw new Error(`Gagal menjeda ${s.simbol}.`)
    laporan(`${s.simbol}: TRANSFER paused`)
  }
  for (let u = 1; u <= 4; u++) {
    await majukanWaktu(j, 30 * 60)
    const ok = await panggilUpdate(j)
    laporan(`update ${u}/4: ${ok ? 'ok' : 'failed'}`)
  }
  return bacaSiaga(j)
}

export async function bacaSiaga(j: Jaringan): Promise<boolean> {
  const data = encodeFunctionData({ abi: indeksAbi, functionName: 'siagaAktif' })
  const hasil = await rpcFork<Hex>(j, 'eth_call', [{ to: j.indeks, data }, 'latest'])
  return BigInt(hasil) === 1n
}

/**
 * Mengembalikan fork ke keadaan tepat setelah web/scripts/fork-lokal.sh selesai.
 * Cara: anvil menyimpan "foto" keadaan (evm_snapshot). Nomornya dicatat di slot 0 alamat FORK_PENCATAT.
 * Kembali ke foto itu menghapus foto tersebut, jadi langsung dibuat foto baru dan nomornya dicatat lagi.
 */
export async function kembalikanAwal(j: Jaringan): Promise<void> {
  const catatan = BigInt(await rpcFork<Hex>(j, 'eth_getStorageAt', [FORK_PENCATAT, '0x0', 'latest']))
  if (catatan === 0n) throw new Error('TIDAK_ADA_FOTO')
  const berhasil = await rpcFork<boolean>(j, 'evm_revert', [toHex(catatan - 1n)])
  if (!berhasil) throw new Error('TIDAK_ADA_FOTO')
  await simpanFotoAwal(j)
}

/** Membuat foto keadaan sekarang sebagai "keadaan awal" dan mencatat nomornya di fork. */
export async function simpanFotoAwal(j: Jaringan): Promise<void> {
  const foto = BigInt(await rpcFork<Hex>(j, 'evm_snapshot'))
  await rpcFork(j, 'anvil_setStorageAt', [FORK_PENCATAT, '0x0', pad(toHex(foto + 1n), { size: 32 })])
}
