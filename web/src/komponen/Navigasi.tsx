import { useEffect, useState } from 'react'
import { useBahasa } from '../lib/bahasa'
import { JARINGAN } from '../konfigurasi'

export const KELOMPOK = ['cuaca', 'posisi', 'tentang'] as const
export type Kelompok = (typeof KELOMPOK)[number]

/**
 * Navigasi sederhana yang tetap terlihat saat menggulir (CSS position: sticky). Hanya tautan pagar biasa
 * (#cuaca, #posisi, #tentang): situs tetap statis, dan alamat dokumen (#/docs/...) tetap bekerja.
 * Di fork lokal, tanda SIMULATION ikut menempel di navigasi supaya tidak pernah hilang dari layar.
 */
export function Navigasi() {
  const { t } = useBahasa()
  const aktif = useKelompokAktif()
  return (
    <nav className="navigasi" aria-label={t.navigasi.label} data-testid="navigasi">
      <ul>
        {KELOMPOK.map((k) => (
          <li key={k}>
            <a href={`#${k}`} aria-current={aktif === k ? 'location' : undefined} data-testid={`nav-${k}`}>
              {t.navigasi[k]}
            </a>
          </li>
        ))}
      </ul>
      {JARINGAN.simulasi && (
        <span className="nav-simulasi" data-testid="nav-simulasi">
          {t.simulasi.label}
        </span>
      )}
    </nav>
  )
}

/** Kelompok mana yang sedang terlihat (untuk menebalkan tautannya). Tanpa IntersectionObserver: tidak ada sorotan. */
function useKelompokAktif(): Kelompok | null {
  const [aktif, setAktif] = useState<Kelompok | null>(null)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const pengamat = new IntersectionObserver(
      (isi) => {
        const terlihat = isi.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (terlihat[0]) setAktif(terlihat[0].target.id as Kelompok)
      },
      { rootMargin: '-80px 0px -55% 0px' },
    )
    const pasang = () => {
      for (const k of KELOMPOK) {
        const el = document.getElementById(k)
        if (el) pengamat.observe(el)
      }
    }
    pasang()
    // Bagian bisa muncul belakangan (setelah data terbaca): pasang ulang sebentar kemudian.
    const id = setTimeout(pasang, 1500)
    return () => {
      clearTimeout(id)
      pengamat.disconnect()
    }
  }, [])
  return aktif
}
