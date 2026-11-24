// Perhitungan untuk visual (barometer, batang selisih, lampu, riwayat). Fungsi murni, tanpa jaringan, supaya
// mudah diuji. Aturan utama: setiap gambar hanya MEMPERLIHATKAN angka/tanda dari kontrak. Web tidak menilai
// ulang apa pun: warna "murah" mengikuti tanda `murah` dari kontrak, bukan hitungan peramban.
import { useEffect, useState } from 'react'
import { BATAS_UMUR_INDEKS, selisihBps, type NamaStatus, type Rincian, type Ringkasan } from './indeks'

// ---------------- konstanta yang sama dengan kontrak (src/IndeksCuaca.sol, v1-dikunci) ----------------
/** SKOR_WASPADA */
export const SKOR_WASPADA = 25
/** SKOR_SIAGA */
export const SKOR_SIAGA = 50
/** UPDATE_SIAGA dan UPDATE_PULIH */
export const JUMLAH_LAMPU = 4
/** DISKON_BPS: 3,00% lebih murah = "murah" (di sini dalam basis poin seperti selisihBps: 1% = 100). */
export const BATAS_MURAH_BPS = -300

// ---------------- 1. barometer ----------------

/**
 * Sudut jarum barometer dalam derajat, diukur dari arah tegak lurus ke atas.
 * Skor 0 = -90° (kiri), 50 = 0° (atas), 100 = +90° (kanan). Di luar 0–100 dipotong.
 */
export function sudutJarum(skor: number): number {
  const s = Math.min(100, Math.max(0, Number.isFinite(skor) ? skor : 0))
  return Math.round((-90 + (s / 100) * 180) * 100) / 100
}

/** Titik di busur setengah lingkaran untuk skor `s` (pusat cx,cy; jari-jari r; koordinat SVG, y ke bawah). */
export function titikBusur(s: number, r: number, cx = 100, cy = 100): { x: number; y: number } {
  const rad = ((sudutJarum(s) - 90) * Math.PI) / 180
  return { x: +(cx + r * Math.cos(rad)).toFixed(2), y: +(cy + r * Math.sin(rad)).toFixed(2) }
}

/** Jalur SVG busur dari skor a ke skor b (searah jarum jam, lewat atas). */
export function jalurBusur(a: number, b: number, r: number, cx = 100, cy = 100): string {
  const p = titikBusur(a, r, cx, cy)
  const q = titikBusur(b, r, cx, cy)
  return `M ${p.x} ${p.y} A ${r} ${r} 0 0 1 ${q.x} ${q.y}`
}

// ---------------- 2. batang selisih ----------------

/** Skala batang: ±6%. Nilai di luar skala dipotong di ujung, angkanya tetap ditulis lengkap. */
export const SKALA_BATANG_BPS = 600

export type JenisBatang =
  /** batang biasa; warna "murah" dari tanda kontrak */
  | 'biasa'
  /** saham tidak dihitung kontrak (harga resmi basi atau status jeda tidak terbaca): TANPA batang */
  | 'tidak-dihitung'
  /** data pool lemah: harga pool tidak sah atau pool terlalu dangkal: TANPA batang */
  | 'pool-lemah'
  /** dihitung, tetapi selisih tidak bisa dihitung dari dua harga (mis. harga pool 0): TANPA batang */
  | 'tanpa-harga'

export type Batang = {
  simbol: string
  jenis: JenisBatang
  /** selisih dalam basis poin (1% = 100), hanya untuk ditampilkan; null kalau tanpa batang */
  bps: number | null
  /** tanda `murah` DARI KONTRAK (bukan dihitung peramban) */
  murah: boolean
  dijeda: boolean
  /** posisi ujung batang dan titik nol dalam persen lebar jalur (0–100) */
  dari: number
  sampai: number
  terpotong: boolean
}

/** Posisi nilai bps dalam persen lebar jalur (0 = -6%, 50 = 0%, 100 = +6%). */
export function posisiBps(bps: number): number {
  return Math.min(100, Math.max(0, 50 + (bps / SKALA_BATANG_BPS) * 50))
}

export function susunBatang(s: Rincian): Batang {
  const dasar = { simbol: s.simbol, murah: s.murah, dijeda: s.dijeda, dari: 50, sampai: 50, terpotong: false, bps: null }
  if (!s.dihitung) return { ...dasar, jenis: 'tidak-dihitung' }
  if (s.poolLemah) return { ...dasar, jenis: 'pool-lemah' }
  const bps = selisihBps(s.hargaResmi, s.hargaPasar)
  if (bps === null) return { ...dasar, jenis: 'tanpa-harga' }
  const ujung = posisiBps(bps)
  return {
    ...dasar,
    jenis: 'biasa',
    bps,
    dari: Math.min(50, ujung),
    sampai: Math.max(50, ujung),
    terpotong: Math.abs(bps) > SKALA_BATANG_BPS,
  }
}

// ---------------- 3. lampu menuju sirene ----------------

export type KeadaanLampu = {
  /** sirene padam: lampu "menuju Siaga"; sirene menyala: lampu "menuju padam" */
  arah: 'menuju-siaga' | 'menuju-padam'
  /** jumlah lampu menyala (0–4), langsung dari hitungan kontrak */
  nyala: number
  /** update terakhir TIDAK BISA DINILAI (pasar tutup, saham segar < 6, atau bergantung pada pool lemah) */
  tidakDinilai: boolean
  /** hitungan menuju Siaga sedang DIBEKUKAN (ditahan, bukan diulang) */
  beku: boolean
  /** batas bekuan: waktu update terakhir yang bisa dinilai + 2 jam (detik Unix); null kalau tidak ada */
  bekuSampai: number | null
  /** sudah lewat 2 jam sejak update terakhir yang bisa dinilai: hitungan mulai dari nol di update berikutnya */
  akanDiulang: boolean
}

/**
 * Keadaan lampu dari kontrak. Aturannya ada di IndeksCuaca._majukanHitungan:
 * - update yang tidak bisa dinilai: hitungan menuju Siaga DIBEKUKAN, hitungan menuju padam DIULANG dari nol;
 * - bekuan hanya bertahan 2 jam sejak update terakhir yang bisa dinilai (`waktuNilaiTerakhir`).
 * "Tidak dinilai" dikenali dari `waktuNilaiTerakhir` (fungsi baca kontrak) yang lebih lama dari waktu update terakhir.
 */
export function keadaanLampu(r: Ringkasan, waktuNilaiTerakhir: number, waktuBlok: number): KeadaanLampu {
  const arah = r.siagaAktif ? 'menuju-padam' : 'menuju-siaga'
  const hitungan = arah === 'menuju-siaga' ? r.hitunganSiaga : r.hitunganPadam
  const nyala = Math.min(JUMLAH_LAMPU, Math.max(0, hitungan))
  const tidakDinilai = r.waktuUpdateTerakhir !== 0 && waktuNilaiTerakhir !== r.waktuUpdateTerakhir
  const beku = tidakDinilai && arah === 'menuju-siaga' && nyala > 0
  const bekuSampai = waktuNilaiTerakhir > 0 ? waktuNilaiTerakhir + BATAS_UMUR_INDEKS : null
  const akanDiulang = nyala > 0 && waktuNilaiTerakhir > 0 && waktuBlok - waktuNilaiTerakhir > BATAS_UMUR_INDEKS
  return { arah, nyala, tidakDinilai, beku, bekuSampai: beku ? bekuSampai : null, akanDiulang }
}

/** Lampu ke-i (0..3) menyala? */
export function lampuMenyala(nyala: number): boolean[] {
  return Array.from({ length: JUMLAH_LAMPU }, (_, i) => i < nyala)
}

// ---------------- 4. riwayat skor (dari event kontrak) ----------------

/** Isi event IndeksDiperbarui yang dipakai (nama sesuai kontrak). */
export type EventUpdate = { nomorUpdate: number; waktu: number; skor: number; status: number; blok?: bigint }
/** Isi event SiagaBerubah. */
export type EventSiaga = { nomorUpdate: number; aktif: boolean }

export type TitikRiwayat = {
  jenis: 'titik'
  nomor: number
  waktu: number
  skor: number
  status: NamaStatus
  /** sakelar Siaga berubah di update ini */
  siaga: 'nyala' | 'padam' | null
}

export type CelahRiwayat = {
  jenis: 'celah'
  /** akhir-pekan: jeda waktu melewati kalender tutup kontrak; tanpa-update: jeda > 2 jam di luar akhir pekan;
   *  tidak-diketahui: update ada, tetapi statusnya Unknown (indeks tidak menilai) */
  alasan: 'akhir-pekan' | 'tanpa-update' | 'tidak-diketahui'
  /** untuk 'tidak-diketahui': update-update yang statusnya Unknown */
  update: { nomor: number; waktu: number; skor: number; siaga: 'nyala' | 'padam' | null }[]
  dari: number
  sampai: number
}

export type ButirRiwayat = TitikRiwayat | CelahRiwayat

const STATUS_DARI_ANGKA: readonly NamaStatus[] = ['TidakDiketahui', 'Cerah', 'Waspada', 'Siaga']

/**
 * Kalender akhir pekan kontrak (IndeksCuaca.bursaTutup): Sabtu 00:00 UTC sampai Senin 01:30 UTC.
 * Di sini HANYA untuk memberi nama celah di grafik, bukan untuk menilai apa pun.
 */
export function bursaTutupPada(t: number): boolean {
  const w = (t + 3 * 86400) % (7 * 86400)
  return w >= 5 * 86400 || w < 5400
}

/** Apakah selang (a, b) menyentuh akhir pekan bursa (diperiksa tiap 30 menit). */
function lewatAkhirPekan(a: number, b: number): boolean {
  for (let t = a + 1800; t < b; t += 1800) if (bursaTutupPada(t)) return true
  return false
}

/**
 * Susun riwayat untuk grafik: urut menurut nomor update, ambil `maks` update terakhir, dan sisipkan CELAH:
 * - di antara dua update yang berjarak lebih dari 2 jam (BATAS_UMUR_INDEKS: setelah itu status menjadi Unknown);
 * - untuk update yang statusnya Unknown (berturut-turut digabung jadi satu celah).
 * Titik tempat sakelar Siaga berubah ditandai dari event SiagaBerubah.
 */
export function susunRiwayat(updates: readonly EventUpdate[], siaga: readonly EventSiaga[], maks = 32): ButirRiwayat[] {
  const ubahSiaga = new Map<number, 'nyala' | 'padam'>()
  for (const s of siaga) ubahSiaga.set(s.nomorUpdate, s.aktif ? 'nyala' : 'padam')
  const urut = [...updates].sort((a, b) => a.nomorUpdate - b.nomorUpdate).slice(-maks)
  const hasil: ButirRiwayat[] = []
  let sebelumnya: EventUpdate | null = null
  for (const u of urut) {
    if (sebelumnya && u.waktu - sebelumnya.waktu > BATAS_UMUR_INDEKS) {
      hasil.push({
        jenis: 'celah',
        alasan: lewatAkhirPekan(sebelumnya.waktu, u.waktu) ? 'akhir-pekan' : 'tanpa-update',
        update: [],
        dari: sebelumnya.waktu,
        sampai: u.waktu,
      })
    }
    const status = STATUS_DARI_ANGKA[u.status] ?? 'TidakDiketahui'
    const ubah = ubahSiaga.get(u.nomorUpdate) ?? null
    if (status === 'TidakDiketahui') {
      const akhir = hasil[hasil.length - 1]
      const isi = { nomor: u.nomorUpdate, waktu: u.waktu, skor: u.skor, siaga: ubah }
      if (akhir && akhir.jenis === 'celah' && akhir.alasan === 'tidak-diketahui') {
        akhir.update.push(isi)
        akhir.sampai = u.waktu
      } else {
        hasil.push({ jenis: 'celah', alasan: 'tidak-diketahui', update: [isi], dari: u.waktu, sampai: u.waktu })
      }
    } else {
      hasil.push({ jenis: 'titik', nomor: u.nomorUpdate, waktu: u.waktu, skor: u.skor, status, siaga: ubah })
    }
    sebelumnya = u
  }
  return hasil
}

/**
 * Ruas garis grafik: kumpulan indeks butir yang bersambung. Garis SELALU terputus di celah, supaya akhir pekan
 * atau status Unknown tidak tampak seperti bacaan.
 */
export function ruasGaris(butir: readonly ButirRiwayat[]): number[][] {
  const ruas: number[][] = []
  let kini: number[] = []
  butir.forEach((b, i) => {
    if (b.jenis === 'titik') kini.push(i)
    else if (kini.length) {
      ruas.push(kini)
      kini = []
    }
  })
  if (kini.length) ruas.push(kini)
  return ruas
}

// ---------------- 7. gerak halus, menghormati "kurangi gerakan" ----------------

const KUERI_KURANGI_GERAK = '(prefers-reduced-motion: reduce)'

export function kurangiGerakSekarang(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.(KUERI_KURANGI_GERAK).matches
  } catch {
    return false
  }
}

/** true kalau pengguna mengaktifkan "kurangi gerakan" di komputernya. Mengikuti perubahan pengaturan. */
export function useKurangiGerak(): boolean {
  const [kurangi, setKurangi] = useState(kurangiGerakSekarang)
  useEffect(() => {
    let m: MediaQueryList | undefined
    try {
      m = window.matchMedia?.(KUERI_KURANGI_GERAK)
    } catch {
      m = undefined
    }
    if (!m) return
    const ubah = () => setKurangi(m!.matches)
    m.addEventListener?.('change', ubah)
    return () => m!.removeEventListener?.('change', ubah)
  }, [])
  return kurangi
}

/** Gaya transisi: dimatikan seluruhnya kalau "kurangi gerakan" aktif. */
export function transisi(kurangi: boolean, nilai: string): string {
  return kurangi ? 'none' : nilai
}
