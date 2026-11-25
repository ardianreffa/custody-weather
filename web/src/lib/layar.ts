import { useSyncExternalStore } from 'react'

/**
 * SUSUNAN RINGKAS KEPALA HALAMAN (sesi 5J).
 * Pada lebar ini ke bawah, kepala halaman dengan wallet tersambung tidak muat (diukur: alamat, tombol Disconnect,
 * dan baris status paket atomik membuat bagian yang menempel membengkak sampai 215 px dan ikon menimpa logo).
 * Maka di lebar ini kepala halaman hanya memuat SATU tombol wallet pendek, dan alamat lengkap, tombol putuskan,
 * serta status paket atomik pindah ke bagian "Your position".
 *
 * Angka ini HARUS sama dengan `@media (max-width: 920px)` di gaya.css (diuji di test/kepala.test.tsx).
 */
export const LEBAR_KEPALA_RINGKAS = 920
export const KUERI_KEPALA_RINGKAS = `(max-width: ${LEBAR_KEPALA_RINGKAS}px)`

function langganan(panggil: () => void) {
  const m = typeof window === 'undefined' ? undefined : window.matchMedia?.(KUERI_KEPALA_RINGKAS)
  m?.addEventListener?.('change', panggil)
  return () => m?.removeEventListener?.('change', panggil)
}

const sekarang = () => (typeof window === 'undefined' ? false : !!window.matchMedia?.(KUERI_KEPALA_RINGKAS)?.matches)

/**
 * Benar kalau layar cukup sempit sehingga kepala halaman memakai susunan ringkas. Hanya SATU susunan yang dirender
 * (bukan dua yang salah satunya disembunyikan), jadi tidak ada elemen ganda untuk pembaca layar maupun data-testid.
 * Tanpa matchMedia (misalnya peramban sangat lama): susunan lengkap.
 */
export function useKepalaRingkas(): boolean {
  return useSyncExternalStore(langganan, sekarang, () => false)
}
