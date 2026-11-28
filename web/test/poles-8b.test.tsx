// @vitest-environment jsdom
// UJI SESI 8B: "meja kasir" Your position, nama wallet, analitik SDK, dan tabel per saham. Tanpa fork: data dompet
// dan indeks dibuat-buat, wallet TIDAK disambungkan. Alur sungguhan (setor/tarik di fork) diuji di test/alur.test.tsx.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createConfig, http, WagmiProvider } from 'wagmi'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buatKonektor, PREFERENSI_BASE_ACCOUNT, rantai, wagmiConfig } from '../src/lib/wagmi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import type { Rincian, Ringkasan } from '../src/lib/indeks'
import { jenisStasiun } from '../src/lib/peta'
import type { DataDompet, Dompet } from '../src/lib/useDompet'
import { JARINGAN } from '../src/konfigurasi'
import { MejaKasir } from '../src/komponen/MejaKasir'
import { KartuHasil, keadaanLangkah, LangkahTransaksi } from '../src/komponen/Transaksi'
import { TabelSaham } from '../src/komponen/TabelSaham'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

// Konektor resmi wagmi `baseAccount` dibungkus HANYA di berkas ini, untuk menangkap pengaturan yang diberikan situs.
// (Konektor itu meneruskan `preference` apa adanya ke createBaseAccountSDK: node_modules/@wagmi/connectors/dist/esm/
// baseAccount.js, `...parameters.preference`. Bukti di peramban sungguhan: scripts/tangkap-8b.mjs --mainnet.)
const tangkap = vi.hoisted(() => ({ param: null as null | { preference?: Record<string, unknown> } }))
vi.mock('@wagmi/connectors', async (asli) => {
  const m = await asli<typeof import('@wagmi/connectors')>()
  return {
    ...m,
    baseAccount: (p: Parameters<typeof m.baseAccount>[0]) => {
      tangkap.param = p as { preference?: Record<string, unknown> }
      return m.baseAccount(p)
    },
  }
})

afterEach(cleanup)

const sini = dirname(fileURLToPath(import.meta.url))
const gaya = readFileSync(join(sini, '..', 'src', 'gaya.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

const WAKTU = 1_795_514_376
const ringkasan = (ubah: Partial<Ringkasan> = {}): Ringkasan => ({
  skor: 0,
  status: 'Cerah',
  waktuUpdateTerakhir: WAKTU,
  jumlahBermasalah: 0,
  jumlahSegar: 9,
  hitunganSiaga: 0,
  hitunganPadam: 1,
  siagaAktif: false,
  jumlahPoolLemah: 0,
  pasarBuka: true,
  ...ubah,
})

function dompet(ubah: Partial<Dompet> = {}): DataDompet {
  return {
    keadaan: 'siap',
    muatUlang: async () => undefined,
    d: {
      alamat: '0x3Fb567EcF2dc0cBf475a0CB92685Bc0cD0D155BF',
      posisi: 999_999n,
      saldo: 10_000_000_000n,
      ruang: null,
      spokeAktif: true,
      spokeBerhenti: false,
      likuiditas: 1_000_000_000_000n,
      boleh: true,
      siaga: false,
      pernyataanBerlaku: false,
      pernyataan: { jenis: 'belum' },
      waktuChain: WAKTU,
      ...ubah,
    },
  }
}

function meja(data: DataDompet, r: Ringkasan = ringkasan(), bahasa: 'en' | 'id' = 'en', atomik: 'ya' | 'tidak' = 'ya') {
  return render(
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={new QueryClient()}>
        <PenyediaBahasa awal={bahasa}>
          <MejaKasir data={data} r={r} atomik={atomik} />
        </PenyediaBahasa>
      </QueryClientProvider>
    </WagmiProvider>,
  )
}

/** Tombol jingga (penuh atau pudar) yang TERLIHAT: di luar panel tab yang tersembunyi. */
const jinggaTerlihat = () => [...document.querySelectorAll<HTMLElement>('.meja-kasir .tombol-utama')].filter((b) => !b.closest('[hidden]'))

// ---------------------------------------------------------------------------------------------------
describe('A. nama wallet: "Coinbase Wallet (Base Account)"', () => {
  const semuaTeks = (o: unknown): string[] =>
    typeof o === 'string' ? [o] : typeof o === 'function' ? [] : o && typeof o === 'object' ? Object.values(o).flatMap(semuaTeks) : []

  it('setiap "Base Account" di teks situs tertulis sebagai "Coinbase Wallet (Base Account)", dua bahasa', () => {
    for (const teks of [en, id]) {
      const daftar = semuaTeks(teks).filter((s) => s.includes('Base Account'))
      expect(daftar.length).toBeGreaterThanOrEqual(4)
      for (const s of daftar) expect(s.replaceAll('Coinbase Wallet (Base Account)', '')).not.toContain('Base Account')
    }
    expect(en.wallet.baseAccountCatatan).toBe('Recommended. Coinbase Wallet (Base Account) can run all deposit steps as one package.')
    expect(id.wallet.baseAccountCatatan).toBe('Disarankan. Coinbase Wallet (Base Account) bisa menjalankan semua langkah setoran sebagai satu paket.')
    // fungsi teks juga (tidak ada yang menyebut Base Account sendirian)
    expect(en.setor.periksaAlamat('a', 'b', 'c')).not.toContain('Base Account')
  })
})

describe('B. analitik SDK Base Account dimatikan dengan opsi resminya', () => {
  it('konektor mainnet memberikan preference.telemetry = false', () => {
    expect(PREFERENSI_BASE_ACCOUNT).toEqual({ telemetry: false })
    tangkap.param = null
    const c = createConfig({ chains: [rantai], connectors: buatKonektor(false), transports: { [rantai.id]: http(JARINGAN.rpc) }, multiInjectedProviderDiscovery: false })
    expect(c.connectors[0].id).toBe('baseAccount')
    expect(tangkap.param).not.toBeNull()
    expect(tangkap.param!.preference?.telemetry).toBe(false)
  })

  it('opsi itu memang ada di paket resmi yang terpasang dan dibaca sebelum analitik dimuat', () => {
    const akar = join(sini, '..', 'node_modules')
    const tipe = readFileSync(join(akar, '@base-org/account/dist/core/provider/interface.d.ts'), 'utf8')
    expect(tipe).toMatch(/Whether to enable functional telemetry\.\s*\*\s*@default true\s*\*\/\s*telemetry\?: boolean;/)
    const sdk = readFileSync(join(akar, '@base-org/account/dist/interface/builder/core/createBaseAccountSDK.js'), 'utf8')
    expect(sdk).toMatch(/if \(options\.preference\.telemetry !== false\) \{\s*initializeTelemetryOnce\(\);/)
    const wagmiBa = readFileSync(join(akar, '@wagmi/connectors/dist/esm/baseAccount.js'), 'utf8')
    expect(wagmiBa).toContain('...parameters.preference,')
  })
})

// ---------------------------------------------------------------------------------------------------
describe('1–3. meja kasir: satu panel, angka besar, cuaca, dua tab', () => {
  it('angka teliti di atas; cuaca + gerbang dalam satu baris', () => {
    meja(dompet())
    const panel = screen.getByTestId('meja-kasir')
    const kepala = within(panel).getByTestId('cuaca-dompet')
    expect(within(kepala).getByTestId('saldo-usdc').textContent).toBe('10,000.00 USDC')
    expect(within(kepala).getByTestId('posisi-aave').textContent).toBe('0.999999 USDC')
    expect(kepala.textContent).toContain(en.meja.diWallet)
    expect(kepala.textContent).toContain(en.meja.diAave)
    const baris = within(kepala).getByTestId('baris-cuaca-meja')
    expect(baris.dataset.gerbang).toBe('terbuka')
    expect(baris.textContent).toBe('Weather now: Clear · , gate open (the alert switch is off)')
    // gaya: panel terangkat dengan garis tinta 2 px, berbeda dari bagian bacaan
    expect(/\n\.meja-kasir \{([^}]*)\}/.exec(gaya)?.[1]).toContain('box-shadow: 0 0 0 2px var(--teks)')
  })

  it('dua tab; hanya satu panel terlihat; klik berpindah', () => {
    meja(dompet())
    const daftar = screen.getByRole('tablist')
    const tab = within(daftar).getAllByRole('tab')
    expect(tab.map((x) => x.textContent)).toEqual(['Deposit', 'Withdraw'])
    expect(tab[0].getAttribute('aria-selected')).toBe('true')
    expect(tab[0].getAttribute('aria-controls')).toBe('setor')
    expect(screen.getByTestId('bagian-setor').hidden).toBe(false)
    expect(screen.getByTestId('bagian-tarik').hidden).toBe(true)
    expect(screen.getByTestId('bagian-setor').getAttribute('role')).toBe('tabpanel')
    expect(screen.getByTestId('bagian-setor').getAttribute('aria-labelledby')).toBe('tab-setor')
    fireEvent.click(tab[1])
    expect(screen.getByTestId('bagian-setor').hidden).toBe(true)
    expect(screen.getByTestId('bagian-tarik').hidden).toBe(false)
    expect(tab[1].getAttribute('aria-selected')).toBe('true')
  })

  it('papan ketik: hanya tab terpilih yang bisa di-Tab; panah, Home, End berpindah dan memindah fokus', () => {
    meja(dompet())
    const [setor, tarik] = screen.getAllByRole('tab')
    expect(setor.tabIndex).toBe(0)
    expect(tarik.tabIndex).toBe(-1)
    setor.focus()
    fireEvent.keyDown(setor, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(tarik)
    expect(tarik.getAttribute('aria-selected')).toBe('true')
    expect(tarik.tabIndex).toBe(0)
    expect(setor.tabIndex).toBe(-1)
    fireEvent.keyDown(tarik, { key: 'ArrowRight' }) // berputar
    expect(document.activeElement).toBe(setor)
    fireEvent.keyDown(setor, { key: 'End' })
    expect(document.activeElement).toBe(tarik)
    fireEvent.keyDown(tarik, { key: 'Home' })
    expect(document.activeElement).toBe(setor)
    fireEvent.keyDown(setor, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(tarik)
    expect(screen.getByTestId('bagian-tarik').hidden).toBe(false)
  })

  it('tautan lama #tarik membuka tab Tarik', () => {
    window.location.hash = '#tarik'
    meja(dompet())
    expect(screen.getByTestId('bagian-tarik').hidden).toBe(false)
    window.location.hash = ''
  })

  it('Bahasa Indonesia', () => {
    meja(dompet(), ringkasan(), 'id')
    expect(screen.getAllByRole('tab').map((x) => x.textContent)).toEqual(['Setor', 'Tarik'])
    expect(screen.getByTestId('baris-cuaca-meja').textContent).toBe('Cuaca saat ini: Cerah · , gerbang terbuka (sakelar Siaga padam)')
    expect(screen.getByTestId('cuaca-dompet').textContent).toContain('USDC di wallet')
    expect(screen.getByTestId('cuaca-dompet').textContent).toContain('USDC di Aave')
  })
})

describe('3. satu tombol jingga per tab: pudar + alasan saat belum valid, penuh saat valid', () => {
  it('Setor: kosong → pudar dengan alasan tertulis; jumlah valid → penuh tanpa alasan', () => {
    meja(dompet())
    expect(jinggaTerlihat()).toHaveLength(1)
    const tombol = screen.getByTestId('tombol-setor') as HTMLButtonElement
    expect(jinggaTerlihat()[0]).toBe(tombol)
    expect(tombol.className).toContain('tombol-aksi')
    expect(tombol.disabled).toBe(true)
    expect(tombol.dataset.siap).toBe('tidak')
    expect(tombol.getAttribute('aria-describedby')).toBe('alasan-setor')
    expect(screen.getByTestId('alasan-setor').textContent).toContain(en.setor.alasan.kosong)
    fireEvent.change(screen.getByTestId('masukan-setor'), { target: { value: '1' } })
    expect(tombol.disabled).toBe(false)
    expect(tombol.dataset.siap).toBe('ya')
    expect(tombol.hasAttribute('aria-describedby')).toBe(false)
    expect(screen.queryByTestId('alasan-setor')).toBeNull()
  })

  it('Tarik: tombol jingga (dulu tombol biasa), pudar dengan alasan, penuh saat valid', () => {
    meja(dompet())
    fireEvent.click(screen.getByTestId('tab-tarik'))
    expect(jinggaTerlihat()).toHaveLength(1)
    const tombol = screen.getByTestId('tombol-tarik') as HTMLButtonElement
    expect(jinggaTerlihat()[0]).toBe(tombol)
    expect(tombol.disabled).toBe(true)
    expect(screen.getByTestId('alasan-tarik').textContent).toContain(en.setor.alasan.kosong)
    expect(document.getElementById('alasan-tarik')!.textContent).toContain(en.setor.alasanJudulTarik)
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '0.5' } })
    expect(tombol.disabled).toBe(false)
    expect(tombol.dataset.siap).toBe('ya')
  })

  it('gaya: pudar = token --aksen-pudar + garis putus-putus jingga; penuh = .tombol-utama', () => {
    const mati = /\n\.tombol-utama\.tombol-aksi:disabled \{([^}]*)\}/.exec(gaya)?.[1] ?? ''
    expect(mati).toContain('background: var(--aksen-pudar)')
    expect(mati).toContain('border: 2px dashed var(--aksen)')
    // token ada di ketiga blok (terang, gelap, dan "tanpa JavaScript")
    expect(readFileSync(join(sini, '..', 'src', 'gaya.css'), 'utf8').match(/--aksen-pudar: oklch\(/g)).toHaveLength(3)
  })
})

describe('4. langkah transaksi terlihat, lalu kartu hasil', () => {
  it('tiga langkah selalu tertulis di bawah tombol, dua tab', () => {
    meja(dompet())
    const s = screen.getByTestId('langkah-setor')
    expect([...s.querySelectorAll('li')].map((li) => li.dataset.keadaan)).toEqual(['menunggu', 'menunggu', 'menunggu'])
    expect(s.textContent).toContain('Simulate')
    expect(s.textContent).toContain('Approve in your wallet')
    expect(s.textContent).toContain('Recorded on the blockchain')
    expect(screen.getByTestId('langkah-tarik').querySelectorAll('li')).toHaveLength(3)
  })

  it('keadaan tiap langkah', () => {
    const k = (langkah: 0 | 1 | 2 | 3, akhir: 'selesai' | 'gagal' | null) => ([1, 2, 3] as const).map((n) => keadaanLangkah({ langkah, akhir }, n))
    expect(k(0, null)).toEqual(['menunggu', 'menunggu', 'menunggu'])
    expect(k(1, null)).toEqual(['berjalan', 'menunggu', 'menunggu'])
    expect(k(2, null)).toEqual(['selesai', 'berjalan', 'menunggu'])
    expect(k(3, null)).toEqual(['selesai', 'selesai', 'berjalan'])
    expect(k(3, 'selesai')).toEqual(['selesai', 'selesai', 'selesai'])
    expect(k(1, 'gagal')).toEqual(['gagal', 'menunggu', 'menunggu'])
    expect(k(2, 'gagal')).toEqual(['selesai', 'gagal', 'menunggu'])
  })

  it('pembaca layar: nomor dan keadaan tiap langkah; langkah berjalan = aria-current', () => {
    render(
      <PenyediaBahasa awal="id">
        <LangkahTransaksi jejak={{ langkah: 2, akhir: null }} testid="x" />
      </PenyediaBahasa>,
    )
    const li = screen.getByTestId('x').querySelectorAll('li')
    expect(li[0].textContent).toBe('✓1. Simulasi (selesai)')
    expect(li[1].getAttribute('aria-current')).toBe('step')
    expect(li[1].textContent).toBe('22. Setujui di wallet (sedang berjalan)')
    expect(li[2].textContent).toBe('33. Tercatat di blockchain (belum mulai)')
  })

  it('kartu hasil: jumlah, posisi baru, nomor transaksi (fork: tanpa tautan Basescan)', () => {
    render(
      <PenyediaBahasa awal="en">
        <KartuHasil judul={en.meja.hasilSetor} jumlah="1.00 USDC" posisi="1.00 USDC" hash={'0x' + 'ab'.repeat(32)} testid="k" />
      </PenyediaBahasa>,
    )
    const k = screen.getByTestId('k')
    expect(k.textContent).toContain('Deposit recorded')
    expect(k.textContent).toContain('Amount1.00 USDC')
    expect(screen.getByTestId('k-posisi').textContent).toBe('1.00 USDC')
    expect(k.textContent).toMatch(/Transaction: 0xabababab…ababab/)
    expect(JARINGAN.penjelajah).toBeNull()
    expect(screen.queryByTestId('tautan-basescan')).toBeNull()
  })
})

describe('5. peringatan inti tetap terlihat; rincian teknis dilipat (tidak dihapus)', () => {
  it('Setor: "bukan jaminan aman" dan "Unlimited USDC" di luar lipatan; alamat dan penjelasan panjang di dalam', () => {
    meja(dompet())
    for (const idUji of ['bukan-jaminan', 'catatan-izin-wallet']) expect(screen.getByTestId(idUji).closest('details'), idUji).toBeNull()
    expect(screen.getByTestId('bukan-jaminan').textContent).toContain('Passing the gate is not a guarantee of safety.')
    const rincian = screen.getByTestId('rincian-setor') as HTMLDetailsElement
    expect(rincian.open).toBe(false)
    expect(rincian.querySelector('summary')!.textContent).toBe('See details')
    expect(rincian.textContent).toContain(en.setor.intro)
    expect(rincian.textContent).toContain(JARINGAN.mag7Spoke)
    expect(within(rincian).getByTestId('boleh-setor').dataset.boleh).toBe('true')
    expect(within(rincian).getByTestId('ruang-setor').textContent).toBe('no limit')
  })

  it('Tarik: "Penarikan bisa gagal" (dengan likuiditas) di luar lipatan', () => {
    meja(dompet(), ringkasan(), 'id')
    const jujur = screen.getByTestId('tarik-bisa-gagal')
    expect(jujur.closest('details')).toBeNull()
    expect(jujur.textContent).toMatch(/^Penarikan bisa gagal\..*1,000,000\.00 USDC/)
    expect(screen.getByTestId('rincian-tarik').querySelector('summary')!.textContent).toBe('Lihat rincian')
  })
})

describe('6. wallet belum tersambung', () => {
  it('panel tetap tampil: pesan + SATU tombol jingga "Connect wallet" yang membuka jendela wallet', () => {
    meja({ keadaan: 'tidak-tersambung' })
    const panel = screen.getByTestId('meja-kasir')
    expect(within(panel).getByTestId('meja-belum-tersambung').textContent).toContain(en.meja.belumTersambung)
    expect(jinggaTerlihat()).toHaveLength(1)
    const sambung = screen.getByTestId('meja-sambung')
    expect(jinggaTerlihat()[0]).toBe(sambung)
    expect(sambung.textContent).toBe('Connect wallet')
    expect(screen.queryByTestId('saldo-usdc')).toBeNull()
    // gerbang tanpa wallet: hanya dari sakelar Siaga
    expect(screen.getByTestId('baris-cuaca-meja').dataset.gerbang).toBe('terbuka')
    // tab tetap ada, peringatan tetap terlihat
    expect(screen.getByTestId('bagian-setor').textContent).toContain(en.setor.perluWallet)
    expect(screen.getByTestId('bukan-jaminan')).toBeTruthy()
    fireEvent.click(screen.getByTestId('tab-tarik'))
    expect(screen.getByTestId('tarik-bisa-gagal').textContent).toBe(en.tarik.jujurUmum)
    expect(screen.getByTestId('bagian-tarik').textContent).toContain(en.tarik.perluWallet)
    expect(jinggaTerlihat()).toHaveLength(1) // tetap hanya tombol sambung
    fireEvent.click(sambung)
    expect(screen.getByTestId('jendela-wallet')).toBeTruthy()
  })

  it('tanpa wallet saat Siaga: gerbang tertutup, ditulis dan berwarna status', () => {
    meja({ keadaan: 'tidak-tersambung' }, ringkasan({ status: 'Siaga', siagaAktif: true, skor: 60 }), 'id')
    const baris = screen.getByTestId('baris-cuaca-meja')
    expect(baris.dataset.gerbang).toBe('tertutup')
    expect(baris.textContent).toContain('gerbang tertutup (sakelar Siaga MENYALA; tiap wallet perlu pernyataan risiko yang berlaku)')
    expect(baris.querySelector('.merah')!.textContent).toBe('gerbang tertutup')
  })

  it('wallet tanpa paket atomik: tab Setor menolak (tanpa tombol jingga), tab Tarik tetap bisa', () => {
    meja(dompet(), ringkasan(), 'en', 'tidak')
    expect(screen.getByTestId('setor-ditolak-atomik').textContent).toContain('Coinbase Wallet (Base Account)')
    expect(jinggaTerlihat()).toHaveLength(0)
    fireEvent.click(screen.getByTestId('tab-tarik'))
    expect(jinggaTerlihat()).toHaveLength(1)
  })
})

describe('6b. Siaga: panel risiko tetap di tab Setor', () => {
  it('panel risiko + pernyataan; tombol pernyataan BUKAN jingga; tombol setor pudar dengan alasan gerbang', () => {
    meja(dompet({ boleh: false, siaga: true }), ringkasan({ status: 'Siaga', siagaAktif: true, skor: 60, jumlahBermasalah: 5 }))
    const setor = screen.getByTestId('bagian-setor')
    const risiko = within(setor).getByTestId('panel-risiko')
    expect(risiko.textContent).toContain(en.risiko.judul)
    const nyatakan = within(risiko).getByTestId('tombol-pernyataan') as HTMLButtonElement
    expect(nyatakan.className).toContain('tombol-tebal')
    expect(nyatakan.className).not.toContain('tombol-utama')
    expect(nyatakan.disabled).toBe(true)
    fireEvent.click(within(risiko).getByTestId('centang-risiko'))
    expect(nyatakan.disabled).toBe(false)
    expect(jinggaTerlihat()).toHaveLength(1)
    expect((screen.getByTestId('tombol-setor') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByTestId('masukan-setor'), { target: { value: '1' } })
    expect(screen.getByTestId('alasan-setor').textContent).toContain(en.setor.alasan['gerbang-tertutup'])
    expect(screen.getByTestId('baris-cuaca-meja').dataset.gerbang).toBe('tertutup')
    expect(screen.getByTestId('baris-cuaca-meja').textContent).toContain('Alert')
  })
})

// ---------------------------------------------------------------------------------------------------
const saham = (simbol: string, ubah: Partial<Rincian> = {}): Rincian => ({
  simbol,
  token: '0x' + simbol.padEnd(40, '0'),
  hargaResmi: 100_00000000n,
  waktuResmi: WAKTU - 60,
  hargaPasar: 100_00000000n,
  kedalaman: 50_000_000_000n,
  totalPasokan: 1n,
  dihitung: true,
  murah: false,
  dijeda: false,
  bermasalah: false,
  poolLemah: false,
  ...ubah,
})

describe('8. tabel per saham sebelum update pertama: satu pesan kosong', () => {
  const tampil = (bahasa: 'en' | 'id', bursaTutup = false) =>
    render(
      <PenyediaBahasa awal={bahasa}>
        <TabelSaham rincian={['AAPLc', 'NVDAc', 'TSLAc'].map((s) => saham(s, { dihitung: false, hargaResmi: 0n, waktuResmi: 0 }))} waktuBlok={WAKTU} belumUpdate bursaTutup={bursaTutup} />
      </PenyediaBahasa>,
    )

  it('tanpa baris arsiran, tanpa saringan dan legenda; pesan jujur tanpa jam pasti', () => {
    tampil('en')
    expect(screen.queryByTestId('tabel-saham')).toBeNull()
    expect(screen.queryByTestId('saringan')).toBeNull()
    expect(document.querySelector('.legenda')).toBeNull()
    expect(document.querySelectorAll('.batang-jalur')).toHaveLength(0)
    const kosong = screen.getByTestId('tabel-kosong')
    expect(kosong.querySelector('h3')!.textContent).toBe('No measurements yet')
    expect(kosong.textContent).toContain('keeper bot')
    expect(kosong.textContent).not.toMatch(/\d{1,2}:\d{2}/) // tidak ada jam
    expect(screen.queryByTestId('tabel-kosong-tutup')).toBeNull()
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(en.tabel.judul)
  })

  it('bursa tutup menurut kontrak (bursaTutup): ditulis; Bahasa Indonesia', () => {
    tampil('id', true)
    expect(screen.getByTestId('tabel-kosong').textContent).toContain('bot penjaga')
    expect(screen.getByTestId('tabel-kosong-tutup').textContent).toBe(id.tabel.kosongTutup)
  })
})

describe('9. tabel dengan data: penanda status sama dengan peta', () => {
  it('tiap baris punya penanda bentuk + label; jenisnya sama dengan stasiun peta', () => {
    const rincian = [
      saham('AAPLc', { bermasalah: true, dijeda: true }),
      saham('NVDAc'),
      saham('TSLAc', { poolLemah: true }),
      saham('METAc', { dihitung: false }),
    ]
    render(
      <PenyediaBahasa awal="en">
        <TabelSaham rincian={rincian} waktuBlok={WAKTU} />
      </PenyediaBahasa>,
    )
    const harapan = { AAPLc: 'bertanda', NVDAc: 'biasa', TSLAc: 'tanpa', METAc: 'tanpa' } as const
    for (const s of rincian) {
      const p = screen.getByTestId(`penanda-${s.simbol}`)
      expect(p.dataset.jenis).toBe(harapan[s.simbol as keyof typeof harapan])
      expect(p.dataset.jenis).toBe(jenisStasiun(s))
      expect(p.getAttribute('role')).toBe('img')
      expect(p.getAttribute('aria-label')).toBe(en.tabel.penanda[jenisStasiun(s)])
      expect(p.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
      // nama saham di sel tetap persis simbolnya
      expect(p.closest('th')!.textContent).toBe(s.simbol)
    }
    expect(screen.getByTestId('baris-AAPLc').className).toContain('baris-bermasalah')
    expect(screen.getByTestId('baris-TSLAc').className).toContain('baris-tanpa')
    expect(screen.getByTestId('baris-NVDAc').className).toBe('')
    // legenda menyebut ketiga penanda
    const legenda = document.querySelector('.legenda')!.textContent!
    for (const k of ['bertanda', 'biasa', 'tanpa'] as const) expect(legenda).toContain(en.tabel.penanda[k])
  })

  it('gaya: penanda memakai warna status yang sudah ada (bentuk peta), baris "tanpa" hanya tinta redup', () => {
    expect(/\n\.baris-tanpa td \{([^}]*)\}/.exec(gaya)?.[1]?.trim()).toBe('color: var(--redup);')
    for (const [kelas, warna] of [
      ['bentuk-bertanda', 'fill: var(--siaga)'],
      ['bentuk-biasa', 'fill: var(--cerah)'],
    ])
      expect(new RegExp(`\\n\\.${kelas} \\{([^}]*)\\}`).exec(gaya)?.[1]).toContain(warna)
  })
})

// pembersihan: pastikan act() tidak meninggalkan pembaruan tertunda
afterEach(async () => {
  await act(async () => {})
})
