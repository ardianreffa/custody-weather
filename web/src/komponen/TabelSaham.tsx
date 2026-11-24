import { useBahasa } from '../lib/bahasa'
import {
  BATAS_UMUR_FEED,
  formatHarga,
  formatPersen,
  formatUmur,
  formatUsdc,
  selisihBps,
  type Rincian,
} from '../lib/indeks'

/** Tabel per saham. Nama saham di kolom paling kiri; angka memakai huruf monospace dengan lebar digit sama. */
export function TabelSaham({ rincian, waktuBlok }: { rincian: Rincian[]; waktuBlok: number }) {
  const { t } = useBahasa()
  return (
    <section aria-labelledby="judul-tabel">
      <h2 id="judul-tabel" className="judul-bagian">
        {t.tabel.judul}
      </h2>
      <div className="gulir-tabel">
        <table className="tabel-saham" data-testid="tabel-saham">
          <thead>
            <tr>
              <th scope="col">{t.tabel.saham}</th>
              <th scope="col">{t.tabel.hargaResmi}</th>
              <th scope="col">{t.tabel.hargaPasar}</th>
              <th scope="col">{t.tabel.selisih}</th>
              <th scope="col">{t.tabel.umur}</th>
              <th scope="col">{t.tabel.kedalaman}</th>
              <th scope="col">{t.tabel.tanda}</th>
            </tr>
          </thead>
          <tbody>
            {rincian.map((s) => {
              const bps = s.poolLemah ? null : selisihBps(s.hargaResmi, s.hargaPasar)
              const umur = s.waktuResmi ? waktuBlok - s.waktuResmi : -1
              return (
                <tr key={s.token} data-testid={`baris-${s.simbol}`} className={s.bermasalah ? 'baris-bermasalah' : ''}>
                  <th scope="row" className="nama-saham">
                    {s.simbol}
                  </th>
                  <td className="mono">{formatHarga(s.hargaResmi)}</td>
                  <td className="mono">{s.poolLemah ? '—' : formatHarga(s.hargaPasar)}</td>
                  <td className={`mono ${bps !== null && bps <= -300 ? 'merah' : ''}`}>{formatPersen(bps)}</td>
                  <td>
                    <span className="mono">{formatUmur(umur)}</span>
                    {umur > BATAS_UMUR_FEED && (
                      <span className="lencana abu jarak-kiri" data-testid={`basi-${s.simbol}`}>
                        {t.tabel.basi}
                      </span>
                    )}
                  </td>
                  <td className="mono">{s.kedalaman > 0n ? formatUsdc(s.kedalaman) : '—'}</td>
                  <td className="tanda">
                    {/* "Dihitung" adalah keadaan biasa: cukup tulisan. Hanya hal yang menyimpang diberi tanda persegi. */}
                    <span className={s.dihitung ? 'tanda-biasa' : 'lencana abu'}>
                      {s.dihitung ? t.tabel.dihitung : t.tabel.tidakDihitung}
                    </span>
                    {s.murah && <span className="lencana merah">{t.tabel.murah}</span>}
                    {s.dijeda && (
                      <span className="lencana merah" data-testid={`jeda-${s.simbol}`}>
                        {t.tabel.dijeda}
                      </span>
                    )}
                    {s.poolLemah && (
                      <span className="lencana kuning" data-testid={`lemah-${s.simbol}`}>
                        {t.tabel.lemah}
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="catatan">{t.tabel.catatanSelisih}</p>
    </section>
  )
}
