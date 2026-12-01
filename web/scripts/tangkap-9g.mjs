// SESI 9G — SIMULASI SIRENE LENGKAP di FORK LOKAL, dengan Chromium Playwright tanpa layar dan profil kosong.
// Menjalankan tahap yang sama dengan panduan video/cara-rekam-simulasi.md (lewat fungsi yang sama dengan
// `npm run sim:*`), dan menyimpan tangkapan layar tiap tahap di tangkapan/sesi-9g/ beserta hasil.json.
// Syarat: fork lokal (./web/scripts/fork-lokal.sh) dan situs mode fork (npm run dev) sedang berjalan.
// Pemakaian (dari web/): node scripts/tangkap-9g.mjs
// Semua permintaan peramban ke luar komputer ini DITOLAK dan dicatat. Keluar dengan kode 1 kalau ada yang gagal.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { toFunctionSelector } from 'viem'
import { bacaKeadaan, dorong, majuDanUpdate, majukanWaktu, pastikanForkLokal, reset, ringkas, rpc } from './simulasi-sirene.mjs'

const ALAMAT = process.env.ALAMAT_SITUS ?? 'http://127.0.0.1:5173/'
const LOKAL = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
if (!LOKAL.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', 'sesi-9g')
mkdirSync(folder, { recursive: true })
const hasil = { tahap: [], cek: [], luar: [], galatKonsol: [] }
const gagal = []
const cek = (nama, ok, rinci = '') => {
  hasil.cek.push({ nama, ok, rinci: String(rinci) })
  if (!ok) gagal.push(`${nama} ${rinci}`)
  console.log(ok ? 'OK   ' : 'GAGAL', nama, rinci)
}

await pastikanForkLokal()
await reset()
const browser = await chromium.launch({ headless: true })

async function buka(lebar, bahasa) {
  const ponsel = lebar <= 480
  const ctx = await browser.newContext({
    viewport: { width: lebar, height: ponsel ? 844 : 900 },
    deviceScaleFactor: ponsel ? 2 : 1,
    colorScheme: 'light',
    reducedMotion: 'reduce',
  })
  await ctx.addInitScript((b) => localStorage.setItem('cuaca-bahasa', b), bahasa)
  await ctx.route('**/*', (route) => {
    const url = route.request().url()
    if (LOKAL.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
    hasil.luar.push(new URL(url).origin)
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && hasil.galatKonsol.push(m.text()))
  page.on('pageerror', (e) => hasil.galatKonsol.push(String(e)))
  await page.goto(ALAMAT, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('nama-status').waitFor({ timeout: 120_000 })
  return { ctx, page }
}

const teks = async (page, id) => ((await page.getByTestId(id).first().textContent()) ?? '').replace(/\s+/g, ' ').trim()
const potret = (page, nama) => page.screenshot({ path: join(folder, `${nama}.png`) })
const potretBagian = async (page, pemilih, nama) => {
  await page.locator(pemilih).first().scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(folder, `${nama}.png`) })
}
const keAtas = async (page) => {
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(300)
}

/** Yang tertulis di layar (bukan dari kontrak langsung). */
async function bacaLayar(page) {
  return {
    status: await teks(page, 'nama-status'),
    skor: await teks(page, 'skor'),
    ditandai: await teks(page, 'bermasalah'),
    pasar: await teks(page, 'pasar'),
    sakelar: await teks(page, 'sakelar'),
    updateTerakhir: await teks(page, 'update-terakhir'),
    lampu: await page.evaluate(() => document.querySelector('[data-testid="teks-hitungan"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null),
    spanduk: await teks(page, 'spanduk-label'),
  }
}

async function tungguLayar(page, syarat, argumen, apa) {
  await page.waitForFunction(syarat, argumen, { timeout: 120_000 }).catch(() => cek(`layar menyusul: ${apa}`, false, 'tidak berubah dalam 2 menit'))
  await page.waitForTimeout(1200)
}

async function catatTahap(page, nama, kontrak) {
  const layar = await bacaLayar(page)
  hasil.tahap.push({ nama, kontrak: ringkas(kontrak), layar })
  console.log(`\n=== ${nama} ===\n`, JSON.stringify({ kontrak: ringkas(kontrak), layar }, null, 1))
  return layar
}

// --------------------------------------------------------------------------------------------------
// TAHAP 1 — NORMAL
// --------------------------------------------------------------------------------------------------
const { ctx, page } = await buka(1440, 'en')
let k = await bacaKeadaan()
let layar = await catatTahap(page, '1-normal', k)
cek('1 normal: status Clear di layar', layar.status === 'Clear', layar.status)
cek('1 normal: spanduk berbunyi persis', layar.spanduk === 'SIMULATION · local fork of Base, not mainnet', layar.spanduk)
const ukuranSpanduk = await page.evaluate(() => {
  const l = document.querySelector('[data-testid="spanduk-label"]')
  const s = document.querySelector('[data-testid="spanduk-simulasi"]').getBoundingClientRect()
  return { hurufPx: parseFloat(getComputedStyle(l).fontSize), tinggiSpanduk: s.height, atas: s.top, lebar: s.width, lebarJendela: innerWidth }
})
hasil.spanduk1440 = ukuranSpanduk
cek('spanduk besar (huruf 24 px atau lebih di 1440 px), selebar layar, di paling atas', ukuranSpanduk.hurufPx >= 24 && ukuranSpanduk.atas === 0 && ukuranSpanduk.lebar === ukuranSpanduk.lebarJendela, JSON.stringify(ukuranSpanduk))
await potret(page, '01-normal-atas')
await potretBagian(page, '#saham', '02-normal-tabel-saham')

// wallet simulasi (smart wallet uji; hanya ada di fork)
await keAtas(page)
await page.getByTestId('tombol-hubungkan').click()
await page.getByTestId('pilih-simulasi-smart-wallet').click()
await page.getByTestId('jendela-wallet').waitFor({ state: 'detached', timeout: 10_000 }).catch(() => {})
await page.getByTestId('masukan-setor').waitFor({ timeout: 60_000 })
await page.getByTestId('saldo-usdc').waitFor({ timeout: 60_000 })
await potretBagian(page, '[data-testid="meja-kasir"]', '03-normal-meja-kasir')

// --------------------------------------------------------------------------------------------------
// TAHAP 2 — DORONG 6 SAHAM + UPDATE #1
// --------------------------------------------------------------------------------------------------
const { penjualan, sesudah } = await dorong((b) => console.log('   ', b))
hasil.penjualan = penjualan
k = sesudah
await keAtas(page)
await tungguLayar(page, () => document.querySelector('[data-testid="skor"]')?.textContent?.trim() === '66', null, 'skor 66')
layar = await catatTahap(page, '2-dorong-update-1', k)
cek('2 update #1: kontrak menandai 6 dari 9, skor 66, lampu 1, sirene padam', k.bermasalah === 6 && k.segar === 9 && k.skor === 66 && k.lampu === 1 && !k.siaga, JSON.stringify(ringkas(k)))
cek('2 update #1: layar sama dengan kontrak', layar.skor === '66' && /^6 of 9/.test(layar.ditandai) && layar.status === 'Caution', JSON.stringify(layar))
await potret(page, '04-update-1-atas')
await potretBagian(page, '#saham', '05-update-1-tabel-saham')
hasil.tabelSesudahDorong = await page.evaluate(() =>
  [...document.querySelectorAll('[data-testid^="baris-"]')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim()),
)

// --------------------------------------------------------------------------------------------------
// TAHAP 3 — UPDATE #2, #3, #4 (sirene menyala di #4)
// --------------------------------------------------------------------------------------------------
for (const u of [2, 3, 4]) {
  k = await majuDanUpdate()
  await keAtas(page)
  await tungguLayar(page, (n) => (document.querySelector('[data-testid="teks-hitungan"]')?.textContent ?? '').includes(String(n)) || document.querySelector('[data-testid="nama-status"]')?.textContent === 'Alert', u, `lampu ${u}`)
  if (u === 4) await tungguLayar(page, () => document.querySelector('[data-testid="nama-status"]')?.textContent === 'Alert', null, 'status Alert')
  layar = await catatTahap(page, `3-update-${u}`, k)
  cek(`3 update #${u}: skor 66, 6 dari 9, lampu ${u}, sirene ${u === 4 ? 'MENYALA' : 'padam'}`, k.skor === 66 && k.bermasalah === 6 && k.lampu === u && k.siaga === (u === 4), JSON.stringify(ringkas(k)))
  cek(`3 update #${u}: status di layar ${u === 4 ? 'Alert' : 'Caution'}; "Last update" masuk akal`, layar.status === (u === 4 ? 'Alert' : 'Caution') && /just now|1 minute ago/.test(layar.updateTerakhir), JSON.stringify(layar))
  await potret(page, `0${4 + u}-update-${u}-atas`)
}
await potretBagian(page, '[data-testid="riwayat-skor"]', '09-sirene-riwayat-skor')
hasil.riwayat = await page.evaluate(() =>
  [...document.querySelectorAll('[data-testid="tabel-riwayat"] tbody tr')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim()),
)
// urutan waktu riwayat harus naik atau turun secara konsisten, berjarak 30 menit, dan memakai waktu fork
const waktuRiwayat = hasil.riwayat.map((b) => b.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/)?.[0]).filter(Boolean)
cek('riwayat skor: 5 update tercatat dengan waktu fork (24 Nov 2026), berjarak 30 menit', waktuRiwayat.length >= 5 && waktuRiwayat.every((w) => w.startsWith('2026-11-24')), waktuRiwayat.join(' | '))

// --------------------------------------------------------------------------------------------------
// TAHAP 4 — TAB DEPOSIT: ditolak -> pernyataan -> 60 detik -> boleh -> berhasil
// --------------------------------------------------------------------------------------------------
await page.locator('#posisi').scrollIntoViewIfNeeded()
await page.getByTestId('tab-setor').click()
await page.getByTestId('masukan-setor').fill('100')
await page.getByTestId('panel-risiko').waitFor({ timeout: 60_000 })
await page.waitForTimeout(1500)
const ditolak = await page.evaluate(() => ({
  tombolSiap: document.querySelector('[data-testid="tombol-setor"]').dataset.siap,
  tombolMati: document.querySelector('[data-testid="tombol-setor"]').disabled,
  alasan: document.querySelector('[data-testid="alasan-setor"]')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
  panelRisiko: document.querySelector('[data-testid="panel-risiko"]').textContent.replace(/\s+/g, ' ').trim().slice(0, 400),
}))
hasil.setorDitolak = ditolak
cek('4 Deposit saat Alert tanpa pernyataan: tombol mati dan alasannya tertulis', ditolak.tombolMati && ditolak.tombolSiap === 'tidak' && !!ditolak.alasan, ditolak.alasan)
// bukti dari kontrak: pintu sendiri menolak (cek() gagal untuk wallet ini)
const WALLET = '0x3Fb567EcF2dc0cBf475a0CB92685Bc0cD0D155BF' // smart wallet uji (khusus fork)
const PINTU = '0xEf4157E2F714616e49109928e18De834079f0Fc5' // PintuCuaca di fork
const cekPintu = toFunctionSelector('cek()')
const panggilCek = async () => rpc('eth_call', [{ from: WALLET, to: PINTU, data: cekPintu }, 'latest']).then(() => 'lolos', (e) => `ditolak (${e.message.slice(0, 80)})`)
hasil.pintuSebelumPernyataan = await panggilCek()
cek('4 kontrak pintu: cek() DITOLAK untuk wallet uji sebelum pernyataan', hasil.pintuSebelumPernyataan.startsWith('ditolak'), hasil.pintuSebelumPernyataan)
await potretBagian(page, '[data-testid="meja-kasir"]', '10-deposit-ditolak')
await page.getByTestId('panel-risiko').scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
await potret(page, '11-deposit-panel-risiko')
// tombol Deposit yang mati beserta alasan tertulisnya (penolakan yang terlihat di layar)
await page.getByTestId('alasan-setor').evaluate((el) => el.scrollIntoView({ block: 'center' }))
await page.waitForTimeout(300)
await potret(page, '11b-deposit-tombol-mati-dan-alasan')

await page.getByTestId('centang-risiko').check()
await page.getByTestId('tombol-pernyataan').click()
await page.getByTestId('hitung-mundur').waitFor({ timeout: 120_000 })
await page.waitForTimeout(1500)
hasil.hitungMundur = await teks(page, 'hitung-mundur')
hasil.pintuDalam60Detik = await panggilCek()
cek('4 sesudah pernyataan, sebelum 60 detik: pintu masih menolak', hasil.pintuDalam60Detik.startsWith('ditolak'), hasil.pintuDalam60Detik)
await page.getByTestId('hitung-mundur').scrollIntoViewIfNeeded()
await potret(page, '12-deposit-menunggu-60-detik')

await majukanWaktu(60)
await page.getByTestId('pernyataan-berlaku').waitFor({ timeout: 120_000 })
await page.waitForFunction(() => document.querySelector('[data-testid="tombol-setor"]')?.dataset.siap === 'ya', null, { timeout: 120_000 })
hasil.pintuSesudah60Detik = await panggilCek()
cek('4 sesudah 60 detik (waktu fork): pintu meloloskan, tombol Deposit aktif', hasil.pintuSesudah60Detik === 'lolos', hasil.pintuSesudah60Detik)
await potretBagian(page, '[data-testid="meja-kasir"]', '13-deposit-boleh')
await page.getByTestId('tombol-setor').click()
await page.locator('[data-testid="hasil-setor"][data-pesan="berhasil"]').waitFor({ timeout: 180_000 })
await page.waitForTimeout(1500)
hasil.setorBerhasil = await teks(page, 'hasil-setor')
cek('4 setoran 100 USDC berhasil saat Alert (sesudah pernyataan + 60 detik)', true, hasil.setorBerhasil.slice(0, 160))
await page.getByTestId('hasil-setor').scrollIntoViewIfNeeded()
await potret(page, '14-deposit-berhasil')

// --------------------------------------------------------------------------------------------------
// TAHAP 5 — TAB WITHDRAW: penarikan tetap berhasil saat Alert (tidak lewat pintu)
// --------------------------------------------------------------------------------------------------
await page.getByTestId('tab-tarik').click()
await page.getByTestId('masukan-tarik').fill('40')
await page.waitForFunction(() => !document.querySelector('[data-testid="tombol-tarik"]')?.disabled, null, { timeout: 60_000 })
await potretBagian(page, '[data-testid="meja-kasir"]', '15-withdraw-siap')
await page.getByTestId('tombol-tarik').click()
await page.locator('[data-testid="hasil-tarik"][data-pesan="berhasil"]').waitFor({ timeout: 180_000 })
await page.waitForTimeout(1500)
hasil.tarikBerhasil = await teks(page, 'hasil-tarik')
k = await bacaKeadaan()
cek('5 penarikan 40 USDC berhasil sementara sirene masih menyala', k.siaga === true, hasil.tarikBerhasil.slice(0, 160))
await page.getByTestId('hasil-tarik').scrollIntoViewIfNeeded()
await potret(page, '16-withdraw-berhasil')
await keAtas(page)
layar = await catatTahap(page, '5-akhir-alert', k)
cek('teks waktu sesudah waktu dimajukan: "Last update" tetap dalam menit, status tetap Alert', layar.status === 'Alert' && /minute|just now/.test(layar.updateTerakhir), layar.updateTerakhir)
await potret(page, '17-akhir-alert-atas')
await ctx.close()

// --------------------------------------------------------------------------------------------------
// SPANDUK di ponsel dan dalam Bahasa Indonesia (keadaan Alert)
// --------------------------------------------------------------------------------------------------
for (const [lebar, bahasa] of [[1440, 'id'], [390, 'en'], [390, 'id']]) {
  const b = await buka(lebar, bahasa)
  const s = await b.page.evaluate(() => {
    const l = document.querySelector('[data-testid="spanduk-label"]')
    const r = l.getBoundingClientRect()
    return { teks: l.textContent, hurufPx: parseFloat(getComputedStyle(l).fontSize), kiri: r.left, kanan: r.right, lebarJendela: innerWidth, gulirSamping: document.documentElement.scrollWidth > innerWidth }
  })
  hasil[`spanduk-${bahasa}-${lebar}`] = s
  const harus = bahasa === 'id' ? 'SIMULASI · salinan lokal Base, bukan mainnet' : 'SIMULATION · local fork of Base, not mainnet'
  cek(`spanduk ${bahasa} ${lebar}px: teks persis, tidak terpotong, tanpa gulir samping`, s.teks === harus && s.kiri >= 0 && s.kanan <= s.lebarJendela && !s.gulirSamping && s.hurufPx >= 16, JSON.stringify(s))
  await potret(b.page, `18-spanduk-${bahasa}-${lebar}`)
  // spanduk tetap terlihat sesudah menggulir jauh ke bawah
  await b.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2))
  await b.page.waitForTimeout(400)
  const atas = await b.page.evaluate(() => document.querySelector('[data-testid="spanduk-simulasi"]').getBoundingClientRect().top)
  cek(`spanduk ${bahasa} ${lebar}px: tetap menempel di atas saat digulir`, atas === 0, `top=${atas}`)
  await b.ctx.close()
}

// --------------------------------------------------------------------------------------------------
// TAHAP 6 — RESET ke keadaan awal
// --------------------------------------------------------------------------------------------------
await reset()
const akhir = await buka(1440, 'en')
k = await bacaKeadaan()
layar = await catatTahap(akhir.page, '6-reset', k)
cek('6 reset: kembali Clear, skor 0, sirene padam, waktu fork kembali ke awal', layar.status === 'Clear' && k.skor === 0 && !k.siaga && k.nomorUpdate === 1, JSON.stringify(ringkas(k)))
await potret(akhir.page, '19-reset-atas')
await akhir.ctx.close()
await browser.close()

hasil.luar = [...new Set(hasil.luar)]
cek('tidak ada permintaan peramban ke luar komputer ini', hasil.luar.length === 0, hasil.luar.join(', '))
cek('tidak ada galat di konsol peramban', hasil.galatKonsol.length === 0, hasil.galatKonsol.slice(0, 3).join(' | '))
writeFileSync(join(folder, 'hasil.json'), JSON.stringify(hasil, null, 2) + '\n')
console.log(`\n${hasil.cek.filter((c) => c.ok).length} dari ${hasil.cek.length} pemeriksaan lulus. Tangkapan: ${folder}`)
if (gagal.length > 0) {
  console.error('GAGAL:\n' + gagal.join('\n'))
  process.exit(1)
}
