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

async function halamanBaru(tema, layar, rute = '', bahasa = null) {
  const ctx = await browser.newContext({ ...LAYAR[layar], colorScheme: tema === 'gelap' ? 'dark' : 'light', reducedMotion: 'reduce' })
  // Pilihan bahasa disimpan situs di penyimpanan peramban (kunci 'cuaca-bahasa'); profil ini kosong, jadi ditulis dulu.
  if (bahasa) await ctx.addInitScript((b) => localStorage.setItem('cuaca-bahasa', b), bahasa)
  await ctx.route('**/*', (route) => {
    const url = route.request().url()
    if (BOLEH.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
    ditolak.add(new URL(url).origin)
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && galat.push(m.text()))
  page.on('pageerror', (e) => galat.push(String(e)))
  await page.goto(ALAMAT + rute, { waitUntil: 'domcontentloaded' })
  if (rute.startsWith('#/docs')) await page.locator('.isi-dokumen').waitFor({ timeout: 60_000 })
  else {
    await page.getByTestId('nama-status').waitFor({ timeout: 60_000 })
    await page.locator('[data-testid="riwayat-skor"][data-keadaan="siap"]').waitFor({ timeout: 60_000 })
  }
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

// --bawah → tangkapan BAGIAN PALING BAWAH halaman utama (terang dan gelap, desktop dan ponsel): akhir blok jingga,
// penutup, dan kaki halaman. Sekaligus MENGUKUR susunannya (dalam px layar).
// --bawah=dokumen → sama, untuk halaman dokumen #/docs/known-weaknesses (terang, desktop dan ponsel).
// Bahasa: EN dan ID (pilihan bahasa ditulis ke penyimpanan peramban profil kosong itu sebelum halaman dimuat).
// Yang HARUS benar (kalau tidak, skrip berakhir dengan kode 1):
//   - kalimat penutup 2 baris di desktop 1440 (EN dan ID);
//   - garis kaki halaman membentang dari x = 0 sampai lebar jendela;
//   - tidak ada isi meluber (tidak ada gulir ke samping);
//   - halaman utama: alamat 2 kolom di desktop dan 1 kolom di ponsel, rata kanan di desktop, sesudah kalimat.
const bawah = process.argv.find((a) => a === '--bawah' || a.startsWith('--bawah='))
if (bawah) {
  const dokumen = bawah === '--bawah=dokumen'
  const gagal = []
  for (const bahasa of ['en', 'id']) {
    for (const tema of dokumen ? ['terang'] : ['terang', 'gelap']) {
      for (const layar of ['desktop', 'ponsel']) {
        const { ctx, page } = await halamanBaru(tema, layar, dokumen ? '#/docs/known-weaknesses' : '', bahasa)
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        await page.waitForTimeout(500)
        const ukur = await page.evaluate(() => {
          const el = (id) => document.querySelector(`[data-testid="${id}"]`)
          const kotak = (id) => (el(id) ? el(id).getBoundingClientRect() : null)
          const bulat = (n) => Math.round(n * 10) / 10
          const kalimat = el('bukan-nasihat')
          const garis = kotak('garis-kaki')
          const isi = kotak('penutup')
          const gayaIsi = getComputedStyle(el('penutup'))
          const kiriIsi = isi.left + parseFloat(gayaIsi.paddingLeft)
          const kananIsi = isi.right - parseFloat(gayaIsi.paddingRight)
          const butir = [...document.querySelectorAll('[data-testid="daftar-alamat"] li')]
          const kolom = [...new Set(butir.map((li) => Math.round(li.getBoundingClientRect().left)))].sort((a, b) => a - b)
          const perKolom = kolom.map((x) => butir.filter((li) => Math.round(li.getBoundingClientRect().left) === x).map((li) => li.firstElementChild.textContent))
          const kartu = [...document.querySelectorAll('[data-testid="blok-jingga"] .kartu-tentang')].pop()
          // elemen di kaki halaman yang melewati tepi kanan jendela (seharusnya tidak ada)
          const lewat = [...document.querySelectorAll('[data-testid="kaki"] *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).length
          return {
            bahasaHalaman: document.documentElement.lang,
            ukuranHuruf: getComputedStyle(kalimat).fontSize,
            barisKalimat: Math.round(kalimat.getBoundingClientRect().height / parseFloat(getComputedStyle(kalimat).lineHeight)),
            lebarKalimatPersen: Math.round((kalimat.getBoundingClientRect().width / (kananIsi - kiriIsi)) * 100),
            kiriKalimat: bulat(kalimat.getBoundingClientRect().left - kiriIsi),
            jumlahKalimat: document.querySelectorAll('[data-testid="bukan-nasihat"]').length,
            kolomAlamat: kolom.length,
            isiKolom: perKolom,
            kananAlamatKeTepiIsi: kotak('alamat-kontrak') ? bulat(kananIsi - kotak('alamat-kontrak').right) : null,
            jarakKalimatKeAlamat: kotak('alamat-kontrak') ? Math.round(kotak('alamat-kontrak').top - kalimat.getBoundingClientRect().bottom) : null,
            alamatSesudahKalimat: kotak('alamat-kontrak') ? kotak('alamat-kontrak').top >= kalimat.getBoundingClientRect().bottom : null,
            garisKiri: bulat(garis.left),
            garisKanan: bulat(garis.right),
            tebalGaris: getComputedStyle(el('garis-kaki')).borderTopWidth,
            kiriIsiDiBawahGaris: bulat(el('isi-kaki-bawah').getBoundingClientRect().left + parseFloat(getComputedStyle(el('isi-kaki-bawah')).paddingLeft) - kiriIsi),
            lebarJendela: window.innerWidth,
            lebarIsi: document.documentElement.scrollWidth,
            elemenMelewatiTepi: lewat,
            sisaJinggaDiBawahKartu: kartu ? Math.round(kotak('blok-jingga').bottom - kartu.getBoundingClientRect().bottom) : null,
          }
        })
        const nama = `${keadaan}-${bahasa}-${tema}-bawah-${dokumen ? 'dokumen' : 'utama'}-${layar}`
        const salah = []
        if (ukur.bahasaHalaman !== bahasa) salah.push(`bahasa halaman ${ukur.bahasaHalaman}`)
        if (ukur.jumlahKalimat !== 1) salah.push(`kalimat muncul ${ukur.jumlahKalimat} kali`)
        if (layar === 'desktop' && ukur.barisKalimat !== 2) salah.push(`kalimat ${ukur.barisKalimat} baris (harus 2)`)
        if (ukur.garisKiri !== 0 || ukur.garisKanan !== ukur.lebarJendela) salah.push(`garis kaki ${ukur.garisKiri}..${ukur.garisKanan} (harus 0..${ukur.lebarJendela})`)
        if (ukur.lebarIsi > ukur.lebarJendela || ukur.elemenMelewatiTepi > 0) salah.push('isi MELUBER')
        if (!dokumen) {
          if (ukur.kolomAlamat !== (layar === 'desktop' ? 2 : 1)) salah.push(`alamat ${ukur.kolomAlamat} kolom`)
          if (!ukur.alamatSesudahKalimat) salah.push('alamat tidak di bawah kalimat')
          if (layar === 'desktop' && Math.abs(ukur.kananAlamatKeTepiIsi) > 1) salah.push('alamat tidak rata kanan')
        } else if (ukur.kolomAlamat !== 0) salah.push('halaman dokumen memuat daftar alamat')
        if (salah.length) gagal.push(`${nama}: ${salah.join('; ')}`)
        await page.screenshot({ path: join(folder, `${nama}.png`) })
        console.log(`${nama}.png ${salah.length ? 'GAGAL' : 'LULUS'} ${JSON.stringify(ukur)}`)
        await ctx.close()
      }
    }
  }
  await browser.close()
  console.log('Galat di konsol peramban:', galat.length ? '\n  ' + [...new Set(galat)].join('\n  ') : 'tidak ada')
  console.log(gagal.length ? `PENGUKURAN GAGAL:\n  ${gagal.join('\n  ')}` : 'Semua pengukuran LULUS.')
  process.exit(gagal.length ? 1 : 0)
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
