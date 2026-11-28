// @vitest-environment jsdom
// UJI LATAR BAGIAN DAN PENUTUP.
// - Sesi poles 5: kertas milimeter hanya di "Score history" (bagian A, tetap berlaku).
// - Sesi poles 5F: blok jingga dan kartu catatan di "About" DIHAPUS atas keputusan pemilik. Uji lama yang memeriksa
//   blok jingga dan kartu tidak dibuang begitu saja, melainkan diganti uji KEBALIKANNYA (bagian B dan C):
//   tidak ada permukaan jingga di mana pun, isi About tidak di dalam kartu, daftar alamat kembali di dalam About.
// - Penutup (bagian D dan E): kalimat "Not financial advice…" sebesar judul About, rata kiri, tepat sekali di setiap
//   halaman, di atas garis kaki halaman yang selebar layar.
// jsdom tidak menggambar tata letak, jadi yang diperiksa adalah susunan elemen dan aturan gayanya. Bukti di layar:
// tangkapan web/tangkapan/sesudah-5f/ dan angka yang dicetak scripts/tangkap-halaman.mjs --bawah.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PenyediaBahasa } from '../src/lib/bahasa'
import type { Rincian, Ringkasan } from '../src/lib/indeks'
import type { DataRiwayat } from '../src/lib/useRiwayat'
import * as peta from '../src/lib/peta'
import { JARINGAN, SAHAM } from '../src/konfigurasi'
import { PapanCuaca } from '../src/komponen/PapanCuaca'
import { TabelSaham } from '../src/komponen/TabelSaham'
import { RiwayatSkor } from '../src/komponen/RiwayatSkor'
import { Kaki, Tentang } from '../src/komponen/Tentang'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

afterEach(cleanup)

const sini = dirname(fileURLToPath(import.meta.url))
const gaya = readFileSync(join(sini, '..', 'src', 'gaya.css'), 'utf8')
const cekKontras = readFileSync(join(sini, '..', 'scripts', 'cek-kontras.mjs'), 'utf8')
/** Gaya tanpa komentar (catatan Hallmark di awal berkas menyebut nama-nama lama; itu bukan aturan gaya). */
const aturanSaja = gaya.replace(/\/\*[\s\S]*?\*\//g, '')
/** Isi satu aturan CSS (di antara kurung kurawal) untuk sebuah selektor. */
const aturan = (selektor: string) => new RegExp(`(?:^|\\n)${selektor.replace(/[.*+?^$()|[\]\\:#]/g, '\\$&')} \\{([^}]*)\\}`).exec(gaya)?.[1] ?? ''
const berapaKali = (teks: string) => gaya.split(teks).length - 1
/** Isi blok @media untuk layar lebar (desktop). */
const desktop = /@media \(min-width: 961px\) \{([\s\S]*?)\n\}\n/.exec(gaya)?.[1] ?? ''
/** Isi satu aturan di dalam blok desktop itu. */
const aturanDesktop = (selektor: string) =>
  new RegExp(`\\n  ${selektor.replace(/[.*+?^$()|[\]\\:#]/g, '\\$&')} \\{([^}]*)\\}`).exec(desktop)?.[1] ?? ''
/** true kalau `a` muncul lebih dulu daripada `b` di halaman. */
const sebelum = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

const SENIN = Date.UTC(2026, 10, 23, 15, 0) / 1000
const ringkasan: Ringkasan = {
  skor: 0,
  status: 'Cerah',
  waktuUpdateTerakhir: SENIN,
  jumlahBermasalah: 0,
  jumlahSegar: 9,
  hitunganSiaga: 0,
  hitunganPadam: 1,
  siagaAktif: false,
  jumlahPoolLemah: 0,
  pasarBuka: true,
}
const rincian: Rincian[] = SAHAM.map((s) => ({
  simbol: s.simbol,
  token: s.token,
  hargaResmi: 100_00000000n,
  waktuResmi: SENIN - 60,
  hargaPasar: 101_00000000n,
  kedalaman: 9_000_000000n,
  totalPasokan: 0n,
  dihitung: true,
  murah: false,
  dijeda: false,
  bermasalah: false,
  poolLemah: false,
}))
const bungkus = (isi: React.ReactNode, bahasa = 'en') => <PenyediaBahasa awal={bahasa}>{isi}</PenyediaBahasa>
/** Seluruh halaman utama tanpa bagian yang butuh wallet: pembuka, tabel, riwayat, About, kaki. */
const halamanUtama = (bahasa = 'en') =>
  render(
    bungkus(
      <>
        <PapanCuaca r={ringkasan} bursaTutup={false} waktuBlok={SENIN} rincian={rincian} />
        <TabelSaham rincian={rincian} waktuBlok={SENIN} />
        <RiwayatSkor data={{ keadaan: 'tidak-tersedia' }} />
        <Tentang />
        <Kaki />
      </>,
      bahasa,
    ),
  )

// ===================================================================================================
describe('A. kertas milimeter di "Score history"', () => {
  it('ada di bagian riwayat, hanya hiasan (disembunyikan dari pembaca layar), di setiap keadaan data', () => {
    const keadaan: DataRiwayat[] = [{ keadaan: 'tidak-tersedia' }, { keadaan: 'memuat' }, { keadaan: 'siap', butir: [], jumlahUpdate: 0 }]
    for (const data of keadaan) {
      render(bungkus(<RiwayatSkor data={data} />))
      const kertas = within(screen.getByTestId('riwayat-skor')).getByTestId('kertas-milimeter')
      expect(kertas.getAttribute('aria-hidden')).toBe('true')
      expect(kertas.textContent).toBe('')
      cleanup()
    }
  })

  // Sesi poles 5G: dulu "hanya di bagian riwayat"; sekarang TEPAT DUA tempat: Score history dan penutup.
  it('TEPAT dua tempat: Score history dan penutup. Tidak ada di halaman pembuka, tabel saham, dan About', () => {
    render(
      bungkus(
        <>
          <PapanCuaca r={ringkasan} bursaTutup={false} waktuBlok={SENIN} rincian={rincian} />
          <TabelSaham rincian={rincian} waktuBlok={SENIN} />
          <RiwayatSkor data={{ keadaan: 'tidak-tersedia' }} />
          <Tentang />
          <Kaki />
        </>,
      ),
    )
    const semua = [...document.querySelectorAll('.kertas-milimeter')] as HTMLElement[]
    expect(semua).toHaveLength(2)
    expect(semua.map((e) => e.dataset.testid)).toEqual(['kertas-milimeter', 'kertas-penutup'])
    expect(semua[0].closest('#riwayat')).toBe(screen.getByTestId('riwayat-skor'))
    expect(semua[1].closest('[data-testid="penutup"]')).toBe(screen.getByTestId('penutup'))
    // tidak ada di halaman pembuka, tabel saham, dan About
    for (const wadah of [document.querySelector('.pembuka'), screen.getByTestId('batang-selisih'), screen.getByTestId('kelompok-tentang')]) {
      expect(wadah).toBeTruthy()
      expect(wadah!.querySelector('.kertas-milimeter')).toBeNull()
    }
    // tanpa bagian riwayat dan tanpa kaki halaman: tidak ada sama sekali
    cleanup()
    render(
      bungkus(
        <>
          <PapanCuaca r={ringkasan} bursaTutup={false} waktuBlok={SENIN} rincian={rincian} />
          <TabelSaham rincian={rincian} waktuBlok={SENIN} />
          <Tentang />
        </>,
      ),
    )
    expect(document.querySelector('.kertas-milimeter')).toBeNull()
  })

  it('di kode sumber, kertas milimeter hanya dipasang di dua komponen: RiwayatSkor dan kaki halaman (bukan di "Your position" atau lainnya)', () => {
    // "Your position" (CuacaDompet, Setor, Tarik, RingkasCuaca) butuh wallet untuk dirender, jadi diperiksa di sumbernya;
    // seluruh aplikasi termasuk bagian itu diperiksa juga di test/visual-fork.test.tsx.
    const folder = join(sini, '..', 'src', 'komponen')
    const pemakai = [
      'App.tsx',
      'komponen/Barometer.tsx',
      'komponen/BatangSelisih.tsx',
      'komponen/CaraKerja.tsx',
      'komponen/CuacaDompet.tsx',
      'komponen/HalamanDokumen.tsx',
      'komponen/JendelaWallet.tsx',
      'komponen/Kepala.tsx',
      'komponen/LampuSirene.tsx',
      'komponen/Lanjutan.tsx',
      'komponen/MenuBahasa.tsx',
      'komponen/Navigasi.tsx',
      'komponen/PanelSimulasi.tsx',
      'komponen/PapanCuaca.tsx',
      'komponen/PetaStasiun.tsx',
      'komponen/RingkasCuaca.tsx',
      'komponen/RiwayatSkor.tsx',
      'komponen/Setor.tsx',
      'komponen/TabelSaham.tsx',
      'komponen/Tarik.tsx',
      'komponen/Tentang.tsx',
    ].filter((berkas) => readFileSync(join(folder, '..', berkas), 'utf8').includes('className="kertas-milimeter"'))
    expect(pemakai).toEqual(['komponen/RiwayatSkor.tsx', 'komponen/Tentang.tsx'])
    // di Tentang.tsx pemakainya adalah kaki halaman (penutup), bukan bagian About
    const tentang = readFileSync(join(folder, 'Tentang.tsx'), 'utf8')
    expect(tentang.split('className="kertas-milimeter"')).toHaveLength(2)
    expect(tentang.indexOf('className="kertas-milimeter"')).toBeGreaterThan(tentang.indexOf('export function Kaki'))
  })

  it('gaya: SATU aturan bersama untuk polanya (8 px halus, 40 px tegas, keluarga kertas, selebar layar)', () => {
    const k = aturan('.kertas-milimeter')
    expect(k).toMatch(/linear-gradient\(var\(--kisi\) 1px, transparent 1px\) 0 0 \/ 8px 8px/)
    expect(k).toMatch(/linear-gradient\(90deg, var\(--kisi\) 1px, transparent 1px\) 0 0 \/ 8px 8px/)
    expect(k).toMatch(/linear-gradient\(var\(--garis\) 1px, transparent 1px\) 0 0 \/ 40px 40px/)
    expect(k).toMatch(/linear-gradient\(90deg, var\(--garis\) 1px, transparent 1px\) 0 0 \/ 40px 40px/)
    // tepi ke tepi: jauh melewati wadah di kiri dan kanan (dipotong oleh tepi layar)
    expect(k).toMatch(/left:\s*-3000px/)
    expect(k).toMatch(/right:\s*-3000px/)
    expect(k).toMatch(/top:\s*0/)
    expect(k).toMatch(/bottom:\s*0/)
    // di belakang isi, dan tidak memakai jingga atau warna status
    expect(k).toMatch(/z-index:\s*-1/)
    expect(k).not.toMatch(/aksen|jingga|siaga|waspada|cerah|oklch/)
    // BUKAN salinan kedua: pola itu tertulis tepat sekali di seluruh gaya
    expect(berapaKali('linear-gradient(var(--garis) 1px, transparent 1px) 0 0 / 40px 40px')).toBe(1)
    expect(berapaKali('linear-gradient(90deg, var(--garis) 1px, transparent 1px) 0 0 / 40px 40px')).toBe(1)
    expect(berapaKali('linear-gradient(90deg, var(--kisi) 1px, transparent 1px) 0 0 / 8px 8px')).toBeGreaterThanOrEqual(1)
    expect([...aturanSaja.matchAll(/(?:^|\n)\.kertas-milimeter \{/g)]).toHaveLength(1)
    // kedua wadah diperlakukan sama (satu aturan untuk keduanya), supaya kertasnya berada di belakang isi
    expect(/\.penutup,\n\.lembar\.riwayat \{\s*position:\s*relative;\s*isolation:\s*isolate;/.test(gaya)).toBe(true)
  })

  it('topeng "makin samar di belakang kolom kiri" tetap HANYA milik Score history', () => {
    // aturan bersama tidak punya topeng; topeng ada di aturan khusus riwayat
    expect(aturan('.kertas-milimeter')).not.toMatch(/mask/)
    const riwayat = aturan('.riwayat > .kertas-milimeter')
    expect(riwayat).toMatch(/mask-image:\s*linear-gradient/)
    expect(riwayat).toMatch(/border-bottom:\s*1px solid var\(--garis\)/)
    // topeng desktop itu tertulis tepat sekali; satu-satunya aturan lain tentang topeng adalah "mask-image: none" di
    // layar sempit (yang mematikannya)
    expect([...aturanSaja.matchAll(/mask-image:\s*linear-gradient/g)].length).toBe(2) // garis angin pembuka + riwayat
    expect(aturanSaja).not.toMatch(/\.penutup[^{}]*\{[^}]*mask/)
    expect(aturanSaja).not.toMatch(/kertas-penutup/)
  })

  // Sesi poles 5H: di sesi 5G topeng pindah ke selektor dua kelas, sehingga "mask-image: none" satu kelas di blok
  // layar sempit kalah kuat dan topeng tetap aktif di ponsel (terukur di peramban). Uji ini menjaga supaya tidak terulang.
  it('layar sempit (≤ 960 px): topeng Score history dimatikan dengan selektor yang SEKUAT aturan topengnya; kedua kertas sama samarnya', () => {
    // isi blok @media (max-width: 960px), dicari dengan menghitung kurung kurawal
    const awal = aturanSaja.indexOf('@media (max-width: 960px) {')
    expect(awal).toBeGreaterThan(-1)
    expect(aturanSaja.indexOf('@media (max-width: 960px) {', awal + 1)).toBe(-1) // hanya ada satu blok itu
    let dalam = 0
    let akhir = -1
    for (let i = aturanSaja.indexOf('{', awal); i < aturanSaja.length; i++) {
      if (aturanSaja[i] === '{') dalam++
      else if (aturanSaja[i] === '}' && --dalam === 0) {
        akhir = i
        break
      }
    }
    expect(akhir).toBeGreaterThan(awal)
    const sempit = aturanSaja.slice(awal, akhir)
    const diSempit = (selektor: string) =>
      [...sempit.matchAll(new RegExp(`\\n\\s*${selektor.replace(/[.*+?^$()|[\]\\:#>]/g, '\\$&')} \\{([^}]*)\\}`, 'g'))].map((m) => m[1])

    // selektor aturan topeng desktop (satu-satunya aturan kertas milimeter yang memberi topeng)
    const bertopeng = [...aturanSaja.matchAll(/(?:^|\n)\s*([^{}\n]*kertas-milimeter[^{}\n]*) \{[^}]*mask-image:\s*linear-gradient[^}]*\}/g)].map((m) => m[1].trim())
    expect(bertopeng).toEqual(['.riwayat > .kertas-milimeter'])
    // di blok layar sempit ada aturan dengan selektor yang PERSIS sama, yang mematikan topeng itu
    const mati = diSempit(bertopeng[0])
    expect(mati).toHaveLength(1)
    expect(mati[0]).toMatch(/mask-image:\s*none/)
    // …dan aturan itu ditulis SESUDAH aturan topengnya (sama kuat, jadi yang belakangan yang menang)
    expect(awal).toBeGreaterThan(aturanSaja.search(/\.riwayat > \.kertas-milimeter \{[^}]*mask-image:\s*linear-gradient/))
    // tanpa !important, dan tidak mengubah kesamaran sendiri-sendiri: opacity hanya dari aturan bersama
    expect(mati[0]).not.toMatch(/important|opacity/)
    const bersama = diSempit('.kertas-milimeter')
    expect(bersama).toHaveLength(1)
    expect(bersama[0]).toMatch(/opacity:\s*0\.6/)
    expect(bersama[0]).toMatch(/mask-image:\s*none/)
    expect(bersama[0]).not.toMatch(/important/)
    // tidak ada aturan lain di gaya yang memberi kertas milimeter kesamaran berbeda
    expect([...aturanSaja.matchAll(/kertas-milimeter[^{}]*\{[^}]*opacity/g)]).toHaveLength(1)
    expect(aturanSaja).not.toMatch(/kertas-milimeter[^{}]*\{[^}]*!important/)
    // desktop tidak berubah: aturan topeng di luar blok layar sempit masih ada
    expect(aturan('.riwayat > .kertas-milimeter')).toMatch(/mask-image:\s*linear-gradient/)
  })
})

// ===================================================================================================
describe('A2. kertas milimeter di penutup (sesi poles 5G)', () => {
  it('hanya hiasan: disembunyikan dari pembaca layar, tanpa isi', () => {
    render(bungkus(<Kaki />))
    const kertas = screen.getByTestId('kertas-penutup')
    expect(kertas.getAttribute('aria-hidden')).toBe('true')
    expect(kertas.textContent).toBe('')
    expect(kertas.children).toHaveLength(0)
  })

  it('berada di dalam kaki halaman, di penutup, SEBELUM garis kaki; di bawah garis tidak ada kertas milimeter', () => {
    render(bungkus(<Kaki />))
    const kertas = screen.getByTestId('kertas-penutup')
    expect(kertas.closest('[data-testid="kaki"]')).toBe(screen.getByTestId('kaki'))
    expect(kertas.parentElement).toBe(screen.getByTestId('penutup'))
    expect(sebelum(kertas, screen.getByTestId('garis-kaki'))).toBe(true)
    expect(sebelum(kertas, screen.getByTestId('bukan-nasihat'))).toBe(true) // latar dulu, lalu kalimat di atasnya
    // garis kaki dan seluruh isinya tidak memuat kertas milimeter
    expect(screen.getByTestId('garis-kaki').querySelector('.kertas-milimeter')).toBeNull()
    expect(screen.getByTestId('garis-kaki').classList.contains('kertas-milimeter')).toBe(false)
    // penutup langsung disusul garis kaki, jadi kertas berhenti tepat di garis itu
    expect(screen.getByTestId('penutup').parentElement?.nextElementSibling).toBe(screen.getByTestId('garis-kaki'))
    expect(aturan('.kaki-bawah')).not.toMatch(/margin/)
    expect(aturan('.kaki-bawah')).not.toMatch(/background/)
  })

  it('memakai pola bersama yang SAMA dengan Score history: kelas yang sama, tanpa gaya tambahan sendiri', () => {
    render(
      bungkus(
        <>
          <RiwayatSkor data={{ keadaan: 'tidak-tersedia' }} />
          <Kaki />
        </>,
      ),
    )
    const riwayat = screen.getByTestId('kertas-milimeter')
    const penutup = screen.getByTestId('kertas-penutup')
    expect(penutup.className).toBe('kertas-milimeter')
    expect(riwayat.className).toBe('kertas-milimeter')
    expect(penutup.getAttribute('style')).toBeNull()
    expect(riwayat.getAttribute('style')).toBeNull()
    expect(penutup.tagName).toBe(riwayat.tagName)
  })

  it('posisi pola sama: wadah penutup mulai tepat di tepi kiri isi halaman, seperti bagian riwayat', () => {
    render(bungkus(<Kaki />))
    // .isi-kaki (lebar dan tepi isi halaman) membungkus .penutup; .penutup sendiri tidak punya tepi samping,
    // jadi tepi kirinya = tepi kiri isi halaman, dan kertas direntang 3000 px (kelipatan 40 dan 8) dari sana
    const penutup = screen.getByTestId('penutup')
    expect(penutup.className).toBe('penutup')
    expect(penutup.parentElement?.className).toBe('isi-kaki')
    for (const blok of [...gaya.matchAll(/(?:^|\n)\s*\.penutup \{([^}]*)\}/g)].map((m) => m[1]))
      expect(blok).not.toMatch(/padding:\s|padding-left|padding-right|margin|max-width/)
    expect(3000 % 40).toBe(0)
    expect(3000 % 8).toBe(0)
    // bagian riwayat juga tidak punya tepi samping sendiri (tepinya dari .halaman)
    for (const blok of [...gaya.matchAll(/(?:^|\n)\s*\.lembar\.riwayat \{([^}]*)\}/g)].map((m) => m[1]))
      expect(blok).not.toMatch(/padding-left|padding-right|margin/)
    // (ukuran sebenarnya di layar diperiksa scripts/tangkap-halaman.mjs --bawah, syarat 8)
  })

  it('ada juga di halaman dokumen: kaki halaman dirender di semua halaman, dan selalu membawa kertas penutup', () => {
    // halaman dokumen hanya memuat kepala, isi dokumen, dan kaki halaman (lihat App.tsx; seluruh aplikasi di rute
    // #/docs/... diperiksa di test/dokumen.test.tsx)
    render(bungkus(<Kaki />, 'id'))
    expect(screen.getAllByTestId('kertas-penutup')).toHaveLength(1)
    expect(document.querySelectorAll('.kertas-milimeter')).toHaveLength(1)
  })

  it('warna teks dan latar kertas tidak berubah: kalimat tetap tinta, penutup tanpa warna latar sendiri', () => {
    expect(aturan('.kalimat-penutup')).toMatch(/color:\s*var\(--teks\)/)
    for (const blok of [...gaya.matchAll(/(?:^|\n)\s*\.penutup \{([^}]*)\}/g)].map((m) => m[1])) expect(blok).not.toMatch(/background|color/)
    // kertas milimeter hanya menambah garis keluarga kertas di atas latar yang sama (tidak ada warna latar padat)
    expect(aturan('.kertas-milimeter')).not.toMatch(/background-color|var\(--latar|var\(--kartu/)
    // pasangan kontras kalimat (tinta di atas kertas) tetap diukur pengukur kontras
    expect(cekKontras).toContain("['teks', 'latar']")
  })
})

// ===================================================================================================
describe('B. TIDAK ada permukaan jingga di mana pun (sesi poles 5F; dulu: blok jingga di About)', () => {
  it('token permukaan jingga tidak ada lagi: --jingga-merek, --jingga-teks, --jingga-garis', () => {
    for (const token of ['--jingga-merek', '--jingga-teks', '--jingga-garis']) expect(berapaKali(token), token).toBe(0)
    // tidak ada token warna lain yang namanya memuat "jingga"
    expect(aturanSaja).not.toMatch(/--[\w-]*jingga/)
    // pasangan kontrasnya juga sudah dihapus dari pengukur kontras
    expect(cekKontras).not.toMatch(/jingga/)
  })

  it('jingga (--aksen) HANYA untuk ajakan dan merek: tombol utama, penanda menu aktif, cincin stasiun terpilih', () => {
    // setiap aturan yang memakai --aksen, dengan selektornya
    const pemakai = [...aturanSaja.matchAll(/\n([^\n{}]+) \{[^}]*var\(--aksen\)[^}]*\}/g)].map((m) => m[1].trim())
    // (aturan cincin stasiun punya dua selektor; yang tertangkap adalah baris selektor terakhirnya)
    // Sesi 8B: tombol aksi meja kasir yang belum bisa dipakai bergaris putus-putus jingga (keputusan pemilik).
    expect(pemakai.sort()).toEqual(
      [
        '.cincin-pilih',
        '.navigasi a[aria-current]',
        ".stasiun[aria-pressed='true'] .ikon-bentuk",
        '.tombol-utama',
        '.tombol-utama:hover:not(:disabled)',
        '.tombol-utama.tombol-aksi:disabled',
      ].sort(),
    )
    // jingga PUDAR (sesi 8B) hanya dipakai di satu aturan: isian tombol aksi yang belum bisa dipakai
    const pudar = [...aturanSaja.matchAll(/\n([^\n{}]+) \{[^}]*var\(--aksen-pudar\)[^}]*\}/g)].map((m) => m[1].trim())
    expect(pudar).toEqual(['.tombol-utama.tombol-aksi:disabled'])
    // cincin fokus memakai tokennya sendiri (--fokus), hanya sebagai garis luar
    const fokus = [...aturanSaja.matchAll(/([a-z-]+):[^;{}]*var\(--fokus\)/g)].map((m) => m[1])
    expect(fokus.length).toBeGreaterThan(0)
    expect(new Set(fokus)).toEqual(new Set(['outline']))
    // jingga sebagai LATAR hanya ada di tombol utama (isian tombol), tidak di bagian mana pun
    const sebagaiLatar = [...aturanSaja.matchAll(/\n([^\n{}]+) \{[^}]*background[^;{}]*var\(--aksen\)[^}]*\}/g)].map((m) => m[1].trim())
    expect(sebagaiLatar.sort()).toEqual(['.tombol-utama', '.tombol-utama:hover:not(:disabled)'])
  })

  it('aturan gaya blok jingga dan kartu About sudah tidak ada', () => {
    for (const nama of ['.pita', '.pita-jingga', '.pita-belah', '.angin-jingga', '.tumpukan-kartu', '.kartu-tentang', '.badan-kartu', '.alamat-kontrak'])
      expect(aturanSaja.includes(`${nama} {`) || aturanSaja.includes(`${nama}::`) || aturanSaja.includes(`${nama} `), nama).toBe(false)
    // dan fungsi garis angin untuk blok jingga sudah dibuang dari lib/peta.ts
    expect('garisTenang' in peta).toBe(false)
  })

  it('di seluruh halaman utama tidak ada elemen blok jingga, garis angin jingga, atau kartu About', () => {
    halamanUtama()
    for (const idUji of ['blok-jingga', 'pita-belah', 'angin-jingga', 'alamat-kontrak']) expect(screen.queryByTestId(idUji), idUji).toBeNull()
    expect(document.querySelector('.pita, .pita-jingga, .kartu-tentang, .badan-kartu, .tumpukan-kartu')).toBeNull()
    expect(document.querySelector('[data-testid^="kartu-tentang-"]')).toBeNull()
    // satu-satunya garis angin latar yang tersisa adalah milik halaman pembuka
    expect(screen.getAllByTestId('latar-angin')).toHaveLength(1)
    expect(screen.getByTestId('latar-angin').closest('#tentang')).toBeNull()
  })

  it('bagian About tidak punya latar sendiri: aturan #tentang hanya mengatur jarak dan susunan', () => {
    expect(aturan('#tentang')).toMatch(/^\s*padding:\s*5rem 0;\s*$/)
    for (const s of ['#tentang h3', '#tentang .cara-kerja h3']) expect(aturan(s), s).not.toMatch(/background|box-shadow|border/)
    // tidak ada aturan mana pun yang memberi latar pada #tentang atau anak-anaknya
    expect(aturanSaja).not.toMatch(/#tentang[^{}]*\{[^}]*background/)
    expect(aturanSaja).not.toMatch(/#tentang[^{}]*::(before|after)/)
  })
})

// ===================================================================================================
describe('C. About kembali di atas kertas biasa: tanpa kartu, daftar alamat di dalamnya (sesi poles 5F)', () => {
  const tampil = (bahasa = 'en') => render(bungkus(<Tentang />, bahasa))

  it('isi About TIDAK berada di dalam kartu: semua anak langsung bagian About, sub-judul <h3> biasa', () => {
    tampil()
    const tentang = screen.getByTestId('kelompok-tentang')
    // urutan anak langsung: judul, cara kerja, lalu pasangan sub-judul + isi, bagian Bukti (sesi 8E, satu
    // pembungkus), lalu versi kontrak
    expect([...tentang.children].map((e) => e.tagName)).toEqual(['H2', 'DIV', 'H3', 'P', 'H3', 'UL', 'H3', 'UL', 'H3', 'UL', 'DIV', 'P'])
    expect(tentang.querySelector('article, .kepala-catatan')).toBeNull()
    const judul = [...tentang.querySelectorAll('h3')]
    expect(judul.map((h) => h.textContent)).toEqual([
      'How it works',
      'About and known weaknesses',
      'Known weaknesses (summary)',
      'Full documents (English translations of the Indonesian originals)',
      `Contract addresses ${en.tentang.alamatFork}`,
      en.bukti.judul,
    ])
    // sub-judul tidak dibungkus apa pun selain bagian About (cara kerja punya pembungkusnya sendiri sejak dulu;
    // bagian Bukti, sesi 8E, juga punya pembungkus sendiri tanpa kartu)
    for (const h of judul.slice(1, -1)) expect(h.parentElement, h.textContent ?? '').toBe(tentang)
    expect(judul.at(-1)!.parentElement).toBe(screen.getByTestId('bukti'))
    expect(judul[0].parentElement).toBe(screen.getByTestId('cara-kerja'))
    expect(screen.getByTestId('cara-kerja').tagName).toBe('DIV')
    expect(within(tentang).getByRole('heading', { level: 2 }).textContent).toBe('About')
  })

  it('data-testid yang ada sejak sebelum sesi poles 5 tetap ada, semuanya di dalam bagian About', () => {
    tampil()
    const tentang = screen.getByTestId('kelompok-tentang')
    for (const idUji of ['cara-kerja', 'langkah-1', 'langkah-2', 'langkah-3', 'daftar-kelemahan', 'dokumen-lengkap', 'daftar-alamat', 'versi-kontrak'])
      expect(within(tentang).getByTestId(idUji), idUji).toBeTruthy()
    expect(within(tentang).getByTestId('daftar-kelemahan').querySelectorAll('li')).toHaveLength(en.tentang.kelemahan.length)
    expect(within(tentang).getByTestId('dokumen-lengkap').querySelectorAll('a')).toHaveLength(2)
    expect(within(tentang).getByTestId('versi-kontrak').textContent).toBe('Contracts: v1-locked')
  })

  it('tautan pagar tetap bekerja: #cara-kerja dan #kelemahan adalah <h3> di About; kaki halaman tetap menaut ke sana', () => {
    tampil()
    for (const idJudul of ['cara-kerja', 'kelemahan', 'judul-tentang', 'judul-dokumen', 'judul-alamat']) {
      const el = document.getElementById(idJudul)!
      expect(el, idJudul).toBeTruthy()
      expect(el.tagName, idJudul).toBe('H3')
      expect(el.closest('#tentang'), idJudul).toBeTruthy()
    }
    cleanup()
    render(bungkus(<Kaki />))
    expect(within(screen.getByTestId('kaki')).getByText('Known weaknesses').getAttribute('href')).toBe('#kelemahan')
  })

  it('daftar alamat berada DI DALAM bagian About, SEBELUM kalimat penutup, dan tidak di kaki halaman', () => {
    halamanUtama()
    const daftar = screen.getByTestId('daftar-alamat')
    expect(screen.getAllByTestId('daftar-alamat')).toHaveLength(1)
    expect(daftar.closest('#tentang')).toBe(screen.getByTestId('kelompok-tentang'))
    expect(daftar.closest('[data-testid="kaki"]')).toBeNull()
    expect(daftar.closest('[data-testid="penutup"]')).toBeNull()
    expect(sebelum(daftar, screen.getByTestId('bukan-nasihat'))).toBe(true)
    expect(sebelum(screen.getByTestId('versi-kontrak'), screen.getByTestId('bukan-nasihat'))).toBe(true)
    // empat baris: nama lalu alamat dengan huruf mono
    const baris = [...daftar.querySelectorAll('li')]
    expect(baris.map((li) => li.firstElementChild?.textContent)).toEqual(['IndeksCuaca', 'PintuCuaca', 'USDC', 'Aave V4 Mag-7 Spoke'])
    for (const li of baris) {
      expect(li.querySelector('.mono')?.textContent).toMatch(/^0x[0-9a-fA-F]{40}$/)
      expect(li.children).toHaveLength(2)
    }
    // sesudah daftar: bagian Bukti (sesi 8E), lalu versi kontrak; versi tetap ada juga di bawah garis kaki halaman
    expect(daftar.nextElementSibling).toBe(screen.getByTestId('bukti'))
    expect(screen.getByTestId('bukti').nextElementSibling).toBe(screen.getByTestId('versi-kontrak'))
    expect(screen.getByTestId('garis-kaki').textContent).toMatch(/Contracts: v1-locked/)
  })

  it('"(local fork)" SEKALI di judul daftar alamat (fork), tidak di tiap baris; memakai teks alamatFork kedua bahasa', () => {
    expect(JARINGAN.simulasi).toBe(true)
    for (const [bahasa, teks] of [
      ['en', en],
      ['id', id],
    ] as const) {
      tampil(bahasa)
      const judul = screen.getByTestId('judul-alamat')
      expect(judul.tagName).toBe('H3')
      expect(judul.textContent).toBe(`${teks.tentang.alamat} ${teks.tentang.alamatFork}`)
      expect(within(judul).getByTestId('tanda-fork').textContent).toBe(teks.tentang.alamatFork)
      expect(screen.getByTestId('daftar-alamat').getAttribute('aria-labelledby')).toBe(judul.id)
      // sekali di seluruh bagian About, dan tidak di dalam daftar
      expect((screen.getByTestId('kelompok-tentang').textContent ?? '').split(teks.tentang.alamatFork).length - 1).toBe(1)
      expect(screen.getByTestId('daftar-alamat').textContent).not.toContain(teks.tentang.alamatFork)
      expect(screen.getByTestId('daftar-alamat').querySelector('.catatan')).toBeNull()
      cleanup()
    }
    expect(en.tentang.alamatFork).toBe('(local fork)')
    expect(id.tentang.alamatFork).toBe('(fork lokal)')
    // (di mainnet tulisan itu tidak ada: diuji di test/mainnet.test.tsx)
  })

  it('gaya daftar alamat seperti sesi poles 4: garis tinta di atas, garis halus antar baris; sebaris di desktop, bertumpuk di ponsel', () => {
    expect(aturan('.daftar-alamat')).toMatch(/border-top:\s*1px solid var\(--teks\)/)
    expect(aturan('.daftar-alamat li')).toMatch(/border-bottom:\s*1px solid var\(--garis\)/)
    // nama dan alamat sebaris (nama selebar tetap di kiri)
    const nama = aturan('.daftar-alamat li > span:first-child')
    expect(nama).toMatch(/display:\s*inline-block/)
    expect(nama).toMatch(/min-width:\s*12rem/)
    // di ponsel: nama di atas alamat
    expect(/@media \(max-width: 640px\) \{[\s\S]*?\n  \.daftar-alamat li > span:first-child \{\s*display:\s*block;/.test(gaya)).toBe(true)
    // bukan kolom, bukan rata kanan, bukan kartu
    for (const s of ['.daftar-alamat', '.daftar-alamat li']) expect(aturan(s), s).not.toMatch(/grid|text-align|box-shadow|background/)
    expect(aturanSaja).not.toMatch(/\.daftar-alamat[^{}]*\{[^}]*text-align/)
    expect(aturanSaja).not.toMatch(/nth-child\(n \+ 3\)/)
  })

  it('susunan desktop seperti sesi poles 4: judul "About" di kolom kiri dan menempel, isi di kolom kanan pada lebar baca', () => {
    expect(aturanDesktop('#tentang')).toMatch(/grid-template-columns:\s*minmax\(0, 4fr\) minmax\(0, 8fr\)/)
    const anak = aturanDesktop('#tentang > *')
    expect(anak).toMatch(/grid-column:\s*2/)
    expect(anak).toMatch(/max-width:\s*68ch/)
    const judul = aturanDesktop('#tentang > .judul-kelompok')
    expect(judul).toMatch(/grid-column:\s*1/)
    expect(judul).toMatch(/position:\s*sticky/)
    expect(judul).toMatch(/top:\s*calc\(var\(--tinggi-atas\) \+ 2rem\)/)
    // cara kerja, daftar alamat, dan bagian Bukti (sesi 8E) boleh selebar kolom
    expect(desktop).toMatch(/#tentang > \.cara-kerja,\n  #tentang > \.daftar-alamat,\n  #tentang > \.bukti \{\s*max-width:\s*none;/)
  })

  it('dua bahasa: versi Indonesia punya susunan yang sama', () => {
    tampil('id')
    const tentang = screen.getByTestId('kelompok-tentang')
    expect([...tentang.children].map((e) => e.tagName)).toEqual(['H2', 'DIV', 'H3', 'P', 'H3', 'UL', 'H3', 'UL', 'H3', 'UL', 'DIV', 'P'])
    expect(within(tentang).getByRole('heading', { level: 2 }).textContent).toBe('Tentang')
    expect(screen.getByTestId('judul-alamat').textContent).toBe('Alamat kontrak (fork lokal)')
  })
})

// ===================================================================================================
describe('D. kalimat penutup: tepat sekali di setiap halaman, di atas garis kaki, sebesar judul "About", rata kiri', () => {
  const KALIMAT = {
    en: 'Not financial advice. This is an experimental project that has not been audited by a third party.',
    id: id.kaki.bukanNasihat,
  }

  it('halaman utama: kalimat tepat sekali, SEBELUM garis kaki halaman, sesudah bagian About', () => {
    halamanUtama()
    expect(screen.getAllByTestId('bukan-nasihat')).toHaveLength(1)
    const kalimat = screen.getByTestId('bukan-nasihat')
    expect(kalimat.textContent).toBe(KALIMAT.en)
    expect(kalimat.className).toContain('kalimat-penutup')
    const garis = screen.getByTestId('garis-kaki')
    expect(sebelum(kalimat, garis)).toBe(true)
    expect(garis.textContent).not.toMatch(/Not financial advice/)
    expect(kalimat.closest('[data-testid="kaki"]')).toBeTruthy()
    expect(sebelum(screen.getByTestId('kelompok-tentang'), kalimat)).toBe(true)
    expect((document.body.textContent ?? '').split('Not financial advice').length - 1).toBe(1)
  })

  it('halaman dokumen (hanya kaki halaman): kalimat tetap tepat sekali dan sebelum garis; tanpa daftar alamat', () => {
    render(bungkus(<Kaki />))
    expect(screen.getAllByTestId('bukan-nasihat')).toHaveLength(1)
    expect(sebelum(screen.getByTestId('bukan-nasihat'), screen.getByTestId('garis-kaki'))).toBe(true)
    expect(screen.queryByTestId('daftar-alamat')).toBeNull()
    // penutup hanya berisi latar kertas milimeter (hiasan) dan kalimat itu
    expect([...screen.getByTestId('penutup').children].map((e) => (e as HTMLElement).dataset.testid)).toEqual(['kertas-penutup', 'bukan-nasihat'])
    // di bawah garis tetap: tidak berafiliasi, tautan kelemahan dan ringkasan audit, versi kontrak
    const garis = screen.getByTestId('garis-kaki')
    expect(garis.textContent).toMatch(/Not affiliated with/)
    expect(within(garis).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Known weaknesses', '#kelemahan'],
      ['Audit summary', '#/docs/audit-summary'],
    ])
    expect(garis.textContent).toMatch(/Contracts: v1-locked/)
  })

  it('teks kalimat tidak berubah di kedua bahasa', () => {
    expect(en.kaki.bukanNasihat).toBe(KALIMAT.en)
    render(bungkus(<Kaki />, 'id'))
    expect(screen.getByTestId('bukan-nasihat').textContent).toBe(KALIMAT.id)
    expect(KALIMAT.id).toMatch(/^Bukan nasihat keuangan\./)
  })

  it('kalimat memakai TOKEN ukuran yang sama dengan judul "About" (--ukuran-kelompok), bukan angka sendiri', () => {
    const kalimat = aturan('.kalimat-penutup')
    // judul "About" = .judul-kelompok (aturan bersama dengan .judul-lembar)
    const judul = /\.judul-lembar,\n\.judul-kelompok \{([^}]*)\}/.exec(gaya)?.[1] ?? ''
    expect(judul).toMatch(/font-size:\s*var\(--ukuran-kelompok\)/)
    expect(kalimat).toMatch(/font-size:\s*var\(--ukuran-kelompok\)/)
    expect(kalimat).not.toMatch(/clamp|rem;|px;/)
    expect(berapaKali('--ukuran-kelompok:')).toBe(1)
    // hanya ADA SATU aturan untuk kalimat ini (tidak ada penyesuaian per ukuran layar)
    expect([...aturanSaja.matchAll(/\.kalimat-penutup \{([^}]*)\}/g)]).toHaveLength(1)
  })

  it('jenis huruf, tebal, jarak antarhuruf, dan tinggi baris sama dengan judul "About"', () => {
    const kalimat = aturan('.kalimat-penutup')
    const judul = /\.judul-lembar,\n\.judul-kelompok \{([^}]*)\}/.exec(gaya)?.[1] ?? ''
    const semuaJudul = /\nh1,\nh2,\nh3 \{([^}]*)\}/.exec(gaya)?.[1] ?? '' // judul "About" adalah <h2>
    const nilai = (isi: string, sifat: string) => new RegExp(`${sifat}:\\s*([^;]+);`).exec(isi)?.[1]
    for (const sifat of ['font-family', 'font-weight', 'letter-spacing']) {
      expect(nilai(semuaJudul, sifat), sifat).toBeTruthy()
      expect(nilai(kalimat, sifat), sifat).toBe(nilai(semuaJudul, sifat))
    }
    expect(nilai(kalimat, 'font-family')).toBe('var(--huruf-judul)')
    expect(nilai(kalimat, 'font-weight')).toBe('600')
    expect(nilai(kalimat, 'letter-spacing')).toBe('var(--rapat-judul)')
    expect(nilai(kalimat, 'line-height')).toBe(nilai(judul, 'line-height'))
    expect(nilai(kalimat, 'color')).toBe('var(--teks)')
  })

  // Sesi 5E sempat membuatnya rata kiri-kanan di layar lebar; spasinya meregang sampai 6,9× spasi biasa.
  // Keputusan pemilik di sesi 5F: rata kiri di semua layar.
  it('kalimat RATA KIRI di semua layar: tidak ada text-align: justify di mana pun; lebar penuh; tanpa pemenggalan', () => {
    const kalimat = aturan('.kalimat-penutup')
    expect(kalimat).not.toMatch(/text-align/) // tanpa perataan khusus = rata kiri
    expect(aturanDesktop('.kalimat-penutup')).toBe('')
    expect(aturanSaja).not.toMatch(/\.kalimat-penutup[^{}]*\{[^}]*text-align/)
    // tidak ada rata kiri-kanan di gaya penutup, kaki halaman, atau About sama sekali
    expect(aturanSaja).not.toMatch(/text-align:\s*justify/)
    // yang tetap: lebar penuh isi halaman, tanpa baris seimbang, tanpa pemenggalan, baris terakhir minimal dua kata
    expect(kalimat).not.toMatch(/max-width/)
    expect(kalimat).not.toMatch(/balance/)
    expect(kalimat).toMatch(/hyphens:\s*none/)
    expect(kalimat).toMatch(/text-wrap:\s*pretty/)
  })

  it('hanya tinta dan kertas di penutup; jarak kelipatan 8 px', () => {
    const penutup = ['.penutup', '.kalimat-penutup', '.kaki-bawah', '.kaki', '.isi-kaki'].map(aturan).join('\n')
    expect(penutup).not.toMatch(/jingga|aksen|siaga|waspada|cerah|oklch/)
    // 1 rem = 16 px, jadi kelipatan 0,5 rem = kelipatan 8 px
    for (const nama of ['padding-top', 'padding-bottom']) {
      const nilai = new RegExp(`\\n\\s*${nama}:\\s*([\\d.]+)rem;`).exec(aturan('.penutup'))?.[1]
      expect(nilai, nama).toBeTruthy()
      expect((Number(nilai) * 16) % 8, nama).toBe(0)
    }
  })
})

// ===================================================================================================
describe('E. garis kaki halaman selebar layar', () => {
  it('elemen bergaris tidak dibatasi lebarnya; isinya yang dibatasi dan rata dengan isi halaman', () => {
    render(bungkus(<Kaki />))
    const garis = screen.getByTestId('garis-kaki')
    const isi = screen.getByTestId('isi-kaki-bawah')
    expect(garis.className).toBe('kaki-bawah')
    expect(isi.parentElement).toBe(garis)
    expect(isi.className).toContain('isi-kaki')
    // (sejak sesi poles 5G wadah berlebar isi halaman membungkus penutup, supaya kertas milimeternya sejajar)
    expect(screen.getByTestId('penutup').parentElement?.className).toContain('isi-kaki')
    // garis ada di elemen luar (tanpa batas lebar dan tanpa tepi samping), tebalnya tetap 2 px
    const luar = aturan('.kaki-bawah')
    expect(luar).toMatch(/border-top:\s*2px solid var\(--teks\)/)
    expect(luar).not.toMatch(/max-width|margin|padding-left|padding-right/)
    expect(aturan('.kaki')).not.toMatch(/max-width|margin|border/)
    // isi di bawah garis rata dengan isi halaman: batas lebar dan tepi yang sama dengan .halaman dan .kepala
    const dalam = aturan('.isi-kaki')
    expect(dalam).toMatch(/max-width:\s*1240px/)
    expect(dalam).toMatch(/margin:\s*0 auto/)
    expect(dalam).toMatch(/padding-left:\s*20px/)
    expect(aturan('.halaman')).toMatch(/max-width:\s*1240px/)
    // isi di bawah garis tetap lengkap
    expect(isi.textContent).toMatch(/Not affiliated with/)
    expect(within(isi).getAllByRole('link')).toHaveLength(2)
    expect(isi.textContent).toMatch(/Contracts: v1-locked/)
  })
})
