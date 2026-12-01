// SESI 9H / 9H2 / 9H4 — EKSPOR ANIMASI ANALOGI (video/animasi/analogi.html) dengan Chromium Playwright tanpa layar dan profil kosong.
//   node scripts/rekam-animasi.mjs            → tangkapan layar + video
//   node scripts/rekam-animasi.mjs tangkap    → hanya tangkapan layar (awal, tengah, akhir tiap adegan + saat-saat kunci)
//   node scripts/rekam-animasi.mjs video      → hanya video
//   node scripts/rekam-animasi.mjs suara      → hanya menyusun ulang suara (narasi + efek) dari analogi.mp4 yang sudah ada
// Cara merekam (sejak 9H2): BINGKAI DEMI BINGKAI. Untuk tiap bingkai ke-n, animasi dibekukan di detik n/30 lalu dipotret,
// dan potretnya dialirkan ke ffmpeg. Jadi waktunya tepat (tidak tergantung kecepatan komputer) dan suara pasti pas.
// Hasil di video/animasi/hasil/:
//   analogi.mp4        H.264, 1920×1080, 30 fps, 27,0 dtk, tanpa suara
//   analogi-suara.mp4  video yang sama + narasi video/suara/a1.mp3, a2.mp3, a3.mp3 di detik 0,00 / 7,60 / 17,00 (AAC)
//   analogi-suara-sfx.mp4  sama dengan analogi-suara.mp4 + efek suara dari video/sfx/*.wav (tabel EFEK di bawah)
//   analogi.webm       VP9, sama dengan analogi.mp4 (format web)
//   A1-1-awal.png … A3-3-akhir.png, kunci-*.png, hasil.json (cek otomatis)
// ffmpeg hanya dipakai kalau SUDAH ada di komputer ini (skrip tidak memasang apa pun).
// Semua permintaan ke luar komputer ini DITOLAK dan dicatat. Keluar dengan kode 1 kalau ada cek yang gagal.
import { chromium } from 'playwright'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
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
// bagian narasi yang berbicara (detik video; dari silencedetect, lihat komentar jadwal di analogi.html)
const BICARA = [[0.0, 4.81], [5.47, 7.15], [7.6, 9.8], [10.2, 13.4], [13.75, 15.2], [15.6, 16.6], [17.14, 20.47], [20.66, 21.73], [21.89, 23.96], [24.43, 26.2]]

// ---------- EFEK SUARA (sesi 9H4) ----------
// Berkas di video/sfx/ (ElevenLabs, milik pemilik; tidak masuk git). Satu baris = satu bunyi.
//   saat  = detik VIDEO tempat "hentakan" harus terdengar (diambil dari kejadian di analogi.html)
//   titik = detik di DALAM berkas tempat hentakan itu (diukur per 50 ms); mulai di video = saat − titik
//   db    = penguat tetap supaya kekerasan antar-efek setara (brankas paling keras di berkas aslinya → dikecilkan)
//   nada  = naik setengah nada (semiton); hanya lampu, supaya tiap lampu terdengar sedikit lebih tinggi
//   masuk / keluar = lama fade-in / fade-out (detik) supaya tidak ada bunyi "klik"
//   potong = detik awal berkas yang dibuang (titik tetap dihitung dari awal berkas asli)
//   tanpaDucking = efek tidak ikut dikecilkan saat narasi (kertas); selisihNarasi = rentang dB di bawah narasi yang dicek
// Sesudah itu efek lain dikecilkan otomatis saat narasi berbunyi (DUCKING di bawah).
const DIPERINGATKAN_URUT = [0, 1, 2, 3, 4] // 5 kuitansi berubah merah: d = 10,6 + 0,48 × urutan, merah mulai d + 0,45
const LAMPU = [18.0, 18.7, 19.4, 20.1] // WAKTU_LAMPU di analogi.html
// Kertas (sesi 9H5): satu "wuss" kertas-satu.wav per kuitansi. Kuitansi ke-i (0–7) berangkat di 1,0 + 0,5 × i dan
// terbang 1,05 dtk dengan gerak halus(); laju layarnya paling cepat tepat di tengah (berangkat + 0,525, dihitung per
// 0,5 ms dari rumus kurva di analogi.html). Puncak wuss (0,649 di berkas) jatuh di detik itu.
// Bagian awal 0–0,20 (kresek pelan) dibuang; desis kecil ±0,25–0,35 tetap sebagai ancang-ancang.
// Nada dan volume sedikit berbeda tiap kuitansi supaya tidak terdengar seperti mesin.
const KERTAS_NADA = [0, 0.7, -0.6, 1, -0.9, 0.4, -0.3, 0.8] // semiton
// Kertas TIDAK ikut ducking (volumenya tetap, tidak naik-turun mengikuti narasi). Volumenya diatur supaya tiap wuss
// ±10–14 dB di bawah narasi di sekitarnya; narasi a1 makin pelan di akhir kalimat, jadi variasi ±2 dB dipilih yang
// sedikit menurun ke belakang.
const KERTAS_DB = [1, 2, 0.5, 1.5, 0, -1, -1.5, -2] // selisih dari KERTAS_DASAR_DB (±2 dB)
const KERTAS_DASAR_DB = 3
const EFEK = [
  ...KERTAS_NADA.map((n, i) => ({ berkas: 'kertas-satu.wav', saat: +(1.525 + 0.5 * i).toFixed(3), titik: 0.649, potong: 0.2, db: KERTAS_DASAR_DB + KERTAS_DB[i], nada: n, masuk: 0.05, keluar: 0.035, tanpaDucking: true, selisihNarasi: [10, 14], kejadian: `kuitansi ke-${i + 1} paling cepat (berangkat ${(1 + 0.5 * i).toFixed(1)})` })),
  { berkas: 'brankas.wav', saat: 6.3, titik: 0.79, db: -5, masuk: 0.02, keluar: 0.25, kejadian: 'pintu brankas tertutup rapat (BRANKAS_TUTUP 6,3)' },
  ...DIPERINGATKAN_URUT.map((u) => ({ berkas: 'turun.wav', saat: +(10.6 + 0.48 * u + 0.45).toFixed(2), titik: 0.29, db: 5, masuk: 0.01, keluar: 0.08, kejadian: `kuitansi ke-${u + 1} berubah merah` })),
  { berkas: 'rana.wav', saat: 15.0, titik: 1.25, db: -3, masuk: 0.05, keluar: 0.15, kejadian: 'rana loket tertutup (15,0)' },
  { berkas: 'awan.wav', saat: 15.35, titik: 0, db: -5, masuk: 0.3, keluar: 0.5, kejadian: 'awan pertama mulai berkumpul (15,35)' },
  ...LAMPU.map((w, i) => ({ berkas: 'lampu.wav', saat: w, titik: 0.17, db: 15, nada: [0, 2, 4, 5][i], masuk: 0.01, keluar: 0.06, kejadian: `lampu ${i + 1} mulai menyala` })),
  { berkas: 'sirene.wav', saat: 20.7, titik: 0, db: -5, masuk: 0.02, keluar: 0.45, kejadian: 'sirene ON (SIRENE_NYALA 20,7); habis 22,7' },
  { berkas: 'pintu.wav', saat: 25.2, titik: 1.55, db: 3, masuk: 0.05, keluar: 0.15, kejadian: 'daun pintu keluar terbuka (24,6–25,3)' },
]
// Ducking: efek dikecilkan saat narasi terdengar (sidechaincompress, narasi sebagai pemicu). Rasio kecil supaya efek
// tetap terdengar (sekitar 5–8 dB lebih pelan saat ada suara, tidak hilang).
const DUCKING = 'sidechaincompress=threshold=0.05:ratio=2.5:attack=15:release=350:knee=4'
const folderSfx = join(akar, 'video', 'sfx')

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

// RMS (dB) dan puncak (dB) sebuah berkas pada jendela waktu [a, b] detik; RMS puncak = jendela 50 ms terkeras
function ukurJendela(jalur, a, b) {
  const keluaran = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-i', jalur, '-af', `atrim=${a}:${b},astats=metadata=0:measure_perchannel=none:measure_overall=Peak_level+RMS_level+RMS_peak`, '-vn', '-f', 'null', '-']).stderr.toString()
  const ambil = (k) => +(new RegExp(k + ' dB: (-?[\\d.]+|-inf)').exec(keluaran)?.[1]?.replace('-inf', '-200') ?? NaN)
  return { rms: ambil('RMS level'), rmsPuncak: ambil('RMS peak'), puncak: ambil('Peak level') }
}
const durasiBerkas = (jalur) => +execFileSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', jalur]).toString()

const buatVideo = mode === 'semua' || mode === 'video'
if (buatVideo || mode === 'suara') {
  if (!ffmpeg) {
    cek('ffmpeg ada di komputer ini (dibutuhkan untuk video)', false, 'lihat video/cara-rekam-animasi.md')
  } else {
    const mp4 = join(folder, 'analogi.mp4')
    if (buatVideo) {
    const ctx = await bukaKonteks()
    const page = await bukaHalaman(ctx)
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
    execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', mp4, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '24', '-row-mt', '1', join(folder, 'analogi.webm')])
    } else {
      hasil.video = { cara: 'hanya suara disusun ulang dari analogi.mp4 yang sudah ada', ffmpeg }
    }

    // video + narasi. Tidak ada kalimat yang bertumpuk (a1 selesai 7,47; a2 selesai 16,93), jadi dijumlah tanpa
    // pengecilan (normalize=0) dan puncaknya tetap sama dengan berkas asli (±−2,6 dB, tidak pecah).
    const masukan = NARASI.flatMap(([b]) => ['-i', join(folderSuara, b)])
    const tunda = NARASI.map(([, d], i) => `[${i + 1}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay=${Math.round(d * 1000)}:all=1[s${i}]`).join(';')
    const narasi = `${tunda};${NARASI.map((_, i) => `[s${i}]`).join('')}amix=inputs=${NARASI.length}:normalize=0:dropout_transition=0,apad`
    execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', mp4, ...masukan, '-filter_complex', `${narasi}[suara]`, '-map', '0:v', '-map', '[suara]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(DURASI), '-movflags', '+faststart', join(folder, 'analogi-suara.mp4')])

    // video + narasi + efek suara (tabel EFEK). Efek yang berkasnya tidak ada dilewati dan dicatat.
    const efekAda = EFEK.filter((e) => existsSync(join(folderSfx, e.berkas)))
    const efekHilang = [...new Set(EFEK.filter((e) => !efekAda.includes(e)).map((e) => e.berkas))]
    hasil.efek = { hilang: efekHilang, daftar: [] }
    cek('semua berkas efek suara ada di video/sfx/', efekHilang.length === 0, efekHilang.length ? 'dilewati: ' + efekHilang.join(', ') : `${efekAda.length} bunyi`)
    const sementara = mkdtempSync(join(tmpdir(), 'efek-analogi-'))
    const jalurEfek = join(sementara, 'efek-teredam.wav')
    if (efekAda.length) {
      const n0 = 1 + NARASI.length
      const rantai = efekAda.map((e, i) => {
        const laju = Math.pow(2, (e.nada ?? 0) / 12) // naik nada = diputar sedikit lebih cepat
        const potong = e.potong ?? 0 // detik awal berkas yang dibuang
        const lama = (durasiBerkas(join(folderSfx, e.berkas)) - potong) / laju
        const mulai = e.saat - (e.titik - potong) / laju
        hasil.efek.daftar.push({ berkas: e.berkas, mulai: +mulai.toFixed(3), hentakan: e.saat, akhir: +(mulai + lama).toFixed(3), db: e.db, nada: e.nada ?? 0, potong, selisihNarasi: e.selisihNarasi, kejadian: e.kejadian })
        const nada = laju === 1 ? '' : `asetrate=${Math.round(48000 * laju)},aresample=48000,`
        const buang = potong ? `atrim=start=${potong},asetpts=PTS-STARTPTS,` : ''
        return `[${n0 + i}:a]aresample=48000,${buang}${nada}volume=${e.db}dB,afade=t=in:d=${e.masuk},afade=t=out:st=${(lama - e.keluar).toFixed(3)}:d=${e.keluar},adelay=${Math.round(mulai * 1000)}:all=1[e${i}]`
      })
      // dua kelompok: efek biasa (di-duck) dan efek tanpaDucking (kertas; volumenya sudah diatur di bawah narasi)
      const kelompok = (pilih) => efekAda.map((e, i) => (pilih(e) ? `[e${i}]` : '')).filter(Boolean)
      const diDuck = kelompok((e) => !e.tanpaDucking), bebas = kelompok((e) => e.tanpaDucking)
      const gabung = (label, nama) => `${label.join('')}amix=inputs=${label.length}:normalize=0:dropout_transition=0,apad[${nama}]`
      const bus = []
      if (diDuck.length) bus.push(gabung(diDuck, 'efekA'), `[efekA][pemicu]${DUCKING}[efekD]`)
      else bus.push('[pemicu]anullsink')
      if (bebas.length) bus.push(gabung(bebas, 'efekB'))
      const keduanya = [diDuck.length && '[efekD]', bebas.length && '[efekB]'].filter(Boolean)
      const graf = [
        `${narasi},asplit=2[nar][pemicu]`,
        ...rantai,
        ...bus,
        keduanya.length === 2 ? `[efekD][efekB]amix=inputs=2:normalize=0:dropout_transition=0,asplit=2[efek1][efek2]` : `${keduanya[0]}asplit=2[efek1][efek2]`,
        // pengaman puncak: hanya bekerja kalau ada puncak di atas −1,5 dB (level=0: tidak menaikkan volume)
        `[nar][efek1]amix=inputs=2:normalize=0:dropout_transition=0,alimiter=limit=0.84:level=0:attack=5:release=50[suara]`,
      ].join(';')
      execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', mp4, ...masukan, ...efekAda.flatMap((e) => ['-i', join(folderSfx, e.berkas)]), '-filter_complex', graf,
        '-map', '0:v', '-map', '[suara]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(DURASI), '-movflags', '+faststart', join(folder, 'analogi-suara-sfx.mp4'),
        '-map', '[efek2]', '-t', String(DURASI), '-c:a', 'pcm_s16le', jalurEfek])
    }

    const daftarVideo = ['analogi.mp4', 'analogi-suara.mp4', 'analogi-suara-sfx.mp4', 'analogi.webm'].filter((b) => existsSync(join(folder, b)))
    for (const b of daftarVideo) {
      hasil.video[b] = info(b)
      console.log(b, JSON.stringify(hasil.video[b]))
    }
    for (const b of ['analogi.mp4', 'analogi-suara.mp4', 'analogi-suara-sfx.mp4']) {
      if (!hasil.video[b]) { cek(`${b} ada`, false); continue }
      cek(`${b} berukuran 1920×1080, 30 fps`, hasil.video[b].lebar === 1920 && hasil.video[b].tinggi === 1080 && hasil.video[b].fps === '30/1', hasil.video[b].video)
      cek(`${b} berdurasi 27 dtk`, Math.abs(hasil.video[b].durasi - DURASI) < 0.1, hasil.video[b].durasi)
    }
    cek('analogi.mp4 tanpa suara', hasil.video['analogi.mp4']?.audio === null)
    cek('analogi-suara.mp4 bersuara AAC', /^aac/.test(hasil.video['analogi-suara.mp4']?.audio ?? ''), hasil.video['analogi-suara.mp4']?.audio)
    cek('analogi-suara-sfx.mp4 bersuara AAC 48 kHz', /^aac 48000/.test(hasil.video['analogi-suara-sfx.mp4']?.audio ?? ''), hasil.video['analogi-suara-sfx.mp4']?.audio)

    // cek suara versi efek
    if (existsSync(join(folder, 'analogi-suara-sfx.mp4'))) {
      const sfx = join(folder, 'analogi-suara-sfx.mp4'), nar = join(folder, 'analogi-suara.mp4')
      const semua = ukurJendela(sfx, 0, DURASI)
      cek('versi efek: puncak di bawah −1 dB', semua.puncak < -1, `puncak ${semua.puncak.toFixed(2)} dB`)
      // narasi tetap jelas: kekerasan di tiap bagian bicara tidak bergeser lebih dari ±1 dB
      const beda = BICARA.map(([a, b]) => {
        const x = ukurJendela(sfx, a, b).rms, y = ukurJendela(nar, a, b).rms
        return { dari: a, sampai: b, sfx: +x.toFixed(2), narasi: +y.toFixed(2), beda: +(x - y).toFixed(2) }
      })
      hasil.efek.bicara = beda
      const terbesar = Math.max(...beda.map((d) => Math.abs(d.beda)))
      cek('kekerasan narasi di bagian bicara bergeser ≤ ±1 dB', terbesar <= 1, `beda terbesar ${terbesar.toFixed(2)} dB`)
      // tiap efek benar-benar terdengar: diukur di jalur efek SESUDAH ducking, pada jendela waktunya sendiri
      for (const d of hasil.efek.daftar) {
        const a = Math.max(0, Math.min(d.mulai, d.hentakan - 0.15)), b = Math.min(DURASI, Math.max(d.akhir, d.hentakan + 0.15))
        const m = ukurJendela(jalurEfek, a, b)
        const narJendela = ukurJendela(nar, a, b)
        d.terukur = { jendela: [+a.toFixed(2), +b.toFixed(2)], rmsPuncakDb: +m.rmsPuncak.toFixed(1), puncakDb: +m.puncak.toFixed(1), narasiRmsPuncakDb: +narJendela.rmsPuncak.toFixed(1) }
        cek(`efek ${d.berkas} di ${d.hentakan} dtk terdengar (RMS puncak > −45 dB sesudah ducking)`, m.rmsPuncak > -45, `${m.rmsPuncak.toFixed(1)} dB (narasi di jendela itu ${narJendela.rmsPuncak.toFixed(1)} dB)`)
        if (d.selisihNarasi) {
          // efek yang harus jelas di bawah narasi (kertas): selisih RMS puncak narasi (hentakan ± 1 dtk, supaya wuss
          // yang jatuh di jeda napas tetap dibandingkan dengan kalimat di sekitarnya) − RMS puncak efek di jendelanya
          const s = ukurJendela(nar, Math.max(0, d.hentakan - 1), d.hentakan + 1).rmsPuncak - m.rmsPuncak
          d.terukur.selisihNarasiDb = +s.toFixed(1)
          cek(`efek ${d.berkas} di ${d.hentakan} dtk ${d.selisihNarasi[0]}–${d.selisihNarasi[1]} dB di bawah narasi`, s >= d.selisihNarasi[0] && s <= d.selisihNarasi[1], `${s.toFixed(1)} dB`)
        }
      }
    }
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
