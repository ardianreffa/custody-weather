// @vitest-environment jsdom
// UJI SESI 8D: tautan "View all transactions of this wallet on Basescan" di papan angka meja kasir.
// Konfigurasi diganti dengan SALINAN yang bisa diubah per uji (mainnet / fork), lewat vi.mock. Tanpa jaringan:
// data dompet dibuat-buat, tidak ada wallet yang disambungkan dan tidak ada transaksi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { PenyediaBahasa } from '../src/lib/bahasa'
import type { Ringkasan } from '../src/lib/indeks'
import type { DataDompet } from '../src/lib/useDompet'
import { DAFTAR_JARINGAN, JARINGAN } from '../src/konfigurasi'
import { CuacaDompet } from '../src/komponen/CuacaDompet'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

vi.mock('../src/konfigurasi', async (asli) => {
  const m = await asli<typeof import('../src/konfigurasi')>()
  return { ...m, JARINGAN: { ...m.DAFTAR_JARINGAN['base-mainnet'] } }
})

function pakai(nama: 'base-mainnet' | 'fork-lokal') {
  Object.assign(JARINGAN, DAFTAR_JARINGAN[nama])
}

beforeEach(() => pakai('base-mainnet'))
afterEach(cleanup)

const ALAMAT = '0x3Fb567EcF2dc0cBf475a0CB92685Bc0cD0D155BF'
const r: Ringkasan = {
  skor: 0,
  status: 'Cerah',
  waktuUpdateTerakhir: 1_795_514_376,
  jumlahBermasalah: 0,
  jumlahSegar: 9,
  hitunganSiaga: 0,
  hitunganPadam: 1,
  siagaAktif: false,
  jumlahPoolLemah: 0,
  pasarBuka: true,
}
const tersambung: DataDompet = {
  keadaan: 'siap',
  muatUlang: async () => undefined,
  d: {
    alamat: ALAMAT,
    posisi: 999_999n,
    saldo: 10_000_000n,
    ruang: null,
    spokeAktif: true,
    spokeBerhenti: false,
    likuiditas: 1_000_000_000n,
    boleh: true,
    siaga: false,
    pernyataanBerlaku: false,
    pernyataan: { jenis: 'belum' },
    waktuChain: 1_795_514_376,
  },
}

function papan(data: DataDompet, bahasa: 'en' | 'id' = 'en') {
  return render(
    <PenyediaBahasa awal={bahasa}>
      <CuacaDompet data={data} r={r} />
    </PenyediaBahasa>,
  )
}

describe('tautan riwayat transaksi wallet (Basescan)', () => {
  it('mainnet + tersambung: tautan ke alamat wallet, tab baru, rel=noreferrer, di bawah angka saldo', () => {
    papan(tersambung)
    const blok = screen.getByTestId('tautan-riwayat-wallet')
    const a = blok.querySelector('a')!
    expect(a.textContent).toBe('View all transactions of this wallet on Basescan')
    expect(a.getAttribute('href')).toBe(`https://basescan.org/address/${ALAMAT}`)
    expect(a.getAttribute('target')).toBe('_blank')
    expect(a.getAttribute('rel')).toBe('noreferrer')
    // tautan biasa, bukan tombol jingga
    expect(a.className).toBe('')
    expect(blok.querySelector('button, .tombol-utama, .tombol-aksi')).toBeNull()
    // jujur: Basescan situs pihak lain
    expect(blok.textContent).toContain(en.meja.catatanBasescan)
    // letaknya sesudah angka saldo
    expect(screen.getByTestId('saldo-usdc').compareDocumentPosition(blok) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('teks Indonesia', () => {
    papan(tersambung, 'id')
    const blok = screen.getByTestId('tautan-riwayat-wallet')
    expect(blok.querySelector('a')!.textContent).toBe('Lihat semua transaksi wallet ini di Basescan')
    expect(blok.textContent).toContain(id.meja.catatanBasescan)
    expect(id.meja.catatanBasescan).toMatch(/bukan bagian situs ini/)
    expect(en.meja.catatanBasescan).toMatch(/not part of this site/)
  })

  it('belum tersambung: tautan tidak tampil', () => {
    papan({ keadaan: 'tidak-tersambung' })
    expect(screen.queryByTestId('tautan-riwayat-wallet')).toBeNull()
    expect(document.body.innerHTML).not.toContain('basescan.org/address')
  })

  it('mode fork (tanpa penjelajah): tautan tidak tampil walau tersambung', () => {
    pakai('fork-lokal')
    expect(JARINGAN.penjelajah).toBeNull()
    papan(tersambung)
    expect(screen.getByTestId('saldo-usdc')).toBeTruthy()
    expect(screen.queryByTestId('tautan-riwayat-wallet')).toBeNull()
    expect(document.body.textContent).not.toMatch(/Basescan/)
  })
})
