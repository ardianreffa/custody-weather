import { useEffect, useMemo } from 'react'
import { marked } from 'marked'
import { useBahasa } from '../lib/bahasa'
import type { NamaDokumen } from '../lib/rute'
// Isi dokumen dimasukkan ke dalam kode situs saat dibangun (`?raw` dari Vite), sebagai teks UTF-8.
// Dulu file .md disajikan mentah, dan peramban menebak penyandiannya keliru (tanda pisah tampil "â€”").
import kelemahanMd from '../dokumen/known-weaknesses.md?raw'
import auditMd from '../dokumen/audit-summary.md?raw'

export const ISI_DOKUMEN: Record<NamaDokumen, string> = {
  kelemahan: kelemahanMd,
  audit: auditMd,
}

/** Markdown -> HTML. Isinya hanya dokumen milik repo ini sendiri (bukan masukan pengguna). */
export function htmlDokumen(nama: NamaDokumen): string {
  return marked.parse(ISI_DOKUMEN[nama], { async: false, gfm: true }) as string
}

/** Halaman dokumen di dalam situs: memakai huruf, warna, dan mode gelap/terang yang sama. */
export function HalamanDokumen({ nama }: { nama: NamaDokumen }) {
  const { t } = useBahasa()
  const html = useMemo(() => htmlDokumen(nama), [nama])
  useEffect(() => {
    window.scrollTo?.(0, 0)
  }, [nama])
  return (
    <article className="dokumen" data-testid={`dokumen-${nama}`} lang="en">
      <p>
        <a href="#tentang" className="kembali">
          ← {t.dokumen.kembali}
        </a>
      </p>
      {t.dokumen.catatanBahasa && <p className="catatan">{t.dokumen.catatanBahasa}</p>}
      <div className="isi-dokumen" dangerouslySetInnerHTML={{ __html: html }} />
      <p>
        <a href="#tentang" className="kembali">
          ← {t.dokumen.kembali}
        </a>
      </p>
    </article>
  )
}
