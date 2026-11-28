// TANGKAPAN PER HALAMAN (satu layar 1440×900 untuk tiap bagian utama) — HANYA LOKAL.
// Aturan keamanannya sama dengan tangkap-layar.mjs: Chromium tanpa layar milik Playwright (bukan Chrome pengguna),
// profil KOSONG baru setiap kali, dan setiap permintaan yang bukan ke 127.0.0.1 / localhost dibatalkan.
//
// Pemakaian (fork lokal dan `npm run dev` harus berjalan):
//   node scripts/tangkap-halaman.mjs clear --ke=arsip/sesudah-2
//   node scripts/tangkap-halaman.mjs alert --buat-siaga --ke=arsip/sesudah-2
// (folder bawaan = arsip/sesudah-2; dipindah ke arsip di sesi 8C. Untuk tangkapan baru pakai --ke=nama-baru)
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
const ke = process.argv.find((a) => a.startsWith('--ke='))?.slice(5) ?? 'arsip/sesudah-2'
if (!/^(arsip\/)?[a-z0-9-]+$/.test(ke)) throw new Error(`Nama folder tidak dikenali: ${ke}`)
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

// --bawah → tangkapan halaman utama (terang dan gelap, desktop dan ponsel), dua gambar per keadaan:
//   …-bawah-utama-…png   = satu layar paling bawah (akhir About, kalimat penutup, kaki halaman);
//   …-tentang-utama-…png = seluruh bagian About sampai kaki halaman (gambar tinggi).
// Sekaligus MENGUKUR susunannya (dalam px layar).
// --bawah=dokumen → satu layar paling bawah halaman dokumen #/docs/known-weaknesses (terang, desktop dan ponsel).
// Bahasa: EN dan ID (pilihan bahasa ditulis ke penyimpanan peramban profil kosong itu sebelum halaman dimuat).
// Yang DINILAI (kalau salah, skrip berakhir dengan kode 1):
//   (1) ukuran huruf kalimat penutup = ukuran huruf judul "About" (token --ukuran-kelompok), dalam px;
//   (2) tepi kiri kalimat = tepi kiri teks di bawah garis kaki (selisih paling banyak 1 px);
//   (3) kalimat rata kiri, dan celah antarkata terbesar di tiap baris paling banyak 1,1× spasi biasa
//       (diukur kata demi kata lewat Range.getClientRects);
//   (4) baris terakhir kalimat berisi lebih dari satu kata;
//   (5) garis kaki halaman membentang dari x = 0 sampai lebar jendela;
//   (6) tidak ada isi meluber (tidak ada gulir ke samping);
//   (7) tidak ada latar jingga di bagian About: warna latar yang TERHITUNG dari bagian itu, semua isinya, dan
//       elemen semu ::before/::after-nya tidak ada yang sama dengan jingga (--aksen), dan token --jingga-* tidak ada.
//   (8) kertas milimeter di penutup: membentang dari tepi kiri (x ≤ 0) sampai tepi kanan jendela (bagian yang
//       tampak = 0 sampai lebar jendela); tepi atasnya di atas atau sama dengan tepi atas kalimat; tepi bawahnya =
//       tepi atas garis kaki (selisih paling banyak 1 px); latar terhitungnya memuat pola garis (background-image
//       bukan "none"); disembunyikan dari pembaca layar; garis tegasnya (tiap 40 px) jatuh di tepi kiri isi
//       halaman; dan di halaman utama polanya SAMA dengan kertas milimeter Score history (gambar, ukuran, dan
//       titik asal mendatar yang sama);
//   (9) di bawah garis kaki tidak ada kertas milimeter.
//   (10) topeng dan kesamaran yang terhitung: di ponsel mask-image kertas Score history = none dan opacity kedua
//       kertas sama; di desktop kertas Score history bertopeng dan kertas penutup tidak (kertas penutup tidak
//       pernah bertopeng). Di halaman utama berbahasa Inggris, bagian Score history juga ditangkap
//       (…-riwayat-utama-…png).
// DILAPORKAN saja (tidak dinilai): jumlah baris kalimat EN dan ID, isi tiap baris, dan celah antarkata per baris.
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
          // elemen di kaki halaman yang melewati tepi kanan jendela (seharusnya tidak ada)
          // (elemen hiasan kertas milimeter dikecualikan: ia SENGAJA direntang 3000 px ke kiri dan kanan lalu dipotong
          //  tepi layar. Meluber sungguhan tetap tertangkap lewat lebarIsi = scrollWidth halaman di bawah.)
          const lewat = [...document.querySelectorAll('[data-testid="kaki"] *')].filter(
            (e) => !e.classList.contains('kertas-milimeter') && e.getBoundingClientRect().right > window.innerWidth + 0.5,
          ).length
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
          // ---- (7) LATAR bagian About: warna latar yang terhitung, untuk bagian itu, semua isinya, dan ::before/::after ----
          const ukurWarna = document.createElement('span')
          ukurWarna.style.cssText = 'position:absolute;visibility:hidden;background-color:var(--aksen)'
          document.body.appendChild(ukurWarna)
          const jingga = getComputedStyle(ukurWarna).backgroundColor
          ukurWarna.remove()
          const tentang = document.getElementById('tentang')
          const tembus = (w) => w === 'rgba(0, 0, 0, 0)' || w === 'transparent' || /\/ 0\)$/.test(w)
          const latarAbout = []
          if (tentang) {
            for (const e of [tentang, ...tentang.querySelectorAll('*')]) {
              for (const semu of [null, '::before', '::after']) {
                const g = getComputedStyle(e, semu)
                if (semu && g.content === 'none') continue
                if (!tembus(g.backgroundColor)) latarAbout.push(g.backgroundColor)
                if (g.backgroundImage !== 'none') latarAbout.push(`gambar: ${g.backgroundImage.slice(0, 60)}`)
              }
            }
          }
          const akar = getComputedStyle(document.documentElement)
          const daftarAlamat = el('daftar-alamat')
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
            lebarKalimatPersen: Math.round((kalimat.getBoundingClientRect().width / (kananIsi - kiriIsi)) * 100),
            tepiKiri: { kalimat: kiri(kalimat), teksDiBawahGaris: kiri(teksBawah) },
            jumlahKalimat: document.querySelectorAll('[data-testid="bukan-nasihat"]').length,
            // daftar alamat: sekarang di dalam bagian About, sebelum kalimat penutup, dan tidak di kaki halaman
            alamatDiAbout: daftarAlamat ? !!daftarAlamat.closest('#tentang') : null,
            alamatDiKaki: daftarAlamat ? !!daftarAlamat.closest('[data-testid="kaki"]') : null,
            alamatSebelumKalimat: daftarAlamat ? daftarAlamat.getBoundingClientRect().bottom <= kalimat.getBoundingClientRect().top : null,
            judulAlamat: el('judul-alamat') ? el('judul-alamat').textContent : null,
            // (7) latar About
            warnaJingga: jingga,
            latarAbout: [...new Set(latarAbout)],
            latarJinggaDiAbout: latarAbout.filter((w) => w === jingga).length,
            tokenJingga: ['--jingga-merek', '--jingga-teks', '--jingga-garis'].filter((n) => akar.getPropertyValue(n).trim() !== ''),
            sisaBlokJingga: document.querySelectorAll('.pita, .pita-jingga, .kartu-tentang, [data-testid="blok-jingga"]').length,
            // (8) dan (9) kertas milimeter di penutup
            kertas: (() => {
              const semua = [...document.querySelectorAll('.kertas-milimeter')]
              const kp = el('kertas-penutup')
              if (!kp) return { ada: false, jumlah: semua.length }
              const rk = kp.getBoundingClientRect()
              const gk = getComputedStyle(kp)
              const kr = el('kertas-milimeter') // milik Score history (hanya ada di halaman utama)
              const gr = kr ? getComputedStyle(kr) : null
              const sisa = (n) => ((n % 40) + 40) % 40
              const bawahGaris = el('garis-kaki')
              return {
                ada: true,
                jumlah: semua.length,
                tempat: semua.map((e) => (e.closest('#riwayat') ? 'riwayat' : e.closest('[data-testid="penutup"]') ? 'penutup' : 'LAIN')),
                kiri: bulat(rk.left),
                kanan: bulat(rk.right),
                tampakKiri: bulat(Math.max(0, rk.left)),
                tampakKanan: bulat(Math.min(window.innerWidth, rk.right)),
                atas: bulat(rk.top),
                bawah: bulat(rk.bottom),
                atasKalimat: bulat(kalimat.getBoundingClientRect().top),
                atasGarisKaki: bulat(garis.top),
                berpola: gk.backgroundImage !== 'none',
                ukuranPola: gk.backgroundSize,
                ariaHidden: kp.getAttribute('aria-hidden'),
                // (10) topeng dan kesamaran yang TERHITUNG untuk kedua kertas
                topengPenutup: gk.maskImage ?? gk.webkitMaskImage,
                opacityPenutup: gk.opacity,
                topengRiwayat: gr ? (gr.maskImage ?? gr.webkitMaskImage) : null,
                opacityRiwayat: gr ? gr.opacity : null,
                // jarak dari titik asal pola ke tepi kiri isi halaman, dalam sisa bagi 40 (0 = garis tegas tepat di tepi isi)
                garisTegasKeTepiIsi: bulat(sisa(kiriIsi - rk.left)),
                riwayat: kr
                  ? {
                      asalMendatarSama: Math.abs(kr.getBoundingClientRect().left - rk.left) < 0.5,
                      polaSama: gr.backgroundImage === gk.backgroundImage && gr.backgroundSize === gk.backgroundSize && gr.backgroundPosition === gk.backgroundPosition,
                      garisTegasKeTepiIsi: bulat(sisa(kiriIsi - kr.getBoundingClientRect().left)),
                    }
                  : null,
                // (9) apa pun berpola di dalam bagian bawah garis kaki (elemen itu sendiri dan semua isinya)
                berpolaDiBawahGaris: [bawahGaris, ...bawahGaris.querySelectorAll('*')].filter((e) => e.classList.contains('kertas-milimeter') || getComputedStyle(e).backgroundImage !== 'none').length,
                kertasMelewatiGaris: semua.filter((e) => e.closest('[data-testid="kaki"]') && e.getBoundingClientRect().bottom > garis.top + 1).length,
              }
            })(),
            garisKiri: bulat(garis.left),
            garisKanan: bulat(garis.right),
            tebalGaris: getComputedStyle(el('garis-kaki')).borderTopWidth,
            kiriIsiDiBawahGaris: bulat(el('isi-kaki-bawah').getBoundingClientRect().left + parseFloat(getComputedStyle(el('isi-kaki-bawah')).paddingLeft) - kiriIsi),
            lebarJendela: window.innerWidth,
            lebarIsi: document.documentElement.scrollWidth,
            elemenMelewatiTepi: lewat,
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
        // (2) tepi kiri kalimat = tepi kiri teks di bawah garis kaki
        const selisihTepi = Math.abs(ukur.tepiKiri.kalimat - ukur.tepiKiri.teksDiBawahGaris)
        if (selisihTepi > 1) salah.push(`tepi kiri tidak sama (selisih ${selisihTepi} px): ${JSON.stringify(ukur.tepiKiri)}`)
        // (3) rata kiri di semua layar: setiap baris mulai di tepi kiri isi, tidak rata kiri-kanan, dan spasinya
        //     tidak diregangkan (celah antarkata terbesar paling banyak 1,1× spasi biasa)
        if (!['start', 'left'].includes(ukur.rataKalimat)) salah.push(`kalimat tidak rata kiri (${ukur.rataKalimat})`)
        for (const [i, b] of ukur.barisKalimat.entries()) {
          if (Math.abs(b.kiri) > 1) salah.push(`baris ${i + 1} kalimat tidak mulai di tepi kiri (${b.kiri} px)`)
          if (b.kaliSpasiBiasa > 1.1) salah.push(`baris ${i + 1} kalimat: celah antarkata ${b.celahTerbesarPx} px = ${b.kaliSpasiBiasa}× spasi biasa`)
        }
        // (4) baris terakhir lebih dari satu kata
        if (ukur.barisKalimat[ukur.barisKalimat.length - 1].jumlahKata < 2) salah.push('baris terakhir kalimat hanya satu kata')
        // (5) garis kaki selebar jendela, (6) tidak meluber
        if (ukur.garisKiri !== 0 || ukur.garisKanan !== ukur.lebarJendela) salah.push(`garis kaki ${ukur.garisKiri}..${ukur.garisKanan} (harus 0..${ukur.lebarJendela})`)
        if (ukur.lebarIsi > ukur.lebarJendela || ukur.elemenMelewatiTepi > 0) salah.push('isi MELUBER')
        // (7) tidak ada latar jingga (di halaman dokumen tidak ada bagian About; token dan sisa blok tetap diperiksa)
        if (ukur.latarJinggaDiAbout > 0) salah.push(`ada ${ukur.latarJinggaDiAbout} latar jingga di bagian About`)
        if (ukur.tokenJingga.length) salah.push(`token jingga masih ada: ${ukur.tokenJingga.join(', ')}`)
        if (ukur.sisaBlokJingga > 0) salah.push(`masih ada ${ukur.sisaBlokJingga} elemen blok jingga atau kartu About`)
        // (8) kertas milimeter di penutup
        const k = ukur.kertas
        if (!k.ada) salah.push('kertas milimeter penutup tidak ada')
        else {
          if (k.kiri > 0 || k.kanan < ukur.lebarJendela || k.tampakKiri !== 0 || k.tampakKanan !== ukur.lebarJendela)
            salah.push(`kertas penutup ${k.kiri}..${k.kanan} tidak menutup 0..${ukur.lebarJendela}`)
          if (k.atas > k.atasKalimat) salah.push(`kertas penutup mulai di bawah tepi atas kalimat (${k.atas} > ${k.atasKalimat})`)
          if (Math.abs(k.bawah - k.atasGarisKaki) > 1) salah.push(`kertas penutup berakhir di ${k.bawah}, garis kaki di ${k.atasGarisKaki}`)
          if (!k.berpola) salah.push('kertas penutup tidak berpola (background-image none)')
          if (k.ariaHidden !== 'true') salah.push('kertas penutup tidak disembunyikan dari pembaca layar')
          if (Math.min(k.garisTegasKeTepiIsi, 40 - k.garisTegasKeTepiIsi) > 0.5) salah.push(`garis tegas kertas penutup tidak di tepi kiri isi (sisa ${k.garisTegasKeTepiIsi} px)`)
          if (k.tempat.includes('LAIN')) salah.push('ada kertas milimeter di luar Score history dan penutup')
          if (k.jumlah !== (dokumen ? 1 : 2)) salah.push(`jumlah kertas milimeter ${k.jumlah} (harus ${dokumen ? 1 : 2})`)
          if (!dokumen) {
            if (!k.riwayat) salah.push('kertas milimeter Score history tidak ditemukan')
            else {
              if (!k.riwayat.polaSama) salah.push('pola kertas penutup berbeda dari Score history')
              if (!k.riwayat.asalMendatarSama) salah.push('titik asal mendatar kertas penutup berbeda dari Score history')
            }
          }
          // (9) di bawah garis kaki tidak ada kertas milimeter
          if (k.berpolaDiBawahGaris > 0 || k.kertasMelewatiGaris > 0) salah.push('ada kertas milimeter di bawah garis kaki')
          // (10) topeng dan kesamaran: kertas penutup tidak pernah bertopeng; di ponsel topeng Score history mati
          //      dan kedua kertas sama samarnya; di desktop kertas Score history bertopeng
          if (k.topengPenutup !== 'none') salah.push(`kertas penutup bertopeng (${k.topengPenutup})`)
          if (!dokumen && k.riwayat) {
            if (layar === 'ponsel') {
              if (k.topengRiwayat !== 'none') salah.push(`di ponsel topeng kertas Score history masih aktif (${k.topengRiwayat.slice(0, 60)}…)`)
              if (k.opacityRiwayat !== k.opacityPenutup) salah.push(`di ponsel kesamaran kedua kertas berbeda (riwayat ${k.opacityRiwayat}, penutup ${k.opacityPenutup})`)
            } else if (k.topengRiwayat === 'none') salah.push('di desktop kertas Score history tidak bertopeng')
          }
        }
        if (!dokumen) {
          // daftar alamat kembali ke dalam About, sebelum kalimat penutup; "(local fork)" sekali di judulnya
          if (!ukur.alamatDiAbout || ukur.alamatDiKaki) salah.push('daftar alamat tidak di dalam bagian About')
          if (!ukur.alamatSebelumKalimat) salah.push('daftar alamat tidak sebelum kalimat penutup')
          if (!/\((local fork|fork lokal)\)$/.test(ukur.judulAlamat)) salah.push(`judul alamat tanpa tanda fork: ${ukur.judulAlamat}`)
        } else if (ukur.alamatDiAbout !== null) salah.push('halaman dokumen memuat daftar alamat')
        if (salah.length) gagal.push(`${nama}: ${salah.join('; ')}`)
        await page.screenshot({ path: join(folder, `${nama}.png`) })
        if (!dokumen && bahasa === 'en') {
          // bagian Score history (kertas milimeternya), satu layar
          await page.evaluate(() => document.getElementById('riwayat').scrollIntoView())
          await page.waitForTimeout(400)
          await page.screenshot({ path: join(folder, `${nama.replace('-bawah-', '-riwayat-')}.png`) })
        }
        if (!dokumen) {
          // seluruh bagian About sampai kaki halaman, sebagai satu gambar tinggi
          const atas = await page.evaluate(() => Math.floor(document.getElementById('tentang').getBoundingClientRect().top + window.scrollY))
          const tinggi = await page.evaluate(() => document.documentElement.scrollHeight)
          const lebar = LAYAR[layar].viewport.width
          // Gulir ke sedikit di atas About, supaya kepala halaman yang menempel berada di luar potongan gambar
          // (kalau tidak, ia tercetak di tengah gambar tinggi ini).
          await page.evaluate((y) => window.scrollTo(0, Math.max(0, y - 200)), atas)
          await page.waitForTimeout(300)
          await page.screenshot({ path: join(folder, `${nama.replace('-bawah-', '-tentang-')}.png`), fullPage: true, clip: { x: 0, y: atas, width: lebar, height: tinggi - atas } })
        }
        console.log(`${nama}.png ${salah.length ? 'GAGAL' : 'LULUS'} ${JSON.stringify(ukur)}`)
        // ringkasan yang mudah dibaca: tiap baris kalimat dengan celah antarkata terbesarnya
        console.log(`   huruf ${ukur.hurufKalimat} (About ${ukur.hurufJudulAbout ?? ukur.hurufTokenAbout}), ${ukur.rataKalimat}, spasi biasa ${ukur.spasiBiasaPx} px, ${ukur.jumlahBaris} baris:`)
        for (const [i, b] of ukur.barisKalimat.entries())
          console.log(`   ${i + 1}. "${b.isi}"  celah terbesar ${b.celahTerbesarPx} px = ${b.kaliSpasiBiasa}× spasi biasa${b.kaliSpasiBiasa > 1.1 ? '  <-- LEBIH DARI 1,1×' : ''}`)
        if (ukur.kertas.ada)
          console.log(
            `   kertas penutup: x ${ukur.kertas.kiri}..${ukur.kertas.kanan} (tampak ${ukur.kertas.tampakKiri}..${ukur.kertas.tampakKanan}), y ${ukur.kertas.atas}..${ukur.kertas.bawah}; kalimat mulai y ${ukur.kertas.atasKalimat}; garis kaki y ${ukur.kertas.atasGarisKaki}; pola ${ukur.kertas.ukuranPola}; garis tegas ke tepi isi: sisa ${ukur.kertas.garisTegasKeTepiIsi} px; jumlah kertas ${ukur.kertas.jumlah} (${ukur.kertas.tempat.join(', ')})${ukur.kertas.riwayat ? `; sama dengan Score history: pola ${ukur.kertas.riwayat.polaSama}, asal mendatar ${ukur.kertas.riwayat.asalMendatarSama}` : ''}; di bawah garis: ${ukur.kertas.berpolaDiBawahGaris + ukur.kertas.kertasMelewatiGaris}`,
          )
        if (ukur.kertas.ada)
          console.log(
            `   topeng dan kesamaran: penutup mask-image ${ukur.kertas.topengPenutup}, opacity ${ukur.kertas.opacityPenutup}${ukur.kertas.riwayat ? `; Score history mask-image ${ukur.kertas.topengRiwayat}, opacity ${ukur.kertas.opacityRiwayat}` : ''}`,
          )
        console.log(`   latar terhitung di About:${ukur.latarAbout.length ? ukur.latarAbout.join(' | ') : '(tidak ada; semuanya tembus pandang)'}; jingga = ${ukur.warnaJingga}`)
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
