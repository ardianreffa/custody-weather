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
// Yang DINILAI (kalau salah, skrip berakhir dengan kode 1):
//   (1) ukuran huruf kalimat penutup = ukuran huruf judul "About" (token --ukuran-kelompok), dalam px;
//   (2) tepi kiri kalimat, judul alamat, kolom alamat pertama, versi kontrak, dan teks di bawah garis kaki sama
//       (selisih paling banyak 1 px);
//   (3) DESKTOP: tepi kanan setiap baris kalimat KECUALI baris terakhir = tepi kanan isi halaman (selisih paling
//       banyak 1 px), diukur per baris lewat Range.getClientRects (kata demi kata);
//   (4) DESKTOP: tepi kanan nama dan alamat di kolom alamat kedua = tepi kanan isi halaman (selisih ≤ 1 px);
//       dua kolom alamat sama lebar;
//   (5) DESKTOP: baris terakhir kalimat berisi lebih dari satu kata;
//   (6) garis kaki halaman membentang dari x = 0 sampai lebar jendela;
//   (7) tidak ada isi meluber (tidak ada gulir ke samping).
//   PONSEL: kalimat dan alamat semuanya rata kiri, alamat satu kolom, ditambah (6) dan (7).
// DILAPORKAN saja (tidak dinilai): jumlah baris, isi tiap baris, dan jarak antarkata terbesar per baris
// (dibandingkan dengan lebar spasi biasa pada huruf yang sama).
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
          // Ukuran token --ukuran-kelompok dalam px pada lebar layar ini (elemen ukur sementara, lalu dibuang).
          const ukurToken = document.createElement('span')
          ukurToken.style.cssText = 'position:absolute;visibility:hidden;font-size:var(--ukuran-kelompok)'
          document.body.appendChild(ukurToken)
          const pxToken = getComputedStyle(ukurToken).fontSize
          ukurToken.remove()
          const judulAbout = document.getElementById('judul-kelompok-tentang')
          const gayaKalimat = getComputedStyle(kalimat)
          const gayaAbout = judulAbout ? getComputedStyle(judulAbout) : null
          const kiri = (e) => (e ? bulat(e.getBoundingClientRect().left) : null)
          const teksBawah = el('isi-kaki-bawah').querySelector('p')
          const lebarKolom = kolom.map((x) => bulat(butir.find((li) => Math.round(li.getBoundingClientRect().left) === x).getBoundingClientRect().width))

          // ---- kalimat, BARIS DEMI BARIS: tiap kata diukur dengan Range.getClientRects, lalu dikelompokkan per baris ----
          const simpul = kalimat.firstChild // satu simpul teks
          const teks = simpul.textContent
          const kata = []
          for (const m of teks.matchAll(/\S+/g)) {
            const r = document.createRange()
            r.setStart(simpul, m.index)
            r.setEnd(simpul, m.index + m[0].length)
            const k = r.getClientRects()[0]
            kata.push({ teks: m[0], kiri: k.left, kanan: k.right, atas: Math.round(k.top) })
          }
          const baris = []
          for (const k of kata) {
            const b = baris[baris.length - 1]
            if (b && Math.abs(b.atas - k.atas) < 4) b.kata.push(k)
            else baris.push({ atas: k.atas, kata: [k] })
          }
          // lebar satu spasi biasa pada huruf yang sama (termasuk jarak antarhuruf), diukur di luar kalimat
          const ukurSpasi = document.createElement('span')
          ukurSpasi.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-family:${gayaKalimat.fontFamily};font-weight:${gayaKalimat.fontWeight};font-size:${gayaKalimat.fontSize};letter-spacing:${gayaKalimat.letterSpacing}`
          document.body.appendChild(ukurSpasi)
          ukurSpasi.textContent = 'a b'
          const denganSpasi = ukurSpasi.getBoundingClientRect().width
          ukurSpasi.textContent = 'ab'
          const spasiBiasa = denganSpasi - ukurSpasi.getBoundingClientRect().width
          ukurSpasi.remove()
          const barisKalimat = baris.map((b) => {
            // celah antara satu kata dan kata berikutnya di baris yang sama
            const celah = b.kata.slice(1).map((k, i) => k.kiri - b.kata[i].kanan)
            const terbesar = celah.length ? Math.max(...celah) : 0
            return {
              isi: b.kata.map((k) => k.teks).join(' '),
              jumlahKata: b.kata.length,
              kiri: bulat(b.kata[0].kiri - kiriIsi),
              kananKeTepiIsi: bulat(kananIsi - b.kata[b.kata.length - 1].kanan),
              celahTerbesarPx: bulat(terbesar),
              kaliSpasiBiasa: bulat(terbesar / spasiBiasa),
            }
          })
          // ---- kolom alamat kedua: tepi kanan TULISAN nama dan alamat (bukan kotaknya) ----
          const kananTulisan = (e) => {
            const r = document.createRange()
            r.selectNodeContents(e)
            const kotakTeks = [...r.getClientRects()]
            return Math.max(...kotakTeks.map((k) => k.right))
          }
          const kiriTulisan = (e) => {
            const r = document.createRange()
            r.selectNodeContents(e)
            return Math.min(...[...r.getClientRects()].map((k) => k.left))
          }
          const tulisanAlamat = butir.map((li) => ({
            nama: li.firstElementChild.textContent,
            rata: getComputedStyle(li).textAlign,
            kiriNama: bulat(kiriTulisan(li.children[0]) - kiriIsi),
            kiriAlamat: bulat(kiriTulisan(li.children[1]) - kiriIsi),
            kananNamaKeTepiIsi: bulat(kananIsi - kananTulisan(li.children[0])),
            kananAlamatKeTepiIsi: bulat(kananIsi - kananTulisan(li.children[1])),
          }))
          return {
            bahasaHalaman: document.documentElement.lang,
            hurufKalimat: gayaKalimat.fontSize,
            hurufTokenAbout: pxToken,
            hurufJudulAbout: gayaAbout ? gayaAbout.fontSize : null,
            samaGayaDenganAbout: gayaAbout
              ? ['fontFamily', 'fontWeight', 'letterSpacing', 'lineHeight'].every((s) => gayaKalimat[s] === gayaAbout[s])
              : null,
            rataKalimat: gayaKalimat.textAlign,
            jumlahBaris: barisKalimat.length,
            spasiBiasaPx: bulat(spasiBiasa),
            barisKalimat,
            tulisanAlamat,
            lebarKalimatPersen: Math.round((kalimat.getBoundingClientRect().width / (kananIsi - kiriIsi)) * 100),
            tepiKiri: {
              kalimat: kiri(kalimat),
              judulAlamat: kiri(el('judul-alamat')),
              kolomAlamatPertama: kiri(butir[0]),
              versiKontrak: kiri(el('versi-kontrak')),
              teksDiBawahGaris: kiri(teksBawah),
            },
            judulAlamat: el('judul-alamat') ? el('judul-alamat').textContent : null,
            forkDiBaris: butir.filter((li) => /\(local fork\)|\(fork lokal\)/.test(li.textContent)).length,
            lebarKolom,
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
        // (1) ukuran huruf kalimat = ukuran judul About (token; dan judulnya sendiri kalau ada di halaman ini)
        if (ukur.hurufKalimat !== ukur.hurufTokenAbout) salah.push(`huruf kalimat ${ukur.hurufKalimat}, token About ${ukur.hurufTokenAbout}`)
        if (ukur.hurufJudulAbout && ukur.hurufKalimat !== ukur.hurufJudulAbout) salah.push(`huruf kalimat ${ukur.hurufKalimat}, judul About ${ukur.hurufJudulAbout}`)
        if (ukur.samaGayaDenganAbout === false) salah.push('jenis huruf, tebal, jarak antarhuruf, atau tinggi baris berbeda dari judul About')
        // (2) satu tepi kiri (yang tidak ada di halaman ini, misalnya alamat di halaman dokumen, dilewati)
        const tepi = Object.entries(ukur.tepiKiri).filter(([, v]) => v !== null)
        const selisihTepi = Math.max(...tepi.map(([, v]) => v)) - Math.min(...tepi.map(([, v]) => v))
        if (selisihTepi > 1) salah.push(`tepi kiri tidak sama (selisih ${selisihTepi} px): ${JSON.stringify(ukur.tepiKiri)}`)
        // kalimat: setiap baris mulai di tepi kiri isi
        for (const [i, b] of ukur.barisKalimat.entries()) if (Math.abs(b.kiri) > 1) salah.push(`baris ${i + 1} kalimat tidak mulai di tepi kiri (${b.kiri} px)`)
        if (layar === 'desktop') {
          // (3) setiap baris kecuali yang terakhir menyentuh tepi kanan isi halaman
          if (ukur.rataKalimat !== 'justify') salah.push(`kalimat tidak rata kiri-kanan (${ukur.rataKalimat})`)
          for (const [i, b] of ukur.barisKalimat.slice(0, -1).entries())
            if (Math.abs(b.kananKeTepiIsi) > 1) salah.push(`baris ${i + 1} kalimat berhenti ${b.kananKeTepiIsi} px sebelum tepi kanan`)
          // (5) baris terakhir lebih dari satu kata
          if (ukur.barisKalimat[ukur.barisKalimat.length - 1].jumlahKata < 2) salah.push('baris terakhir kalimat hanya satu kata')
        } else if (ukur.rataKalimat === 'justify' || ukur.rataKalimat === 'right') salah.push(`kalimat di ponsel tidak rata kiri (${ukur.rataKalimat})`)
        // (6) garis kaki selebar jendela, (7) tidak meluber
        if (ukur.garisKiri !== 0 || ukur.garisKanan !== ukur.lebarJendela) salah.push(`garis kaki ${ukur.garisKiri}..${ukur.garisKanan} (harus 0..${ukur.lebarJendela})`)
        if (ukur.lebarIsi > ukur.lebarJendela || ukur.elemenMelewatiTepi > 0) salah.push('isi MELUBER')
        if (!dokumen) {
          // (4) dua kolom sama lebar di desktop, satu kolom di ponsel
          if (ukur.kolomAlamat !== (layar === 'desktop' ? 2 : 1)) salah.push(`alamat ${ukur.kolomAlamat} kolom`)
          if (layar === 'desktop' && Math.abs(ukur.lebarKolom[0] - ukur.lebarKolom[1]) > 1) salah.push(`kolom alamat tidak sama lebar: ${ukur.lebarKolom}`)
          for (const [i, a] of ukur.tulisanAlamat.entries()) {
            const kolomKedua = layar === 'desktop' && i >= 2
            if (kolomKedua) {
              // (4) kolom kedua rata kanan: nama dan alamat berakhir tepat di tepi kanan isi halaman
              if (Math.abs(a.kananNamaKeTepiIsi) > 1) salah.push(`nama ${a.nama} berhenti ${a.kananNamaKeTepiIsi} px sebelum tepi kanan`)
              if (Math.abs(a.kananAlamatKeTepiIsi) > 1) salah.push(`alamat ${a.nama} berhenti ${a.kananAlamatKeTepiIsi} px sebelum tepi kanan`)
            } else {
              // kolom pertama (dan semua butir di ponsel) rata kiri, di tepi kiri isi halaman
              if (Math.abs(a.kiriNama) > 1 || Math.abs(a.kiriAlamat) > 1) salah.push(`${a.nama} tidak mulai di tepi kiri (${a.kiriNama}, ${a.kiriAlamat} px)`)
              if (a.rata === 'right' || a.rata === 'end') salah.push(`${a.nama} rata kanan, seharusnya rata kiri`)
            }
          }
          if (!ukur.alamatSesudahKalimat) salah.push('alamat tidak di bawah kalimat')
          // "(local fork)" sekali di judul (halaman ini fork lokal), tidak diulang di baris
          if (ukur.forkDiBaris !== 0) salah.push(`"(local fork)" masih diulang di ${ukur.forkDiBaris} baris`)
          if (!/\((local fork|fork lokal)\)$/.test(ukur.judulAlamat)) salah.push(`judul alamat tanpa tanda fork: ${ukur.judulAlamat}`)
        } else if (ukur.kolomAlamat !== 0) salah.push('halaman dokumen memuat daftar alamat')
        if (salah.length) gagal.push(`${nama}: ${salah.join('; ')}`)
        await page.screenshot({ path: join(folder, `${nama}.png`) })
        console.log(`${nama}.png ${salah.length ? 'GAGAL' : 'LULUS'} ${JSON.stringify(ukur)}`)
        // ringkasan yang mudah dibaca: tiap baris kalimat dengan celah antarkata terbesarnya
        console.log(`   huruf ${ukur.hurufKalimat} (About ${ukur.hurufJudulAbout ?? ukur.hurufTokenAbout}), ${ukur.rataKalimat}, spasi biasa ${ukur.spasiBiasaPx} px, ${ukur.jumlahBaris} baris:`)
        for (const [i, b] of ukur.barisKalimat.entries())
          console.log(`   ${i + 1}. "${b.isi}"  kanan-ke-tepi ${b.kananKeTepiIsi} px, celah terbesar ${b.celahTerbesarPx} px = ${b.kaliSpasiBiasa}× spasi biasa${b.kaliSpasiBiasa > 2 ? '  <-- LEBIH DARI 2×' : ''}`)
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
