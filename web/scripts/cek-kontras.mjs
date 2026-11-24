// CEK KONTRAS warna tampilan (WCAG 2: teks biasa butuh minimal 4,5 : 1).
// Membaca token warna langsung dari src/gaya.css (blok terang dan blok gelap), mengubah oklch() ke sRGB,
// lalu menghitung kontras pasangan teks/latar yang benar-benar dipakai. Tidak mengubah apa pun.
// Pemakaian:  node scripts/cek-kontras.mjs      (keluar dengan kode 1 kalau ada pasangan di bawah 4,5)
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'gaya.css'), 'utf8')

function token(awal) {
  const mulai = css.indexOf(awal)
  const isi = css.slice(mulai, css.indexOf('}', mulai))
  const hasil = {}
  for (const m of isi.matchAll(/--([\w-]+):\s*oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/g)) hasil[m[1]] = [m[2] / 100, +m[3], +m[4]]
  return hasil
}

function keLinear([L, C, h]) {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)))
}
const terang = (w) => {
  const [r, g, b] = keLinear(w)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const kontras = (a, b) => {
  const [x, y] = [terang(a), terang(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

// [teks, latar]: pasangan yang dipakai di gaya.css
const PASANGAN = [
  ['teks', 'latar'], ['teks', 'kartu'], ['teks', 'latar-3'], ['teks-2', 'latar'], ['teks-2', 'latar-3'], ['teks-2', 'kartu'],
  ['redup', 'latar'], ['redup', 'kartu'], ['redup', 'latar-3'], ['latar', 'teks'],
  ['aksen-teks', 'aksen'],
  ['teks', 'cerah-latar'], ['teks-2', 'cerah-latar'], ['cerah', 'cerah-latar'], ['cerah', 'latar'], ['cerah', 'kartu'],
  ['teks', 'waspada-latar'], ['teks-2', 'waspada-latar'], ['waspada', 'waspada-latar'], ['waspada', 'latar'], ['waspada', 'kartu'],
  ['teks', 'siaga-latar'], ['teks-2', 'siaga-latar'], ['siaga', 'siaga-latar'], ['siaga', 'latar'], ['siaga', 'kartu'], ['kartu', 'siaga'], ['kartu', 'cerah'],
  ['teks', 'abu-latar'], ['teks-2', 'abu-latar'],
  ['siaga', 'latar-3'], ['cerah', 'latar-3'], ['abu', 'latar-3'], // tulisan dan bentuk stasiun di atas peta
  ['jingga-teks', 'jingga-merek'], // judul "About" di atas blok jingga (terakota di mode gelap)
  ['siaga', 'latar'], ['waspada', 'latar'], ['redup', 'latar'], // tulisan grafik riwayat di atas kertas milimeter
]

let gagal = 0
for (const [nama, awal] of [['TERANG', ":root[data-theme='light']"], ['GELAP', ":root[data-theme='dark']"]]) {
  const t = token(awal)
  console.log(`\n${nama}`)
  for (const [a, b] of PASANGAN) {
    const k = kontras(t[a], t[b])
    if (k < 4.5) gagal++
    console.log(`  ${k < 4.5 ? 'KURANG' : 'lulus '}  ${k.toFixed(2).padStart(5)} : 1   ${a} di atas ${b}`)
  }
}
console.log(gagal ? `\n${gagal} pasangan di bawah 4,5 : 1` : '\nSemua pasangan minimal 4,5 : 1')
process.exit(gagal ? 1 : 0)
