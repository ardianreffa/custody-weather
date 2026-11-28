// @vitest-environment jsdom
// UJI SESI 8A: poles situs dari uji mainnet sungguhan (web/TODO-akhir.md bagian 5). Tanpa fork: data dompet dan
// indeks dibuat-buat, wallet TIDAK disambungkan. Yang diuji:
//   1. tombol Deposit tetap jelas sebagai aksi utama; ajakan di atas menuju "Your position" saat wallet tersambung;
//   2. catatan jujur tentang izin USDC milik wallet, di dekat tombol setor;
//   4. tarik: angka teliti, saran "Tarik semuanya", penjelasan saat "Tarik semuanya" dicentang;
//   5. tabel per saham sebelum update pertama: alasan "belum ada update";
//   6. Score history tanpa grafik tidak setinggi satu layar.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { wagmiConfig } from '../src/lib/wagmi'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { formatUsdcTeliti, type Rincian, type Ringkasan } from '../src/lib/indeks'
import { saranTarikSemua, TOLERANSI_TARIK_SEMUA } from '../src/lib/dompet'
import type { DataDompet, Dompet } from '../src/lib/useDompet'
import { Tarik } from '../src/komponen/Tarik'
import { Setor } from '../src/komponen/Setor'
import { TabelSaham } from '../src/komponen/TabelSaham'
import { RiwayatSkor } from '../src/komponen/RiwayatSkor'
import { PapanCuaca } from '../src/komponen/PapanCuaca'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

afterEach(cleanup)

const sini = dirname(fileURLToPath(import.meta.url))
const gaya = readFileSync(join(sini, '..', 'src', 'gaya.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function bungkus(isi: React.ReactNode, bahasa: 'en' | 'id' = 'en') {
  return render(
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={new QueryClient()}>
        <PenyediaBahasa awal={bahasa}>{isi}</PenyediaBahasa>
      </QueryClientProvider>
    </WagmiProvider>,
  )
}

const WAKTU = 1_795_514_376
const ringkasan: Ringkasan = {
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
}

function dompet(ubah: Partial<Dompet> = {}): DataDompet {
  return {
    keadaan: 'siap',
    muatUlang: async () => undefined,
    d: {
      alamat: '0x3Fb567EcF2dc0cBf475a0CB92685Bc0cD0D155BF',
      posisi: 999_999n, // 0.999999 USDC, persis keadaan uji mainnet sesi 7F
      saldo: 4_989_518n,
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

// ---------------------------------------------------------------------------------------------------
describe('4a. angka USDC teliti', () => {
  it('tidak membulatkan: 0.999999 tetap 0.999999, bukan 1.00', () => {
    expect(formatUsdcTeliti(999_999n)).toBe('0.999999 USDC')
    expect(formatUsdcTeliti(1_000_000n)).toBe('1.00 USDC')
    expect(formatUsdcTeliti(1_500_000n)).toBe('1.50 USDC')
    expect(formatUsdcTeliti(1_230_400n)).toBe('1.2304 USDC')
    expect(formatUsdcTeliti(0n)).toBe('0.00 USDC')
    expect(formatUsdcTeliti(10_000_000_000n)).toBe('10,000.00 USDC')
    expect(formatUsdcTeliti(1n)).toBe('0.000001 USDC')
    // angka sangat besar tetap tepat (tanpa pembulatan bilangan pecahan peramban)
    expect(formatUsdcTeliti(123_456_789_012_345_678n)).toBe('123,456,789,012.345678 USDC')
  })
})

describe('4b. kapan menyarankan "Tarik semuanya"', () => {
  const posisi = 999_999n
  it('sama dengan posisi, atau di atasnya paling banyak 0,01 USDC', () => {
    expect(TOLERANSI_TARIK_SEMUA).toBe(10_000n)
    expect(saranTarikSemua('0.999999', posisi)).toBe(true)
    expect(saranTarikSemua('1', posisi)).toBe(true) // kasus uji mainnet
    expect(saranTarikSemua('1.009999', posisi)).toBe(true)
    expect(saranTarikSemua('1.01', posisi)).toBe(false) // 0,010001 di atas posisi
    expect(saranTarikSemua('5', posisi)).toBe(false)
    expect(saranTarikSemua('0.5', posisi)).toBe(false)
    expect(saranTarikSemua('', posisi)).toBe(false)
    expect(saranTarikSemua('1,0', posisi)).toBe(false)
    expect(saranTarikSemua('0', 0n)).toBe(false)
    expect(saranTarikSemua('0.000001', 0n)).toBe(false)
  })
})

describe('4. formulir tarik', () => {
  it('posisi tampil teliti (0.999999 USDC), bukan "1.00"', () => {
    bungkus(<Tarik data={dompet()} />)
    expect(screen.getByTestId('posisi-tarik').textContent).toBe('0.999999 USDC')
    expect(screen.getByTestId('bagian-tarik').textContent).not.toContain('1.00 USDC')
  })

  it('mengetik "1" (sedikit di atas posisi): alasan tetap ditulis, DAN saran "Tarik semuanya" muncul; tombol saran mencentangnya', () => {
    bungkus(<Tarik data={dompet()} />)
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '1' } })
    expect((screen.getByTestId('tombol-tarik') as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByTestId('alasan-tarik').textContent).toContain(en.setor.alasan['melebihi-posisi'])
    const saran = screen.getByTestId('saran-tarik-semua')
    expect(saran.textContent).toContain(en.tarik.saranSemua)
    expect(screen.getByTestId('masukan-tarik').getAttribute('aria-describedby')).toBe('saran-tarik-semua')

    fireEvent.click(within(saran).getByTestId('pakai-tarik-semua'))
    expect((screen.getByTestId('tarik-semua') as HTMLInputElement).checked).toBe(true)
    expect(screen.queryByTestId('saran-tarik-semua')).toBeNull()
    expect((screen.getByTestId('tombol-tarik') as HTMLButtonElement).disabled).toBe(false)
  })

  it('jumlah PAS sama dengan posisi: boleh, tetapi tetap disarankan "Tarik semuanya" (bunga terus bertambah)', () => {
    bungkus(<Tarik data={dompet()} />)
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '0.999999' } })
    expect((screen.getByTestId('tombol-tarik') as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByTestId('saran-tarik-semua')).toBeTruthy()
  })

  it('jumlah jauh di bawah atau jauh di atas posisi: tanpa saran', () => {
    bungkus(<Tarik data={dompet()} />)
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '0.5' } })
    expect(screen.queryByTestId('saran-tarik-semua')).toBeNull()
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '3' } })
    expect(screen.queryByTestId('saran-tarik-semua')).toBeNull()
    expect(screen.getByTestId('alasan-tarik').textContent).toContain(en.setor.alasan['melebihi-posisi'])
  })

  it('"Tarik semuanya" dicentang: kotak angka tidak kosong tanpa penjelasan', () => {
    bungkus(<Tarik data={dompet()} />)
    expect(screen.queryByTestId('tarik-semua-penjelasan')).toBeNull()
    fireEvent.click(screen.getByTestId('tarik-semua'))
    const kotak = screen.getByTestId('masukan-tarik') as HTMLInputElement
    expect(kotak.disabled).toBe(true)
    expect(kotak.placeholder).toBe(en.tarik.semuaKotak)
    expect(kotak.getAttribute('aria-describedby')).toBe('penjelasan-tarik-semua')
    const jelas = screen.getByTestId('tarik-semua-penjelasan')
    expect(jelas.id).toBe('penjelasan-tarik-semua')
    expect(jelas.textContent).toBe(en.tarik.semuaPenjelasan('0.999999 USDC'))
    expect(jelas.textContent).toMatch(/whole position: 0\.999999 USDC now, plus the interest/)
  })

  it('Bahasa Indonesia', () => {
    bungkus(<Tarik data={dompet()} />, 'id')
    fireEvent.change(screen.getByTestId('masukan-tarik'), { target: { value: '1' } })
    expect(screen.getByTestId('saran-tarik-semua').textContent).toContain(id.tarik.saranSemua)
    expect(screen.getByTestId('pakai-tarik-semua').textContent).toBe(id.tarik.pakaiSemua)
    fireEvent.click(screen.getByTestId('pakai-tarik-semua'))
    expect((screen.getByTestId('masukan-tarik') as HTMLInputElement).placeholder).toBe('Semuanya + bunga')
    expect(screen.getByTestId('tarik-semua-penjelasan').textContent).toMatch(/seluruh posisi: 0\.999999 USDC saat ini, ditambah bunga/)
  })
})

// ---------------------------------------------------------------------------------------------------
describe('1 dan 2. formulir setor', () => {
  it('tombol Deposit: kelas aksi utama selalu ada; data-siap berubah saat jumlah valid', () => {
    bungkus(<Setor data={dompet({ saldo: 10_000_000_000n })} r={ringkasan} atomik="ya" />)
    const tombol = screen.getByTestId('tombol-setor') as HTMLButtonElement
    expect(tombol.className).toContain('tombol-utama')
    expect(tombol.className).toContain('tombol-setor')
    expect(tombol.disabled).toBe(true)
    expect(tombol.dataset.siap).toBe('tidak')
    fireEvent.change(screen.getByTestId('masukan-setor'), { target: { value: '1' } })
    expect(tombol.disabled).toBe(false)
    expect(tombol.dataset.siap).toBe('ya')
  })

  it('catatan izin USDC milik wallet ada di dekat tombol setor dan TIDAK dilipat; daftar alamat di "See details", dua bahasa', () => {
    bungkus(<Setor data={dompet()} r={ringkasan} atomik="ya" />)
    const catatan = screen.getByTestId('catatan-izin-wallet')
    expect(catatan.textContent).toContain(en.setor.izinWalletJudul)
    expect(catatan.textContent).toContain('Unlimited USDC')
    expect(catatan.textContent).toContain('This app can withdraw all your USDC')
    expect(catatan.textContent).toMatch(/only asks permission for exactly the amount you deposit/)
    expect(catatan.textContent).toMatch(/choose ETH/)
    // Sesi 8B: sesudah formulir (tombol setor, langkah, hasil), di luar lipatan "See details"
    const form = screen.getByTestId('tombol-setor').closest('form')!
    expect(form.compareDocumentPosition(catatan) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(catatan.closest('details')).toBeNull()
    const alamat = screen.getByTestId('alamat-setor')
    expect(alamat.textContent).toMatch(/^This site sends three calls\..*Some wallets add a call of their own/)
    expect(alamat.closest('details')).toBe(screen.getByTestId('rincian-setor'))
    cleanup()
    bungkus(<Setor data={dompet()} r={ringkasan} atomik="ya" />, 'id')
    expect(screen.getByTestId('catatan-izin-wallet').textContent).toContain(id.setor.izinWalletJudul)
    expect(screen.getByTestId('catatan-izin-wallet').textContent).toMatch(/hanya meminta izin sebesar jumlah yang Anda setor/)
  })

  it('catatan tidak ada kalau wallet tidak mendukung paket (formulir tidak tampil)', () => {
    bungkus(<Setor data={dompet()} r={ringkasan} atomik="tidak" />)
    expect(screen.queryByTestId('catatan-izin-wallet')).toBeNull()
  })

  it('gaya: tombol Deposit tetap tebal; sejak sesi 8B yang mati = jingga PUDAR bergaris putus-putus (keputusan pemilik)', () => {
    // Aturan 8A ("mati = garis tinta, tanpa jingga") diganti di sesi 8B; rinciannya diuji di test/poles-8b.test.tsx.
    expect(/\n\.tombol-utama\.tombol-setor:disabled \{/.test(gaya)).toBe(false)
    const mati = /\n\.tombol-utama\.tombol-aksi:disabled \{([^}]*)\}/.exec(gaya)?.[1] ?? ''
    expect(mati).toContain('background: var(--aksen-pudar)')
    expect(mati).toContain('border: 2px dashed var(--aksen)')
    expect(/\n\.tombol-setor \{([^}]*)\}/.exec(gaya)?.[1]).toContain('font-weight: 600')
  })
})

describe('1. ajakan di halaman pembuka', () => {
  const papan = (tersambung: boolean, bahasa: 'en' | 'id' = 'en') =>
    render(
      <PenyediaBahasa awal={bahasa}>
        <PapanCuaca r={ringkasan} bursaTutup={false} waktuBlok={WAKTU + 120} walletTersambung={tersambung} />
      </PenyediaBahasa>,
    )

  it('tanpa wallet: tidak berubah ("See the 10 stocks" jingga)', () => {
    papan(false)
    expect(screen.queryByTestId('ajakan-posisi')).toBeNull()
    expect(screen.getByTestId('ajakan-saham').className).toContain('tombol-utama')
  })

  it('wallet tersambung: tombol jingga menuju #posisi dengan nama menu; tetap SATU tombol jingga', () => {
    papan(true)
    const ke = screen.getByTestId('ajakan-posisi')
    expect(ke.getAttribute('href')).toBe('#posisi')
    expect(ke.textContent).toBe(en.navigasi.posisi)
    expect(ke.className).toContain('tombol-utama')
    expect(screen.getByTestId('ajakan-saham').className).not.toContain('tombol-utama')
    expect(document.querySelectorAll('.ajakan .tombol-utama')).toHaveLength(1)
    expect(screen.getByTestId('ajakan-cara-kerja')).toBeTruthy()
    cleanup()
    papan(true, 'id')
    expect(screen.getByTestId('ajakan-posisi').textContent).toBe('Posisi Anda')
  })
})

// ---------------------------------------------------------------------------------------------------
describe('5. tabel per saham sebelum update pertama', () => {
  // Sebelum update pertama, semua rincian di kontrak masih nol (konstruktor hanya menyiapkan tempat kosong).
  const kosong = (simbol: string): Rincian => ({
    simbol,
    token: '0x' + simbol.padEnd(40, '0'),
    hargaResmi: 0n,
    waktuResmi: 0,
    hargaPasar: 0n,
    kedalaman: 0n,
    totalPasokan: 0n,
    dihitung: false,
    murah: false,
    dijeda: false,
    bermasalah: false,
    poolLemah: false,
  })

  it('belum pernah update: TIDAK ada alasan "reference price too old" (sejak sesi 8B: satu pesan kosong, tanpa baris)', () => {
    render(
      <PenyediaBahasa awal="en">
        <TabelSaham rincian={[kosong('AAPLc'), kosong('NVDAc')]} waktuBlok={WAKTU} belumUpdate />
      </PenyediaBahasa>,
    )
    expect(screen.queryByTestId('batang-AAPLc')).toBeNull()
    expect(screen.getByTestId('tabel-kosong').textContent).toContain(en.tabel.kosongJudul)
    expect(screen.getByTestId('batang-selisih').textContent).not.toContain('reference price too old')
    expect(screen.getByTestId('batang-selisih').textContent).not.toContain('pause status unreadable')
  })

  it('sudah pernah update: alasan lama tetap dipakai untuk saham yang memang tidak dihitung', () => {
    render(
      <PenyediaBahasa awal="en">
        <TabelSaham rincian={[kosong('AAPLc')]} waktuBlok={WAKTU} />
      </PenyediaBahasa>,
    )
    expect(screen.getByTestId('batang-AAPLc').textContent).toContain(en.batang.tidakDihitung)
    expect(screen.getByTestId('batang-AAPLc').textContent).not.toContain(en.batang.belumUpdate)
  })

  it('Bahasa Indonesia', () => {
    render(
      <PenyediaBahasa awal="id">
        <TabelSaham rincian={[kosong('AAPLc')]} waktuBlok={WAKTU} belumUpdate />
      </PenyediaBahasa>,
    )
    expect(screen.getByTestId('tabel-kosong').textContent).toContain('Belum ada pengukuran')
    expect(screen.getByTestId('tabel-kosong').textContent).toContain('belum pernah diperbarui sejak kontrak dipasang')
  })
})

describe('6. Score history tanpa grafik', () => {
  const tampil = (data: Parameters<typeof RiwayatSkor>[0]['data']) =>
    render(
      <PenyediaBahasa awal="en">
        <RiwayatSkor data={data} />
      </PenyediaBahasa>,
    )

  it('kosong, tidak tersedia, gagal: susunan ringkas (tidak setinggi satu layar)', () => {
    const daftar: Parameters<typeof RiwayatSkor>[0]['data'][] = [
      { keadaan: 'siap', butir: [], jumlahUpdate: 0 },
      { keadaan: 'tidak-tersedia' },
      { keadaan: 'gagal', pesan: 'x' },
    ]
    for (const data of daftar) {
      tampil(data)
      const b = screen.getByTestId('riwayat-skor')
      expect(b.dataset.ringkas).toBe('ya')
      expect(b.className).toContain('riwayat-ringkas')
      cleanup()
    }
  })

  it('memuat: tinggi tetap (supaya halaman tidak melompat saat grafik muncul)', () => {
    tampil({ keadaan: 'memuat' })
    expect(screen.getByTestId('riwayat-skor').dataset.ringkas).toBe('tidak')
  })

  it('gaya: di desktop susunan ringkas mematikan tinggi satu layar', () => {
    const awal = gaya.indexOf('@media (min-width: 961px) {')
    expect(awal).toBeGreaterThan(-1)
    const blok = gaya.slice(awal, gaya.indexOf('@media (max-width: 960px) {', awal))
    expect(/\.lembar\.riwayat\.riwayat-ringkas \{([^}]*)\}/.exec(blok)?.[1]).toContain('min-height: 0')
  })
})
