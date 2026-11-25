// @vitest-environment jsdom
// UJI SESI 5J: (A) susunan ringkas kepala halaman di layar sempit, (B) menu aktif mengikuti bagian yang terlihat,
// (C) urutan judul dan kartu di "Your position" pada layar sempit.
// Lingkungan uji tidak punya tata letak, jadi: lebar layar ditiru lewat matchMedia, posisi bagian ditiru lewat
// getBoundingClientRect, dan aturan gaya dibaca dari berkasnya. Ukuran sungguhan di layar dinilai oleh
// scripts/periksa-menyeluruh.mjs.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { createPublicClient, http } from 'viem'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { wagmiConfig } from '../src/lib/wagmi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { PenyediaTema } from '../src/lib/tema'
import { KUERI_KEPALA_RINGKAS, LEBAR_KEPALA_RINGKAS } from '../src/lib/layar'
import { JARINGAN } from '../src/konfigurasi'
import { App } from '../src/App'
import { AtasLengket } from '../src/komponen/Kepala'
import { JALUR_ATAS, JALUR_BAWAH, KELOMPOK, Navigasi, kelompokDariPosisi } from '../src/komponen/Navigasi'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

const sini = dirname(fileURLToPath(import.meta.url))
const gaya = readFileSync(join(sini, '..', 'src', 'gaya.css'), 'utf8')
const aturanSaja = gaya.replace(/\/\*[\s\S]*?\*\//g, '')
const aturan = (selektor: string) => new RegExp(`(?:^|\\n)${selektor.replace(/[.*+?^$()|[\]\\:#>]/g, '\\$&')} \\{([^}]*)\\}`).exec(aturanSaja)?.[1] ?? ''
/** Isi satu blok @media (dicari dengan menghitung kurung kurawal). */
function blokMedia(kueri: string): string {
  const awal = aturanSaja.indexOf(`@media ${kueri} {`)
  if (awal < 0) return ''
  let dalam = 0
  for (let i = aturanSaja.indexOf('{', awal); i < aturanSaja.length; i++) {
    if (aturanSaja[i] === '{') dalam++
    else if (aturanSaja[i] === '}' && --dalam === 0) return aturanSaja.slice(awal, i)
  }
  return ''
}
const diBlok = (blok: string, selektor: string) =>
  [...blok.matchAll(new RegExp(`\\n\\s*${selektor.replace(/[.*+?^$()|[\]\\:#>]/g, '\\$&')} \\{([^}]*)\\}`, 'g'))].map((m) => m[1])

/** Tiru lebar layar: sempit = kueri susunan ringkas cocok. */
function aturLayar(sempit: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: sempit && q === KUERI_KEPALA_RINGKAS,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  window.location.hash = ''
  // @ts-expect-error: kembalikan jsdom ke keadaan tanpa matchMedia
  delete window.matchMedia
  vi.restoreAllMocks()
})

function bungkus(isi: React.ReactNode, bahasa: 'en' | 'id' = 'en') {
  return render(
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={new QueryClient()}>
        <PenyediaTema awal="terang">
          <PenyediaBahasa awal={bahasa}>{isi}</PenyediaBahasa>
        </PenyediaTema>
      </QueryClientProvider>
    </WagmiProvider>,
  )
}

// fork lokal (untuk menyambungkan wallet SIMULASI bawaan fork); tanpa fork, uji yang memerlukannya dilewati
const klien = createPublicClient({ transport: http(JARINGAN.rpc) })
let forkJalan = false
beforeAll(async () => {
  try {
    forkJalan = JARINGAN.simulasi && (await klien.getChainId()) === 8453 && (await klien.getCode({ address: JARINGAN.indeks! })) !== undefined
  } catch {
    forkJalan = false
  }
})
const TUNGGU = { timeout: 30_000 }
const ALAMAT_SIMULASI = '0x3Fb567EcF2dc0cBf475a0CB92685Bc0cD0D155BF'

async function sambungSimulasi() {
  fireEvent.click(await screen.findByTestId('tombol-hubungkan', {}, TUNGGU))
  fireEvent.click(screen.getByTestId('pilih-simulasi-smart-wallet'))
}
const jumlah = (testid: string) => document.querySelectorAll(`[data-testid="${testid}"]`).length

// ===================================================================================================
describe('A. susunan ringkas kepala halaman (layar sempit)', () => {
  it('teks baru ada di KEDUA bahasa: tombol pendek, label alamat, judul blok wallet', () => {
    expect(en.wallet.hubungkanPendek).toBe('Connect')
    expect(id.wallet.hubungkanPendek).toBe('Sambungkan')
    // teks pendek adalah awal teks lengkapnya (label pembaca layar memuat tulisan yang terlihat)
    expect(en.wallet.hubungkan).toBe('Connect wallet')
    expect(id.wallet.hubungkan).toBe('Sambungkan wallet')
    expect(en.wallet.hubungkan.startsWith(en.wallet.hubungkanPendek)).toBe(true)
    expect(id.wallet.hubungkan.startsWith(id.wallet.hubungkanPendek)).toBe(true)
    expect(en.wallet.alamatTersambung(ALAMAT_SIMULASI)).toBe(`Wallet connected: ${ALAMAT_SIMULASI}. Go to Your position.`)
    expect(id.wallet.alamatTersambung(ALAMAT_SIMULASI)).toBe(`Wallet tersambung: ${ALAMAT_SIMULASI}. Ke bagian Posisi Anda.`)
    expect(en.wallet.tersambung).toBe('Connected wallet')
    expect(id.wallet.tersambung).toBe('Wallet tersambung')
  })

  for (const [bahasa, pendek, lengkap] of [
    ['en', 'Connect', 'Connect wallet'],
    ['id', 'Sambungkan', 'Sambungkan wallet'],
  ] as const) {
    it(`layar sempit, belum tersambung (${bahasa}): SATU tombol bertulisan "${pendek}", label pembaca layar "${lengkap}", membuka jendela wallet yang sama`, () => {
      aturLayar(true)
      bungkus(<AtasLengket />, bahasa)
      const tombol = screen.getAllByTestId('tombol-hubungkan')
      expect(tombol).toHaveLength(1)
      expect(tombol[0].tagName).toBe('BUTTON')
      expect(tombol[0].textContent).toBe(pendek)
      expect(tombol[0].getAttribute('aria-label')).toBe(lengkap)
      expect(screen.getByRole('button', { name: lengkap })).toBe(tombol[0])
      // di kanan hanya: bola dunia, tema, tombol wallet
      expect(screen.getByTestId('tombol-bahasa')).toBeTruthy()
      expect(screen.getByTestId('tombol-tema')).toBeTruthy()
      expect(screen.queryByTestId('wallet-tersambung')).toBeNull()
      expect(screen.queryByTestId('alamat-pendek')).toBeNull()
      expect(screen.queryByTestId('status-atomik')).toBeNull()
      // jendela wallet yang sama
      expect(screen.queryByTestId('jendela-wallet')).toBeNull()
      fireEvent.click(tombol[0])
      expect(screen.getByTestId('jendela-wallet')).toBeTruthy()
      expect(screen.getByTestId('pilih-simulasi-smart-wallet')).toBeTruthy()
    })

    it(`layar lebar, belum tersambung (${bahasa}): TIDAK berubah, tombol bertulisan "${lengkap}" tanpa label tambahan`, () => {
      aturLayar(false)
      bungkus(<AtasLengket />, bahasa)
      const tombol = screen.getAllByTestId('tombol-hubungkan')
      expect(tombol).toHaveLength(1)
      expect(tombol[0].textContent).toBe(lengkap)
      expect(tombol[0].getAttribute('aria-label')).toBeNull()
    })
  }

  it('tanpa matchMedia sama sekali (peramban lama): susunan lengkap', () => {
    bungkus(<AtasLengket />)
    expect(screen.getByTestId('tombol-hubungkan').textContent).toBe('Connect wallet')
  })

  it('batas lebar: angka di komponen = angka di gaya (920 px); dua baris mulai 760 px', () => {
    expect(LEBAR_KEPALA_RINGKAS).toBe(920)
    expect(KUERI_KEPALA_RINGKAS).toBe('(max-width: 920px)')
    const ringkas = blokMedia(KUERI_KEPALA_RINGKAS)
    expect(ringkas).not.toBe('')
    expect([...aturanSaja.matchAll(/@media \(max-width: 920px\) \{/g)]).toHaveLength(1)
    // tombol wallet pendek (tombol maupun tautan alamat) dirapatkan dengan aturan yang sama
    expect(ringkas).toMatch(/\.kepala-kanan > button:last-child,\s*\.kepala-kanan > \.alamat-pendek \{[^}]*font-size:\s*var\(--ukuran-kecil\)/)
    // dua baris (logo + kanan, lalu menu) di 760 px ke bawah
    const duaBaris = blokMedia('(max-width: 760px)')
    expect(diBlok(duaBaris, '.kepala')[0]).toMatch(/grid-template-areas:\s*'logo kanan'\s*'menu menu'/)
    expect(diBlok(duaBaris, '.navigasi')[0]).toMatch(/grid-area:\s*menu/)
    expect(diBlok(duaBaris, '.spanduk-teks')[0]).toMatch(/clip-path/)
    // urutan blok: 920 dulu, lalu 760, lalu 640 (yang lebih sempit menimpa yang lebih lebar)
    const letak = ['920', '760', '640'].map((n) => aturanSaja.indexOf(`@media (max-width: ${n}px) {`))
    expect(letak.every((n) => n > 0)).toBe(true)
    expect([...letak].sort((a, b) => a - b)).toEqual(letak)
  })

  it('gaya tautan alamat pendek: area sentuh 44 px, tanpa warna baru dan tanpa jingga; cincin fokus dari aturan umum tautan', () => {
    const a = aturan('.alamat-pendek')
    expect(a).toMatch(/min-height:\s*44px/)
    expect(a).toMatch(/white-space:\s*nowrap/)
    expect(a).not.toMatch(/oklch|#[0-9a-f]{3,8}\b|rgb|aksen|jingga/i)
    expect(a).not.toMatch(/outline/)
    expect(aturanSaja).toMatch(/a:focus-visible,[^{]*\{[^}]*outline:\s*3px solid var\(--fokus\)/)
    // tombol biasa tetap 44 px; ikon tanpa kotak tetap 44 px
    expect(aturanSaja).toMatch(/button,\s*\.tombol \{[^}]*min-height:\s*44px/)
    expect(aturan('.tombol-polos')).toMatch(/min-height:\s*44px/)
    // blok wallet di "Your position" tidak menempel dan tidak memakai warna baru
    const blok = aturan('.wallet-posisi')
    expect(blok).not.toBe('')
    expect(blok).not.toMatch(/position|oklch|aksen/)
  })

  it('layar sempit, wallet simulasi tersambung: alamat pendek = tautan ke #posisi; alamat lengkap, Putuskan, dan status paket atomik ada di Your position (bukan di kepala)', async (ctx) => {
    if (!forkJalan) ctx.skip()
    aturLayar(true)
    bungkus(<App />, 'id')
    await sambungSimulasi()
    const tautan = await screen.findByTestId('alamat-pendek', {}, TUNGGU)
    // kepala halaman: satu tautan pendek, tanpa susunan lengkap
    expect(tautan.tagName).toBe('A')
    expect(tautan.getAttribute('href')).toBe('#posisi')
    expect(tautan.textContent).toBe('0x3Fb5…55BF')
    expect(tautan.getAttribute('aria-label')).toBe(`Wallet tersambung: ${ALAMAT_SIMULASI}. Ke bagian Posisi Anda.`)
    expect(tautan.closest('[data-testid="kepala"]')).toBe(screen.getByTestId('kepala'))
    const kepala = within(screen.getByTestId('kepala'))
    expect(kepala.queryByTestId('wallet-tersambung')).toBeNull()
    expect(kepala.queryByTestId('tombol-hubungkan')).toBeNull()
    expect(kepala.queryByTestId('status-atomik')).toBeNull()
    expect(kepala.queryByRole('button', { name: 'Putuskan' })).toBeNull()
    // bagian Your position: blok wallet tepat di bawah judul, sebelum isi lain dan sebelum formulir setor
    const blok = await screen.findByTestId('wallet-posisi', {}, TUNGGU)
    const posisi = screen.getByTestId('kelompok-posisi')
    expect(blok.closest('#posisi')).toBe(posisi)
    expect(blok.closest('[data-testid="atas-lengket"]')).toBeNull() // tidak ikut menempel
    expect(blok.previousElementSibling?.id).toBe('judul-kelompok-posisi')
    await screen.findByTestId('bagian-setor', {}, TUNGGU)
    expect(blok.compareDocumentPosition(screen.getByTestId('bagian-setor')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(blok.compareDocumentPosition(screen.getByTestId('cuaca-dompet')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(blok).getByTestId('alamat-lengkap').textContent).toBe(ALAMAT_SIMULASI)
    expect(blok.textContent).toContain('Wallet tersambung')
    await waitFor(() => expect(within(blok).getByTestId('status-atomik').dataset.hasil).toBe('ya'), TUNGGU)
    expect(within(blok).getByTestId('status-atomik').textContent).toBe('Paket atomik: didukung')
    // tidak ada data-testid ganda
    for (const t of ['alamat-pendek', 'wallet-posisi', 'alamat-lengkap', 'status-atomik', 'tombol-putuskan', 'tombol-bahasa', 'tombol-tema', 'kepala', 'logo-teks', 'navigasi'])
      expect(jumlah(t), t).toBe(1)
    expect(jumlah('wallet-tersambung')).toBe(0)

    // tombol Putuskan di sana BENAR-BENAR memutus wallet simulasi
    const putuskan = within(blok).getByTestId('tombol-putuskan')
    expect(putuskan.tagName).toBe('BUTTON')
    expect(putuskan.textContent).toBe('Putuskan')
    fireEvent.click(putuskan)
    await waitFor(() => expect(screen.getByTestId('tombol-hubungkan').textContent).toBe('Sambungkan'), TUNGGU)
    expect(screen.queryByTestId('alamat-pendek')).toBeNull()
    expect(screen.queryByTestId('wallet-posisi')).toBeNull()
    expect(screen.queryByTestId('status-atomik')).toBeNull()
    // formulir kembali meminta wallet
    await waitFor(() => expect(screen.getByTestId('bagian-setor').textContent).toContain(id.setor.perluWallet), TUNGGU)
  })

  it('layar sempit: tautan alamat pendek bekerja juga dari halaman dokumen (pindah ke bagian Your position)', async (ctx) => {
    if (!forkJalan) ctx.skip()
    aturLayar(true)
    bungkus(<App />)
    await sambungSimulasi()
    await screen.findByTestId('alamat-pendek', {}, TUNGGU)
    window.location.hash = '#/docs/known-weaknesses'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await screen.findByTestId('dokumen-kelemahan', {}, TUNGGU)
    // di halaman dokumen: tautan tetap ada di kepala, bagian Your position (dan blok walletnya) tidak ada
    const tautan = screen.getByTestId('alamat-pendek')
    expect(tautan.getAttribute('href')).toBe('#posisi')
    expect(tautan.getAttribute('aria-label')).toBe(`Wallet connected: ${ALAMAT_SIMULASI}. Go to Your position.`)
    expect(screen.queryByTestId('kelompok-posisi')).toBeNull()
    expect(screen.queryByTestId('wallet-posisi')).toBeNull()
    // mengikuti tautan itu (alamat halaman berganti ke #posisi) menampilkan halaman utama dengan bagian itu
    window.location.hash = tautan.getAttribute('href')!
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await screen.findByTestId('kelompok-posisi', {}, TUNGGU)
    expect(screen.queryByTestId('dokumen-kelemahan')).toBeNull()
    expect((await screen.findByTestId('wallet-posisi', {}, TUNGGU)).closest('#posisi')).toBeTruthy()
    fireEvent.click(screen.getByTestId('tombol-putuskan'))
    await screen.findByTestId('tombol-hubungkan', {}, TUNGGU)
  })

  it('layar LEBAR, wallet simulasi tersambung: TIDAK berubah (alamat + Disconnect + status di kepala; tidak ada blok di Your position)', async (ctx) => {
    if (!forkJalan) ctx.skip()
    aturLayar(false)
    bungkus(<App />)
    await sambungSimulasi()
    const tersambung = await screen.findByTestId('wallet-tersambung', {}, TUNGGU)
    expect(tersambung.closest('[data-testid="kepala"]')).toBeTruthy()
    expect(tersambung.textContent).toBe('0x3Fb5…55BFDisconnect')
    await waitFor(() => expect(screen.getByTestId('status-atomik').dataset.hasil).toBe('ya'), TUNGGU)
    expect(screen.getByTestId('status-atomik').closest('[data-testid="kepala"]')).toBeTruthy()
    expect(jumlah('status-atomik')).toBe(1)
    expect(screen.queryByTestId('alamat-pendek')).toBeNull()
    expect(screen.queryByTestId('wallet-posisi')).toBeNull()
    expect(screen.queryByTestId('tombol-putuskan')).toBeNull()
    fireEvent.click(within(tersambung).getByRole('button'))
    await screen.findByTestId('tombol-hubungkan', {}, TUNGGU)
  })
})

// ===================================================================================================
describe('B. menu aktif mengikuti bagian yang benar-benar terlihat', () => {
  const k = (cuaca: [number, number], posisi: [number, number], tentang: [number, number]) => [
    { id: 'cuaca' as const, atas: cuaca[0], bawah: cuaca[1] },
    { id: 'posisi' as const, atas: posisi[0], bawah: posisi[1] },
    { id: 'tentang' as const, atas: tentang[0], bawah: tentang[1] },
  ]

  it('jalur pengamatan tidak berubah: 130 px dari atas sampai 45% tinggi layar', () => {
    expect(JALUR_ATAS).toBe(130)
    expect(JALUR_BAWAH).toBe(0.45)
    expect([...KELOMPOK]).toEqual(['cuaca', 'posisi', 'tentang'])
  })

  it('KEJADIAN YANG TEREKAM di 1920×1080 (sesi 5J): halaman baru dibuka dan masih pendek → tetap "Weather", bukan "About"', () => {
    // laporan pertama: Weather dan Your position di jalur, About tepat di luar (494 > 486)
    expect(kelompokDariPosisi(k([176, 201], [213, 494], [494, 2556]), 1080)).toBe('cuaca')
    // 7 ms kemudian halaman bergeser 21 px: About masuk jalur (473 < 486). Dulu menu pindah ke About di sini.
    expect(kelompokDariPosisi(k([155, 179], [191, 473], [473, 2458]), 1080)).toBe('cuaca')
    // data selesai dimuat, halaman memanjang: tetap Weather
    expect(kelompokDariPosisi(k([85, 3205], [3205, 3998], [3998, 5984]), 1080)).toBe('cuaca')
    // sama di layar 900 px
    expect(kelompokDariPosisi(k([155, 179], [191, 473], [473, 2458]), 900)).toBe('cuaca')
    expect(kelompokDariPosisi(k([85, 3140], [3140, 3900], [3900, 5800]), 900)).toBe('cuaca')
  })

  it('digulir ke Your position lalu ke About: menu ikut berpindah; kembali ke atas: Weather lagi', () => {
    // tepat sesudah klik menu "Your position": bagian itu berhenti di bawah kepala yang menempel (85 sampai 110 px)
    expect(kelompokDariPosisi(k([-3035, 85], [85, 878], [878, 2864]), 900)).toBe('posisi')
    expect(kelompokDariPosisi(k([-5900, 110], [110, 1215], [1215, 4000]), 844)).toBe('posisi')
    // di tengah Your position
    expect(kelompokDariPosisi(k([-3400, -280], [-280, 513], [513, 2500]), 900)).toBe('posisi')
    // About
    expect(kelompokDariPosisi(k([-3900, -780], [-780, 85], [85, 2071]), 900)).toBe('tentang')
    expect(kelompokDariPosisi(k([-7000, -1000], [-1000, 110], [110, 2500]), 844)).toBe('tentang')
    // paling bawah halaman (kaki halaman terlihat, About masih menyentuh jalur)
    expect(kelompokDariPosisi(k([-5126, -2006], [-2006, -1213], [-1213, 300]), 900)).toBe('tentang')
    // kembali ke atas
    expect(kelompokDariPosisi(k([85, 3205], [3205, 3998], [3998, 5984]), 900)).toBe('cuaca')
  })

  it('kalau dua bagian sama-sama menyentuh jalur, yang lebih atas di halaman yang ditandai; tidak ada yang menyentuh: tanpa tanda', () => {
    expect(kelompokDariPosisi(k([-900, 200], [200, 900], [900, 2000]), 900)).toBe('cuaca')
    expect(kelompokDariPosisi(k([-900, 131], [131, 900], [900, 2000]), 900)).toBe('cuaca')
    expect(kelompokDariPosisi(k([-900, 130], [130, 900], [900, 2000]), 900)).toBe('posisi')
    // semua sudah lewat ke atas (hanya kaki halaman di layar)
    expect(kelompokDariPosisi(k([-5000, -3000], [-3000, -2000], [-2000, 100]), 900)).toBeNull()
    // bagian yang belum punya ukuran (lingkungan tanpa tata letak) tidak ditandai
    expect(kelompokDariPosisi(k([0, 0], [0, 0], [0, 0]), 768)).toBeNull()
    // halaman dokumen: tidak ada bagian sama sekali
    expect(kelompokDariPosisi([], 900)).toBeNull()
    // bagian yang hilang dilewati
    expect(kelompokDariPosisi([{ id: 'tentang', atas: 100, bawah: 800 }], 900)).toBe('tentang')
  })

  it('di halaman: tanda aktif DIHITUNG ULANG saat digulir (bukan menunggu laporan "bagian baru masuk")', async () => {
    // tiga bagian tiruan dengan posisi yang bisa diatur
    const letak: Record<string, [number, number]> = { cuaca: [85, 3205], posisi: [3205, 3998], tentang: [3998, 5984] }
    render(
      <PenyediaBahasa awal="en">
        <Navigasi />
        {KELOMPOK.map((n) => (
          <section key={n} id={n} />
        ))}
      </PenyediaBahasa>,
    )
    const pasang = () => {
      for (const n of KELOMPOK)
        vi.spyOn(document.getElementById(n)!, 'getBoundingClientRect').mockImplementation(() => ({ top: letak[n][0], bottom: letak[n][1] }) as DOMRect)
    }
    pasang()
    const aktif = () => screen.getByTestId('navigasi').querySelector('a[aria-current]')?.getAttribute('href') ?? null
    Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true })
    fireEvent.scroll(window)
    await waitFor(() => expect(aktif()).toBe('#cuaca'))
    expect(screen.getByTestId('nav-cuaca').getAttribute('aria-current')).toBe('location')
    // gulir ke Your position
    Object.assign(letak, { cuaca: [-3035, 85], posisi: [85, 878], tentang: [878, 2864] })
    fireEvent.scroll(window)
    await waitFor(() => expect(aktif()).toBe('#posisi'))
    expect(screen.getAllByRole('link').filter((a) => a.getAttribute('aria-current')).length).toBe(1)
    // gulir ke About
    Object.assign(letak, { cuaca: [-3900, -780], posisi: [-780, 85], tentang: [85, 2071] })
    fireEvent.scroll(window)
    await waitFor(() => expect(aktif()).toBe('#tentang'))
    // halaman memanjang/memendek tanpa digulir (ukuran layar berubah): dihitung ulang juga
    Object.assign(letak, { cuaca: [85, 3205], posisi: [3205, 3998], tentang: [3998, 5984] })
    fireEvent(window, new Event('resize'))
    await waitFor(() => expect(aktif()).toBe('#cuaca'))
  })

  it('di kode sumber: menu tidak lagi memakai IntersectionObserver, dan memperhatikan gulir, ukuran layar, serta ukuran isi halaman', () => {
    const sumber = readFileSync(join(sini, '..', 'src', 'komponen', 'Navigasi.tsx'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(sumber).not.toMatch(/IntersectionObserver/)
    expect(sumber).toMatch(/addEventListener\('scroll'/)
    expect(sumber).toMatch(/addEventListener\('resize'/)
    expect(sumber).toMatch(/new ResizeObserver/)
    expect(sumber).toMatch(/observe\(document\.body\)/)
  })
})

// ===================================================================================================
describe('C. urutan di "Your position" pada layar sempit: judul, kartu ringkasan cuaca, lalu isi lainnya', () => {
  const sempit = blokMedia('(max-width: 960px)')

  it('gaya layar sempit: judul urutan 0, kartu urutan 1, isi lain urutan 2; kartu tidak lagi dipaksa ke baris pertama', () => {
    expect(sempit).not.toBe('')
    expect(diBlok(sempit, '.kolom-utama')[0]).toMatch(/display:\s*contents/)
    expect(diBlok(sempit, '.kolom-utama > .judul-kelompok')[0]).toMatch(/order:\s*0/)
    const kartu = diBlok(sempit, '.ringkas-cuaca')
    expect(kartu).toHaveLength(1)
    expect(kartu[0]).toMatch(/order:\s*1/)
    expect(kartu[0]).toMatch(/position:\s*static/)
    expect(diBlok(sempit, '.kolom-utama > *')[0]).toMatch(/order:\s*2/)
    expect(sempit).not.toMatch(/grid-row:\s*1/)
    // aturan umum "> *" ditulis SEBELUM aturan judul (sama-sama di blok ini), supaya judul yang menang
    expect(sempit.indexOf('.kolom-utama > * {')).toBeLessThan(sempit.indexOf('.kolom-utama > .judul-kelompok {'))
    expect(sempit.indexOf('.kolom-utama > * {')).toBeGreaterThan(-1)
  })

  it('desktop tidak berubah: dua kolom (7 : 4), kartu menempel di kanan, tanpa pengurutan', () => {
    expect(aturan('.dua-kolom')).toMatch(/grid-template-columns:\s*minmax\(0, 7fr\) minmax\(0, 4fr\)/)
    expect(aturan('.dua-kolom')).toMatch(/gap:\s*2rem 5rem/)
    const kartu = aturan('.ringkas-cuaca')
    expect(kartu).toMatch(/position:\s*sticky/)
    expect(kartu).toMatch(/top:\s*calc\(var\(--tinggi-atas\) \+ 2rem\)/)
    // (properti "order" sendiri, bukan "border-…")
    expect(kartu).not.toMatch(/(^|[\s;])order\s*:/)
    // di luar blok layar sempit tidak ada "order" atau "display: contents" untuk bagian ini
    const luar = aturanSaja.replace(sempit, '')
    expect(luar).not.toBe(aturanSaja)
    expect(luar).not.toMatch(/\.kolom-utama[^{]*\{[^}]*([\s;]order\s*:|display:\s*contents)/)
    expect(luar).not.toMatch(/\.ringkas-cuaca[^{]*\{[^}]*[\s;]order\s*:/)
  })

  it('di halaman: judul adalah isi PERTAMA kolom kiri; kartu ringkasan adalah saudara kolom itu (urutan tampil diatur gaya)', async (ctx) => {
    if (!forkJalan) ctx.skip()
    bungkus(<App />)
    await screen.findByTestId('ringkas-setor', {}, TUNGGU)
    const posisi = screen.getByTestId('kelompok-posisi')
    const duaKolom = posisi.querySelector('.dua-kolom')!
    expect([...duaKolom.children].map((e) => e.className.split(' ')[0])).toEqual(['kolom-utama', 'ringkas-cuaca'])
    const kolom = duaKolom.querySelector('.kolom-utama')!
    expect(kolom.firstElementChild?.id).toBe('judul-kelompok-posisi')
    expect(kolom.firstElementChild?.className).toBe('judul-kelompok')
    expect(kolom.firstElementChild?.textContent).toBe('Your position')
    // isi lain (posisi, setor, tarik) adalah anak langsung kolom itu, sesudah judul
    expect([...kolom.children].slice(1).map((e) => (e as HTMLElement).dataset.testid)).toEqual(['cuaca-dompet', 'bagian-setor', 'bagian-tarik'])
  })
})
