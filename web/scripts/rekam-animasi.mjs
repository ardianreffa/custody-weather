// SESI 9H — EKSPOR ANIMASI ANALOGI (video/animasi/analogi.html) dengan Chromium Playwright tanpa layar dan profil kosong.
//   node scripts/rekam-animasi.mjs            → tangkapan layar + video
//   node scripts/rekam-animasi.mjs tangkap    → hanya tangkapan layar (awal, tengah, akhir tiap adegan)
//   node scripts/rekam-animasi.mjs video      → hanya video
// Hasil di video/animasi/hasil/:
//   analogi-mentah.webm  rekaman asli Playwright (recordVideo, 1920×1080, VP8, ±25 fps; ada jeda diam di awal)
//   analogi.webm, analogi.mp4  rekaman yang sama, dipotong tepat 24 detik. Hanya dibuat kalau ffmpeg SUDAH ada
//                        di komputer ini (skrip tidak memasang apa pun). mp4 = H.264, cocok untuk penyunting video.
//   A1-1-awal.png … A3-3-akhir.png, hasil.json (cek otomatis)
// Semua permintaan ke luar komputer ini DITOLAK dan dicatat. Keluar dengan kode 1 kalau ada cek yang gagal.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const akar = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const halaman = join(akar, 'video', 'animasi', 'analogi.html')
const folder = join(akar, 'video', 'animasi', 'hasil')
mkdirSync(folder, { recursive: true })
const ALAMAT = pathToFileURL(halaman).href
const UKURAN = { width: 1920, height: 1080 }
const DURASI = 24

const mode = process.argv[2] ?? 'semua'
const hasil = { cek: [], luar: [], galatKonsol: [], tangkapan: [], video: null }
const gagal = []
const cek = (nama, ok, rinci = '') => {
  hasil.cek.push({ nama, ok, rinci: String(rinci) })
  if (!ok) gagal.push(`${nama} ${rinci}`)
  console.log(ok ? 'OK   ' : 'GAGAL', nama, rinci)
}

const TEKS = {
  A1: 'Tokenized stock ≈ a receipt · shares held by a custodian',
  A2: '≥3% below reference price = warning · counter closed (paused) = warning',
  A3: 'Siren: score ≥50 & ≥5 stocks · 4 updates in a row · Exit: always open',
}
// awal, tengah, akhir tiap adegan (detik)
const SAAT = {
  A1: [0.7, 3.6, 6.95],
  A2: [8.1, 11.2, 14.95],
  A3: [16.2, 19.6, 23.95],
}

const browser = await chromium.launch({ headless: true })

async function bukaKonteks(lain = {}) {
  const ctx = await browser.newContext({ viewport: UKURAN, deviceScaleFactor: 1, colorScheme: 'light', ...lain })
  await ctx.route('**/*', (route) => {
    const url = route.request().url()
    if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
    hasil.luar.push(url)
    return route.abort()
  })
  return ctx
}
const awasi = (page) => {
  page.on('console', (m) => m.type() === 'error' && hasil.galatKonsol.push(m.text()))
  page.on('pageerror', (e) => hasil.galatKonsol.push(String(e)))
}

if (mode === 'semua' || mode === 'tangkap') {
  const ctx = await bukaKonteks()
  const page = await ctx.newPage()
  awasi(page)
  await page.goto(ALAMAT + '?rekam=1')
  await page.waitForSelector('html[data-siap="1"]')
  const huruf = await page.evaluate(() => ['600 64px "Red Hat Display Variable"', '600 34px "Red Hat Text Variable"', '400 32px "Red Hat Mono Variable"'].map((f) => document.fonts.check(f)))
  cek('huruf situs termuat (Display, Text, Mono)', huruf.every(Boolean), huruf.join(','))
  for (const [nama, saat] of Object.entries(SAAT)) {
    const label = ['awal', 'tengah', 'akhir']
    for (let i = 0; i < 3; i++) {
      await page.evaluate((t) => window.animasi.bekukan(t), saat[i])
      const berkas = `${nama}-${i + 1}-${label[i]}.png`
      await page.screenshot({ path: join(folder, berkas) })
      hasil.tangkapan.push({ berkas, detik: saat[i] })
    }
    const teks = await page.evaluate((n) => document.getElementById('teks-' + n).textContent.replace(/\s+/g, ' ').trim(), nama)
    cek(`teks layar ${nama} persis`, teks === TEKS[nama], teks)
    const label2 = await page.evaluate(() => {
      const el = document.getElementById('label-analogi')
      return el.textContent + '|' + getComputedStyle(el).opacity
    })
    cek(`label "Analogy (simplified)" terlihat di ${nama}`, label2 === 'Analogy (simplified)|1', label2)
  }
  // tombol tersembunyi selama diputar, muncul lagi sesudah selesai (tanpa ?rekam=1)
  await page.goto(ALAMAT + '?adegan=A1')
  await page.waitForSelector('html[data-siap="1"]')
  cek('tombol Play terlihat sebelum diputar', await page.locator('#tombol-putar').isVisible())
  await page.click('#tombol-putar')
  cek('tombol tersembunyi selama diputar', !(await page.locator('#kendali').isVisible()))
  await page.waitForSelector('html[data-selesai="1"]', { timeout: 15_000 })
  cek('setelah A1 saja (7 dtk) tombol berubah menjadi Replay', (await page.locator('#tombol-putar').textContent()) === 'Replay')
  await ctx.close()
}

if (mode === 'semua' || mode === 'video') {
  const sementara = mkdtempSync(join(tmpdir(), 'rekam-animasi-'))
  const ctx = await bukaKonteks({ recordVideo: { dir: sementara, size: UKURAN } })
  const tBuka = Date.now()
  const page = await ctx.newPage()
  awasi(page)
  await page.goto(ALAMAT + '?rekam=1')
  await page.waitForSelector('html[data-siap="1"]')
  await page.waitForTimeout(800) // gambar awal sudah tampil; beri jeda agar rekaman stabil
  const jeda = (Date.now() - tBuka) / 1000
  await page.evaluate(() => window.animasi.putar('semua'))
  await page.waitForSelector('html[data-selesai="1"]', { timeout: 40_000 })
  await page.waitForTimeout(600)
  await ctx.close()
  const mentah = join(folder, 'analogi-mentah.webm')
  await page.video().saveAs(mentah)
  hasil.video = { mentah: 'analogi-mentah.webm', jedaAwalDetik: +jeda.toFixed(2) }
  console.log(`video mentah disimpan; animasi mulai ±${jeda.toFixed(2)} dtk setelah rekaman dimulai`)

  // ffmpeg hanya dipakai kalau SUDAH terpasang; skrip ini tidak memasang apa pun.
  const ffmpeg = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find((p) => existsSync(p))
  if (!ffmpeg) {
    console.log('ffmpeg tidak ditemukan: hanya analogi-mentah.webm yang dibuat (lihat video/cara-rekam-animasi.md).')
  } else {
    const potong = ['-y', '-loglevel', 'error', '-ss', jeda.toFixed(2), '-i', mentah, '-t', String(DURASI), '-an']
    execFileSync(ffmpeg, [...potong, '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', join(folder, 'analogi.mp4')])
    execFileSync(ffmpeg, [...potong, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '24', '-row-mt', '1', '-r', '30', join(folder, 'analogi.webm')])
    hasil.video.dipotong = ['analogi.mp4', 'analogi.webm']
    hasil.video.ffmpeg = ffmpeg
    const ffprobe = ffmpeg.replace(/ffmpeg$/, 'ffprobe')
    if (existsSync(ffprobe)) {
      for (const b of ['analogi-mentah.webm', 'analogi.mp4', 'analogi.webm']) {
        const info = execFileSync(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,avg_frame_rate:format=duration', '-of', 'json', join(folder, b)]).toString()
        const j = JSON.parse(info)
        hasil.video[b] = { codec: j.streams[0].codec_name, lebar: j.streams[0].width, tinggi: j.streams[0].height, fps: j.streams[0].avg_frame_rate, durasi: +(+j.format.duration).toFixed(2) }
        console.log(b, JSON.stringify(hasil.video[b]))
      }
      cek('mp4 berukuran 1920×1080', hasil.video['analogi.mp4'].lebar === 1920 && hasil.video['analogi.mp4'].tinggi === 1080)
      cek('mp4 berdurasi 24 dtk', Math.abs(hasil.video['analogi.mp4'].durasi - DURASI) < 0.2, hasil.video['analogi.mp4'].durasi)
    }
  }
}

await browser.close()
cek('tidak ada permintaan ke luar komputer', hasil.luar.length === 0, hasil.luar.join(' '))
cek('tidak ada galat di konsol', hasil.galatKonsol.length === 0, hasil.galatKonsol.join(' | '))
writeFileSync(join(folder, 'hasil.json'), JSON.stringify(hasil, null, 2) + '\n')
if (gagal.length) {
  console.error('\nGAGAL:\n' + gagal.join('\n'))
  process.exit(1)
}
console.log('\nSemua cek lulus.')
