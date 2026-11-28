// TANGKAPAN SESI 8E — bagian "Proof" / "Bukti" di About, MODE MAINNET, TANPA wallet (hanya membaca).
// Chromium tanpa layar milik Playwright, profil kosong baru tiap kali. Inggris dan Indonesia, terang dan gelap,
// 1440 dan 390 px. Selain localhost, HANYA RPC baca mainnet.base.org dan base-rpc.publicnode.com yang diizinkan;
// permintaan lain diblokir dan dicatat. Tautan di bagian Proof TIDAK diklik.
// Pemakaian: (dari web/) npx vite --mode mainnet --port 5174, lalu node scripts/tangkap-8e.mjs
// Hasil: tangkapan/sesi-8e/*.png dan hasil.json. Keluar dengan kode 1 kalau bagian Proof tidak ada, isi meluber ke
// samping, galat konsol, permintaan ke luar daftar izin, atau angka hidup tidak terbaca.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ALAMAT = process.env.ALAMAT_MAINNET ?? 'http://127.0.0.1:5174/'
const LOKAL = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
const RPC_BACA = /^https:\/\/(mainnet\.base\.org|base-rpc\.publicnode\.com)(\/|$)/
if (!LOKAL.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)
const boleh = (url) => LOKAL.test(url) || url.startsWith('data:') || url.startsWith('blob:') || RPC_BACA.test(url)

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', 'sesi-8e')
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ headless: true })
const hasil = []
const gagal = []

for (const bahasa of ['en', 'id'])
  for (const tema of ['terang', 'gelap'])
    for (const lebar of [1440, 390]) {
      const ponsel = lebar <= 480
      const ctx = await browser.newContext({
        viewport: { width: lebar, height: ponsel ? 844 : 900 },
        deviceScaleFactor: ponsel ? 2 : 1,
        isMobile: ponsel,
        hasTouch: ponsel,
        colorScheme: tema === 'gelap' ? 'dark' : 'light',
        reducedMotion: 'reduce',
      })
      await ctx.addInitScript((b) => localStorage.setItem('cuaca-bahasa', b), bahasa)
      const ditolak = new Set()
      const galat = []
      await ctx.route('**/*', (route) => {
        const url = route.request().url()
        if (!boleh(url)) {
          ditolak.add(new URL(url).origin)
          return route.abort()
        }
        return route.continue()
      })
      const page = await ctx.newPage()
      page.on('console', (m) => m.type() === 'error' && galat.push(m.text()))
      page.on('pageerror', (e) => galat.push(String(e)))
      await page.goto(ALAMAT, { waitUntil: 'domcontentloaded' })
      const bukti = page.getByTestId('bukti')
      await bukti.waitFor({ timeout: 30_000 })
      // angka hidup dari kontrak (bukan "…")
      await page.waitForFunction(() => {
        const e = document.querySelector('[data-testid="bukti-jumlah-update"]')
        return e && e.textContent !== '…'
      }, null, { timeout: 30_000 })
      // Khusus tangkapan elemen yang lebih tinggi dari layar: kepala yang menempel dilepas supaya tidak ikut terpotret
      // di tengah gambar. Tidak mengubah situs.
      await page.addStyleTag({ content: '[data-testid="atas-lengket"]{position:static !important}' })
      await bukti.scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
      // deret yang meluber dari bagian Proof (walau terpotong pembungkus)
      const meluber = await page.evaluate(() => {
        const b = document.querySelector('[data-testid="bukti"]').getBoundingClientRect()
        return [...document.querySelectorAll('[data-testid="bukti"] *')].filter((e) => e.getBoundingClientRect().right > b.right + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.tagName + ':' + (e.textContent ?? '').slice(0, 30))
      })
      if (meluber.length) gagal.push(`${bahasa}-${tema}-${lebar}: isi Proof meluber: ${meluber.slice(0, 3).join(' | ')}`)
      const nama = `bukti-${bahasa}-${tema}-${lebar}.png`
      await bukti.screenshot({ path: join(folder, nama) })
      const ukur = await page.evaluate(() => ({
        lebarGulir: document.documentElement.scrollWidth,
        lebarLayar: window.innerWidth,
        tautan: document.querySelectorAll('[data-testid="bukti"] a').length,
        jumlahUpdate: document.querySelector('[data-testid="bukti-jumlah-update"]')?.textContent,
        updateTerakhir: document.querySelector('[data-testid="bukti-update-terakhir"]')?.textContent,
        tombol: document.querySelectorAll('[data-testid="bukti"] button').length,
      }))
      const catatan = { nama, ...ukur, ditolak: [...ditolak], galat }
      hasil.push(catatan)
      if (ukur.lebarGulir > ukur.lebarLayar) gagal.push(`${nama}: isi meluber (${ukur.lebarGulir} > ${ukur.lebarLayar})`)
      if (ukur.tautan < 14) gagal.push(`${nama}: tautan hanya ${ukur.tautan}`)
      if (ukur.tombol) gagal.push(`${nama}: ada tombol di bagian Proof`)
      if (ukur.jumlahUpdate === '—') gagal.push(`${nama}: angka hidup gagal dibaca`)
      if (galat.length) gagal.push(`${nama}: galat konsol ${galat.join(' | ')}`)
      if (ditolak.size) gagal.push(`${nama}: permintaan diblokir ke ${[...ditolak].join(', ')}`)
      console.log(nama, JSON.stringify(ukur))
      await ctx.close()
    }

await browser.close()
writeFileSync(join(folder, 'hasil.json'), JSON.stringify({ alamat: ALAMAT, hasil, gagal }, null, 2))
if (gagal.length) {
  console.error('GAGAL:\n' + gagal.join('\n'))
  process.exit(1)
}
console.log(`LULUS: ${hasil.length} tangkapan di ${folder}`)
