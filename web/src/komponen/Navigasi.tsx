import { useEffect, useState } from 'react'
import { useBahasa } from '../lib/bahasa'

export const KELOMPOK = ['cuaca', 'posisi', 'tentang'] as const
export type Kelompok = (typeof KELOMPOK)[number]

/**
 * Menu di tengah kepala halaman (kepala itu yang menempel saat menggulir; lihat Kepala.tsx). Hanya tautan pagar
 * biasa (#cuaca, #posisi, #tentang): situs tetap statis, dan alamat dokumen (#/docs/...) tetap bekerja.
 * Tanda simulasi tidak lagi di sini: di fork lokal, spanduk tinta di atas kepala ikut menempel.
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
    </nav>
  )
}

/** Jalur pengamatan di layar: dari 130 px di bawah tepi atas (di bawah kepala halaman yang menempel) sampai 45%
 *  tinggi layar. Bagian yang menyentuh jalur ini dianggap "sedang dibaca". */
export const JALUR_ATAS = 130
export const JALUR_BAWAH = 0.45

/**
 * Bagian mana yang sedang terlihat, dihitung dari POSISI SEMUA BAGIAN SAAT INI: bagian paling atas (urutan halaman)
 * yang menyentuh jalur pengamatan. Tidak ada yang menyentuh: null (tidak ada sorotan).
 *
 * Fungsi murni, supaya bisa diuji tanpa tata letak. Sesi 5J: dulu menu hanya membaca laporan "bagian yang BARU
 * masuk jalur" dan tidak pernah menghitung ulang. Saat halaman baru dibuka dan masih pendek, bagian About bisa
 * masuk jalur sendirian (terukur di layar setinggi 1080 px), menu berpindah ke About, lalu saat halaman memanjang
 * tidak ada laporan baru untuk Weather sehingga menu tersangkut. Sekarang setiap kali ada perubahan, SEMUA bagian
 * dibaca ulang.
 */
export function kelompokDariPosisi(kotak: readonly { id: Kelompok; atas: number; bawah: number }[], tinggiLayar: number): Kelompok | null {
  const atasJalur = JALUR_ATAS
  const bawahJalur = tinggiLayar * JALUR_BAWAH
  for (const k of KELOMPOK) {
    const b = kotak.find((x) => x.id === k)
    if (b && b.bawah > b.atas && b.atas < bawahJalur && b.bawah > atasJalur) return k
  }
  return null
}

/** Kelompok mana yang sedang terlihat (untuk menandai tautannya). Dihitung ulang setiap kali halaman digulir,
 *  ukuran layar berubah, atau isi halaman memanjang/memendek (misalnya sesudah data selesai dimuat). */
function useKelompokAktif(): Kelompok | null {
  const [aktif, setAktif] = useState<Kelompok | null>(null)
  useEffect(() => {
    let bingkai = 0
    const hitung = () => {
      bingkai = 0
      const kotak = KELOMPOK.flatMap((id) => {
        const el = document.getElementById(id)
        if (!el) return []
        const r = el.getBoundingClientRect()
        return [{ id, atas: r.top, bawah: r.bottom }]
      })
      setAktif(kelompokDariPosisi(kotak, window.innerHeight))
    }
    // paling banyak satu hitungan per bingkai layar
    const jadwalkan = () => {
      if (bingkai) return
      bingkai = typeof requestAnimationFrame === 'undefined' ? (setTimeout(hitung, 16) as unknown as number) : requestAnimationFrame(hitung)
    }
    hitung()
    window.addEventListener('scroll', jadwalkan, { passive: true })
    window.addEventListener('resize', jadwalkan)
    window.addEventListener('hashchange', jadwalkan)
    // isi halaman memanjang atau memendek (data selesai dimuat, wallet tersambung, pindah dari halaman dokumen)
    const ukuran = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(jadwalkan)
    ukuran?.observe(document.body)
    return () => {
      window.removeEventListener('scroll', jadwalkan)
      window.removeEventListener('resize', jadwalkan)
      window.removeEventListener('hashchange', jadwalkan)
      ukuran?.disconnect()
      if (bingkai) (typeof cancelAnimationFrame === 'undefined' ? clearTimeout : cancelAnimationFrame)(bingkai)
    }
  }, [])
  return aktif
}
