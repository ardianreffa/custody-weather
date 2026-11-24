import { useBahasa } from '../lib/bahasa'
import { RUTE_DOKUMEN } from '../lib/rute'
import { JARINGAN } from '../konfigurasi'
import { CaraKerja } from './CaraKerja'

/** Dokumen lengkap untuk juri (terjemahan bahasa Inggris yang setia), ditampilkan sebagai halaman di dalam situs
 *  (src/dokumen/*.md, lihat HalamanDokumen.tsx), bukan file .md mentah. */
export const DOKUMEN = RUTE_DOKUMEN

export function Tentang() {
  const { t } = useBahasa()
  const alamat = [
    ['IndeksCuaca', JARINGAN.indeks],
    ['PintuCuaca', JARINGAN.pintu],
    ['USDC', JARINGAN.usdc],
    ['Aave V4 Mag-7 Spoke', JARINGAN.mag7Spoke],
  ] as const
  return (
    <section id="tentang" className="kelompok" aria-labelledby="judul-kelompok-tentang" data-testid="kelompok-tentang">
      <h2 id="judul-kelompok-tentang" className="judul-kelompok">
        {t.navigasi.tentang}
      </h2>
      <CaraKerja />
      <h3 id="judul-tentang">{t.tentang.judul}</h3>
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
          <a href={DOKUMEN.kelemahan}>
            {t.tentang.dokumenKelemahan}
          </a>
        </li>
        <li>
          <a href={DOKUMEN.audit}>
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
      {/* Versi kontrak: dulu di kepala halaman, sekarang di sini dan di kaki halaman. */}
      <p className="catatan mono" data-testid="versi-kontrak">
        {t.versi}
      </p>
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
