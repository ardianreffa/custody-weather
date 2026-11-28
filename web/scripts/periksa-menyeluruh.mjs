// PEMERIKSAAN MENYELURUH (sesi 5I) — HANYA memotret, mengukur, dan melaporkan. Tidak menilai lulus/gagal.
// Aturan keamanannya sama dengan tangkap-halaman.mjs: Chromium tanpa layar milik Playwright (bukan Chrome pengguna),
// profil KOSONG baru setiap kali, dan setiap permintaan yang bukan ke 127.0.0.1 / localhost dibatalkan.
// Wallet yang disambungkan HANYA wallet simulasi bawaan fork (tombol "pilih-simulasi-smart-wallet").
//
// Pemakaian (fork lokal dalam keadaan Clear dan `npm run dev` harus berjalan):
//   node scripts/periksa-menyeluruh.mjs                 → semua bagian, hasil di tangkapan/arsip/periksa-5i/ (dipindah di sesi 8C)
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

const ke = process.argv.find((a) => a.startsWith('--ke='))?.slice(5) ?? 'arsip/periksa-5i'
if (!/^(arsip\/)?[a-z0-9-]+$/.test(ke)) throw new Error(`Nama folder tidak dikenali: ${ke}`)
const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'tangkapan', ke)
mkdirSync(folder, { recursive: true })
const bagian = (process.argv.find((a) => a.startsWith('--bagian='))?.slice(9) ?? '1,2,4,5').split(',')

const TINGGI = { 390: 844, 768: 1024, 960: 900, 1280: 900, 1440: 900, 1920: 1080 }
const browser = await chromium.launch({ headless: true })
const hasil = []
/** Yang DINILAI (sejak sesi 5J): kalau daftar ini tidak kosong di akhir, skrip keluar dengan kode 1. */
const gagalNilai = []

/** Halaman baru dengan profil kosong. Galat konsol dan permintaan yang ditolak dicatat PER halaman. */
async function buka(lebar, tema, bahasa, rute = '', skripAwal = null) {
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
  if (skripAwal) await ctx.addInitScript(skripAwal)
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
    const elWallet =
      document.querySelector('[data-testid="kepala"] [data-testid="wallet-tersambung"]') ??
      document.querySelector('[data-testid="kepala"] [data-testid="alamat-pendek"]') ??
      document.querySelector('[data-testid="kepala"] [data-testid="tombol-hubungkan"]')
    const kotakEl = (e) => {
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
      wallet: kotakEl(elWallet),
      walletTersambung: !!document.querySelector('[data-testid="kepala"] [data-testid="wallet-tersambung"], [data-testid="kepala"] [data-testid="alamat-pendek"]'),
      statusAtomik: k('status-atomik'),
      navigasi: k('navigasi'),
      menu: kotakEl(document.querySelector('[data-testid="navigasi"] ul')),
    }
    const celah = (a, c) => (!a || !c ? null : a.bawah <= c.atas || c.bawah <= a.atas ? 'beda baris' : bulat(c.kiri - a.kanan))
    // pasangan yang kotaknya BERTUMPANG (lebih dari setengah piksel di kedua arah)
    const benda = [
      ['logo', b.logo],
      ['menu', b.menu],
      ['bola dunia', b.bahasa],
      ['tema', b.tema],
      ['wallet', b.wallet],
    ].filter(([, v]) => v)
    const bertumpang = []
    for (let i = 0; i < benda.length; i++)
      for (let j = i + 1; j < benda.length; j++) {
        const [na, a] = benda[i]
        const [nc, c] = benda[j]
        const x = Math.min(a.kanan, c.kanan) - Math.max(a.kiri, c.kiri)
        const y = Math.min(a.bawah, c.bawah) - Math.max(a.atas, c.atas)
        if (x > 0.5 && y > 0.5) bertumpang.push(`${na} × ${nc} (${bulat(x)} px)`)
      }
    // data-testid yang muncul lebih dari sekali di halaman (kecuali yang memang berulang per baris atau per titik)
    const hitung = {}
    for (const e of document.querySelectorAll('[data-testid]')) hitung[e.dataset.testid] = (hitung[e.dataset.testid] ?? 0) + 1
    const ganda = Object.entries(hitung)
      .filter(([id, n]) => n > 1 && /^(kepala|logo-teks|navigasi|nav-|tombol-bahasa|tombol-tema|tombol-hubungkan|wallet-|alamat-|status-atomik|tombol-putuskan|atas-lengket|spanduk)/.test(id))
      .map(([id, n]) => `${id}×${n}`)
    return {
      ...b,
      bertumpang,
      testidGanda: ganda,
      keluarLayar: benda.filter(([, v]) => v.kiri < -0.5 || v.kanan > window.innerWidth + 0.5).map(([n]) => n),
      labelWallet: elWallet?.getAttribute('aria-label') ?? null,
      jenisWallet: elWallet ? `${elWallet.tagName.toLowerCase()}[${elWallet.dataset.testid}]${elWallet.getAttribute('href') ? ` → ${elWallet.getAttribute('href')}` : ''}` : null,
      walletDiPosisi: !!document.querySelector('[data-testid="wallet-posisi"]'),
      statusAtomikDi: document.querySelector('[data-testid="status-atomik"]') ? (document.querySelector('[data-testid="status-atomik"]').closest('[data-testid="kepala"]') ? 'kepala' : document.querySelector('[data-testid="status-atomik"]').closest('#posisi') ? 'posisi' : 'lain') : null,
      teksWallet: elWallet?.textContent ?? null,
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
  // desktop: alamat + Disconnect di kepala halaman; susunan ringkas: alamat pendek (tautan ke #posisi)
  await page.locator('[data-testid="wallet-tersambung"], [data-testid="alamat-pendek"]').first().waitFor({ timeout: 60_000 })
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
  // DINILAI di setiap tangkapan (sejak sesi 5J): tidak meluber, tanpa galat konsol, tanpa permintaan ke luar localhost
  const buruk = []
  if (data.meluber === true || (data.elemenLewatTepi?.length ?? 0) > 0) buruk.push('isi meluber ke samping')
  if (baris.galatKonsol.length) buruk.push(`galat konsol: ${baris.galatKonsol.join(' | ').slice(0, 200)}`)
  if (baris.ditolakBukanLocalhost.length) buruk.push(`permintaan ke luar localhost: ${baris.ditolakBukanLocalhost.join(', ')}`)
  if (buruk.length) gagalNilai.push(`${nama}: ${buruk.join('; ')}`)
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

// sebab-menu. MENCARI PENYEBAB menu aktif yang salah (sesi 5J): merekam setiap laporan IntersectionObserver yang
// diterima halaman (bagian mana "masuk"/"keluar" jalur pengamatan, posisinya, dan tinggi dokumen saat itu), lalu
// mencetak rekaman satu kali buka yang BENAR dan satu yang SALAH. Tidak mengubah apa pun di situs.
if (bagian.includes('sebab-menu')) {
  const rekam = () => {
    const Asli = window.IntersectionObserver
    window.__laporan = []
    window.IntersectionObserver = class extends Asli {
      constructor(panggil, opsi) {
        super((isi, p) => {
          window.__laporan.push({
            ms: Math.round(performance.now()),
            tinggiDokumen: document.documentElement.scrollHeight,
            isi: isi.map((e) => `${e.target.id || e.target.tagName}:${e.isIntersecting ? 'MASUK' : 'keluar'}(${Math.round(e.boundingClientRect.top)}..${Math.round(e.boundingClientRect.bottom)})`),
          })
          panggil(isi, p)
        }, opsi)
      }
    }
  }
  const contoh = {}
  for (let i = 1; i <= 12 && !(contoh.benar && contoh.salah); i++) {
    const { ctx, page } = await buka(1920, 'terang', 'en', '', rekam)
    const menu = await page.evaluate(() => document.querySelector('[data-testid="navigasi"] a[aria-current]')?.getAttribute('href') ?? null)
    const laporan = await page.evaluate(() => window.__laporan.filter((l) => l.isi.some((s) => /^(cuaca|posisi|tentang):/.test(s))))
    const jenis = menu === '#cuaca' ? 'benar' : 'salah'
    if (!contoh[jenis]) contoh[jenis] = { percobaan: i, menu, laporan }
    await ctx.close()
  }
  for (const jenis of ['benar', 'salah']) {
    if (!contoh[jenis]) {
      console.log(`(tidak ada contoh yang ${jenis} dalam 12 kali buka)`)
      continue
    }
    console.log(`\nContoh ${jenis.toUpperCase()} (percobaan ${contoh[jenis].percobaan}, menu aktif akhirnya ${contoh[jenis].menu}):`)
    for (const l of contoh[jenis].laporan) console.log(`   ${String(l.ms).padStart(6)} ms | tinggi dokumen ${String(l.tinggiDokumen).padStart(5)} | ${l.isi.join('  ')}`)
  }
  hasil.push({ nama: 'sebab-menu', contoh })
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
    // DINILAI (sesi 5J): harus 0 dari 10
    if (salah > 0) gagalNilai.push(`menu aktif salah ${salah} dari 10 kali buka di ${lebar} px`)
  }
  // satu tangkapan 1920×1080 saat halaman baru dibuka
  {
    const { ctx, page } = await buka(1920, 'terang', 'en')
    await page.screenshot({ path: join(folder, 'menu-1920-baru-dibuka.png') })
    await ctx.close()
  }
  // DINILAI: menu ikut berpindah saat digulir dan saat menu diklik (1440 dan 390 px)
  const aktif = (page) => page.evaluate(() => document.querySelector('[data-testid="navigasi"] a[aria-current]')?.getAttribute('href') ?? null)
  const jumlahAktif = (page) => page.evaluate(() => document.querySelectorAll('[data-testid="navigasi"] a[aria-current]').length)
  for (const lebar of [1440, 390]) {
    const { ctx, page } = await buka(lebar, 'terang', 'en')
    const langkah = []
    const periksa = async (nama, harap) => {
      await page.waitForTimeout(500)
      const dapat = await aktif(page)
      const n = await jumlahAktif(page)
      langkah.push(`${nama}: ${dapat}${dapat === harap && n === 1 ? '' : ` <-- SALAH (harus ${harap}, jumlah tanda ${n})`}`)
      if (dapat !== harap || n !== 1) gagalNilai.push(`menu aktif di ${lebar} px, ${nama}: ${dapat} (harus ${harap})`)
    }
    await periksa('baru dibuka', '#cuaca')
    // digulir (tanpa klik) ke tiap bagian: bagian itu berhenti di bawah kepala yang menempel
    for (const [id, harap] of [
      ['saham', '#cuaca'],
      ['riwayat', '#cuaca'],
      ['posisi', '#posisi'],
      ['tarik', '#posisi'],
      ['tentang', '#tentang'],
      ['kelemahan', '#tentang'],
    ]) {
      await page.evaluate((i) => document.getElementById(i).scrollIntoView(), id)
      await periksa(`gulir ke #${id}`, harap)
      if (id === 'posisi') await page.screenshot({ path: join(folder, `menu-gulir-posisi-${lebar}.png`) })
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await periksa('gulir ke paling bawah', '#tentang')
    await page.evaluate(() => window.scrollTo(0, 0))
    await periksa('kembali ke paling atas', '#cuaca')
    // klik menu
    for (const [nav, harap] of [
      ['nav-posisi', '#posisi'],
      ['nav-tentang', '#tentang'],
      ['nav-cuaca', '#cuaca'],
    ]) {
      await page.getByTestId(nav).click()
      await periksa(`klik ${nav}`, harap)
    }
    console.log(`menu aktif saat digulir dan diklik, ${lebar} px:\n   ${langkah.join('\n   ')}`)
    hasil.push({ nama: `menu-gulir-${lebar}`, langkah })
    await ctx.close()
  }
}

// posisi. "Your position" (sesi 5J), DINILAI: di layar sempit urutannya judul → kartu ringkasan cuaca → isi lain
// (termasuk blok wallet); di ponsel dengan wallet simulasi tersambung: blok wallet ada di bagian itu (tidak
// menempel), tombol Putuskan benar-benar memutus, dan tautan alamat pendek bekerja dari halaman dokumen.
if (bagian.includes('posisi')) {
  const urutan = (page) =>
    page.evaluate(() => {
      const bulat = (n) => Math.round(n * 10) / 10
      const k = (s) => {
        const e = document.querySelector(s)
        if (!e) return null
        const r = e.getBoundingClientRect()
        return { atas: bulat(r.top + window.scrollY), bawah: bulat(r.bottom + window.scrollY), kiri: bulat(r.left), kanan: bulat(r.right) }
      }
      return {
        bagian: k('#posisi'),
        judul: k('#judul-kelompok-posisi'),
        kartu: k('#posisi .ringkas-cuaca'),
        wallet: k('[data-testid="wallet-posisi"]'),
        dompet: k('[data-testid="cuaca-dompet"]'),
        setor: k('[data-testid="bagian-setor"]'),
        tarik: k('[data-testid="bagian-tarik"]'),
        posisiWallet: document.querySelector('[data-testid="wallet-posisi"]') ? getComputedStyle(document.querySelector('[data-testid="wallet-posisi"]')).position : null,
      }
    })
  for (const [lebar, bahasa, sambung] of [
    [390, 'en', false],
    [390, 'id', true],
    [960, 'en', false],
    [960, 'en', true],
    [920, 'en', true],
    [1440, 'en', true],
  ]) {
    const { ctx, page, catat } = await buka(lebar, 'terang', bahasa)
    if (sambung) {
      await sambungWalletSimulasi(page)
      await page.getByTestId('masukan-setor').waitFor({ timeout: 60_000 }).catch(() => {})
    }
    const u = await urutan(page)
    const nama = `posisi-${sambung ? 'tersambung' : 'belum'}-${bahasa}-${lebar}.png`
    await potretElemen(page, '#posisi', nama)
    const salah = []
    if (lebar <= 960) {
      // sempit: judul di atas kartu, kartu di atas isi lain
      const rantai = [['judul', u.judul], ['kartu', u.kartu], ...(u.wallet ? [['blok wallet', u.wallet]] : []), ['posisi dompet', u.dompet], ['setor', u.setor], ['tarik', u.tarik]]
      for (let i = 1; i < rantai.length; i++)
        if (!rantai[i][1] || !rantai[i - 1][1] || rantai[i][1].atas < rantai[i - 1][1].bawah - 0.5) salah.push(`${rantai[i - 1][0]} tidak di atas ${rantai[i][0]}`)
      if (u.judul.atas - u.bagian.atas > 80) salah.push(`judul bukan yang pertama di bagian (${u.judul.atas - u.bagian.atas} px dari atas)`)
    } else {
      // desktop: judul di kolom kiri, kartu di kolom kanan, sejajar atas
      if (!(u.kartu.kiri > u.judul.kiri + 400)) salah.push('kartu tidak di kolom kanan')
      if (Math.abs(u.kartu.atas - u.judul.atas) > 40) salah.push(`kartu tidak sejajar atas dengan judul (${u.kartu.atas} vs ${u.judul.atas})`)
      if (u.wallet) salah.push('blok wallet muncul di Your position pada layar lebar')
    }
    if (sambung && lebar <= 920) {
      if (!u.wallet) salah.push('blok wallet tidak ada di Your position')
      else if (u.posisiWallet !== 'static') salah.push(`blok wallet ${u.posisiWallet} (harus tidak menempel)`)
    }
    if (sambung && lebar > 920 && u.wallet) salah.push('blok wallet muncul padahal kepala halaman memakai susunan lengkap')
    const umum = await ukurUmum(page)
    if (umum.meluber || umum.elemenLewatTepi.length) salah.push('isi meluber')
    if (salah.length) gagalNilai.push(`${nama}: ${salah.join('; ')}`)
    console.log(`${nama} ${salah.length ? 'GAGAL: ' + salah.join('; ') : 'LULUS'} | judul y ${u.judul.atas}, kartu y ${u.kartu.atas}${u.wallet ? `, blok wallet y ${u.wallet.atas}` : ''}, posisi dompet y ${u.dompet?.atas}, setor y ${u.setor?.atas}`)
    lapor(nama, { urutan: u, salah, meluber: umum.meluber }, catat)

    // ponsel ID tersambung: tautan alamat dari halaman dokumen, lalu tombol Putuskan
    if (lebar === 390 && sambung) {
      const s = []
      await page.evaluate(() => (window.location.hash = '#/docs/known-weaknesses'))
      await page.locator('.isi-dokumen').waitFor({ timeout: 30_000 })
      await page.waitForTimeout(400)
      const diDokumen = await page.evaluate(() => ({ tautan: document.querySelector('[data-testid="alamat-pendek"]')?.getAttribute('href') ?? null, blok: !!document.querySelector('[data-testid="wallet-posisi"]') }))
      if (diDokumen.tautan !== '#posisi') s.push(`di halaman dokumen tautan alamat = ${diDokumen.tautan}`)
      await page.screenshot({ path: join(folder, 'dokumen-tersambung-id-390.png'), clip: { x: 0, y: 0, width: 390, height: 200 } })
      await page.getByTestId('alamat-pendek').click()
      await page.getByTestId('wallet-posisi').waitFor({ timeout: 30_000 }).catch(() => {})
      await page.waitForTimeout(1500)
      const sesudahKlik = await page.evaluate(() => ({
        hash: window.location.hash,
        atasBagian: Math.round(document.getElementById('posisi')?.getBoundingClientRect().top ?? -9999),
        bawahMenempel: Math.round(document.querySelector('[data-testid="atas-lengket"]').getBoundingClientRect().bottom),
        blok: !!document.querySelector('[data-testid="wallet-posisi"]'),
        menu: document.querySelector('[data-testid="navigasi"] a[aria-current]')?.getAttribute('href') ?? null,
      }))
      if (sesudahKlik.hash !== '#posisi' || !sesudahKlik.blok) s.push(`klik tautan dari halaman dokumen: ${JSON.stringify(sesudahKlik)}`)
      if (Math.abs(sesudahKlik.atasBagian - sesudahKlik.bawahMenempel) > 40) s.push(`sesudah klik, bagian Your position di y ${sesudahKlik.atasBagian} (bagian menempel berakhir di ${sesudahKlik.bawahMenempel})`)
      await page.screenshot({ path: join(folder, 'dari-dokumen-ke-posisi-id-390.png') })
      // tombol Putuskan
      await page.getByTestId('tombol-putuskan').click()
      const putus = await page
        .getByTestId('tombol-hubungkan')
        .waitFor({ timeout: 30_000 })
        .then(() => true)
        .catch(() => false)
      const sesudahPutus = await page.evaluate(() => ({
        tombol: document.querySelector('[data-testid="tombol-hubungkan"]')?.textContent ?? null,
        blok: !!document.querySelector('[data-testid="wallet-posisi"]'),
        tautan: !!document.querySelector('[data-testid="alamat-pendek"]'),
        status: !!document.querySelector('[data-testid="status-atomik"]'),
      }))
      if (!putus || sesudahPutus.blok || sesudahPutus.tautan || sesudahPutus.status) s.push(`tombol Putuskan tidak memutus: ${JSON.stringify(sesudahPutus)}`)
      console.log(`   tautan dari halaman dokumen: ${JSON.stringify(sesudahKlik)}; sesudah Putuskan: ${JSON.stringify(sesudahPutus)} ${s.length ? 'GAGAL: ' + s.join('; ') : 'LULUS'}`)
      if (s.length) gagalNilai.push(`ponsel ID tersambung: ${s.join('; ')}`)
      hasil.push({ nama: 'tautan-dan-putuskan-id-390', diDokumen, sesudahKlik, sesudahPutus, salah: s })
    }
    await ctx.close()
  }
}

// kepala. Kepala halaman di banyak lebar, wallet belum dan sudah tersambung (sesi 5J). DINILAI di 390 dan 1440 px;
// di lebar lain dilaporkan (untuk menentukan dan memeriksa batas lebar susunan ringkas).
if (bagian.includes('kepala')) {
  const ringkasan = []
  // --lebar=800,840 → hanya lebar itu (untuk mencari batas lebar susunan ringkas)
  const daftarLebar = process.argv.find((a) => a.startsWith('--lebar='))?.slice(8).split(',').map(Number) ?? [360, 390, 640, 768, 960, 1024, 1100, 1200, 1280, 1440]
  for (const lebar of daftarLebar)
    for (const bahasa of ['en', 'id']) {
      const { ctx, page, catat } = await buka(lebar, 'terang', bahasa)
      const belum = await ukurKepala(page)
      const potong = { x: 0, y: 0, width: lebar, height: 200 }
      await page.screenshot({ path: join(folder, `kepala-belum-${bahasa}-${lebar}.png`), clip: potong })
      await sambungWalletSimulasi(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(300)
      const sudah = await ukurKepala(page)
      await page.screenshot({ path: join(folder, `kepala-tersambung-${bahasa}-${lebar}.png`), clip: potong })
      const umum = await ukurUmum(page)
      const salah = []
      for (const [nm, u] of [
        ['belum tersambung', belum],
        ['tersambung', sudah],
      ]) {
        const sentuh = [u.bahasa, u.tema, u.wallet].filter(Boolean).map((v) => v.tinggi)
        const masalah = []
        if (u.bertumpang.length) masalah.push(`bertumpang: ${u.bertumpang.join(', ')}`)
        if (u.keluarLayar.length) masalah.push(`keluar layar: ${u.keluarLayar.join(', ')}`)
        if (u.testidGanda.length) masalah.push(`data-testid ganda: ${u.testidGanda.join(', ')}`)
        if (Math.min(...sentuh) < 43.5) masalah.push(`area sentuh ${Math.min(...sentuh)} px`)
        if (typeof u.celahLogoKeBahasa === 'number' && u.celahLogoKeBahasa < 8) masalah.push(`celah logo ke ikon ${u.celahLogoKeBahasa} px (< 8)`)
        if (lebar === 390 && u.menempel.tinggi > 120) masalah.push(`bagian menempel ${u.menempel.tinggi} px (> 120)`)
        if (lebar === 1440 && Math.abs(u.menempel.tinggi - (nm === 'tersambung' ? 100.9 : 84.8)) > 1)
          masalah.push(`bagian menempel ${u.menempel.tinggi} px, sesi 5I ${nm === 'tersambung' ? 100.9 : 84.8} px`)
        u.masalah = masalah
        // yang DINILAI: 390 dan 1440 px. Lebar lain: dilaporkan.
        if (masalah.length && (lebar === 390 || lebar === 1440)) salah.push(`${nm}: ${masalah.join('; ')}`)
      }
      if (umum.meluber) salah.push('isi meluber')
      if (salah.length) gagalNilai.push(`kepala ${bahasa} ${lebar}: ${salah.join(' | ')}`)
      const baris = (u) => `menempel ${u.menempel.tinggi} px; wallet "${u.teksWallet}" ${u.jenisWallet}; celah logo→ikon ${u.celahLogoKeBahasa}; ${u.masalah.length ? 'MASALAH: ' + u.masalah.join('; ') : 'rapi'}`
      console.log(`kepala ${bahasa} ${lebar} px\n   belum:      ${baris(belum)}\n   tersambung: ${baris(sudah)}; status atomik di ${sudah.statusAtomikDi}; blok wallet di Your position: ${sudah.walletDiPosisi}`)
      ringkasan.push({ lebar, bahasa, belum, sudah })
      lapor(`kepala-tersambung-${bahasa}-${lebar}.png`, { belum, sudah, meluber: umum.meluber }, catat)
      await ctx.close()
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
console.log(gagalNilai.length ? `PENILAIAN GAGAL:\n  ${gagalNilai.join('\n  ')}` : 'Semua yang dinilai LULUS.')
process.exit(gagalNilai.length ? 1 : 0)
