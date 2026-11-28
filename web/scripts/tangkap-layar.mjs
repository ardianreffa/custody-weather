// TANGKAPAN LAYAR tampilan web — HANYA LOKAL.
// - Memakai Chromium tanpa layar milik Playwright (bukan Chrome pengguna), dengan profil KOSONG baru setiap kali:
//   tanpa ekstensi, tanpa login, tanpa wallet.
// - Setiap permintaan jaringan diperiksa: hanya 127.0.0.1 / localhost yang boleh. Yang lain dibatalkan dan dicatat.
// - Keadaan Alert dibuat lewat tombol "Create Alert state" di panel simulasi (khusus fork lokal).
//
// Pemakaian (fork lokal dan `npm run dev` harus berjalan):
//   node scripts/tangkap-layar.mjs clear            → tangkapan keadaan sekarang, diberi nama "clear"
//   node scripts/tangkap-layar.mjs alert --buat-siaga → klik "Create Alert state" dulu, lalu tangkap
//   tambahkan --ke=nama-folder untuk menyimpan di subfolder (tangkapan lama ada di --ke=arsip/sebelum, arsip/sesudah)
// Hasil: web/tangkapan/<subfolder>/<keadaan>-<terang|gelap>-<desktop|ponsel>.png
// Tanpa --ke hasilnya masuk web/tangkapan/arsip/ (tempat 8 gambar pertama dipindah di sesi 8C).
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ALAMAT = process.env.ALAMAT_WEB ?? 'http://localhost:5173/'
const BOLEH = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
const keadaan = process.argv[2] ?? 'clear'
const buatSiaga = process.argv.includes('--buat-siaga')
// --ke=nama → simpan di web/tangkapan/<nama>/ (huruf kecil, angka, tanda hubung; boleh diawali "arsip/")
const ke = process.argv.find((a) => a.startsWith('--ke='))?.slice(5) ?? 'arsip'
if (!/^(arsip\/)?[a-z0-9-]+$/.test(ke)) throw new Error(`Nama folder tidak dikenali: ${ke}`)
const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', ke)
mkdirSync(folder, { recursive: true })

if (!BOLEH.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)

const LAYAR = {
  desktop: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 },
  ponsel: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}

const browser = await chromium.launch({ headless: true })
const ditolak = new Set()
const galat = []

async function konteksBaru(tema, layar) {
  // newContext() = profil kosong baru (seperti jendela penyamaran yang baru dibuka).
  const ctx = await browser.newContext({ ...LAYAR[layar], colorScheme: tema === 'gelap' ? 'dark' : 'light', reducedMotion: 'reduce' })
  await ctx.route('**/*', (route) => {
    const url = route.request().url()
    if (BOLEH.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
    ditolak.add(new URL(url).origin)
    return route.abort()
  })
  return ctx
}

async function bukaSiap(page) {
  page.on('console', (m) => m.type() === 'error' && galat.push(m.text()))
  page.on('pageerror', (e) => galat.push(String(e)))
  await page.goto(ALAMAT, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('nama-status').waitFor({ timeout: 60_000 })
  await page.locator('[data-testid="riwayat-skor"][data-keadaan="siap"]').waitFor({ timeout: 60_000 })
  await page.waitForTimeout(800)
}

if (buatSiaga) {
  const ctx = await konteksBaru('terang', 'desktop')
  const page = await ctx.newPage()
  await bukaSiap(page)
  await page.locator('#simulasi > summary').click()
  await page.getByTestId('simulasi-siaga').click()
  await page.getByTestId('log-simulasi').getByText(/alert switch is ON|did not turn on|Failed/).waitFor({ timeout: 300_000 })
  console.log('Panel simulasi:', (await page.getByTestId('log-simulasi').innerText()).split('\n').slice(-1)[0])
  await ctx.close()
}

for (const tema of ['terang', 'gelap']) {
  for (const layar of ['desktop', 'ponsel']) {
    const ctx = await konteksBaru(tema, layar)
    const page = await ctx.newPage()
    await bukaSiap(page)
    // Tabel riwayat dibuka supaya padanan teksnya ikut terlihat di tangkapan.
    await page.locator('.tabel-riwayat > summary').click()
    // Kembali ke atas, supaya navigasi lengket tergambar di tempatnya (paling atas), bukan di tengah gambar.
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(300)
    const berkas = join(folder, `${keadaan}-${tema}-${layar}.png`)
    await page.screenshot({ path: berkas, fullPage: true })
    // Lebar halaman tidak boleh melebihi layar (tidak ada gulir mendatar di ponsel).
    const lebar = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
    console.log(`${berkas}  lebar isi ${lebar[0]} / layar ${lebar[1]}${lebar[0] > lebar[1] ? '  <-- MELUBER' : ''}`)
    await ctx.close()
  }
}

await browser.close()
console.log('Permintaan ke luar komputer ini yang DIBATALKAN:', ditolak.size ? [...ditolak].join(', ') : 'tidak ada')
console.log('Galat di konsol peramban:', galat.length ? '\n  ' + [...new Set(galat)].join('\n  ') : 'tidak ada')
