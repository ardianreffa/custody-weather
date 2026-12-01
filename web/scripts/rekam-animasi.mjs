// SESI 9H / 9H2 — EKSPOR ANIMASI ANALOGI (video/animasi/analogi.html) dengan Chromium Playwright tanpa layar dan profil kosong.
//   node scripts/rekam-animasi.mjs            → tangkapan layar + video
//   node scripts/rekam-animasi.mjs tangkap    → hanya tangkapan layar (awal, tengah, akhir tiap adegan + saat-saat kunci)
//   node scripts/rekam-animasi.mjs video      → hanya video
// Cara merekam (sejak 9H2): BINGKAI DEMI BINGKAI. Untuk tiap bingkai ke-n, animasi dibekukan di detik n/30 lalu dipotret,
// dan potretnya dialirkan ke ffmpeg. Jadi waktunya tepat (tidak tergantung kecepatan komputer) dan suara pasti pas.
// Hasil di video/animasi/hasil/:
//   analogi.mp4        H.264, 1920×1080, 30 fps, 27,0 dtk, tanpa suara
//   analogi-suara.mp4  video yang sama + narasi video/suara/a1.mp3, a2.mp3, a3.mp3 di detik 0,00 / 7,60 / 17,00 (AAC)
//   analogi.webm       VP9, sama dengan analogi.mp4 (format web)
//   A1-1-awal.png … A3-3-akhir.png, kunci-*.png, hasil.json (cek otomatis)
// ffmpeg hanya dipakai kalau SUDAH ada di komputer ini (skrip tidak memasang apa pun).
// Semua permintaan ke luar komputer ini DITOLAK dan dicatat. Keluar dengan kode 1 kalau ada cek yang gagal.
import { chromium } from 'playwright'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const akar = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const halaman = join(akar, 'video', 'animasi', 'analogi.html')
const folder = join(akar, 'video', 'animasi', 'hasil')
const folderSuara = join(akar, 'video', 'suara')
mkdirSync(folder, { recursive: true })
const ALAMAT = pathToFileURL(halaman).href
const UKURAN = { width: 1920, height: 1080 }
const DURASI = 27
const FPS = 30
// narasi: berkas dan detik mulainya di video
const NARASI = [
  ['a1.mp3', 0],
  ['a2.mp3', 7.6],
  ['a3.mp3', 17],
]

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
  A1: [0.9, 6.5, 7.55],
  A2: [9.0, 13.4, 16.95],
  A3: [19.0, 21.2, 26.95],
}
// saat-saat kunci untuk memeriksa kecocokan gambar dan suara
const KUNCI = [
  ['kunci-1-brankas-tutup', 6.4, '"You can\'t see inside the vault"'],
  ['kunci-2-papan-harga', 8.9, '"But you can watch the market"'],
  ['kunci-3-turun-3persen', 12.6, '"...three percent below the reference price"'],
  ['kunci-4-loket-tutup', 15.1, '"or the counter closes"'],
  ['kunci-5-awan', 16.6, '"clouds gather"'],
  ['kunci-6-lampu-4', 20.4, '"...four checks in a row"'],
  ['kunci-7-sirene', 21.0, '"a siren sounds"'],
  ['kunci-8-pintu-tanya', 22.8, '"and the door asks before you step in"'],
  ['kunci-9-pintu-keluar', 25.2, '"The exit is always open"'],
]

const ffmpeg = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find((p) => existsSync(p))
const ffprobe = ffmpeg?.replace(/ffmpeg$/, 'ffprobe')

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
async function bukaHalaman(ctx) {
  const page = await ctx.newPage()
  awasi(page)
  await page.goto(ALAMAT + '?rekam=1')
  await page.waitForSelector('html[data-siap="1"]')
  return page
}

if (mode === 'semua' || mode === 'tangkap') {
  const ctx = await bukaKonteks()
  const page = await bukaHalaman(ctx)
  const huruf = await page.evaluate(() => ['600 64px "Red Hat Display Variable"', '600 34px "Red Hat Text Variable"', '400 32px "Red Hat Mono Variable"'].map((f) => document.fonts.check(f)))
  cek('huruf situs termuat (Display, Text, Mono)', huruf.every(Boolean), huruf.join(','))
  const durasiHalaman = await page.evaluate(() => window.animasi.DURASI)
  cek('durasi animasi di halaman 27 dtk', durasiHalaman === DURASI, durasiHalaman)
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
  for (const [nama, t, kalimat] of KUNCI) {
    await page.evaluate((x) => window.animasi.bekukan(x), t)
    await page.screenshot({ path: join(folder, nama + '.png') })
    hasil.tangkapan.push({ berkas: nama + '.png', detik: t, kalimat })
  }
  // keadaan penting pada detik tertentu (dibaca langsung dari gambar)
  const keadaan = async (t) => {
    await page.evaluate((x) => window.animasi.bekukan(x), t)
    return page.evaluate(() => ({
      sirene: document.getElementById('sirene-status').textContent,
      lampu: document.getElementById('hitungan').textContent,
      rana: +document.getElementById('rana-tirai').getAttribute('height'),
      tanya: +getComputedStyle(document.getElementById('pintu-masuk')).opacity,
      sorot: +getComputedStyle(document.getElementById('sorot-keluar')).opacity,
    }))
  }
  const k20 = await keadaan(20.65), k21 = await keadaan(20.75)
  cek('sirene masih off di 20,65 dan ON di 20,75 ("a siren sounds" mulai 20,66)', k20.sirene === 'off' && k21.sirene === 'ON', `${k20.sirene}→${k21.sirene}`)
  cek('4 lampu menyala sebelum sirene', k21.lampu === '4 of 4 updates', k21.lampu)
  const k13 = await keadaan(13.8), k15 = await keadaan(15.1)
  cek('rana loket mulai turun sesudah 13,8 dan tertutup di 15,1', k13.rana === 0 && k15.rana > 250, `${k13.rana}→${k15.rana}`)
  const k219 = await keadaan(21.9), k226 = await keadaan(22.6)
  cek('papan "I understand the risk?" muncul sesudah 21,9', k219.tanya === 0 && k226.tanya === 1, `${k219.tanya}→${k226.tanya}`)
  const k243 = await keadaan(24.35), k248 = await keadaan(24.8)
  cek('pintu keluar ditonjolkan mulai 24,4', k243.sorot === 0 && k248.sorot === 1, `${k243.sorot}→${k248.sorot}`)
  // tombol tersembunyi selama diputar, muncul lagi sesudah selesai (tanpa ?rekam=1)
  await page.goto(ALAMAT + '?adegan=A1')
  await page.waitForSelector('html[data-siap="1"]')
  cek('tombol Play terlihat sebelum diputar', await page.locator('#tombol-putar').isVisible())
  await page.click('#tombol-putar')
  cek('tombol tersembunyi selama diputar', !(await page.locator('#kendali').isVisible()))
  await page.waitForSelector('html[data-selesai="1"]', { timeout: 15_000 })
  cek('setelah A1 saja (7,6 dtk) tombol berubah menjadi Replay', (await page.locator('#tombol-putar').textContent()) === 'Replay')
  await ctx.close()
}

function info(berkas) {
  const j = JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,avg_frame_rate,sample_rate,channels:format=duration', '-of', 'json', join(folder, berkas)]).toString())
  const v = j.streams.find((s) => s.codec_type === 'video')
  const a = j.streams.find((s) => s.codec_type === 'audio')
  return { video: v && `${v.codec_name} ${v.width}×${v.height} ${v.avg_frame_rate}`, audio: a ? `${a.codec_name} ${a.sample_rate} Hz ${a.channels} kanal` : null, lebar: v?.width, tinggi: v?.height, fps: v?.avg_frame_rate, durasi: +(+j.format.duration).toFixed(2) }
}
// puncak suara (dB) dan awal tiap bagian bersuara (silencedetect)
function ukurSuara(berkas) {
  // ffmpeg menulis hasil ukurannya ke stderr
  return spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-i', join(folder, berkas), '-af', 'volumedetect,silencedetect=noise=-35dB:d=0.3', '-vn', '-f', 'null', '-']).stderr.toString()
}

if (mode === 'semua' || mode === 'video') {
  if (!ffmpeg) {
    cek('ffmpeg ada di komputer ini (dibutuhkan untuk video)', false, 'lihat video/cara-rekam-animasi.md')
  } else {
    const ctx = await bukaKonteks()
    const page = await bukaHalaman(ctx)
    const mp4 = join(folder, 'analogi.mp4')
    const enkoder = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] })
    const selesai = new Promise((ok, tolak) => enkoder.on('close', (kode) => (kode === 0 ? ok() : tolak(new Error('ffmpeg keluar dengan kode ' + kode)))))
    const jumlah = DURASI * FPS
    const mulai = Date.now()
    for (let n = 0; n < jumlah; n++) {
      await page.evaluate((t) => window.animasi.bekukan(t), n / FPS)
      const gambar = await page.screenshot({ type: 'png' })
      if (!enkoder.stdin.write(gambar)) await new Promise((r) => enkoder.stdin.once('drain', r))
      if (n % 90 === 0) console.log(`bingkai ${n}/${jumlah} (detik ${(n / FPS).toFixed(1)})`)
    }
    enkoder.stdin.end()
    await selesai
    await ctx.close()
    console.log(`video tanpa suara selesai dalam ${((Date.now() - mulai) / 1000).toFixed(0)} dtk`)
    hasil.video = { cara: `bingkai demi bingkai, ${jumlah} bingkai`, ffmpeg }

    // video + narasi. Tidak ada kalimat yang bertumpuk (a1 selesai 7,47; a2 selesai 16,93), jadi dijumlah tanpa
    // pengecilan (normalize=0) dan puncaknya tetap sama dengan berkas asli (±−2,6 dB, tidak pecah).
    const masukan = NARASI.flatMap(([b]) => ['-i', join(folderSuara, b)])
    const tunda = NARASI.map(([, d], i) => `[${i + 1}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay=${Math.round(d * 1000)}:all=1[s${i}]`).join(';')
    const campur = `${tunda};${NARASI.map((_, i) => `[s${i}]`).join('')}amix=inputs=${NARASI.length}:normalize=0:dropout_transition=0,apad[suara]`
    execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', mp4, ...masukan, '-filter_complex', campur, '-map', '0:v', '-map', '[suara]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(DURASI), '-movflags', '+faststart', join(folder, 'analogi-suara.mp4')])
    execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', mp4, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '24', '-row-mt', '1', join(folder, 'analogi.webm')])

    for (const b of ['analogi.mp4', 'analogi-suara.mp4', 'analogi.webm']) {
      hasil.video[b] = info(b)
      console.log(b, JSON.stringify(hasil.video[b]))
    }
    for (const b of ['analogi.mp4', 'analogi-suara.mp4']) {
      cek(`${b} berukuran 1920×1080, 30 fps`, hasil.video[b].lebar === 1920 && hasil.video[b].tinggi === 1080 && hasil.video[b].fps === '30/1', hasil.video[b].video)
      cek(`${b} berdurasi 27 dtk`, Math.abs(hasil.video[b].durasi - DURASI) < 0.1, hasil.video[b].durasi)
    }
    cek('analogi.mp4 tanpa suara', hasil.video['analogi.mp4'].audio === null)
    cek('analogi-suara.mp4 bersuara AAC', /^aac/.test(hasil.video['analogi-suara.mp4'].audio ?? ''), hasil.video['analogi-suara.mp4'].audio)
    const ukur = ukurSuara('analogi-suara.mp4')
    const puncak = +(/max_volume: (-?[\d.]+) dB/.exec(ukur)?.[1] ?? NaN)
    const rata = +(/mean_volume: (-?[\d.]+) dB/.exec(ukur)?.[1] ?? NaN)
    hasil.video.suara = { puncakDb: puncak, rataDb: rata }
    cek('suara tidak pecah (puncak di bawah −1 dB)', puncak < -1, `puncak ${puncak} dB, rata-rata ${rata} dB`)
    // awal bagian bersuara sesudah jeda panjang harus dekat 7,6 (a2) dan 17,0 (a3)
    const awalBunyi = [...ukur.matchAll(/silence_end: ([\d.]+)/g)].map((x) => +x[1])
    hasil.video.suara.awalBunyiSesudahJeda = awalBunyi
    for (const [b, d] of NARASI.slice(1)) {
      const dekat = awalBunyi.find((x) => x > d - 0.3 && x < d + 0.4)
      cek(`narasi ${b} mulai di detik ${d}`, dekat !== undefined, `terukur ${dekat ?? '-'}`)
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
