// BUKTI (sesi 9G): hasil `npm run build:mainnet` TIDAK memuat kalimat spanduk simulasi.
// Pemakaian (dari web/):  npm run build:mainnet && node scripts/cek-build-mainnet.mjs
// Skrip ini hanya MEMBACA folder dist/. Keluar dengan kode 1 kalau kalimat itu ditemukan.
// Catatan: skrip ini memeriksa isi dist/ apa adanya. Kalau dist/ terakhir dibangun dengan `npm run build`
// (mode fork), kalimatnya memang ada dan skrip ini (dengan benar) melaporkan GAGAL.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const TERLARANG = ['local fork of Base, not mainnet', 'salinan lokal Base, bukan mainnet']

function semuaBerkas(folder) {
  return readdirSync(folder).flatMap((nama) => {
    const jalur = join(folder, nama)
    return statSync(jalur).isDirectory() ? semuaBerkas(jalur) : [jalur]
  })
}

const berkas = semuaBerkas(dist).filter((b) => /\.(js|css|html|json|txt|map)$/.test(b))
const temuan = []
for (const b of berkas) {
  const isi = readFileSync(b, 'utf8')
  for (const kalimat of TERLARANG) if (isi.includes(kalimat)) temuan.push(`${b}: "${kalimat}"`)
}
console.log(`Berkas teks yang diperiksa di dist/: ${berkas.length}`)
if (temuan.length > 0) {
  console.error('GAGAL: kalimat spanduk simulasi ditemukan di hasil build:\n' + temuan.join('\n'))
  process.exit(1)
}
console.log('OK: kalimat spanduk simulasi (Inggris dan Indonesia) tidak ada di hasil build.')
