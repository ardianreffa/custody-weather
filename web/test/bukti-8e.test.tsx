// @vitest-environment jsdom
// UJI SESI 8E: bagian "Proof" / "Bukti" di About (sesudah daftar alamat kontrak).
// Konfigurasi diganti dengan SALINAN yang bisa diubah per uji (mainnet / fork), lewat vi.mock. Tanpa jaringan:
// angka hidup (nomorUpdate, waktuUpdateTerakhir) dibuat-buat lewat tiruan wagmi; tidak ada transaksi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { PenyediaBahasa } from '../src/lib/bahasa'
import { DAFTAR_JARINGAN, JARINGAN, BUILDER_CODE } from '../src/konfigurasi'
import { BUKTI_MAINNET, pendekkan } from '../src/data/bukti'
import { Bukti } from '../src/komponen/Bukti'
import { Tentang } from '../src/komponen/Tentang'
import { en } from '../src/teks/en'
import { id } from '../src/teks/id'

vi.mock('../src/konfigurasi', async (asli) => {
  const m = await asli<typeof import('../src/konfigurasi')>()
  return { ...m, JARINGAN: { ...m.DAFTAR_JARINGAN['base-mainnet'] } }
})

// Angka hidup dari kontrak: tiruan useReadContracts (diatur per uji).
const hidup: { data?: readonly [number, bigint]; error?: Error } = {}
vi.mock('wagmi', async (asli) => {
  const m = await asli<typeof import('wagmi')>()
  return { ...m, useReadContracts: vi.fn(() => ({ data: hidup.data, error: hidup.error ?? null })) }
})

function pakai(nama: 'base-mainnet' | 'fork-lokal') {
  Object.assign(JARINGAN, DAFTAR_JARINGAN[nama])
}

beforeEach(() => {
  pakai('base-mainnet')
  hidup.data = [0, 0n]
  hidup.error = undefined
})
afterEach(cleanup)

function tampil(bahasa: 'en' | 'id' = 'en', Komponen = Bukti) {
  return render(
    <PenyediaBahasa awal={bahasa}>
      <Komponen />
    </PenyediaBahasa>,
  )
}

const tautan = () => [...screen.getByTestId('bukti').querySelectorAll('a')]
const href = () => tautan().map((a) => a.getAttribute('href')!)

describe('data bukti (satu tempat) cocok dengan konfigurasi proyek', () => {
  it('alamat kontrak sama dengan konfigurasi mainnet; blok pasang IndeksCuaca = blokAwalLog', () => {
    const m = DAFTAR_JARINGAN['base-mainnet']
    expect(BUKTI_MAINNET.kontrak.map((k) => k.alamat)).toEqual([m.indeks, m.pintu])
    expect(BigInt(BUKTI_MAINNET.kontrak[0].pasang.blok)).toBe(m.blokAwalLog)
  })
  it('builder code sama dengan konfigurasi, dan akhiran = ASCII kode + 0b + 00 + 8021×8', () => {
    expect(BUKTI_MAINNET.builderCode).toBe(BUILDER_CODE)
    const ascii = [...BUKTI_MAINNET.builderCode].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
    expect(BUKTI_MAINNET.akhiran).toBe(ascii + '0b' + '00' + '8021'.repeat(8))
  })
  it('semua hash 32 byte, semua alamat 20 byte; tanggal pasang 28 Nov 2026 UTC', () => {
    const hash = [
      ...BUKTI_MAINNET.kontrak.map((k) => k.pasang.hash),
      BUKTI_MAINNET.ujiPemilik.setor.hash,
      BUKTI_MAINNET.ujiPemilik.tarik.hash,
      BUKTI_MAINNET.ujiPemilik.setor.userOp,
      BUKTI_MAINNET.ujiPemilik.tarik.userOp,
    ]
    for (const h of hash) expect(h).toMatch(/^0x[0-9a-f]{64}$/)
    for (const a of [BUKTI_MAINNET.pemasang, BUKTI_MAINNET.ujiPemilik.wallet, BUKTI_MAINNET.bot]) expect(a).toMatch(/^0x[0-9a-fA-F]{40}$/)
    expect(BUKTI_MAINNET.bot).toBe('0x508fd4583337a27b91C85568C8D714108aAFDDCD')
    for (const k of BUKTI_MAINNET.kontrak) expect(k.pasang.waktuUtc).toMatch(/^2026-11-28 \d\d:\d\d:\d\d UTC$/)
  })
  it('pendekkan(): depan 10 + … + belakang 8', () => {
    expect(pendekkan(BUKTI_MAINNET.kontrak[0].pasang.hash)).toBe('0xba3c6bd2…03848be8')
    expect(pendekkan('0x1234')).toBe('0x1234')
  })
})

describe('bagian Proof di mainnet', () => {
  it('A: alamat, transaksi pasang, blok + tanggal UTC, kode terverifikasi Basescan #code dan Sourcify, tanpa pemilik', () => {
    tampil()
    const h = href()
    for (const k of BUKTI_MAINNET.kontrak) {
      const blok = screen.getByTestId(`bukti-${k.nama}`)
      expect(h).toContain(`https://basescan.org/address/${k.alamat}`)
      expect(h).toContain(`https://basescan.org/tx/${k.pasang.hash}`)
      expect(h).toContain(`https://basescan.org/address/${k.alamat}#code`)
      expect(h).toContain(`https://repo.sourcify.dev/8453/${k.alamat}`)
      expect(blok.textContent).toContain(k.pasang.waktuUtc)
      expect(blok.textContent).toContain(k.pasang.blok.toLocaleString('en-US'))
      expect(blok.textContent).toContain('Exact Match')
    }
    expect(screen.getByText('63,311,800', { exact: false })).toBeTruthy()
    expect(document.body.textContent).toMatch(/Neither contract has an owner or admin/)
    expect(h).toContain(`https://basescan.org/address/${BUKTI_MAINNET.pemasang}`)
  })

  it('B: setor dan tarik dengan tautan Basescan, label jujur "uji oleh pemilik", cara memeriksa, alat dari dokumentasi Base', () => {
    tampil()
    const h = href()
    const u = BUKTI_MAINNET.ujiPemilik
    expect(h).toContain(`https://basescan.org/tx/${u.setor.hash}`)
    expect(h).toContain(`https://basescan.org/tx/${u.tarik.hash}`)
    expect(h).toContain(`https://basescan.org/address/${u.wallet}`)
    expect(screen.getByTestId('bukti-label-pemilik').textContent).toBe('Test by the project owner, not by a user.')
    const b = screen.getByTestId('bukti-builder')
    expect(b.textContent).toContain(u.setor.userOp)
    expect(b.textContent).toContain(u.tarik.userOp)
    expect(document.body.textContent).toContain('bc_mbd243sv (ERC-8021)')
    expect(screen.getByTestId('bukti-cara').textContent).toContain(BUKTI_MAINNET.akhiran)
    expect(h).toContain('https://builder-code-checker.vercel.app/')
    expect(h).toContain('https://docs.base.org/apps/builder-codes/app-developers')
  })

  it('C: wallet bot dengan tautan Basescan; transaksi proyek sendiri, TANPA builder code', () => {
    tampil()
    expect(href()).toContain(`https://basescan.org/address/${BUKTI_MAINNET.bot}`)
    expect(document.body.textContent).toMatch(/not user activity, and they do NOT carry the builder code/)
    expect(document.body.textContent).toMatch(/plain ETH transfer .* not an update/)
  })

  it('D: angka hidup dari kontrak: 0 update = "none yet"; sesudah update = jumlah dan waktu UTC', () => {
    tampil()
    expect(screen.getByTestId('bukti-jumlah-update').textContent).toBe('0')
    expect(screen.getByTestId('bukti-update-terakhir').textContent).toBe('none yet')
    cleanup()
    hidup.data = [12, 1_796_002_200n]
    tampil()
    expect(screen.getByTestId('bukti-jumlah-update').textContent).toBe('12')
    expect(screen.getByTestId('bukti-update-terakhir').textContent).toBe('2026-11-30 01:30 UTC')
    cleanup()
    hidup.data = undefined
    hidup.error = new Error('rpc')
    tampil()
    expect(screen.getByTestId('bukti-jumlah-update').textContent).toBe('—')
    expect(document.body.textContent).toContain(en.bukti.gagalHidup)
  })

  it('semua tautan: tab baru, rel=noreferrer, tautan biasa (bukan tombol, bukan jingga)', () => {
    tampil()
    expect(tautan().length).toBeGreaterThanOrEqual(14)
    for (const a of tautan()) {
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toBe('noreferrer')
      expect(a.className === '' || a.className === 'mono').toBe(true)
      expect(a.getAttribute('href')).toMatch(/^https:\/\/(basescan\.org|repo\.sourcify\.dev|builder-code-checker\.vercel\.app|docs\.base\.org)\//)
    }
    expect(screen.getByTestId('bukti').querySelector('button, .tombol-utama, .tombol-aksi')).toBeNull()
  })

  it('teks Indonesia', () => {
    tampil('id')
    expect(screen.getByText('Bukti di Base mainnet')).toBeTruthy()
    expect(screen.getByTestId('bukti-label-pemilik').textContent).toBe('Uji oleh pemilik proyek, bukan oleh pengguna.')
    expect(document.body.textContent).toMatch(/tidak punya pemilik atau admin/)
    expect(document.body.textContent).toMatch(/TIDAK membawa builder code/)
    expect(screen.getByTestId('bukti-update-terakhir').textContent).toBe('belum ada')
    expect(Object.keys(id.bukti).sort()).toEqual(Object.keys(en.bukti).sort())
  })

  it('letaknya di About, tepat sesudah daftar alamat dan sebelum versi kontrak', () => {
    tampil('en', Tentang)
    const bukti = screen.getByTestId('bukti')
    expect(bukti.parentElement).toBe(screen.getByTestId('kelompok-tentang'))
    expect(screen.getByTestId('daftar-alamat').nextElementSibling).toBe(bukti)
    expect(bukti.nextElementSibling).toBe(screen.getByTestId('versi-kontrak'))
    expect(within(bukti).getByRole('heading', { level: 3 }).textContent).toBe('Proof on Base mainnet')
  })
})

describe('bagian Proof di mode fork', () => {
  it('tanpa tautan Basescan palsu: hanya kalimat "bukti hanya ada di mainnet"', () => {
    pakai('fork-lokal')
    tampil()
    const b = screen.getByTestId('bukti')
    expect(b.querySelectorAll('a')).toHaveLength(0)
    expect(screen.getByTestId('bukti-hanya-mainnet').textContent).toBe(en.bukti.hanyaMainnet)
    expect(b.textContent).not.toMatch(/0x[0-9a-f]{8}/i)
    expect(screen.queryByTestId('bukti-hidup')).toBeNull()
  })
  it('teks Indonesia di fork', () => {
    pakai('fork-lokal')
    tampil('id')
    expect(screen.getByTestId('bukti-hanya-mainnet').textContent).toBe(id.bukti.hanyaMainnet)
    expect(id.bukti.hanyaMainnet).toMatch(/hanya ada di Base mainnet/)
  })
})
