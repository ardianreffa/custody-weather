// PEMERIKSAAN MENYELURUH (sesi 5I) — HANYA memotret, mengukur, dan melaporkan. Tidak menilai lulus/gagal.
// Aturan keamanannya sama dengan tangkap-halaman.mjs: Chromium tanpa layar milik Playwright (bukan Chrome pengguna),
// profil KOSONG baru setiap kali, dan setiap permintaan yang bukan ke 127.0.0.1 / localhost dibatalkan.
// Wallet yang disambungkan HANYA wallet simulasi bawaan fork (tombol "pilih-simulasi-smart-wallet").
//
// Pemakaian (fork lokal dalam keadaan Clear dan `npm run dev` harus berjalan):
//   node scripts/periksa-menyeluruh.mjs                 → semua bagian, hasil di tangkapan/periksa-5i/
//   node scripts/periksa-menyeluruh.mjs --bagian=1,2    → hanya bagian itu (1 utama, 2 dokumen, 4 wallet, 5 About)
//   node scripts/periksa-menyeluruh.mjs --ke=nama-folder
// Bagian 4 membuat keadaan Alert lewat panel simulasi, lalu SELALU mengembalikan fork ke Clear (tombol Reset),
// juga kalau ada galat di tengah jalan.
// Hasil ukur ditulis ke layar dan ke <folder>/hasil.json.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ALAMAT = process.env.ALAMAT_WEB ?? 'http://localhost:5173/'
const BOLEH = /^(http|ws):\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?(\/|$)/
if (!BOLEH.test(ALAMAT)) throw new Error(`Menolak alamat yang bukan komputer ini: ${ALAMAT}`)

const ke = process.argv.find((a) => a.startsWith('--ke='))?.slice(5) ?? 'periksa-5i'
if (!/^[a-z0-9-]+$/.test(ke)) throw new Error(`Nama folder tidak dikenali: ${ke}`)
const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', ke)
mkdirSync(folder, { recursive: true })
const bagian = (process.argv.find((a) => a.startsWith('--bagian='))?.slice(9) ?? '1,2,4,5').split(',')

const TINGGI = { 390: 844, 768: 1024, 960: 900, 1280: 900, 1440: 900, 1920: 1080 }
const browser = await chromium.launch({ headless: true })
const hasil = []

/** Halaman baru dengan profil kosong. Galat konsol dan permintaan yang ditolak dicatat PER halaman. */
async function buka(lebar, tema, bahasa, rute = '') {
  const ponsel = lebar <= 480
  const ctx = await browser.newContext({
    viewport: { width: lebar, height: TINGGI[lebar] ?? 900 },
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
    if (BOLEH.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
    catat.ditolak.add(new URL(url).origin)
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && catat.galat.push(m.text()))
  page.on('pageerror', (e) => catat.galat.push(String(e)))
  await page.goto(ALAMAT + rute, { waitUntil: 'domcontentloaded' })
  if (rute.startsWith('#/docs')) await page.locator('.isi-dokumen').waitFor({ timeout: 60_000 })
  else {
    await page.getByTestId('nama-status').waitFor({ timeout: 60_000 })
    await page.locator('[data-testid="riwayat-skor"][data-keadaan="siap"]').waitFor({ timeout: 60_000 })
  }
  await page.waitForTimeout(800)
  return { ctx, page, catat }
}

/** Ukuran umum satu halaman: meluber ke samping, jumlah baris kalimat penutup, bahasa, status. */
const ukurUmum = (page) =>
  page.evaluate(() => {
    const lebarJendela = window.innerWidth
    // elemen yang tepi kanannya melewati layar. Dikecualikan: hiasan yang SENGAJA lebih lebar lalu dipotong (kertas
    // milimeter), dan isi di dalam wadah yang memang bisa digulir ke samping (misalnya tabel di ponsel).
    const bisaGulir = (e) => {
      for (let p = e.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX
        if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return p !== document.body && p !== document.documentElement
      }
      return false
    }
    const lewat = [...document.querySelectorAll('body *')]
      .filter((e) => !e.classList.contains('kertas-milimeter') && !e.closest('[aria-hidden="true"]'))
      .filter((e) => {
        const r = e.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && (r.right > lebarJendela + 0.5 || r.left < -0.5) && !bisaGulir(e)
      })
      .map((e) => `${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}]` : e.className ? `.${String(e.className).split(' ')[0]}` : ''}`)
    // wadah yang isinya lebih lebar dari wadahnya (bisa digulir ke samping atau terpotong)
    const wadahGulir = [...document.querySelectorAll('body *')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowX))
      .map((e) => `${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}]` : e.className ? `.${String(e.className).split(' ')[0]}` : ''} ${e.clientWidth}→${e.scrollWidth}`)
    const kalimat = document.querySelector('[data-testid="bukan-nasihat"]')
    let baris = null
    if (kalimat) {
      const r = document.createRange()
      r.selectNodeContents(kalimat)
      baris = new Set([...r.getClientRects()].map((k) => Math.round(k.top))).size
    }
    return {
      lebarJendela,
      lebarIsi: document.documentElement.scrollWidth,
      meluber: document.documentElement.scrollWidth > lebarJendela,
      elemenLewatTepi: [...new Set(lewat)],
      wadahBisaDigulirKeSamping: wadahGulir,
      barisKalimatPenutup: baris,
      hurufKalimat: kalimat ? getComputedStyle(kalimat).fontSize : null,
      jumlahKalimat: document.querySelectorAll('[data-testid="bukan-nasihat"]').length,
      // menu mana yang ditandai aktif, dan posisi gulir saat itu (di awal seharusnya bagian paling atas)
      menuAktif: document.querySelector('[data-testid="navigasi"] a[aria-current]')?.getAttribute('href') ?? null,
      gulirY: Math.round(window.scrollY),
      tinggiJendela: window.innerHeight,
      bahasaHalaman: document.documentElement.lang,
      tinggiHalaman: document.documentElement.scrollHeight,
      status: document.querySelector('[data-testid="nama-status"]')?.textContent ?? null,
    }
  })

/** Ukuran kepala halaman: tinggi bagian yang menempel, dan jarak antara logo, bola dunia, tema, dan wallet. */
const ukurKepala = (page) =>
  page.evaluate(() => {
    const bulat = (n) => Math.round(n * 10) / 10
    const k = (id) => {
      const e = document.querySelector(`[data-testid="${id}"]`)
      if (!e) return null
      const r = e.getBoundingClientRect()
      return { kiri: bulat(r.left), kanan: bulat(r.right), atas: bulat(r.top), bawah: bulat(r.bottom), lebar: bulat(r.width), tinggi: bulat(r.height), isiTerpotong: e.scrollWidth > e.clientWidth + 1 }
    }
    const b = {
      menempel: k('atas-lengket'),
      spanduk: k('spanduk-simulasi'),
      kepala: k('kepala'),
      logo: k('logo-teks'),
      bahasa: k('tombol-bahasa'),
      tema: k('tombol-tema'),
      wallet: k('wallet-tersambung') ?? k('tombol-hubungkan'),
      walletTersambung: !!document.querySelector('[data-testid="wallet-tersambung"]'),
      statusAtomik: k('status-atomik'),
      navigasi: k('navigasi'),
    }
    const celah = (a, c) => (!a || !c ? null : a.bawah <= c.atas || c.bawah <= a.atas ? 'beda baris' : bulat(c.kiri - a.kanan))
    return {
      ...b,
      teksWallet: (document.querySelector('[data-testid="wallet-tersambung"]') ?? document.querySelector('[data-testid="tombol-hubungkan"]'))?.textContent ?? null,
      celahLogoKeBahasa: celah(b.logo, b.bahasa),
      celahBahasaKeTema: celah(b.bahasa, b.tema),
      celahTemaKeWallet: celah(b.tema, b.wallet),
      sisaKananWallet: b.wallet ? bulat(window.innerWidth - b.wallet.kanan) : null,
      lebarJendela: window.innerWidth,
    }
  })

async function sambungWalletSimulasi(page) {
  await page.getByTestId('tombol-hubungkan').click()
  await page.getByTestId('pilih-simulasi-smart-wallet').click()
  await page.getByTestId('wallet-tersambung').waitFor({ timeout: 60_000 })
  await page.getByTestId('jendela-wallet').waitFor({ state: 'detached', timeout: 10_000 }).catch(() => {})
  await page.waitForTimeout(1500)
}

/** Potret satu elemen seutuhnya (lewat potongan halaman penuh, supaya kepala yang menempel tidak menutupinya). */
async function potretElemen(page, pemilih, berkas) {
  const kotak = await page.evaluate((s) => {
    const e = document.querySelector(s)
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { y: Math.floor(r.top + window.scrollY), tinggi: Math.ceil(r.height), lebar: window.innerWidth }
  }, pemilih)
  if (!kotak) return false
  await page.evaluate((y) => window.scrollTo(0, Math.max(0, y - 300)), kotak.y)
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(folder, berkas), fullPage: true, clip: { x: 0, y: kotak.y, width: kotak.lebar, height: kotak.tinggi } })
  return true
}

/** Seluruh halaman dari atas sampai kaki, dipotong TEPAT selebar layar. Tanpa potongan, Playwright ikut memotret
 *  area kosong di kanan: kertas milimeter sengaja direntang lebih lebar dari layar (di peramban ia dipotong tepi
 *  layar dan halaman tidak bisa digulir ke samping; itu diukur terpisah lewat lebarIsi). */
async function potretPenuh(page, nama, umum) {
  await page.screenshot({ path: join(folder, nama), fullPage: true, clip: { x: 0, y: 0, width: umum.lebarJendela, height: umum.tinggiHalaman } })
}

function lapor(nama, data, catat) {
  const baris = { nama, ...data, galatKonsol: [...new Set(catat.galat)], ditolakBukanLocalhost: [...catat.ditolak] }
  hasil.push(baris)
  console.log(`${nama}\n   ${JSON.stringify(baris)}`)
}

// ---------------------------------------------------------------------------------------------------
// 1. Seluruh halaman utama
if (bagian.includes('1')) {
  const daftar = [
    ...[390, 768, 960, 1280, 1440, 1920].map((l) => [l, 'terang', 'en']),
    ...[390, 1440].map((l) => [l, 'terang', 'id']),
    ...[390, 1440].map((l) => [l, 'gelap', 'en']),
  ]
  for (const [lebar, tema, bahasa] of daftar) {
    const { ctx, page, catat } = await buka(lebar, tema, bahasa)
    const nama = `1-utama-${bahasa}-${tema}-${lebar}.png`
    const umum = await ukurUmum(page)
    // layar pertama apa adanya (yang dilihat orang saat halaman dibuka), lalu seluruh halaman
    await page.screenshot({ path: join(folder, nama.replace('.png', '-layar-pertama.png')) })
    await potretPenuh(page, nama, umum)
    lapor(nama, umum, catat)
    await ctx.close()
  }
}

// menu. Menu aktif saat halaman baru dibuka (belum digulir): seharusnya bagian paling atas (#cuaca).
// Dibuka berulang kali karena gejalanya kadang-kadang; tangkapan disimpan hanya untuk yang SALAH.
if (bagian.includes('menu')) {
  for (const lebar of [1440, 1920]) {
    const catatanMenu = []
    for (let i = 1; i <= 10; i++) {
      const { ctx, page } = await buka(lebar, 'terang', 'en')
      const umum = await ukurUmum(page)
      catatanMenu.push(umum.menuAktif)
      if (umum.menuAktif !== '#cuaca') await page.screenshot({ path: join(folder, `menu-aktif-salah-${lebar}-percobaan-${i}.png`) })
      await ctx.close()
    }
    const salah = catatanMenu.filter((m) => m !== '#cuaca').length
    hasil.push({ nama: `menu-aktif-${lebar}`, percobaan: catatanMenu, salah })
    console.log(`menu aktif di ${lebar} px, 10 kali buka: ${catatanMenu.join(' ')} → salah ${salah} dari 10`)
  }
}

// 2. Halaman dokumen
if (bagian.includes('2')) {
  for (const [rute, nm] of [
    ['#/docs/known-weaknesses', 'kelemahan'],
    ['#/docs/audit-summary', 'audit'],
  ])
    for (const lebar of [390, 1440])
      for (const tema of ['terang', 'gelap']) {
        const { ctx, page, catat } = await buka(lebar, tema, 'en', rute)
        const nama = `2-dokumen-${nm}-en-${tema}-${lebar}.png`
        const umum = await ukurUmum(page)
        await potretPenuh(page, nama, umum)
        lapor(nama, umum, catat)
        await ctx.close()
      }
}

// 5. Judul "About" menempel (1440 px)
if (bagian.includes('5')) {
  const { ctx, page, catat } = await buka(1440, 'terang', 'en')
  const ukur = async (bagianTinggi) => {
    await page.evaluate((f) => {
      const s = document.getElementById('tentang')
      window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY + s.getBoundingClientRect().height * f)
    }, bagianTinggi)
    await page.waitForTimeout(400)
    return page.evaluate(() => {
      const bulat = (n) => Math.round(n * 10) / 10
      const j = document.querySelector('#tentang > .judul-kelompok')
      const isi = document.getElementById('kelemahan')
      return {
        gulirY: Math.round(window.scrollY),
        atasJudul: bulat(j.getBoundingClientRect().top),
        bawahJudul: bulat(j.getBoundingClientRect().bottom),
        atasIsiKelemahan: bulat(isi.getBoundingClientRect().top),
        bawahBagianMenempel: bulat(document.querySelector('[data-testid="atas-lengket"]').getBoundingClientRect().bottom),
        posisiJudul: getComputedStyle(j).position,
        judulTerlihat: j.getBoundingClientRect().top >= 0 && j.getBoundingClientRect().bottom <= window.innerHeight,
      }
    })
  }
  const a = await ukur(0.25)
  await page.screenshot({ path: join(folder, '5-about-menempel-1440-seperempat.png') })
  const b = await ukur(0.5)
  await page.screenshot({ path: join(folder, '5-about-menempel-1440-tengah.png') })
  lapor('5-about-menempel-1440-tengah.png', { diSeperempat: a, diTengah: b, judulDiam: Math.abs(a.atasJudul - b.atasJudul) < 1, isiBergulir: Math.abs(a.atasIsiKelemahan - b.atasIsiKelemahan) > 50 }, catat)
  await ctx.close()
}

// 4. Wallet simulasi tersambung
if (bagian.includes('4')) {
  const susunan = [
    [390, 'en'],
    [390, 'id'],
    [1440, 'en'],
    [1440, 'id'],
  ]
  // 4a. keadaan Clear: kepala halaman (belum dan sudah tersambung), lalu bagian Your position
  for (const [lebar, bahasa] of susunan) {
    const { ctx, page, catat } = await buka(lebar, 'terang', bahasa)
    const belum = await ukurKepala(page)
    await page.screenshot({ path: join(folder, `4-kepala-belum-tersambung-${bahasa}-${lebar}.png`), clip: { x: 0, y: 0, width: lebar, height: Math.min(320, TINGGI[lebar]) } })
    await sambungWalletSimulasi(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(300)
    const sudah = await ukurKepala(page)
    await page.screenshot({ path: join(folder, `4-kepala-tersambung-${bahasa}-${lebar}.png`), clip: { x: 0, y: 0, width: lebar, height: Math.min(320, TINGGI[lebar]) } })
    // setelah digulir: tinggi bagian yang menempel
    await page.evaluate(() => document.getElementById('posisi').scrollIntoView())
    await page.waitForTimeout(500)
    const digulir = await ukurKepala(page)
    await page.screenshot({ path: join(folder, `4-posisi-layar-clear-${bahasa}-${lebar}.png`) })
    await page.getByTestId('masukan-setor').waitFor({ timeout: 60_000 }).catch(() => {})
    const adaSetor = (await page.getByTestId('masukan-setor').count()) > 0
    const adaTarik = (await page.getByTestId('masukan-tarik').count()) > 0
    const nama = `4-posisi-clear-${bahasa}-${lebar}.png`
    await potretElemen(page, '#posisi', nama)
    const umum = await ukurUmum(page)
    lapor(
      nama,
      {
        tinggiMenempelBelumTersambung: belum.menempel?.tinggi,
        tinggiMenempelTersambung: sudah.menempel?.tinggi,
        tinggiMenempelTersambungSaatDigulir: digulir.menempel?.tinggi,
        kepalaBelumTersambung: belum,
        kepalaTersambung: sudah,
        formulirSetorAda: adaSetor,
        formulirTarikAda: adaTarik,
        teksBagianSetor: (await page.getByTestId('bagian-setor').innerText()).replace(/\s+/g, ' ').slice(0, 400),
        teksBagianTarik: (await page.getByTestId('bagian-tarik').innerText()).replace(/\s+/g, ' ').slice(0, 400),
        ...umum,
      },
      catat,
    )
    await ctx.close()
  }

  // 4b. keadaan Alert lewat panel simulasi, potret panel risiko, lalu SELALU kembali ke Clear
  try {
    {
      const { ctx, page } = await buka(1440, 'terang', 'en')
      await page.locator('#simulasi > summary').click()
      await page.getByTestId('simulasi-siaga').click()
      await page.getByTestId('log-simulasi').getByText(/alert switch is ON|did not turn on|Failed/).waitFor({ timeout: 300_000 })
      console.log('Panel simulasi (buat Alert):', (await page.getByTestId('log-simulasi').innerText()).split('\n').slice(-1)[0])
      await ctx.close()
    }
    for (const [lebar, bahasa] of susunan) {
      const { ctx, page, catat } = await buka(lebar, 'terang', bahasa)
      await sambungWalletSimulasi(page)
      const muncul = await page
        .getByTestId('panel-risiko')
        .waitFor({ timeout: 60_000 })
        .then(() => true)
        .catch(() => false)
      const nama = `4-panel-risiko-alert-${bahasa}-${lebar}.png`
      if (muncul) await potretElemen(page, '[data-testid="panel-risiko"]', nama)
      await potretElemen(page, '#posisi', `4-posisi-alert-${bahasa}-${lebar}.png`)
      const panel = muncul
        ? await page.evaluate(() => {
            const e = document.querySelector('[data-testid="panel-risiko"]')
            const r = e.getBoundingClientRect()
            return {
              kiri: Math.round(r.left),
              kanan: Math.round(r.right),
              lebar: Math.round(r.width),
              tinggi: Math.round(r.height),
              isiLebihLebar: e.scrollWidth > e.clientWidth + 1,
              teks: e.innerText.replace(/\s+/g, ' ').slice(0, 500),
              tombolNyatakanMati: document.querySelector('[data-testid="panel-risiko"] button')?.disabled ?? null,
            }
          })
        : null
      const umum = await ukurUmum(page)
      lapor(nama, { panelRisikoMuncul: muncul, panel, ...umum }, catat)
      await ctx.close()
    }
  } finally {
    const { ctx, page } = await buka(1440, 'terang', 'en')
    await page.locator('#simulasi > summary').click()
    await page.getByTestId('simulasi-reset').click()
    const kembali = await page
      .waitForFunction(() => document.querySelector('[data-testid="nama-status"]')?.textContent === 'Clear', null, { timeout: 300_000 })
      .then(() => true)
      .catch(() => false)
    await page.waitForTimeout(1500)
    // Sesudah Reset, catatan panel bisa sudah tidak tampil (halaman memuat ulang datanya), jadi dibaca tanpa menunggu lama.
    const catatan = await page
      .getByTestId('log-simulasi')
      .innerText({ timeout: 3000 })
      .then((s) => s.split('\n').slice(-1)[0])
      .catch(() => '(catatan panel tidak tampil lagi)')
    const status = await page.getByTestId('nama-status').innerText({ timeout: 10_000 }).catch(() => '(tidak terbaca)')
    // bukti dari halaman yang BARU dibuka: status dan lampu sirene
    const { ctx: ctx2, page: page2 } = await buka(1440, 'terang', 'en')
    const bukti = { status: await page2.getByTestId('nama-status').innerText(), panelRisiko: await page2.getByTestId('panel-risiko').count(), hitunganSiaga: await page2.getByTestId('hitungan-siaga').count() }
    await ctx2.close()
    console.log('Panel simulasi (Reset):', catatan, '| status sekarang:', status, kembali ? '' : ' <-- BELUM KEMBALI KE CLEAR', '| halaman baru:', JSON.stringify(bukti))
    hasil.push({ nama: 'reset-fork', kembaliKeClear: kembali, catatanPanel: catatan, halamanBaru: bukti })
    await ctx.close()
  }
}

await browser.close()
writeFileSync(join(folder, `hasil-${bagian.join('')}.json`), JSON.stringify(hasil, null, 2))
console.log(`\nSelesai: ${hasil.length} catatan, ditulis ke ${join(folder, `hasil-${bagian.join('')}.json`)}`)
