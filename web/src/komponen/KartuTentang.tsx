import type { ReactNode } from 'react'

/**
 * KARTU CATATAN di halaman About: gaya yang sama dengan kartu "Market weather" di halaman pembuka.
 * Kepala = blok tinta berisi sub-judul (tetap elemen judul <h3> untuk pembaca layar; `id` menjaga tautan pagar
 * seperti #cara-kerja dan #kelemahan). Badan = lembar putih.
 */
export function KartuTentang({
  nama,
  judul,
  idJudul,
  children,
  kelas = '',
  testid,
}: {
  /** Nama pendek kartu, untuk data-testid (kartu-tentang-<nama>). */
  nama: string
  judul: string
  /** id elemen judul (sasaran tautan pagar). */
  idJudul: string
  children: ReactNode
  kelas?: string
  /** data-testid pengganti (dipakai "How it works", yang sudah punya data-testid sendiri). */
  testid?: string
}) {
  return (
    <article className={`kartu-tentang ${kelas}`} aria-labelledby={idJudul} data-testid={testid ?? `kartu-tentang-${nama}`} data-kartu={nama}>
      <div className="kepala-catatan">
        <h3 id={idJudul}>{judul}</h3>
      </div>
      <div className="badan-kartu">{children}</div>
    </article>
  )
}
