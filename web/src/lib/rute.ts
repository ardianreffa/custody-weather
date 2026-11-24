import { useEffect, useState } from 'react'

/**
 * Rute sederhana lewat tanda pagar di alamat (#/docs/...), supaya situs tetap statis (tanpa server) dan
 * tetap jalan kalau dipasang di sub-folder. Analogi: nomor halaman di buku yang sama, bukan buku lain.
 */
export const RUTE_DOKUMEN = {
  kelemahan: '#/docs/known-weaknesses',
  audit: '#/docs/audit-summary',
} as const

export type NamaDokumen = keyof typeof RUTE_DOKUMEN

/** Dokumen mana yang diminta alamat ini, atau null untuk halaman utama. */
export function dokumenDariHash(hash: string): NamaDokumen | null {
  for (const [nama, rute] of Object.entries(RUTE_DOKUMEN)) if (hash === rute) return nama as NamaDokumen
  return null
}

export function useHash(): string {
  const [hash, setHash] = useState(() => (typeof window === 'undefined' ? '' : window.location.hash))
  useEffect(() => {
    const ubah = () => setHash(window.location.hash)
    window.addEventListener('hashchange', ubah)
    return () => window.removeEventListener('hashchange', ubah)
  }, [])
  return hash
}
