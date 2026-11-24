import { describe, expect, it } from 'vitest'
import { nilaiAtomik } from '../src/lib/atomik'

// EIP-5792: hanya "supported" dan "ready" yang diterima; selebihnya ditolak.
describe('nilaiAtomik', () => {
  it('supported -> ya', () => expect(nilaiAtomik({ 8453: { atomic: { status: 'supported' } } }, 8453)).toBe('ya'))
  it('ready -> ya', () => expect(nilaiAtomik({ 8453: { atomic: { status: 'ready' } } }, 8453)).toBe('ya'))
  it('kunci heksadesimal juga terbaca', () =>
    expect(nilaiAtomik({ '0x2105': { atomic: { status: 'supported' } } }, 8453)).toBe('ya'))
  it('unsupported -> tidak', () => expect(nilaiAtomik({ 8453: { atomic: { status: 'unsupported' } } }, 8453)).toBe('tidak'))
  it('tidak melapor atomic -> tidak', () => expect(nilaiAtomik({ 8453: { paymasterService: { supported: true } } }, 8453)).toBe('tidak'))
  it('melapor untuk jaringan lain saja -> tidak', () =>
    expect(nilaiAtomik({ 1: { atomic: { status: 'supported' } } }, 8453)).toBe('tidak'))
  it('jawaban kosong atau aneh -> tidak', () => {
    expect(nilaiAtomik(undefined, 8453)).toBe('tidak')
    expect(nilaiAtomik('supported', 8453)).toBe('tidak')
    expect(nilaiAtomik({ 8453: { atomic: { status: true } } }, 8453)).toBe('tidak')
  })
})
