// Logika "cuaca dompet", setor lewat pintu, dan tarik dari Aave. Fungsi murni (tanpa jaringan) supaya
// mudah diuji. Analogi: formulir setoran tiga baris disiapkan di sini; pengguna sendiri yang menandatanganinya.
import { BaseError, decodeErrorResult, encodeFunctionData, maxUint256, type Address, type Hex } from 'viem'
import { pintuAbi } from '../abi/PintuCuaca'
import { erc20Abi, hubAbi, spokeAbi } from '../abi/luar'
import type { Jaringan } from '../konfigurasi'

export const DESIMAL_USDC = 6
/** Hub Aave V4: addCap = type(uint40).max berarti tanpa batas (Hub.sol, MAX_ALLOWED_SPOKE_CAP). */
export const CAP_TANPA_BATAS = 2n ** 40n - 1n
/** Sama dengan PintuCuaca.MASA_BERLAKU dan JEDA_AKTIF (dikunci di kontrak). */
export const MASA_BERLAKU = 24 * 60 * 60
export const JEDA_AKTIF = 60

/** Sisa ruang setoran di Spoke (USDC mentah, 6 desimal). null = tanpa batas. */
export function sisaRuang(addCap: bigint, terisi: bigint, desimal = DESIMAL_USDC): bigint | null {
  if (addCap === CAP_TANPA_BATAS) return null
  const batas = addCap * 10n ** BigInt(desimal)
  return batas > terisi ? batas - terisi : 0n
}

export type KeadaanPernyataan =
  | { jenis: 'belum' }
  | { jenis: 'menunggu'; sisaDetik: number; aktifMulai: number; berlakuSampai: number }
  | { jenis: 'berlaku'; berlakuSampai: number }
  | { jenis: 'kedaluwarsa'; berlakuSampai: number }

/**
 * Keadaan pernyataan paham risiko, dengan aturan yang sama seperti PintuCuaca._berlaku().
 * `waktuChain` = waktu blok terbaru dari blockchain, BUKAN jam komputer pengguna.
 */
export function keadaanPernyataan(waktu: number, aktifMulai: number, waktuChain: number): KeadaanPernyataan {
  if (waktu === 0) return { jenis: 'belum' }
  const berlakuSampai = waktu + MASA_BERLAKU
  if (waktuChain < aktifMulai) return { jenis: 'menunggu', sisaDetik: aktifMulai - waktuChain, aktifMulai, berlakuSampai }
  if (waktuChain <= berlakuSampai) return { jenis: 'berlaku', berlakuSampai }
  return { jenis: 'kedaluwarsa', berlakuSampai }
}

export type HasilJumlah =
  | { ok: true; jumlah: bigint }
  | { ok: false; alasan: 'kosong' | 'tidak-sah' | 'nol' | 'melebihi-saldo' | 'melebihi-ruang' | 'melebihi-posisi' }

/**
 * Membaca jumlah USDC yang diketik. Hanya angka dengan titik desimal (maks. 6 angka di belakang titik).
 * Koma ditolak, karena "1,000" berarti seribu dalam bahasa Inggris tetapi satu dalam bahasa Indonesia.
 */
export function bacaJumlah(teks: string): { ok: true; jumlah: bigint } | { ok: false; alasan: 'kosong' | 'tidak-sah' | 'nol' } {
  const s = teks.trim()
  if (s === '') return { ok: false, alasan: 'kosong' }
  const m = /^(\d{1,15})(?:\.(\d{1,6}))?$/.exec(s)
  if (!m) return { ok: false, alasan: 'tidak-sah' }
  const jumlah = BigInt(m[1]) * 10n ** 6n + BigInt((m[2] ?? '').padEnd(6, '0'))
  if (jumlah === 0n) return { ok: false, alasan: 'nol' }
  return { ok: true, jumlah }
}

/** Pemeriksaan jumlah setoran: lebih dari 0, tidak melebihi saldo wallet, tidak melebihi sisa ruang Spoke. */
export function periksaJumlahSetor(teks: string, saldo: bigint, ruang: bigint | null): HasilJumlah {
  const h = bacaJumlah(teks)
  if (!h.ok) return h
  if (h.jumlah > saldo) return { ok: false, alasan: 'melebihi-saldo' }
  if (ruang !== null && h.jumlah > ruang) return { ok: false, alasan: 'melebihi-ruang' }
  return h
}

/** Pemeriksaan jumlah penarikan. `semua` = tarik seluruh posisi (maxUint256, lihat jumlahTarik). */
export function periksaJumlahTarik(teks: string, posisi: bigint, semua: boolean): HasilJumlah {
  if (semua) return posisi > 0n ? { ok: true, jumlah: posisi } : { ok: false, alasan: 'nol' }
  const h = bacaJumlah(teks)
  if (!h.ok) return h
  if (h.jumlah > posisi) return { ok: false, alasan: 'melebihi-posisi' }
  return h
}

/** Batas "sedikit di atas posisi": 0,01 USDC (selisih yang bisa tersembunyi oleh pembulatan 2 angka desimal). */
export const TOLERANSI_TARIK_SEMUA = 10_000n

/**
 * Sesi 8A: kapan layar menyarankan mencentang "Tarik semuanya". Benar kalau jumlah yang diketik SAMA DENGAN posisi,
 * atau di atas posisi paling banyak 0,01 USDC (misalnya mengetik "1" padahal posisi 0,999999). Alasannya: bunga
 * terus bertambah, jadi menarik angka pas meninggalkan sisa kecil, sedangkan "Tarik semuanya" menarik seluruh posisi
 * beserta bunga sampai transaksi dijalankan.
 */
export function saranTarikSemua(teks: string, posisi: bigint): boolean {
  if (posisi <= 0n) return false
  const h = bacaJumlah(teks)
  return h.ok && h.jumlah >= posisi && h.jumlah <= posisi + TOLERANSI_TARIK_SEMUA
}

/**
 * Angka yang dikirim ke Spoke.withdraw. Dokumentasi resmi ISpoke.withdraw (aave/aave-v4, commit 4885a7a):
 * "Providing an amount greater than the maximum withdrawable value signals a full withdrawal."
 * Jadi "tarik semua" memakai maxUint256, supaya bunga yang bertambah di antara membaca dan mengirim ikut ditarik.
 */
export function jumlahTarik(jumlah: bigint, semua: boolean): bigint {
  return semua ? maxUint256 : jumlah
}

export type Panggilan = { to: Address; data: Hex }

/**
 * Paket setoran, PERSIS tiga panggilan yang dipanggil langsung oleh wallet pengguna (tanpa Multicall,
 * router, atau kontrak perantara apa pun):
 *   1. PintuCuaca.cek()
 *   2. USDC.approve(Mag7Spoke, jumlah)  — jumlah PAS, tidak pernah "tak terbatas"
 *   3. Mag7Spoke.supply(7, jumlah, pengguna)
 * Semua alamat dan nomor reserve diambil dari konfigurasi yang ditulis tetap, tidak dari masukan pengguna.
 */
export function susunPaketSetor(j: Jaringan, jumlah: bigint, pengguna: Address): Panggilan[] {
  if (!j.pintu) throw new Error('PintuCuaca belum dipasang di jaringan ini.')
  if (jumlah <= 0n || jumlah === maxUint256) throw new Error('Jumlah setoran tidak sah.')
  return [
    { to: j.pintu, data: encodeFunctionData({ abi: pintuAbi, functionName: 'cek' }) },
    { to: j.usdc, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [j.mag7Spoke, jumlah] }) },
    { to: j.mag7Spoke, data: encodeFunctionData({ abi: spokeAbi, functionName: 'supply', args: [j.reserveUsdc, jumlah, pengguna] }) },
  ]
}

// ---------------- menjelaskan kegagalan ----------------

export type KodeGalat =
  | 'ditolak-pengguna'
  | 'siaga-belum-paham'
  | 'siaga-tidak-menyala'
  | 'batas-setoran'
  | 'likuiditas'
  | 'reserve-dijeda'
  | 'reserve-dibekukan'
  | 'spoke-berhenti'
  | 'spoke-tidak-aktif'
  | 'jumlah-tidak-sah'
  | 'saldo-kurang'
  | 'izin-kurang'
  | 'atomik-tidak-didukung'
  /** Sesi 9E: wallet tidak pindah ke Base saat diminta (lib/jaringan.ts pastikanBase). */
  | 'jaringan-ditolak'
  /** Sesi 9E: wallet menolak permintaan dengan galat RPC yang tidak dikenali (misalnya -32602 Invalid params). */
  | 'wallet-tidak-menerima'
  | 'tidak-diketahui'

const PETA_NAMA_GALAT: Record<string, KodeGalat> = {
  SiagaBelumPahamRisiko: 'siaga-belum-paham',
  SiagaTidakMenyala: 'siaga-tidak-menyala',
  AddCapExceeded: 'batas-setoran',
  InsufficientLiquidity: 'likuiditas',
  ReservePaused: 'reserve-dijeda',
  ReserveFrozen: 'reserve-dibekukan',
  SpokeHalted: 'spoke-berhenti',
  SpokeNotActive: 'spoke-tidak-aktif',
  InvalidAmount: 'jumlah-tidak-sah',
}

const ABI_GALAT = [...pintuAbi, ...spokeAbi, ...hubAbi]

function kodeDariData(data: unknown): KodeGalat | null {
  if (typeof data !== 'string' || !data.startsWith('0x') || data.length < 10) return null
  try {
    const d = decodeErrorResult({ abi: ABI_GALAT, data: data as Hex })
    return PETA_NAMA_GALAT[d.errorName] ?? null
  } catch {
    return null
  }
}

function kodeDariTeks(teks: string): KodeGalat | null {
  for (const [nama, kode] of Object.entries(PETA_NAMA_GALAT)) if (teks.includes(nama)) return kode
  const t = teks.toLowerCase()
  if (t.includes('transfer amount exceeds balance')) return 'saldo-kurang'
  if (t.includes('transfer amount exceeds allowance')) return 'izin-kurang'
  if (t.includes('user rejected') || t.includes('user denied')) return 'ditolak-pengguna'
  return null
}

/**
 * Menerjemahkan galat dari wallet, viem, atau kontrak menjadi satu kode yang punya penjelasan di teks.
 * Mencari di seluruh rantai sebab (viem BaseError.walk), termasuk data revert mentah.
 */
export function kenaliGalat(err: unknown): { kode: KodeGalat; rincian: string } {
  const rincian = ringkasGalat(err)
  const daftar: unknown[] = []
  if (err instanceof BaseError) err.walk((e) => (daftar.push(e), false))
  else daftar.push(err)
  for (const e of daftar) {
    const o = e as { code?: unknown; name?: unknown; data?: unknown; errorName?: unknown; shortMessage?: unknown; message?: unknown }
    // Pindah jaringan ditolak/gagal: diperiksa PALING DULU, supaya penolakan (4001) di dalamnya tetap dijelaskan
    // sebagai "perpindahan ke Base tidak disetujui", bukan "permintaan dibatalkan".
    if (o.name === 'GalatPindahJaringan') return { kode: 'jaringan-ditolak', rincian }
    if (o.code === 4001 || o.name === 'UserRejectedRequestError') return { kode: 'ditolak-pengguna', rincian }
    if (o.name === 'AtomicityNotSupportedError' || o.code === 5760) return { kode: 'atomik-tidak-didukung', rincian }
    const dariData =
      (o.data && typeof o.data === 'object' && 'errorName' in (o.data as object)
        ? PETA_NAMA_GALAT[String((o.data as { errorName: unknown }).errorName)]
        : null) ??
      (typeof o.errorName === 'string' ? PETA_NAMA_GALAT[o.errorName] : null) ??
      kodeDariData(o.data)
    if (dariData) return { kode: dariData, rincian }
  }
  for (const e of daftar) {
    const o = e as { shortMessage?: unknown; message?: unknown; details?: unknown }
    const k = kodeDariTeks([o.shortMessage, o.message, o.details].filter((x) => typeof x === 'string').join('\n'))
    if (k) return { kode: k, rincian }
  }
  if (dariWallet(daftar)) return { kode: 'wallet-tidak-menerima', rincian }
  return { kode: 'tidak-diketahui', rincian }
}

/** Galat yang menandakan revert kontrak (bukan penolakan oleh wallet). */
const NAMA_REVERT = new Set(['ContractFunctionRevertedError', 'ExecutionRevertedError', 'RawContractError'])
/** Kode revert dari node RPC ("execution reverted"). */
const KODE_REVERT = new Set([3])

/**
 * Sesi 9E: apakah galat yang tidak dikenali ini datang dari WALLET (galat RPC/EIP-1193 dengan kode angka, misalnya
 * -32602 "Invalid params" yang dijawab MetaMask saat jaringannya bukan Base), dan bukan revert kontrak.
 */
function dariWallet(daftar: unknown[]): boolean {
  let adaKode = false
  for (const e of daftar) {
    const o = e as { code?: unknown; name?: unknown }
    if (typeof o?.name === 'string' && NAMA_REVERT.has(o.name)) return false
    if (typeof o?.code === 'number') {
      if (KODE_REVERT.has(o.code)) return false
      adaKode = true
    }
  }
  return adaKode
}

/** Baris pertama pesan galat, untuk ditampilkan kecil di bawah penjelasan. */
export function ringkasGalat(err: unknown): string {
  const o = err as { shortMessage?: unknown; message?: unknown }
  const teks = typeof o?.shortMessage === 'string' ? o.shortMessage : typeof o?.message === 'string' ? o.message : String(err)
  return teks.split('\n')[0].slice(0, 240)
}
