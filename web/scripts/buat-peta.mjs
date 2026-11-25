// MEMBUAT PETA AMERIKA SERIKAT (48 negara bagian daratan) untuk halaman pembuka → src/data/peta-as.ts
//
// Sumber data: Natural Earth (naturalearthdata.com), "Admin 0 – Countries" skala 1:10m, versi 4.1.0, DOMAIN PUBLIK.
// Diambil lewat paket npm `world-atlas` 2.0.2 (lisensi ISC, hak cipta Michael Bostock), yang hanya membungkus data itu.
// Skrip ini berjalan di komputer ini saja dan tidak mengambil apa pun dari internet. Hasilnya (satu garis tepi)
// disimpan di dalam situs; peramban pengguna tidak pernah meminta peta dari server luar.
//
// Langkah: baca TopoJSON → ambil Amerika Serikat (kode 840) → buang Alaska, Hawaii, dan wilayah lain di luar daratan
// utama → proyeksikan (Albers kerucut sama-luas, paralel baku 29,5° dan 45,5°, pusat 96° BB / 37,5° LU; rumus umum
// buku kartografi) → sederhanakan garis (Douglas-Peucker) → tulis sebagai satu jalur SVG.
//
// Pemakaian:  npm run peta
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const sini = dirname(fileURLToPath(import.meta.url))
const topo = JSON.parse(readFileSync(join(sini, '..', 'node_modules', 'world-atlas', 'countries-10m.json'), 'utf8'))
const versiPaket = JSON.parse(readFileSync(join(sini, '..', 'node_modules', 'world-atlas', 'package.json'), 'utf8')).version

// ---- 1. busur TopoJSON → koordinat derajat ----
const { scale, translate } = topo.transform
const busur = topo.arcs.map((a) => {
  let x = 0
  let y = 0
  return a.map(([dx, dy]) => {
    x += dx
    y += dy
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]]
  })
})
const cincin = (daftar) => {
  const titik = []
  for (const i of daftar) {
    const b = i >= 0 ? busur[i] : [...busur[~i]].reverse()
    titik.push(...(titik.length ? b.slice(1) : b))
  }
  return titik
}

const as = topo.objects.countries.geometries.find((g) => g.id === '840')
if (!as || as.type !== 'MultiPolygon') throw new Error('Amerika Serikat (840) tidak ditemukan di data.')

// ---- 2. hanya daratan utama (48 negara bagian): kotak 125°–66° BB, 24°–50° LU ----
const diDaratanUtama = (r) => r.every(([lon, lat]) => lon > -125.5 && lon < -66 && lat > 24 && lat < 50)
const poligon = as.arcs.map((p) => cincin(p[0])).filter(diDaratanUtama)

// ---- 3. proyeksi Albers ----
const RAD = Math.PI / 180
const P = { paralel1: 29.5, paralel2: 45.5, bujurPusat: -96, lintangPusat: 37.5 }
const n = (Math.sin(P.paralel1 * RAD) + Math.sin(P.paralel2 * RAD)) / 2
const C = Math.cos(P.paralel1 * RAD) ** 2 + 2 * n * Math.sin(P.paralel1 * RAD)
const rho0 = Math.sqrt(C - 2 * n * Math.sin(P.lintangPusat * RAD)) / n
const albers = ([lon, lat]) => {
  const rho = Math.sqrt(C - 2 * n * Math.sin(lat * RAD)) / n
  const theta = n * (lon - P.bujurPusat) * RAD
  return [rho * Math.sin(theta), -(rho0 - rho * Math.cos(theta))]
}
const mentah = poligon.map((r) => r.map(albers))

// ---- 4. muat ke kotak selebar 1000 satuan ----
const LEBAR = 1000
const semua = mentah.flat()
const minX = Math.min(...semua.map((t) => t[0]))
const maxX = Math.max(...semua.map((t) => t[0]))
const minY = Math.min(...semua.map((t) => t[1]))
const maxY = Math.max(...semua.map((t) => t[1]))
const skala = LEBAR / (maxX - minX)
const TINGGI = Math.round((maxY - minY) * skala)
const muat = ([x, y]) => [(x - minX) * skala, (y - minY) * skala]

// ---- 5. sederhanakan (Douglas-Peucker); pulau yang sangat kecil dibuang ----
const TOLERANSI = 0.22
function sederhana(t) {
  if (t.length < 3) return t
  const pakai = new Uint8Array(t.length)
  pakai[0] = pakai[t.length - 1] = 1
  // Cincin tertutup (titik awal = titik akhir): belah dulu di titik yang paling jauh dari titik awal.
  let belah = 0
  let jarak = 0
  for (let i = 1; i < t.length - 1; i++) {
    const d = Math.hypot(t[i][0] - t[0][0], t[i][1] - t[0][1])
    if (d > jarak) {
      jarak = d
      belah = i
    }
  }
  pakai[belah] = 1
  const tumpuk = [
    [0, belah],
    [belah, t.length - 1],
  ]
  while (tumpuk.length) {
    const [a, b] = tumpuk.pop()
    const [ax, ay] = t[a]
    const [bx, by] = t[b]
    const panjang = Math.hypot(bx - ax, by - ay) || 1e-9
    let jauh = 0
    let mana = -1
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - t[i][1]) - (ax - t[i][0]) * (by - ay)) / panjang
      if (d > jauh) {
        jauh = d
        mana = i
      }
    }
    if (jauh > TOLERANSI) {
      pakai[mana] = 1
      tumpuk.push([a, mana], [mana, b])
    }
  }
  return t.filter((_, i) => pakai[i])
}
const luas = (t) => Math.abs(t.reduce((s, [x, y], i) => s + x * t[(i + 1) % t.length][1] - t[(i + 1) % t.length][0] * y, 0) / 2)
const jadi = mentah
  .map((r) => r.map(muat))
  .filter((r) => luas(r) > 1.5)
  .map(sederhana)
  .filter((r) => r.length >= 4)
const jalur = jadi.map((r) => 'M' + r.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z').join('')
const jumlahTitik = jadi.reduce((s, r) => s + r.length, 0)

const isi = `// DIBUAT OTOMATIS oleh scripts/buat-peta.mjs — jangan diubah dengan tangan. Buat ulang: npm run peta
//
// Garis tepi Amerika Serikat (48 negara bagian daratan), ${jadi.length} poligon, ${jumlahTitik} titik.
// Sumber data: Natural Earth (naturalearthdata.com), Admin 0 – Countries 1:10m, versi 4.1.0 — DOMAIN PUBLIK.
// Diambil lewat paket npm world-atlas ${versiPaket} (lisensi ISC). Lisensi lengkap: web/LISENSI-PETA.md
// Proyeksi: Albers kerucut sama-luas. Rumus yang sama dipakai src/lib/peta.ts untuk menaruh stasiun.

/** Ukuran kotak peta (satuan bebas; lebar selalu ${LEBAR}). */
export const LEBAR_PETA = ${LEBAR}
export const TINGGI_PETA = ${TINGGI}

/** Angka-angka proyeksi: derajat → satuan kotak peta. */
export const PROYEKSI_PETA = {
  paralel1: ${P.paralel1},
  paralel2: ${P.paralel2},
  bujurPusat: ${P.bujurPusat},
  lintangPusat: ${P.lintangPusat},
  minX: ${minX},
  minY: ${minY},
  skala: ${skala},
} as const

/** Garis tepi sebagai jalur SVG (atribut d). */
export const JALUR_AS =
  '${jalur}'
`
const berkas = join(sini, '..', 'src', 'data', 'peta-as.ts')
writeFileSync(berkas, isi)
console.log(`${berkas}: ${jadi.length} poligon, ${jumlahTitik} titik, ${Math.round(isi.length / 1024)} KB, kotak ${LEBAR} x ${TINGGI}`)
