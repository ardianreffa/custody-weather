import { describe, expect, it } from 'vitest'
import { decodeFunctionData, encodeErrorResult, maxUint256, type Address } from 'viem'
import { pintuAbi } from '../src/abi/PintuCuaca'
import { erc20Abi, hubAbi, spokeAbi } from '../src/abi/luar'
import { DAFTAR_JARINGAN, FORK_WALLET_UJI } from '../src/konfigurasi'
import {
  CAP_TANPA_BATAS,
  bacaJumlah,
  jumlahTarik,
  keadaanPernyataan,
  kenaliGalat,
  periksaJumlahSetor,
  periksaJumlahTarik,
  sisaRuang,
  susunPaketSetor,
} from '../src/lib/dompet'

const j = DAFTAR_JARINGAN['fork-lokal']
const USDC = (n: number) => BigInt(Math.round(n * 1e6))

describe('sisa ruang setoran di Spoke (addCap dalam USDC utuh, cek-teknis.md Bagian 7)', () => {
  it('32 juta batas, 9.697.771,17 terisi -> ±22,3 juta', () =>
    expect(sisaRuang(32_000_000n, 9_697_771_171_456n)).toBe(32_000_000_000_000n - 9_697_771_171_456n))
  it('penuh -> 0, tidak negatif', () => expect(sisaRuang(10n, 99_000_000n)).toBe(0n))
  it('addCap maksimum uint40 berarti tanpa batas', () => expect(sisaRuang(CAP_TANPA_BATAS, 5n)).toBeNull())
})

describe('keadaan pernyataan paham risiko (aturan sama dengan PintuCuaca._berlaku)', () => {
  const T = 1_795_514_375
  it('belum pernah', () => expect(keadaanPernyataan(0, 0, T)).toEqual({ jenis: 'belum' }))
  it('baru dicatat: menunggu 60 detik menurut waktu blok', () =>
    expect(keadaanPernyataan(T, T + 60, T + 15)).toEqual({ jenis: 'menunggu', sisaDetik: 45, aktifMulai: T + 60, berlakuSampai: T + 86_400 }))
  it('tepat pada aktifMulai: berlaku', () => expect(keadaanPernyataan(T, T + 60, T + 60).jenis).toBe('berlaku'))
  it('tepat 24 jam: masih berlaku; sedetik kemudian kedaluwarsa', () => {
    expect(keadaanPernyataan(T, T + 60, T + 86_400).jenis).toBe('berlaku')
    expect(keadaanPernyataan(T, T + 60, T + 86_401)).toEqual({ jenis: 'kedaluwarsa', berlakuSampai: T + 86_400 })
  })
})

describe('membaca jumlah yang diketik', () => {
  it('angka dengan titik desimal', () => expect(bacaJumlah('250.5')).toEqual({ ok: true, jumlah: 250_500_000n }))
  it('6 desimal tepat, tanpa pembulatan', () => expect(bacaJumlah('0.000001')).toEqual({ ok: true, jumlah: 1n }))
  it('kosong, nol, huruf, terlalu banyak desimal', () => {
    expect(bacaJumlah('  ')).toEqual({ ok: false, alasan: 'kosong' })
    expect(bacaJumlah('0.00')).toEqual({ ok: false, alasan: 'nol' })
    expect(bacaJumlah('abc')).toEqual({ ok: false, alasan: 'tidak-sah' })
    expect(bacaJumlah('1.1234567')).toEqual({ ok: false, alasan: 'tidak-sah' })
    expect(bacaJumlah('-5')).toEqual({ ok: false, alasan: 'tidak-sah' })
  })
  it('koma ditolak ("1,000" berarti seribu di Inggris tetapi satu di Indonesia)', () => {
    expect(bacaJumlah('1,000')).toEqual({ ok: false, alasan: 'tidak-sah' })
    expect(bacaJumlah('10,5')).toEqual({ ok: false, alasan: 'tidak-sah' })
  })
  it('setor: tidak boleh melebihi saldo atau sisa ruang', () => {
    expect(periksaJumlahSetor('101', USDC(100), null)).toEqual({ ok: false, alasan: 'melebihi-saldo' })
    expect(periksaJumlahSetor('60', USDC(100), USDC(50))).toEqual({ ok: false, alasan: 'melebihi-ruang' })
    expect(periksaJumlahSetor('50', USDC(100), USDC(50))).toEqual({ ok: true, jumlah: USDC(50) })
  })
  it('tarik: tidak melebihi posisi; "semua" memakai maxUint256 (tanda tarik penuh di ISpoke.withdraw)', () => {
    expect(periksaJumlahTarik('11', USDC(10), false)).toEqual({ ok: false, alasan: 'melebihi-posisi' })
    expect(periksaJumlahTarik('', USDC(10), true)).toEqual({ ok: true, jumlah: USDC(10) })
    expect(periksaJumlahTarik('', 0n, true)).toEqual({ ok: false, alasan: 'nol' })
    expect(jumlahTarik(USDC(10), true)).toBe(maxUint256)
    expect(jumlahTarik(USDC(10), false)).toBe(USDC(10))
  })
})

describe('paket setoran: PERSIS [cek(), approve pas, supply(7, jumlah, pengguna)]', () => {
  const pengguna = FORK_WALLET_UJI as Address
  const paket = susunPaketSetor(j, USDC(1000), pengguna)

  it('tiga panggilan, alamat tujuan dari konfigurasi yang ditulis tetap (tanpa Multicall/router)', () => {
    expect(paket.map((p) => p.to)).toEqual([j.pintu, j.usdc, j.mag7Spoke])
  })
  it('1: PintuCuaca.cek() tanpa argumen', () => {
    expect(decodeFunctionData({ abi: pintuAbi, data: paket[0].data })).toEqual({ functionName: 'cek', args: undefined })
  })
  it('2: USDC.approve(Mag7Spoke, jumlah PAS) — tidak pernah tak terbatas', () => {
    const d = decodeFunctionData({ abi: erc20Abi, data: paket[1].data })
    expect(d.functionName).toBe('approve')
    expect(d.args).toEqual([j.mag7Spoke, USDC(1000)])
  })
  it('3: Spoke.supply(7, jumlah, pengguna)', () => {
    const d = decodeFunctionData({ abi: spokeAbi, data: paket[2].data })
    expect(d.functionName).toBe('supply')
    expect(d.args).toEqual([7n, USDC(1000), pengguna])
  })
  it('menolak jumlah 0 dan jumlah "tak terbatas"', () => {
    expect(() => susunPaketSetor(j, 0n, pengguna)).toThrow()
    expect(() => susunPaketSetor(j, maxUint256, pengguna)).toThrow()
  })
  it('menolak kalau PintuCuaca belum dipasang (jaringan tanpa pintu)', () => {
    // Sejak sesi 7D mainnet sudah punya pintu; penjagaannya tetap diuji dengan salinan yang pintunya kosong.
    expect(() => susunPaketSetor({ ...DAFTAR_JARINGAN['base-mainnet'], pintu: null }, USDC(1), pengguna)).toThrow(/belum dipasang/)
  })
})

describe('menjelaskan kegagalan', () => {
  it('galat pintu SiagaBelumPahamRisiko dari data revert mentah', () => {
    const data = encodeErrorResult({ abi: pintuAbi, errorName: 'SiagaBelumPahamRisiko', args: [FORK_WALLET_UJI, 0n, 0n] })
    expect(kenaliGalat({ data }).kode).toBe('siaga-belum-paham')
  })
  it('likuiditas Aave terpakai (Hub InsufficientLiquidity)', () => {
    const data = encodeErrorResult({ abi: hubAbi, errorName: 'InsufficientLiquidity', args: [5n] })
    expect(kenaliGalat({ data }).kode).toBe('likuiditas')
  })
  it('batas setoran Aave (AddCapExceeded) dan pasar dijeda (ReservePaused)', () => {
    expect(kenaliGalat({ data: encodeErrorResult({ abi: hubAbi, errorName: 'AddCapExceeded', args: [1n] }) }).kode).toBe('batas-setoran')
    expect(kenaliGalat({ data: encodeErrorResult({ abi: spokeAbi, errorName: 'ReservePaused' }) }).kode).toBe('reserve-dijeda')
  })
  it('ditolak pengguna di wallet (kode 4001)', () => expect(kenaliGalat({ code: 4001, message: 'x' }).kode).toBe('ditolak-pengguna'))
  it('pesan ERC-20 saldo kurang', () =>
    expect(kenaliGalat(new Error('reverted with: ERC20: transfer amount exceeds balance')).kode).toBe('saldo-kurang'))
  it('tak dikenal tetap memberi rincian pendek', () => {
    const g = kenaliGalat(new Error('something odd\nmore lines'))
    expect(g).toEqual({ kode: 'tidak-diketahui', rincian: 'something odd' })
  })
})
