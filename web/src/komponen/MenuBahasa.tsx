import { useEffect, useRef, useState } from 'react'
import { DAFTAR_BAHASA, useBahasa } from '../lib/bahasa'
import { IkonBolaDunia, IkonCentang } from './Ikon'

/**
 * MENU BAHASA: ikon bola dunia (tanpa kotak) → daftar bahasa, tiap bahasa ditulis dalam bahasanya sendiri, dengan
 * tanda centang pada bahasa yang aktif. Daftarnya otomatis dari berkas terjemahan yang lengkap (lib/bahasa.tsx).
 * Keyboard: Enter/Spasi membuka; panah atas/bawah, Home, End berpindah; Enter memilih; Esc menutup dan
 * mengembalikan fokus ke tombol; Tab menutup. Klik di luar menu juga menutup.
 */
export function MenuBahasa() {
  const { t, kode, ganti } = useBahasa()
  const [buka, setBuka] = useState(false)
  const wadah = useRef<HTMLDivElement>(null)
  const tombol = useRef<HTMLButtonElement>(null)
  const butir = useRef<(HTMLButtonElement | null)[]>([])
  const aktif = DAFTAR_BAHASA.find((b) => b.kode === kode)

  // Saat dibuka: fokus ke bahasa yang aktif. Klik di luar: tutup.
  useEffect(() => {
    if (!buka) return
    butir.current[Math.max(0, DAFTAR_BAHASA.findIndex((b) => b.kode === kode))]?.focus()
    const diLuar = (e: Event) => {
      if (wadah.current && !wadah.current.contains(e.target as Node)) setBuka(false)
    }
    document.addEventListener('pointerdown', diLuar)
    document.addEventListener('mousedown', diLuar)
    return () => {
      document.removeEventListener('pointerdown', diLuar)
      document.removeEventListener('mousedown', diLuar)
    }
  }, [buka, kode])

  const tutup = (kembaliFokus: boolean) => {
    setBuka(false)
    if (kembaliFokus) tombol.current?.focus()
  }
  const tombolPapan = (e: React.KeyboardEvent) => {
    const n = DAFTAR_BAHASA.length
    const kini = butir.current.findIndex((b) => b === document.activeElement)
    const ke = (i: number) => {
      e.preventDefault()
      butir.current[(i + n) % n]?.focus()
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      tutup(true)
    } else if (e.key === 'ArrowDown') ke(kini + 1)
    else if (e.key === 'ArrowUp') ke(kini - 1)
    else if (e.key === 'Home') ke(0)
    else if (e.key === 'End') ke(n - 1)
    else if (e.key === 'Tab') setBuka(false)
  }

  const label = `${t.bahasa}: ${aktif?.nama ?? kode}`
  return (
    <div className="menu-bahasa" ref={wadah} onKeyDown={buka ? tombolPapan : undefined}>
      <button
        ref={tombol}
        type="button"
        className="tombol-polos"
        aria-haspopup="menu"
        aria-expanded={buka}
        aria-label={label}
        title={label}
        onClick={() => setBuka((b) => !b)}
        data-testid="tombol-bahasa"
      >
        <IkonBolaDunia />
      </button>
      {buka && (
        <ul className="daftar-bahasa" role="menu" aria-label={t.bahasa} data-testid="daftar-bahasa">
          {DAFTAR_BAHASA.map((b, i) => (
            <li key={b.kode} role="none">
              <button
                ref={(el) => {
                  butir.current[i] = el
                }}
                type="button"
                role="menuitemradio"
                aria-checked={b.kode === kode}
                lang={b.kode}
                onClick={() => {
                  ganti(b.kode)
                  tutup(true)
                }}
                data-testid={`bahasa-${b.kode}`}
              >
                <span className="centang-bahasa" aria-hidden="true">
                  {b.kode === kode && <IkonCentang />}
                </span>
                {b.nama}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
