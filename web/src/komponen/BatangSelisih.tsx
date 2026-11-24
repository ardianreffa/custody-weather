import { useBahasa } from '../lib/bahasa'
import { formatPersen, type Rincian } from '../lib/indeks'
import { BATAS_MURAH_BPS, posisiBps, susunBatang, transisi, useKurangiGerak, type Batang } from '../lib/visual'

/**
 * BATANG SELISIH PER SAHAM: seberapa jauh harga pool dari harga resmi, dengan garis −3% (ambang kontrak).
 * - Warna "murah" (merah + pola titik) mengikuti tanda `murah` DARI KONTRAK, bukan hitungan peramban.
 * - Saham "tidak dihitung" dan "data pool lemah" TIDAK diberi batang: jalurnya diarsir, dengan keterangan.
 * - Angka selisih selalu tertulis di samping batang. Batangnya sendiri disembunyikan dari pembaca layar,
 *   karena angkanya sudah ada sebagai teks.
 */
export function BatangSelisih({ rincian }: { rincian: Rincian[] }) {
  const { t } = useBahasa()
  const kurangi = useKurangiGerak()
  const garis = posisiBps(BATAS_MURAH_BPS)
  return (
    <section aria-labelledby="judul-batang" data-testid="batang-selisih" data-gerak={kurangi ? 'mati' : 'aktif'}>
      <h2 id="judul-batang" className="label-bagian">
        {t.batang.judul}
      </h2>
      <p className="catatan teks-baca">{t.batang.intro}</p>
      <ul className="legenda" aria-label={t.batang.judul}>
        <li>
          <span className="contoh contoh-murah" aria-hidden="true" /> {t.batang.murahKontrak}
        </li>
        <li>
          <span className="contoh contoh-biasa" aria-hidden="true" /> {t.batang.tidakMurah}
        </li>
        <li>
          <span className="contoh contoh-arsir" aria-hidden="true" /> {t.batang.tanpaBatang}
        </li>
      </ul>
      <ul className="daftar-batang">
        <li className="baris-batang baris-skala" aria-hidden="true">
          <span />
          <span className="skala-jalur">
            <span className="skala-label merah" style={{ left: `${garis}%` }}>
              {t.batang.garis}
            </span>
            <span className="skala-label" style={{ left: '50%' }}>
              0
            </span>
          </span>
          <span />
        </li>
        {rincian.map((s) => (
          <BarisBatang key={s.token} b={susunBatang(s)} garis={garis} kurangi={kurangi} />
        ))}
      </ul>
      <p className="catatan">{t.batang.skala}</p>
    </section>
  )
}

function BarisBatang({ b, garis, kurangi }: { b: Batang; garis: number; kurangi: boolean }) {
  const { t } = useBahasa()
  const keterangan =
    b.jenis === 'tidak-dihitung' ? t.batang.tidakDihitung : b.jenis === 'pool-lemah' ? t.batang.poolLemah : b.jenis === 'tanpa-harga' ? t.batang.tanpaHarga : null
  return (
    <li className={`baris-batang jenis-${b.jenis}`} data-testid={`batang-${b.simbol}`} data-jenis={b.jenis} data-murah={b.murah}>
      <span className="batang-saham">{b.simbol}</span>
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
      <span className="batang-nilai">
        {b.jenis === 'biasa' ? (
          <>
            <span className={`mono ${b.murah ? 'merah' : ''}`}>{formatPersen(b.bps)}</span>
            {b.terpotong && <span className="catatan"> ({t.batang.terpotong})</span>}
            {b.murah && <span className="lencana merah jarak-kiri">{t.tabel.murah}</span>}
          </>
        ) : (
          <span className="catatan">{keterangan}</span>
        )}
        {b.dijeda && <span className="lencana merah jarak-kiri">{t.tabel.dijeda}</span>}
      </span>
    </li>
  )
}
