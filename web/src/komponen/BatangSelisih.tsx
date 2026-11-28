import { useBahasa } from '../lib/bahasa'
import { formatPersen, type Rincian } from '../lib/indeks'
import { BATAS_MURAH_BPS, posisiBps, susunBatang, transisi } from '../lib/visual'

/**
 * BATANG SELISIH, sebagai SATU SEL di dalam baris tabel saham (kolom "Difference"): angka selisih, lalu batang
 * yang memperlihatkan seberapa jauh harga pool dari harga resmi, dengan garis −3% (ambang kontrak).
 * - Warna "murah" (merah bata + pola titik) mengikuti tanda `murah` DARI KONTRAK, bukan hitungan peramban.
 * - Saham "tidak dihitung" dan "data pool lemah" TIDAK diberi batang: jalurnya diarsir, dengan keterangan tertulis.
 * - Angka selisih selalu tertulis. Batangnya sendiri disembunyikan dari pembaca layar, karena angkanya sudah ada.
 */
export function SelBatang({ s, kurangi, belumUpdate = false }: { s: Rincian; kurangi: boolean; belumUpdate?: boolean }) {
  const { t } = useBahasa()
  const b = susunBatang(s)
  const garis = posisiBps(BATAS_MURAH_BPS)
  // Sesi 8A: sebelum update pertama (waktuUpdateTerakhir = 0) kontrak belum pernah mengukur apa pun, jadi alasannya
  // "belum ada update", bukan "harga resmi terlalu lama". Alasan lama tetap untuk keadaan yang memang begitu.
  const keterangan =
    b.jenis === 'tidak-dihitung'
      ? belumUpdate
        ? t.batang.belumUpdate
        : t.batang.tidakDihitung
      : b.jenis === 'pool-lemah'
        ? t.batang.poolLemah
        : b.jenis === 'tanpa-harga'
          ? t.batang.tanpaHarga
          : null
  return (
    <td className={`sel-batang jenis-${b.jenis}`} data-testid={`batang-${b.simbol}`} data-jenis={b.jenis} data-murah={b.murah}>
      <span className="batang-baris">
        <span className={`mono batang-angka ${b.murah ? 'merah' : ''}`}>{b.jenis === 'biasa' ? formatPersen(b.bps) : '—'}</span>
        <span className="batang-jalur" aria-hidden="true">
          <span className="batang-garis-murah" style={{ left: `${garis}%` }} />
          <span className="batang-nol" />
          {b.jenis === 'biasa' && (
            <span
              className={`batang-isi ${b.murah ? 'murah' : ''} ${b.terpotong ? 'terpotong' : ''}`}
              data-testid={`isi-${b.simbol}`}
              style={{
                left: `${b.dari}%`,
                width: `${b.sampai - b.dari}%`,
                transition: transisi(kurangi, 'left 600ms ease, width 600ms ease'),
              }}
            />
          )}
        </span>
      </span>
      {b.jenis === 'biasa' && b.terpotong && <span className="catatan batang-keterangan">({t.batang.terpotong})</span>}
      {keterangan && <span className="catatan batang-keterangan">{keterangan}</span>}
    </td>
  )
}

/** Kepala kolom batang: skala kecil dengan tulisan "−3%" dan "0" tepat di atas garisnya. */
export function SkalaBatang() {
  const { t } = useBahasa()
  const garis = posisiBps(BATAS_MURAH_BPS)
  return (
    <span className="batang-baris" aria-hidden="true">
      <span className="batang-angka" />
      <span className="skala-jalur">
        <span className="skala-label merah" style={{ left: `${garis}%` }}>
          {t.batang.garis}
        </span>
        <span className="skala-label" style={{ left: '50%' }}>
          0
        </span>
      </span>
    </span>
  )
}
