// TANGKAPAN PER HALAMAN (satu layar 1440×900 untuk tiap bagian utama) — HANYA LOKAL.
// Aturan keamanannya sama dengan tangkap-layar.mjs: Chromium tanpa layar milik Playwright (bukan Chrome pengguna),
// profil KOSONG baru setiap kali, dan setiap permintaan yang bukan ke 127.0.0.1 / localhost dibatalkan.
//
// Pemakaian (fork lokal dan `npm run dev` harus berjalan):
//   node scripts/tangkap-halaman.mjs clear --ke=sesudah-2
//   node scripts/tangkap-halaman.mjs alert --buat-siaga --ke=sesudah-2
// Hasil: web/tangkapan/<folder>/<keadaan>-<terang|gelap>-<nomor>-<halaman>.png   (desktop, satu layar per halaman)
//        web/tangkapan/<folder>/<keadaan>-<terang|gelap>-ponsel.png               (ponsel, seluruh halaman)
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ALAMAT = process.env.ALAMAT_WEB ?? 'http://localhost:5173/'
const BOLEH = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
if (!BOLEH.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)

const keadaan = process.argv[2] ?? 'clear'
const buatSiaga = process.argv.includes('--buat-siaga')
const ke = process.argv.find((a) => a.startsWith('--ke='))?.slice(5) ?? 'sesudah-2'
if (!/^[a-z0-9-]+$/.test(ke)) throw new Error(`Nama folder tidak dikenali: ${ke}`)
const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', ke)
mkdirSync(folder, { recursive: true })

// [nama berkas, id bagian]. Halaman 1 = paling atas (tanpa menggulir).
const HALAMAN = [
  ['1-pembuka', null],
  ['2-saham', 'saham'],
  ['3-riwayat', 'riwayat'],
  ['4-posisi', 'posisi'],
  ['5-tentang', 'tentang'],
]
// --halaman=1 → hanya halaman bernomor itu (misalnya hanya pembuka)
const hanya = process.argv.find((a) => a.startsWith('--halaman='))?.slice(10)
if (hanya) HALAMAN.splice(0, HALAMAN.length, ...HALAMAN.filter(([nama]) => nama.startsWith(`${hanya}-`)))
const LAYAR = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  ponsel: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}

const browser = await chromium.launch({ headless: true })
const ditolak = new Set()
const galat = []

async function halamanBaru(tema, layar) {
  const ctx = await browser.newContext({ ...LAYAR[layar], colorScheme: tema === 'gelap' ? 'dark' : 'light', reducedMotion: 'reduce' })
  await ctx.route('**/*', (route) => {
    const url = route.request().url()
    if (BOLEH.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
    ditolak.add(new URL(url).origin)
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && galat.push(m.text()))
  page.on('pageerror', (e) => galat.push(String(e)))
  await page.goto(ALAMAT, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('nama-status').waitFor({ timeout: 60_000 })
  await page.locator('[data-testid="riwayat-skor"][data-keadaan="siap"]').waitFor({ timeout: 60_000 })
  await page.waitForTimeout(800)
  return { ctx, page }
}

if (buatSiaga) {
  const { ctx, page } = await halamanBaru('terang', 'desktop')
  await page.locator('#simulasi > summary').click()
  await page.getByTestId('simulasi-siaga').click()
  await page.getByTestId('log-simulasi').getByText(/alert switch is ON|did not turn on|Failed/).waitFor({ timeout: 300_000 })
  console.log('Panel simulasi:', (await page.getByTestId('log-simulasi').innerText()).split('\n').slice(-1)[0])
  await ctx.close()
}

// --arahkan=NVDAc → satu tangkapan halaman pembuka (terang, desktop) dengan kursor di atas stasiun itu
// (kaca pembesar aktif dan kartu berganti ke rincian sahamnya), lalu selesai.
const arahkan = process.argv.find((a) => a.startsWith('--arahkan='))?.slice(10)
if (arahkan) {
  if (!/^[A-Za-z]+$/.test(arahkan)) throw new Error(`Nama stasiun tidak dikenali: ${arahkan}`)
  const { ctx, page } = await halamanBaru('terang', 'desktop')
  await page.getByTestId(`stasiun-${arahkan}`).hover()
  await page.waitForTimeout(900)
  const berkas = join(folder, `${keadaan}-terang-1-pembuka-kaca-${arahkan}.png`)
  await page.screenshot({ path: berkas })
  console.log(berkas, '| kartu:', await page.getByTestId('kartu-catatan').getAttribute('data-halaman'))
  await ctx.close()
  await browser.close()
  process.exit(0)
}

// --menu-bahasa → satu tangkapan halaman pembuka (terang, desktop) dengan menu bahasa terbuka, lalu selesai.
if (process.argv.includes('--menu-bahasa')) {
  const { ctx, page } = await halamanBaru('terang', 'desktop')
  await page.getByTestId('tombol-bahasa').click()
  await page.getByTestId('daftar-bahasa').waitFor()
  const berkas = join(folder, `${keadaan}-terang-menu-bahasa.png`)
  await page.screenshot({ path: berkas })
  console.log(berkas, '| pilihan:', (await page.getByTestId('daftar-bahasa').innerText()).replace(/\n/g, ' / '))
  await ctx.close()
  await browser.close()
  process.exit(0)
}

// --tengah=kartu-tentang-alamat → tangkapan (terang dan gelap, desktop dan ponsel) dengan elemen ber-data-testid itu
// di tengah layar, dan MENGUKUR di mana batas bawah blok jingga jatuh dibanding kartu itu.
const tengah = process.argv.find((a) => a.startsWith('--tengah='))?.slice(9)
if (tengah) {
  if (!/^[a-z-]+$/.test(tengah)) throw new Error(`Nama elemen tidak dikenali: ${tengah}`)
  for (const tema of ['terang', 'gelap']) {
    for (const layar of ['desktop', 'ponsel']) {
      const { ctx, page } = await halamanBaru(tema, layar)
      await page.getByTestId(tengah).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(500)
      const ukur = await page.evaluate((id) => {
        const kartu = document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect()
        const pita = document.querySelector('[data-testid="pita-belah"]').getBoundingClientRect()
        return {
          atasKartu: Math.round(kartu.top),
          bawahKartu: Math.round(kartu.bottom),
          tengahKartu: Math.round((kartu.top + kartu.bottom) / 2),
          batasJingga: Math.round(pita.top + pita.height / 2), // latar pita: jingga sampai 50% tingginya
        }
      }, tengah)
      const berkas = join(folder, `${keadaan}-${tema}-batas-${tengah}-${layar}.png`)
      await page.screenshot({ path: berkas })
      console.log(berkas, JSON.stringify(ukur), Math.abs(ukur.batasJingga - ukur.tengahKartu) <= 1 ? '→ batas jingga TEPAT di tengah kartu' : '→ batas TIDAK di tengah kartu')
      await ctx.close()
    }
  }
  await browser.close()
  process.exit(0)
}

// --gulir=saham → satu tangkapan (terang, desktop) setelah digulir ke bagian itu, dan MENGUKUR apakah bagian yang
// menempel benar-benar masih di tepi atas layar (bukti kepala halaman tetap menempel).
const gulir = process.argv.find((a) => a.startsWith('--gulir='))?.slice(8)
if (gulir) {
  if (!/^[a-z-]+$/.test(gulir)) throw new Error(`Nama bagian tidak dikenali: ${gulir}`)
  for (const layar of ['desktop', 'ponsel']) {
    const { ctx, page } = await halamanBaru('terang', layar)
    await page.evaluate((id) => document.getElementById(id).scrollIntoView(), gulir)
    await page.waitForTimeout(500)
    const ukur = await page.evaluate((id) => {
      const k = document.querySelector('[data-testid="atas-lengket"]').getBoundingClientRect()
      return {
        gulirY: Math.round(window.scrollY),
        atasKepala: Math.round(k.top),
        tinggiMenempel: Math.round(k.height),
        atasBagian: Math.round(document.getElementById(id).getBoundingClientRect().top),
        spanduk: !!document.querySelector('[data-testid="atas-lengket"] [data-testid="spanduk-simulasi"]'),
      }
    }, gulir)
    const berkas = join(folder, `${keadaan}-terang-gulir-${gulir}-${layar}.png`)
    await page.screenshot({ path: berkas })
    console.log(berkas, JSON.stringify(ukur), ukur.atasKepala === 0 && ukur.gulirY > 300 ? '→ MENEMPEL' : '→ TIDAK MENEMPEL')
    await ctx.close()
  }
  await browser.close()
  process.exit(0)
}

for (const tema of ['terang', 'gelap']) {
  {
    const { ctx, page } = await halamanBaru(tema, 'desktop')
    for (const [nama, id] of HALAMAN) {
      await page.evaluate((id) => (id ? document.getElementById(id).scrollIntoView() : window.scrollTo(0, 0)), id)
      await page.waitForTimeout(400)
      const berkas = join(folder, `${keadaan}-${tema}-${nama}.png`)
      await page.screenshot({ path: berkas })
      // Tinggi bagian dibanding tinggi layar: supaya ketahuan kalau sebuah halaman jauh lebih panjang dari satu layar.
      const tinggi = await page.evaluate((id) => (id ? Math.round(document.getElementById(id).getBoundingClientRect().height) : 0), id)
      console.log(`${berkas}${id ? `  tinggi bagian ${tinggi}px` : ''}`)
    }
    await ctx.close()
  }
  {
    const { ctx, page } = await halamanBaru(tema, 'ponsel')
    const berkas = join(folder, `${keadaan}-${tema}-ponsel.png`)
    await page.screenshot({ path: berkas, fullPage: true })
    const lebar = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
    console.log(`${berkas}  lebar isi ${lebar[0]} / layar ${lebar[1]}${lebar[0] > lebar[1] ? '  <-- MELUBER' : ''}`)
    await ctx.close()
  }
}

await browser.close()
console.log('Permintaan ke luar komputer ini yang DIBATALKAN:', ditolak.size ? [...ditolak].join(', ') : 'tidak ada')
console.log('Galat di konsol peramban:', galat.length ? '\n  ' + [...new Set(galat)].join('\n  ') : 'tidak ada')
