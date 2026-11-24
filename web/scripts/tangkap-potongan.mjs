// POTONGAN TANGKAPAN LAYAR untuk memeriksa kerapian dari dekat — HANYA LOKAL.
// Aturan keamanannya sama dengan tangkap-layar.mjs: Chromium tanpa layar milik Playwright, profil kosong,
// dan setiap permintaan yang bukan ke 127.0.0.1 / localhost dibatalkan.
//
// Pemakaian:  node scripts/tangkap-potongan.mjs <folder-hasil> <terang|gelap> <desktop|ponsel> <y1,y2,...> [tinggi] [#rute]
// Contoh:     node scripts/tangkap-potongan.mjs /tmp/lihat terang desktop 0,900,1800
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const ALAMAT = process.env.ALAMAT_WEB ?? 'http://localhost:5173/'
const BOLEH = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
if (!BOLEH.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)

const [folder, tema = 'terang', layar = 'desktop', daftarY = '0', tinggiTeks, rute = ''] = process.argv.slice(2)
if (!folder) throw new Error('Folder hasil wajib diisi.')
mkdirSync(folder, { recursive: true })
const LAYAR = {
  desktop: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 },
  ponsel: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}
const tinggi = Number(tinggiTeks) || (layar === 'ponsel' ? 844 : 900)

const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ ...LAYAR[layar], colorScheme: tema === 'gelap' ? 'dark' : 'light', reducedMotion: 'reduce' })
await ctx.route('**/*', (route) => {
  const url = route.request().url()
  if (BOLEH.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
  return route.abort()
})
const page = await ctx.newPage()
await page.goto(ALAMAT + rute, { waitUntil: 'domcontentloaded' })
if (rute.startsWith('#/docs')) await page.locator('.isi-dokumen').waitFor({ timeout: 60_000 })
else {
  await page.getByTestId('nama-status').waitFor({ timeout: 60_000 })
  await page.locator('[data-testid="riwayat-skor"][data-keadaan="siap"]').waitFor({ timeout: 60_000 })
}
await page.waitForTimeout(800)
const lebar = LAYAR[layar].viewport.width
const tinggiHalaman = await page.evaluate(() => document.documentElement.scrollHeight)
console.log(`tinggi halaman ${tinggiHalaman}px`)
for (const teks of daftarY.split(',')) {
  const y = Number(teks)
  if (y >= tinggiHalaman) continue
  const berkas = join(folder, `${tema}-${layar}-${y}.png`)
  await page.screenshot({ path: berkas, fullPage: true, clip: { x: 0, y, width: lebar, height: Math.min(tinggi, tinggiHalaman - y) } })
  console.log(berkas)
}
await browser.close()
