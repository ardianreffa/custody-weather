// PETA STASIUN (halaman pembuka): hitungan murni, tanpa React. Diuji di test/peta.test.tsx.
// - proyeksi: derajat lintang/bujur → titik di papan peta;
// - jenis stasiun: bentuk dan warna mengikuti tanda DARI KONTRAK;
// - garis angin: gambar ulang dari tanda yang sama (bukan data pasar).
import { PROYEKSI_PETA } from '../data/peta-as'
import { selisihBps, type Rincian } from './indeks'

/** Papan peta (satuan viewBox SVG). Amerika Serikat digambar di bagian bawah; bagian atas untuk kartu catatan. */
export const PAPAN = { lebar: 600, tinggi: 690 } as const
/** Letak dan skala garis tepi Amerika Serikat (kotak 1000 × 631 dari data/peta-as.ts) di papan. */
export const LETAK_AS = { x: 150, y: 404, skala: 0.435 } as const

const RAD = Math.PI / 180

/** Albers kerucut sama-luas: rumus yang sama dengan scripts/buat-peta.mjs. Hasil dalam satuan kotak peta (lebar 1000). */
export function proyeksi(bujur: number, lintang: number): [number, number] {
  const p = PROYEKSI_PETA
  const n = (Math.sin(p.paralel1 * RAD) + Math.sin(p.paralel2 * RAD)) / 2
  const C = Math.cos(p.paralel1 * RAD) ** 2 + 2 * n * Math.sin(p.paralel1 * RAD)
  const rho0 = Math.sqrt(C - 2 * n * Math.sin(p.lintangPusat * RAD)) / n
  const rho = Math.sqrt(C - 2 * n * Math.sin(lintang * RAD)) / n
  const theta = n * (bujur - p.bujurPusat) * RAD
  const x = rho * Math.sin(theta)
  const y = -(rho0 - rho * Math.cos(theta))
  return [(x - p.minX) * p.skala, (y - p.minY) * p.skala]
}

/** Titik di papan peta untuk sebuah kota. */
export function titikPapan(bujur: number, lintang: number): { x: number; y: number } {
  const [x, y] = proyeksi(bujur, lintang)
  return { x: LETAK_AS.x + x * LETAK_AS.skala, y: LETAK_AS.y + y * LETAK_AS.skala }
}

/**
 * Tiga keadaan stasiun, HANYA dari tanda kontrak:
 * - 'bertanda': kontrak menandai saham ini bermasalah (murah ≥3% atau dijeda) → segitiga merah bata;
 * - 'tanpa'   : tidak dihitung, atau data pool lemah → lingkaran putus-putus abu. TIDAK PERNAH hijau;
 * - 'biasa'   : dihitung dan tidak bermasalah → lingkaran hijau.
 */
export type JenisStasiun = 'bertanda' | 'tanpa' | 'biasa'

export function jenisStasiun(s: Pick<Rincian, 'bermasalah' | 'dihitung' | 'poolLemah'>): JenisStasiun {
  if (s.bermasalah) return 'bertanda'
  if (!s.dihitung || s.poolLemah) return 'tanpa'
  return 'biasa'
}

/** Selisih harga pool terhadap harga resmi (bps), atau null kalau tidak bisa/ tidak boleh ditampilkan sebagai angka. */
export function selisihStasiun(s: Rincian): number | null {
  if (!s.dihitung || s.poolLemah) return null
  return selisihBps(s.hargaResmi, s.hargaPasar)
}

// ---------------------------------------------------------------------------------------------------
// GARIS ANGIN. Medan arah: arus tenang dari barat ke timur. Di sekitar setiap stasiun yang BERTANDA
// ditambahkan putaran (seperti pusat tekanan rendah di peta cuaca), sehingga garis yang lewat ikut berpusar.
// Tidak ada angka acak: gambar selalu sama untuk tanda yang sama.
// ---------------------------------------------------------------------------------------------------
export type Pusaran = { x: number; y: number; kuat: number }
export type GarisAngin = { titik: [number, number][]; berakhirDi: number | null }

const JARI_PUSARAN = 58
/** Jari-jari mata pusaran (lingkaran putus-putus di peta). */
export const JARI_MATA = 9

export function arahAngin(x: number, y: number, pusaran: readonly Pusaran[]): [number, number] {
  let vx = 1
  let vy = 0.2 * Math.sin(x / 85 + y / 120)
  for (const p of pusaran) {
    const dx = x - p.x
    const dy = y - p.y
    const r = Math.hypot(dx, dy) + 1e-6
    const g = (1 + 0.25 * (Math.min(p.kuat, 5) - 1)) * Math.exp(-((r / JARI_PUSARAN) ** 2))
    // berputar berlawanan arah jarum jam di layar, sambil sedikit tertarik ke pusat
    vx += g * (3.4 * (dy / r) - 1.1 * (dx / r))
    vy += g * (3.4 * (-dx / r) - 1.1 * (dy / r))
  }
  const panjang = Math.hypot(vx, vy) || 1
  return [vx / panjang, vy / panjang]
}

/** Garis-garis angin di papan: dimulai dari tepi kiri, mengikuti medan sampai keluar papan atau tertangkap pusaran. */
export function garisAngin(pusaran: readonly Pusaran[], jarak = 30, langkah = 5): GarisAngin[] {
  const hasil: GarisAngin[] = []
  for (let y0 = 12; y0 < PAPAN.tinggi; y0 += jarak) {
    let x = 0
    let y = y0
    const titik: [number, number][] = [[x, y]]
    let berakhirDi: number | null = null
    for (let i = 0; i < 420; i++) {
      const [vx, vy] = arahAngin(x, y, pusaran)
      x += vx * langkah
      y += vy * langkah
      titik.push([x, y])
      // "Tertangkap" = masuk ke mata pusaran (jari-jari 9, sama dengan lingkaran mata yang digambar).
      const kena = pusaran.findIndex((p) => Math.hypot(x - p.x, y - p.y) < JARI_MATA)
      if (kena >= 0) {
        berakhirDi = kena
        break
      }
      if (x > PAPAN.lebar || x < -20 || y < -20 || y > PAPAN.tinggi + 20) break
    }
    hasil.push({ titik, berakhirDi })
  }
  return hasil
}

// ---------------------------------------------------------------------------------------------------
// GARIS LATAR halaman pembuka: arus TENANG yang sama, membentang jauh ke kiri dan kanan papan peta, sehingga
// peta dan latar terlihat menyatu. TIDAK menerima pusaran sama sekali (tidak ada parameternya): latar tidak boleh
// terbaca sebagai data. Garis latar berangkat dari titik-titik yang sama dengan garis peta (tepi kiri papan), jadi
// tepat bersambung dengan garis peta. Di dalam papan sendiri garis latar tidak digambar (di sana ada garis peta).
// ---------------------------------------------------------------------------------------------------
export const LATAR = { kiri: -1800, kanan: 2400, atas: -120, bawah: PAPAN.tinggi + 210 } as const

function telusur(y0: number, arah: 1 | -1, sampaiX: number, langkah: number): [number, number][] {
  let x = 0
  let y = y0
  const titik: [number, number][] = [[x, y]]
  while (arah === 1 ? x < sampaiX : x > sampaiX) {
    const [vx, vy] = arahAngin(x, y, [])
    x += arah * vx * langkah
    y += arah * vy * langkah
    titik.push([x, y])
  }
  return titik
}

/** Garis-garis latar (tanpa pusaran). Tiap garis: daftar titik dari kiri ke kanan. */
export function garisLatar(jarak = 30, langkah = 20): [number, number][][] {
  const hasil: [number, number][][] = []
  // deret y yang sama dengan garis peta (12, 42, 72, …), diteruskan ke atas dan ke bawah papan
  const awal = 12 - Math.ceil((12 - LATAR.atas) / jarak) * jarak
  for (let y0 = awal; y0 < LATAR.bawah; y0 += jarak) {
    const kiri = telusur(y0, -1, LATAR.kiri, langkah).reverse()
    const kanan = telusur(y0, 1, LATAR.kanan, langkah)
    if (y0 >= 0 && y0 < PAPAN.tinggi) {
      // sebaris dengan papan: hanya bagian di kiri papan dan di kanan papan
      hasil.push(kiri)
      hasil.push(kanan.filter(([x]) => x >= PAPAN.lebar))
    } else hasil.push([...kiri, ...kanan.slice(1)])
  }
  return hasil
}

/**
 * Garis angin tenang untuk permukaan hiasan lain (blok jingga di About): arus yang sama, TANPA pusaran (fungsi ini
 * juga tidak menerima pusaran), dari tepi kiri ke tepi kanan sebuah bidang lebar × tinggi.
 */
export function garisTenang(lebar: number, tinggi: number, jarak = 40, langkah = 20): [number, number][][] {
  const hasil: [number, number][][] = []
  for (let y0 = -jarak; y0 < tinggi + jarak; y0 += jarak) hasil.push(telusur(y0, 1, lebar, langkah))
  return hasil
}

export const jalurTitik =(t: readonly [number, number][]) => 'M' + t.map(([x, y]) => `${x.toFixed(0)} ${y.toFixed(1)}`).join('L')

export const jalurGaris = (g: GarisAngin) => 'M' + g.titik.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')
