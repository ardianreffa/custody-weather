// TANGKAPAN SESI 8B — meja kasir "Your position", tabel per saham, dan bukti analitik SDK mati.
// Aturan keamanan sama dengan skrip lain: Chromium tanpa layar milik Playwright (bukan Chrome pengguna), profil KOSONG
// baru tiap kali. Inggris dan Indonesia, terang dan gelap, 1440 dan 390 px.
//   --fork     (bawaan) situs mode fork di ALAMAT_FORK; HANYA 127.0.0.1/localhost yang boleh dihubungi. Wallet = wallet
//              simulasi bawaan fork. Urutan: belum tersambung → tab Setor kosong/siap → proses (simulasi DITAHAN sebentar
//              supaya langkah 1 terlihat) → hasil setor 1 USDC → tab Tarik dengan saran "Tarik semuanya" (TIDAK dikirim)
//              → tabel dengan data → buat Siaga lewat panel simulasi → panel risiko → SELALU diakhiri tombol Reset.
//   --mainnet  situs mode mainnet di ALAMAT_MAINNET, TANPA wallet (hanya membaca). Selain localhost, hanya RPC baca
//              mainnet.base.org dan base-rpc.publicnode.com yang diizinkan; permintaan lain DIBLOKIR dan DICATAT.
//              Tangkapan tabel tanpa update, lalu BUKTI analitik SDK: (a) situs ini (telemetry: false) tidak pernah
//              meminta cca-lite.coinbase.com, juga sesudah jendela wallet dibuka; (b) pembanding di halaman yang sama:
//              SDK yang SAMA dibuat dengan pengaturan bawaan → memang meminta cca-lite (diblokir, tidak terkirim).
// Hasil: tangkapan/sesi-8b/ dan tangkapan/sesi-8b/hasil-<mode>.json. Keluar dengan kode 1 kalau ada isi meluber ke
// samping, tab terpotong, galat konsol, permintaan ke luar daftar izin, atau bukti analitik tidak sesuai.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const mode = process.argv.includes('--mainnet') ? 'mainnet' : 'fork'
const ALAMAT = mode === 'mainnet' ? (process.env.ALAMAT_MAINNET ?? 'http://127.0.0.1:5174/') : (process.env.ALAMAT_FORK ?? 'http://127.0.0.1:5173/')
const LOKAL = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
const RPC_BACA = /^https:\/\/(mainnet\.base\.org|base-rpc\.publicnode\.com)(\/|$)/
const RPC_FORK = /^http:\/\/127\.0\.0\.1:8545\/?$/
const ANALITIK_SDK = 'https://cca-lite.coinbase.com'
if (!LOKAL.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)
const boleh = (url) => LOKAL.test(url) || url.startsWith('data:') || url.startsWith('blob:') || (mode === 'mainnet' && RPC_BACA.test(url))

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', 'sesi-8b')
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ headless: true })
const hasil = []
const gagal = []
const KOMBINASI = []
for (const bahasa of ['en', 'id']) for (const tema of ['terang', 'gelap']) for (const lebar of [1440, 390]) KOMBINASI.push([bahasa, tema, lebar])

// Penahan simulasi: saat `tahan` berisi janji, permintaan eth_simulateV1 ke fork ditunda sampai janji itu selesai.
const penahan = { tahan: null, tertahan: null }

async function buka(lebar, tema, bahasa, alamat = ALAMAT) {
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
  const catat = { galat: [], ditolak: new Set(), semuaUrlLuar: [] }
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const url = req.url()
    if (!LOKAL.test(url) && !url.startsWith('data:') && !url.startsWith('blob:')) catat.semuaUrlLuar.push(new URL(url).origin)
    if (!boleh(url)) {
      catat.ditolak.add(new URL(url).origin)
      return route.abort()
    }
    if (penahan.tahan && RPC_FORK.test(url) && (req.postData() ?? '').includes('eth_simulateV1')) {
      penahan.tertahan?.()
      await penahan.tahan
    }
    return route.continue()
  })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && catat.galat.push(m.text()))
  page.on('pageerror', (e) => catat.galat.push(String(e)))
  await page.goto(alamat, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('nama-status').waitFor({ timeout: 90_000 })
  await page.waitForTimeout(600)
  return { ctx, page, catat }
}

/** Tangkapan satu elemen dari gambar seluruh halaman (supaya kepala yang menempel tidak menutupi). */
async function potret(page, selektor, nama, tambah = 16) {
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(200)
  const kotak = await page.evaluate(
    ([s, t]) => {
      const r = document.querySelector(s).getBoundingClientRect()
      return { x: 0, y: Math.max(0, r.top + window.scrollY - t), width: window.innerWidth, height: r.height + 2 * t }
    },
    [selektor, tambah],
  )
  await page.screenshot({ path: join(folder, nama), fullPage: true, clip: kotak })
  return kotak
}

/** Meluber ke samping, dan apakah tulisan tab terpotong (lebar isi > lebar tombol). */
const ukur = (page) =>
  page.evaluate(() => ({
    lebarJendela: window.innerWidth,
    meluber: document.documentElement.scrollWidth > window.innerWidth,
    tabTerpotong: [...document.querySelectorAll('[role="tab"]')].some((b) => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1),
    tab: [...document.querySelectorAll('[role="tab"]')].map((b) => ({ teks: b.textContent, lebar: Math.round(b.getBoundingClientRect().width), tinggi: Math.round(b.getBoundingClientRect().height) })),
    jinggaTerlihat: [...document.querySelectorAll('.meja-kasir .tombol-utama')].filter((b) => !b.closest('[hidden]') && b.getBoundingClientRect().width > 0).length,
  }))

function lapor(nama, data, catat) {
  const salah = []
  const ditolak = [...catat.ditolak].filter((o) => !(mode === 'mainnet' && o === ANALITIK_SDK && data.pembanding))
  if (data.meluber) salah.push('isi meluber ke samping')
  if (data.tabTerpotong) salah.push('tulisan tab terpotong')
  if (data.jinggaTerlihat !== undefined && data.jinggaTerlihat > 1) salah.push(`${data.jinggaTerlihat} tombol jingga terlihat di meja kasir`)
  const galat = catat.galat.filter((g) => !(data.pembanding && /net::ERR_FAILED|Analytics SDK/.test(g)))
  if (galat.length) salah.push(`galat konsol: ${galat.slice(0, 3).join(' | ')}`)
  if (ditolak.length) salah.push(`permintaan ke luar daftar izin: ${ditolak.join(', ')}`)
  for (const s of salah) gagal.push(`${nama}: ${s}`)
  // salinan (bukan rujukan), supaya catatan tahap berikutnya di halaman yang sama tidak ikut masuk
  hasil.push({ nama, ...data, galatKonsol: [...catat.galat], ditolak: [...catat.ditolak] })
  console.log(nama, salah.length ? `GAGAL: ${salah.join('; ')}` : 'ok')
}

async function sambungWalletSimulasi(page) {
  await page.getByTestId('tombol-hubungkan').click()
  await page.getByTestId('pilih-simulasi-smart-wallet').click()
  await page.locator('[data-testid="wallet-tersambung"], [data-testid="alamat-pendek"]').first().waitFor({ timeout: 60_000 })
  await page.getByTestId('jendela-wallet').waitFor({ state: 'detached', timeout: 10_000 }).catch(() => {})
  await page.getByTestId('masukan-setor').waitFor({ timeout: 60_000 })
  await page.locator('[data-testid="saldo-usdc"]').waitFor({ timeout: 60_000 })
}

if (mode === 'fork') {
  try {
    for (const [bahasa, tema, lebar] of KOMBINASI) {
      const akhiran = `${bahasa}-${tema}-${lebar}.png`
      const { ctx, page, catat } = await buka(lebar, tema, bahasa)
      // 1. belum tersambung: seluruh bagian Your position
      await page.getByTestId('meja-belum-tersambung').waitFor({ timeout: 60_000 })
      await potret(page, '#posisi', `1-belum-tersambung-${akhiran}`, 0)
      const belum = await ukur(page)
      // 2–3. tab Setor kosong, lalu siap
      await sambungWalletSimulasi(page)
      await potret(page, '[data-testid="meja-kasir"]', `2-setor-kosong-${akhiran}`)
      const kosong = await ukur(page)
      await page.getByTestId('masukan-setor').fill('1')
      await page.waitForTimeout(300)
      await potret(page, '[data-testid="meja-kasir"]', `3-setor-siap-${akhiran}`)
      const siap = await page.evaluate(() => {
        const s = getComputedStyle(document.querySelector('[data-testid="tombol-setor"]'))
        return { latar: s.backgroundColor, siap: document.querySelector('[data-testid="tombol-setor"]').dataset.siap }
      })
      // 4. proses: simulasi ditahan supaya langkah 1 terlihat berjalan
      let lepas
      penahan.tahan = new Promise((r) => (lepas = r))
      const sudahTertahan = new Promise((r) => (penahan.tertahan = r))
      await page.getByTestId('tombol-setor').click()
      await Promise.race([sudahTertahan, page.waitForTimeout(15_000)])
      await page.waitForTimeout(300)
      await potret(page, '[data-testid="meja-kasir"]', `4-setor-proses-${akhiran}`)
      const proses = await page.evaluate(() => [...document.querySelectorAll('[data-testid="langkah-setor"] li')].map((li) => li.dataset.keadaan))
      penahan.tahan = null
      lepas()
      // 5. hasil
      await page.locator('[data-testid="hasil-setor"][data-pesan="berhasil"]').waitFor({ timeout: 120_000 })
      await page.waitForTimeout(400)
      await potret(page, '[data-testid="meja-kasir"]', `5-setor-hasil-${akhiran}`)
      const kartu = await page.getByTestId('kartu-hasil-setor').innerText()
      // 6. tab Tarik dengan saran "Tarik semuanya": jumlah = posisi persis (TIDAK dikirim)
      await page.getByTestId('tab-tarik').click()
      const posisiTeks = (await page.getByTestId('posisi-tarik').innerText()).replace(/[^\d.]/g, '')
      await page.getByTestId('masukan-tarik').fill(posisiTeks)
      await page.getByTestId('saran-tarik-semua').waitFor({ timeout: 10_000 })
      await page.waitForTimeout(300)
      await potret(page, '[data-testid="meja-kasir"]', `6-tarik-saran-${akhiran}`)
      const tarik = await ukur(page)
      lapor(`fork meja ${akhiran}`, { belum, kosong, siap, langkahSaatProses: proses, kartu, posisiTarik: posisiTeks, ...tarik }, catat)
      await ctx.close()
    }

    // 9. tabel per saham dengan data (fork sudah pernah update)
    for (const [bahasa, tema, lebar] of KOMBINASI) {
      const akhiran = `${bahasa}-${tema}-${lebar}.png`
      const { ctx, page, catat } = await buka(lebar, tema, bahasa)
      await page.getByTestId('tabel-saham').waitFor({ timeout: 60_000 })
      await potret(page, '#saham', `9-tabel-data-fork-${akhiran}`, 0)
      const tabel = await page.evaluate(() => ({
        penanda: [...document.querySelectorAll('[data-testid^="penanda-"]')].map((p) => `${p.closest('th').textContent}:${p.dataset.jenis}`),
        lebarIsi: document.documentElement.scrollWidth,
      }))
      lapor(`fork tabel ${akhiran}`, { ...(await ukur(page)), tabel }, catat)
      await ctx.close()
    }

    // 8. Siaga: buat lewat panel simulasi (khusus fork), lalu panel risiko di tab Setor
    {
      const { ctx, page } = await buka(1440, 'terang', 'en')
      await page.locator('#simulasi > summary').click()
      await page.getByTestId('simulasi-siaga').click()
      await page.getByTestId('log-simulasi').getByText(/alert switch is ON|did not turn on|Failed/).waitFor({ timeout: 300_000 })
      const log = (await page.getByTestId('log-simulasi').innerText()).split('\n').slice(-1)[0]
      console.log('Panel simulasi (buat Alert):', log)
      hasil.push({ nama: 'buat-siaga', log })
      await ctx.close()
    }
    for (const [bahasa, tema, lebar] of KOMBINASI) {
      const akhiran = `${bahasa}-${tema}-${lebar}.png`
      const { ctx, page, catat } = await buka(lebar, tema, bahasa)
      await sambungWalletSimulasi(page)
      await page.getByTestId('panel-risiko').waitFor({ timeout: 60_000 })
      await page.waitForTimeout(300)
      await potret(page, '[data-testid="meja-kasir"]', `8-siaga-panel-risiko-${akhiran}`)
      const siaga = await page.evaluate(() => ({
        gerbang: document.querySelector('[data-testid="baris-cuaca-meja"]').dataset.gerbang,
        barisCuaca: document.querySelector('[data-testid="baris-cuaca-meja"]').textContent,
        tombolPernyataanKelas: document.querySelector('[data-testid="tombol-pernyataan"]').className,
        setorSiap: document.querySelector('[data-testid="tombol-setor"]').dataset.siap,
      }))
      lapor(`fork siaga ${akhiran}`, { ...(await ukur(page)), siaga }, catat)
      await ctx.close()
    }
  } finally {
    // SELALU kembali ke keadaan awal fork.
    penahan.tahan = null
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
    if (!kembali) gagal.push('reset fork tidak kembali ke Clear')
    await ctx.close()
  }
} else {
  // 10. mainnet tanpa wallet: tabel tanpa update + tangkapan panel belum tersambung
  for (const [bahasa, tema, lebar] of KOMBINASI) {
    const akhiran = `${bahasa}-${tema}-${lebar}.png`
    const { ctx, page, catat } = await buka(lebar, tema, bahasa)
    await page.locator('#saham').waitFor({ timeout: 60_000 })
    await page.waitForTimeout(1500)
    await potret(page, '#saham', `10-tabel-tanpa-update-mainnet-${akhiran}`, 0)
    const tabel = await page.evaluate(() => ({
      kosong: !!document.querySelector('[data-testid="tabel-kosong"]'),
      teks: document.querySelector('#saham').innerText.replace(/\s+/g, ' ').slice(0, 600),
      barisArsiran: document.querySelectorAll('.batang-jalur').length,
    }))
    lapor(`mainnet tabel ${akhiran}`, { ...(await ukur(page)), tabel, permintaanAnalitik: catat.semuaUrlLuar.filter((o) => o === ANALITIK_SDK).length }, catat)
    await ctx.close()
  }

  // BUKTI analitik SDK (desktop EN terang): situs ini vs pembanding di halaman yang sama.
  {
    const { ctx, page, catat } = await buka(1440, 'terang', 'en')
    await page.waitForTimeout(8000) // beri waktu SDK memuat dirinya (dulu analitik dikirim saat halaman dibuka)
    // Bukti SDK SUDAH jalan: wagmi `reconnect` memanggil getProvider() semua konektor saat halaman dibuka, dan
    // createBaseAccountSDK menyimpan keadaannya di localStorage "base-acc-sdk.store". Analitik = window.ClientAnalytics.
    const sdkJalan = await page.evaluate(() => ({ simpanan: Object.keys(localStorage).includes('base-acc-sdk.store'), clientAnalytics: typeof window.ClientAnalytics }))
    const modulSdk = sdkJalan.simpanan ? 'base-acc-sdk.store ada' : null
    // jendela wallet dibuka (tombol resmi "Sign in with Base" tampil), TIDAK diklik
    await page.getByTestId('tombol-hubungkan').click()
    await page.getByTestId('jendela-wallet').waitFor({ timeout: 10_000 })
    await page.waitForTimeout(4000)
    await page.getByTestId('jendela-wallet').screenshot({ path: join(folder, '11-jendela-wallet-mainnet-en-terang-1440.png') })
    const situsIni = catat.semuaUrlLuar.filter((o) => o === ANALITIK_SDK).length
    const asal = [...new Set(catat.semuaUrlLuar)]
    const analitikSesudahJendela = await page.evaluate(() => typeof window.ClientAnalytics)
    lapor('mainnet analitik: situs ini (telemetry: false)', { permintaanAnalitik: situsIni, asalLuar: asal, sdkJalan, analitikSesudahJendela }, catat)
    if (situsIni !== 0) gagal.push(`situs ini masih meminta ${ANALITIK_SDK} (${situsIni} kali)`)
    if (!modulSdk) gagal.push('SDK @base-org/account tidak terbukti jalan: bukti tidak sah')
    if (sdkJalan.clientAnalytics !== 'undefined' || analitikSesudahJendela !== 'undefined') gagal.push('skrip analitik SDK (ClientAnalytics) termuat')
    // Pembanding di halaman yang sama: paket SDK yang SAMA, versi 2.6.0, dalam bentuk peramban mandiri resminya
    // (node_modules/@base-org/account/dist/base-account.min.js, disajikan server lokal; memasang
    // window.createBaseAccountSDK), dibuat dengan pengaturan BAWAAN (telemetry tidak diisi = true).
    // Permintaannya diblokir skrip ini, jadi tidak pernah terkirim.
    await page.addScriptTag({ url: '/node_modules/@base-org/account/dist/base-account.min.js' })
    const pembanding = await page.evaluate(async () => {
      window.createBaseAccountSDK({ appName: 'pembanding-uji' })
      await new Promise((r) => setTimeout(r, 6000))
      return { clientAnalytics: typeof window.ClientAnalytics }
    })
    await page.waitForTimeout(2000)
    const sesudahPembanding = catat.semuaUrlLuar.filter((o) => o === ANALITIK_SDK).length
    lapor('mainnet analitik: pembanding (pengaturan bawaan)', { pembanding: true, ...pembanding, permintaanAnalitik: sesudahPembanding }, catat)
    if (sesudahPembanding === 0) gagal.push('pembanding tidak meminta analitik: uji tidak peka')
    await ctx.close()
  }
}

await browser.close()
writeFileSync(join(folder, `hasil-${mode}.json`), JSON.stringify(hasil, null, 2))
console.log(gagal.length ? `\nGAGAL:\n  ${gagal.join('\n  ')}` : '\nSemua tangkapan lulus pemeriksaan.')
process.exit(gagal.length ? 1 : 0)
