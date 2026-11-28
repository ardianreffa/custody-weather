// Penafsiran data IndeksCuaca untuk tampilan. Fungsi murni (tanpa jaringan) supaya mudah diuji.
// Semua angka berasal dari kontrak; web tidak menilai ulang apa pun, kecuali "selisih" yang hanya
// untuk ditampilkan.

export const NAMA_STATUS = ['TidakDiketahui', 'Cerah', 'Waspada', 'Siaga'] as const
export type NamaStatus = (typeof NAMA_STATUS)[number]

export type Ringkasan = {
  skor: number
  status: NamaStatus
  waktuUpdateTerakhir: number // detik Unix; 0 = belum pernah
  jumlahBermasalah: number
  jumlahSegar: number
  hitunganSiaga: number
  hitunganPadam: number
  siagaAktif: boolean
  jumlahPoolLemah: number
  pasarBuka: boolean
}

/** Hasil mentah `ringkasan()` (urutan sesuai kontrak) -> Ringkasan. */
export function bacaRingkasan(
  r: readonly [number, number, bigint, number, number, number, number, boolean, number, boolean],
): Ringkasan {
  return {
    skor: r[0],
    status: NAMA_STATUS[r[1]] ?? 'TidakDiketahui',
    waktuUpdateTerakhir: Number(r[2]),
    jumlahBermasalah: r[3],
    jumlahSegar: r[4],
    hitunganSiaga: r[5],
    hitunganPadam: r[6],
    siagaAktif: r[7],
    jumlahPoolLemah: r[8],
    pasarBuka: r[9],
  }
}

export type Varian = 'tidak-diketahui' | 'cerah' | 'cerah-lemah' | 'waspada' | 'waspada-lemah' | 'siaga'

/** Tampilan kartu status. "Cerah dengan pool lemah" sengaja dibedakan dari "Cerah" biasa. */
export function varianStatus(r: Ringkasan): Varian {
  switch (r.status) {
    case 'Siaga':
      return 'siaga'
    case 'Cerah':
      return r.jumlahPoolLemah > 0 ? 'cerah-lemah' : 'cerah'
    case 'Waspada':
      return r.jumlahPoolLemah > 0 ? 'waspada-lemah' : 'waspada'
    default:
      return 'tidak-diketahui'
  }
}

export type KeadaanPasar = 'buka' | 'tutup-akhir-pekan' | 'tutup-feed'

/** `bursaTutupSekarang` dari fungsi kontrak `bursaTutup(waktuBlok)`. */
export function keadaanPasar(r: Ringkasan, bursaTutupSekarang: boolean): KeadaanPasar {
  if (bursaTutupSekarang) return 'tutup-akhir-pekan'
  return r.pasarBuka ? 'buka' : 'tutup-feed'
}

export type Rincian = {
  simbol: string
  token: string
  hargaResmi: bigint // 8 desimal
  waktuResmi: number
  hargaPasar: bigint // 8 desimal; 0 = tidak sah
  kedalaman: bigint // USDC, 6 desimal
  totalPasokan: bigint // 8 desimal
  dihitung: boolean
  murah: boolean
  dijeda: boolean
  bermasalah: boolean
  poolLemah: boolean
}

type RincianMentah = {
  hargaChainlink: bigint
  waktuChainlink: bigint
  hargaTwap: bigint
  kedalamanPool: bigint
  totalPasokan: bigint
  segar: boolean
  murah: boolean
  dijeda: boolean
  bermasalah: boolean
  poolLemah: boolean
}

export function bacaRincian(
  saham: readonly { token: string }[],
  rincian: readonly RincianMentah[],
  simbol: readonly { simbol: string; token: string }[],
): Rincian[] {
  return rincian.map((r, i) => {
    const token = saham[i]?.token ?? ''
    const cocok = simbol.find((s) => s.token.toLowerCase() === token.toLowerCase())
    return {
      simbol: cocok?.simbol ?? token,
      token,
      hargaResmi: r.hargaChainlink,
      waktuResmi: Number(r.waktuChainlink),
      hargaPasar: r.hargaTwap,
      kedalaman: r.kedalamanPool,
      totalPasokan: r.totalPasokan,
      dihitung: r.segar,
      murah: r.murah,
      dijeda: r.dijeda,
      bermasalah: r.bermasalah,
      poolLemah: r.poolLemah,
    }
  })
}

/** Selisih harga pool terhadap harga resmi, dalam basis poin (1% = 100). null kalau tidak bisa dihitung. */
export function selisihBps(hargaResmi: bigint, hargaPasar: bigint): number | null {
  if (hargaResmi <= 0n || hargaPasar <= 0n) return null
  return Number(((hargaPasar - hargaResmi) * 1_000_000n) / hargaResmi) / 100
}

export const BATAS_UMUR_INDEKS = 2 * 60 * 60
export const BATAS_UMUR_FEED = 12 * 60 * 60
export const JEDA_UPDATE = 30 * 60

/** Kapan tombol "Update now" boleh aktif (sesuai aturan kontrak, dari fungsi bacanya). */
export function bolehUpdate(
  waktuUpdateTerakhir: number,
  waktuBlok: number,
  bursaTutupSekarang: boolean,
): { boleh: true } | { boleh: false; alasan: 'akhir-pekan' } | { boleh: false; alasan: 'terlalu-cepat'; sisaMenit: number } {
  if (bursaTutupSekarang) return { boleh: false, alasan: 'akhir-pekan' }
  if (waktuUpdateTerakhir !== 0 && waktuBlok < waktuUpdateTerakhir + JEDA_UPDATE) {
    return { boleh: false, alasan: 'terlalu-cepat', sisaMenit: Math.ceil((waktuUpdateTerakhir + JEDA_UPDATE - waktuBlok) / 60) }
  }
  return { boleh: true }
}

// ---------------- format angka ----------------

export function formatHarga(x: bigint, desimal = 8): string {
  if (x <= 0n) return '—'
  const n = Number(x) / 10 ** desimal
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function formatUsdc(x: bigint): string {
  const n = Number(x) / 1e6
  return n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 0 : 2 }) + ' USDC'
}

/** USDC dengan 2 angka desimal, untuk posisi dan saldo (misalnya "1,000.00 USDC"). */
export function formatUsdcTepat(x: bigint): string {
  const n = Number(x) / 1e6
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' USDC'
}

/**
 * USDC TELITI untuk posisi dan saldo (sesi 8A): paling sedikit 2, paling banyak 6 angka desimal, dihitung dari
 * bilangan bulat (tanpa pembulatan). 1000000 → "1.00 USDC", 999999 → "0.999999 USDC", 1500000 → "1.50 USDC".
 * Alasannya: di uji mainnet posisi 0,999999 tampil "1.00", lalu angka "1" ditolak karena melebihi posisi.
 */
export function formatUsdcTeliti(x: bigint): string {
  const negatif = x < 0n
  const n = negatif ? -x : x
  const utuh = (n / 1_000_000n).toLocaleString('en-US')
  let pecahan = (n % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '')
  if (pecahan.length < 2) pecahan = pecahan.padEnd(2, '0')
  return `${negatif ? '-' : ''}${utuh}.${pecahan} USDC`
}

/** Dolar selalu dengan 2 angka di belakang titik: $0.10, $4.60, $16.00. */
export function formatDolar(n: number): string {
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Gwei secukupnya: paling banyak 3 angka bermakna, tanpa nol di belakang (1, 0.006, 0.0123). */
export function formatGwei(wei: bigint): string {
  const gwei = Number(wei) / 1e9
  if (gwei === 0) return '0'
  return gwei.toLocaleString('en-US', { maximumSignificantDigits: 3 })
}

/** Biaya terukur update() di Base mainnet: rancangan-indeks.md Bagian 5 "Biaya" (cek-teknis.md 13.6). */
export const BIAYA_TERUKUR_MAINNET = { perUpdate: 0.1, perHariBursa: 4.6 } as const

/** Waktu Unix (detik) sebagai tanggal dan jam UTC, misalnya "2026-11-25 10:30 UTC". */
export function formatWaktuUtc(detik: number): string {
  return new Date(detik * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
}

export function formatPersen(bps: number | null): string {
  if (bps === null) return '—'
  return (bps > 0 ? '+' : '') + (bps / 100).toFixed(2) + '%'
}

export function formatUmur(detik: number): string {
  if (detik < 0) return '—'
  if (detik < 3600) return `${Math.floor(detik / 60)} min`
  return `${(detik / 3600).toFixed(1)} h`
}
