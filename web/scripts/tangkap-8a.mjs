// TANGKAPAN SESI 8A — bagian yang berubah, dalam Inggris dan Indonesia, terang dan gelap, 1440 dan 390 px.
// Aturan keamanan sama dengan skrip lain: Chromium tanpa layar milik Playwright (bukan Chrome pengguna), profil KOSONG
// baru tiap kali.
//   --fork     (bawaan) situs mode fork di ALAMAT_FORK; HANYA 127.0.0.1/localhost yang boleh dihubungi. Wallet = wallet
//              simulasi bawaan fork. Alurnya: sambung → setor 1 USDC → tarik (saran dan "Tarik semuanya", TIDAK dikirim)
//              → selalu diakhiri tombol Reset di panel simulasi (fork kembali ke "foto" awal).
//   --mainnet  situs mode mainnet di ALAMAT_MAINNET, TANPA wallet (hanya membaca). Selain localhost, hanya RPC baca
//              mainnet.base.org dan base-rpc.publicnode.com yang diizinkan.
// Hasil: tangkapan/arsip/sesi-8a/ dan tangkapan/arsip/sesi-8a/hasil-<mode>.json (dipindah ke arsip di sesi 8C). Keluar dengan kode 1 kalau ada isi meluber ke
// samping, galat konsol, atau permintaan ke luar daftar izin.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const mode = process.argv.includes('--mainnet') ? 'mainnet' : 'fork'
const ALAMAT = mode === 'mainnet' ? (process.env.ALAMAT_MAINNET ?? 'http://127.0.0.1:5174/') : (process.env.ALAMAT_FORK ?? 'http://127.0.0.1:5173/')
const LOKAL = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
const RPC_BACA = /^https:\/\/(mainnet\.base\.org|base-rpc\.publicnode\.com)(\/|$)/
if (!LOKAL.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)
const boleh = (url) => LOKAL.test(url) || url.startsWith('data:') || url.startsWith('blob:') || (mode === 'mainnet' && RPC_BACA.test(url))

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', 'arsip', 'sesi-8a')
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ headless: true })
const hasil = []
const gagal = []
const KOMBINASI = []
for (const bahasa of ['en', 'id']) for (const tema of ['terang', 'gelap']) for (const lebar of [1440, 390]) KOMBINASI.push([bahasa, tema, lebar])

async function buka(lebar, tema, bahasa) {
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
  const catat = { galat: [], ditolak: new Set() }
  await ctx.route('**/*', (route) => {
    const url = route.request().url()
    if (boleh(url)) return route.continue()
    catat.ditolak.add(new URL(url).origin)
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && catat.galat.push(m.text()))
  page.on('pageerror', (e) => catat.galat.push(String(e)))
  await page.goto(ALAMAT, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('nama-status').waitFor({ timeout: 90_000 })
  await page.waitForTimeout(600)
  return { ctx, page, catat }
}

/** Tangkapan satu elemen dari gambar seluruh halaman (supaya kepala yang menempel tidak menutupi). */
async function potret(page, selektor, nama, tambahAtas = 0) {
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(200)
  const kotak = await page.evaluate(
    ([s, tambah]) => {
      const r = document.querySelector(s).getBoundingClientRect()
      return { x: 0, y: Math.max(0, r.top + window.scrollY - tambah), width: window.innerWidth, height: r.height + tambah }
    },
    [selektor, tambahAtas],
  )
  await page.screenshot({ path: join(folder, nama), fullPage: true, clip: kotak })
  return kotak
}

const ukur = (page) =>
  page.evaluate(() => ({ lebarJendela: window.innerWidth, lebarIsi: document.documentElement.scrollWidth, meluber: document.documentElement.scrollWidth > window.innerWidth }))

// TEMUAN LAMA (sesi 8A, bukan akibat perubahan sesi ini): di mode mainnet, paket SDK Base Account mencoba mengirim
// data analitik ke cca-lite.coinbase.com saat halaman dibuka, juga tanpa wallet. Skrip ini MEMBLOKIRNYA (tidak pernah
// terkirim) dan mencatatnya terpisah di "analitikSdkDiblokir"; galat konsol akibat pemblokiran itu juga dipisah.
const ANALITIK_SDK = 'https://cca-lite.coinbase.com'
const galatAnalitik = (g) => /net::ERR_FAILED|Analytics SDK/.test(g)

function lapor(nama, data, catat) {
  const salah = []
  const ditolak = [...catat.ditolak].filter((o) => !(mode === 'mainnet' && o === ANALITIK_SDK))
  const analitik = mode === 'mainnet' && catat.ditolak.has(ANALITIK_SDK)
  const galat = catat.galat.filter((g) => !(mode === 'mainnet' && galatAnalitik(g)))
  if (data.meluber) salah.push('isi meluber ke samping')
  if (galat.length) salah.push(`galat konsol: ${galat.slice(0, 3).join(' | ')}`)
  if (ditolak.length) salah.push(`permintaan ke luar daftar izin: ${ditolak.join(', ')}`)
  for (const s of salah) gagal.push(`${nama}: ${s}`)
  hasil.push({ nama, ...data, galatKonsol: galat, ditolak, analitikSdkDiblokir: analitik, galatKonsolAnalitik: catat.galat.length - galat.length })
  console.log(nama, salah.length ? `GAGAL: ${salah.join('; ')}` : 'ok', JSON.stringify(data))
}

async function sambungWalletSimulasi(page) {
  await page.getByTestId('tombol-hubungkan').click()
  await page.getByTestId('pilih-simulasi-smart-wallet').click()
  await page.locator('[data-testid="wallet-tersambung"], [data-testid="alamat-pendek"]').first().waitFor({ timeout: 60_000 })
  await page.getByTestId('jendela-wallet').waitFor({ state: 'detached', timeout: 10_000 }).catch(() => {})
  await page.getByTestId('masukan-setor').waitFor({ timeout: 60_000 })
}

if (mode === 'fork') {
  try {
    // 1 dan 2: ajakan di atas (wallet tersambung) dan formulir setor (mati, lalu siap).
    for (const [bahasa, tema, lebar] of KOMBINASI) {
      const { ctx, page, catat } = await buka(lebar, tema, bahasa)
      await sambungWalletSimulasi(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(300)
      const akhiran = `${bahasa}-${tema}-${lebar}.png`
      await page.screenshot({ path: join(folder, `1-ajakan-tersambung-${akhiran}`) })
      const ajakan = await page.evaluate(() => ({
        hrefJingga: [...document.querySelectorAll('.ajakan .tombol-utama')].map((a) => a.getAttribute('href')),
        jumlahJinggaDiAjakan: document.querySelectorAll('.ajakan .tombol-utama').length,
      }))
      await potret(page, '[data-testid="bagian-setor"]', `2-setor-mati-${akhiran}`)
      const gayaMati = await page.evaluate(() => {
        const s = getComputedStyle(document.querySelector('[data-testid="tombol-setor"]'))
        return { latar: s.backgroundColor, garis: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`, tulisan: s.color }
      })
      await page.getByTestId('masukan-setor').fill('1')
      await page.waitForTimeout(300)
      await potret(page, '[data-testid="bagian-setor"]', `2-setor-siap-${akhiran}`)
      const gayaSiap = await page.evaluate(() => {
        const s = getComputedStyle(document.querySelector('[data-testid="tombol-setor"]'))
        return { latar: s.backgroundColor, siap: document.querySelector('[data-testid="tombol-setor"]').dataset.siap }
      })
      lapor(`fork 1-2 ${akhiran}`, { ...(await ukur(page)), ajakan, gayaMati, gayaSiap }, catat)
      await ctx.close()
    }

    // Setor 1 USDC lewat layar (wallet simulasi, fork lokal saja), supaya ada posisi untuk bagian tarik.
    {
      const { ctx, page, catat } = await buka(1440, 'terang', 'en')
      await sambungWalletSimulasi(page)
      await page.getByTestId('masukan-setor').fill('1')
      await page.getByTestId('tombol-setor').click()
      await page.locator('[data-testid="hasil-setor"][data-pesan="berhasil"]').waitFor({ timeout: 120_000 })
      const posisi = await page.getByTestId('posisi-tarik').innerText()
      lapor('fork setor 1 USDC', { posisi }, catat)
      await ctx.close()
    }

    // 4: tarik. Mengetik "1" (saran), lalu "Tarik semuanya" dicentang (penjelasan). TIDAK ada yang dikirim.
    for (const [bahasa, tema, lebar] of KOMBINASI) {
      const { ctx, page, catat } = await buka(lebar, tema, bahasa)
      await sambungWalletSimulasi(page)
      await page.getByTestId('posisi-tarik').waitFor({ timeout: 60_000 })
      const akhiran = `${bahasa}-${tema}-${lebar}.png`
      await page.getByTestId('masukan-tarik').fill('1')
      await page.getByTestId('saran-tarik-semua').waitFor({ timeout: 10_000 })
      await potret(page, '[data-testid="bagian-tarik"]', `3-tarik-saran-${akhiran}`)
      await page.getByTestId('pakai-tarik-semua').click()
      await page.getByTestId('tarik-semua-penjelasan').waitFor({ timeout: 10_000 })
      await potret(page, '[data-testid="bagian-tarik"]', `3-tarik-semua-${akhiran}`)
      const tarik = await page.evaluate(() => ({
        posisi: document.querySelector('[data-testid="posisi-tarik"]').textContent,
        placeholder: document.querySelector('[data-testid="masukan-tarik"]').placeholder,
        penjelasan: document.querySelector('[data-testid="tarik-semua-penjelasan"]').textContent,
      }))
      lapor(`fork 4 ${akhiran}`, { ...(await ukur(page)), tarik }, catat)
      await ctx.close()
    }
  } finally {
    // SELALU kembali ke keadaan awal fork.
    const { ctx, page } = await buka(1440, 'terang', 'en')
    await page.locator('#simulasi > summary').click()
    await page.getByTestId('simulasi-reset').click()
    const kembali = await page
      .waitForFunction(() => document.querySelector('[data-testid="nama-status"]')?.textContent === 'Clear', null, { timeout: 300_000 })
      .then(() => true)
      .catch(() => false)
    await page.waitForTimeout(1500)
    console.log('Reset fork:', kembali ? 'kembali ke Clear' : 'BELUM KEMBALI KE CLEAR')
    hasil.push({ nama: 'reset-fork', kembali })
    await ctx.close()
  }
} else {
  // 5 dan 6: mainnet, tanpa wallet. Tabel per saham dan Score history.
  for (const [bahasa, tema, lebar] of KOMBINASI) {
    const { ctx, page, catat } = await buka(lebar, tema, bahasa)
    await page.locator('[data-testid="riwayat-skor"]:not([data-keadaan="memuat"])').waitFor({ timeout: 180_000 })
    await page.waitForTimeout(500)
    const akhiran = `${bahasa}-${tema}-${lebar}.png`
    await potret(page, '#saham', `4-tabel-mainnet-${akhiran}`)
    // Score history beserta ujung tabel di atasnya, supaya jarak di atas judul terlihat.
    await potret(page, '[data-testid="riwayat-skor"]', `5-riwayat-mainnet-${akhiran}`, 120)
    const data = await page.evaluate(() => {
      const r = document.querySelector('[data-testid="riwayat-skor"]')
      const judul = document.getElementById('judul-riwayat').getBoundingClientRect()
      const kotak = r.getBoundingClientRect()
      return {
        keadaanRiwayat: r.dataset.keadaan,
        ringkas: r.dataset.ringkas,
        tinggiRiwayat: Math.round(kotak.height),
        jarakAtasKeJudul: Math.round(judul.top - kotak.top),
        alasanBaris: document.querySelector('[data-testid^="batang-"] .batang-keterangan')?.textContent ?? null,
        updateTerakhir: document.querySelector('[data-testid="update-terakhir"]')?.textContent ?? null,
      }
    })
    lapor(`mainnet 5-6 ${akhiran}`, { ...(await ukur(page)), ...data }, catat)
    await ctx.close()
  }
}

await browser.close()
writeFileSync(join(folder, `hasil-${mode}.json`), JSON.stringify(hasil, null, 2))
console.log(gagal.length ? `\nGAGAL:\n  ${gagal.join('\n  ')}` : '\nSemua tangkapan lulus pemeriksaan.')
process.exit(gagal.length ? 1 : 0)
