import { useBahasa } from '../lib/bahasa'
import { JARINGAN } from '../konfigurasi'

/** Dokumen lengkap untuk juri (terjemahan bahasa Inggris yang setia), disajikan dari web/public/docs/. */
export const DOKUMEN = {
  kelemahan: './docs/known-weaknesses.md',
  audit: './docs/audit-summary.md',
} as const

export function Tentang() {
  const { t } = useBahasa()
  const alamat = [
    ['IndeksCuaca', JARINGAN.indeks],
    ['PintuCuaca', JARINGAN.pintu],
    ['USDC', JARINGAN.usdc],
    ['Aave V4 Mag-7 Spoke', JARINGAN.mag7Spoke],
  ] as const
  return (
    <section id="tentang" aria-labelledby="judul-tentang">
      <h2 id="judul-tentang" className="label-bagian">
        {t.tentang.judul}
      </h2>
      <p className="teks-baca">{t.tentang.caraKerja}</p>
      <h3 id="kelemahan">{t.tentang.kelemahanJudul}</h3>
      <ul className="teks-baca" data-testid="daftar-kelemahan">
        {t.tentang.kelemahan.map((k) => (
          <li key={k}>{k}</li>
        ))}
      </ul>
      <h3>{t.tentang.dokumenJudul}</h3>
      <ul data-testid="dokumen-lengkap">
        <li>
          <a href={DOKUMEN.kelemahan} target="_blank" rel="noreferrer">
            {t.tentang.dokumenKelemahan}
          </a>
        </li>
        <li>
          <a href={DOKUMEN.audit} target="_blank" rel="noreferrer">
            {t.tentang.dokumenAudit}
          </a>
        </li>
      </ul>
      <h3>{t.tentang.alamat}</h3>
      <ul className="daftar-alamat" data-testid="daftar-alamat">
        {alamat.map(([n, a]) => (
          <li key={n}>
            <span>{n}</span>{' '}
            {a === null ? (
              '—'
            ) : JARINGAN.penjelajah ? (
              <a className="mono" href={`${JARINGAN.penjelajah}/address/${a}`} target="_blank" rel="noreferrer">
                {a}
              </a>
            ) : (
              <span className="mono">{a}</span>
            )}
            {JARINGAN.simulasi && a !== null && <span className="catatan"> {t.tentang.alamatFork}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Kaki halaman: selalu terlihat di semua layar. */
export function Kaki() {
  const { t } = useBahasa()
  return (
    <footer className="kaki" data-testid="kaki">
      <p>
        <strong>{t.kaki.bukanNasihat}</strong>
      </p>
      <p>{t.kaki.independen}</p>
      <p>
        <a href="#kelemahan">{t.kaki.kelemahan}</a> · <a href={DOKUMEN.audit}>{t.kaki.audit}</a> ·{' '}
        <span className="mono">{t.versi}</span>
      </p>
    </footer>
  )
}
