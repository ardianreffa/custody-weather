import { useBahasa } from '../lib/bahasa'
import { RUTE_DOKUMEN } from '../lib/rute'
import { JARINGAN } from '../konfigurasi'
import { garisTenang, jalurTitik } from '../lib/peta'
import { CaraKerja } from './CaraKerja'
import { KartuTentang } from './KartuTentang'

/** Garis angin tenang untuk blok jingga: dihitung sekali, tidak bergantung pada data apa pun (hiasan). */
const BIDANG_JINGGA = { lebar: 2600, tinggi: 2400 } as const
const GARIS_JINGGA = garisTenang(BIDANG_JINGGA.lebar, BIDANG_JINGGA.tinggi, 40, 24).map(jalurTitik)

/** Dokumen lengkap untuk juri (terjemahan bahasa Inggris yang setia), ditampilkan sebagai halaman di dalam situs
 *  (src/dokumen/*.md, lihat HalamanDokumen.tsx), bukan file .md mentah. */
export const DOKUMEN = RUTE_DOKUMEN

export function Tentang() {
  const { t } = useBahasa()
  return (
    <section id="tentang" className="kelompok tentang" aria-labelledby="judul-kelompok-tentang" data-testid="kelompok-tentang">
      {/* BLOK JINGGA selebar layar: satu-satunya permukaan jingga di situs (permukaan merek). Berisi judul dan
          semua kartu kecuali kartu alamat. Garis angin di atasnya tenang dan hanya hiasan (tanpa pusaran). */}
      <div className="pita pita-jingga" data-testid="blok-jingga">
        <svg className="angin-jingga" viewBox={`0 0 ${BIDANG_JINGGA.lebar} ${BIDANG_JINGGA.tinggi}`} preserveAspectRatio="xMidYMin slice" aria-hidden="true" data-testid="angin-jingga">
          {GARIS_JINGGA.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </svg>
        <h2 id="judul-kelompok-tentang" className="judul-kelompok">
          {t.navigasi.tentang}
        </h2>
        <div className="tumpukan-kartu">
          <CaraKerja />
          <KartuTentang nama="tentang" judul={t.tentang.judul} idJudul="judul-tentang">
            <p>{t.tentang.caraKerja}</p>
          </KartuTentang>
          <KartuTentang nama="kelemahan" judul={t.tentang.kelemahanJudul} idJudul="kelemahan">
            <ul data-testid="daftar-kelemahan">
              {t.tentang.kelemahan.map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
          </KartuTentang>
          <KartuTentang nama="dokumen" judul={t.tentang.dokumenJudul} idJudul="judul-dokumen">
            <ul data-testid="dokumen-lengkap">
              <li>
                <a href={DOKUMEN.kelemahan}>{t.tentang.dokumenKelemahan}</a>
              </li>
              <li>
                <a href={DOKUMEN.audit}>{t.tentang.dokumenAudit}</a>
              </li>
            </ul>
          </KartuTentang>
        </div>
      </div>
      {/* Blok jingga berakhir di sini, sedikit di bawah kartu "Full documents". Daftar alamat kontrak dan versi
          kontrak ada di PENUTUP di atas kertas, tepat di atas garis kaki halaman (lihat Kaki di bawah). */}
    </section>
  )
}

/** Kaki halaman: selalu terlihat di semua layar. */
/**
 * PENUTUP + KAKI HALAMAN, di setiap halaman (halaman utama dan halaman dokumen).
 * - PENUTUP (di atas kertas, tepat DI ATAS garis tinta kaki halaman): di kiri kalimat "Not financial advice…"
 *   ditulis besar; di kanan (hanya kalau `alamat`, yaitu di halaman utama sebagai penutup bagian About) daftar
 *   alamat kontrak sebagai teks biasa, tanpa kartu, lalu versi kontrak.
 * - DI BAWAH GARIS: keterangan tidak berafiliasi, tautan kelemahan dan ringkasan audit, dan versi kontrak.
 * Karena kalimat itu ada di komponen yang dirender di semua halaman, ia muncul TEPAT SEKALI di setiap halaman.
 */
export function Kaki({ alamat = false }: { alamat?: boolean }) {
  const { t } = useBahasa()
  const daftar = [
    ['IndeksCuaca', JARINGAN.indeks],
    ['PintuCuaca', JARINGAN.pintu],
    ['USDC', JARINGAN.usdc],
    ['Aave V4 Mag-7 Spoke', JARINGAN.mag7Spoke],
  ] as const
  return (
    <footer className="kaki" data-testid="kaki">
      {/* Satu tepi kiri untuk semuanya: kalimat sebesar judul "About", lalu alamat kontrak dua kolom sama lebar. */}
      <div className={`isi-kaki penutup ${alamat ? 'dengan-alamat' : ''}`} data-testid="penutup">
        <p className="kalimat-penutup" data-testid="bukan-nasihat">
          {t.kaki.bukanNasihat}
        </p>
        {alamat && (
          <div className="alamat-kontrak" data-testid="alamat-kontrak">
            {/* "(local fork)" ditulis SEKALI di judul (khusus fork), bukan diulang di tiap baris. */}
            <h3 id="judul-alamat" data-testid="judul-alamat">
              {t.tentang.alamat}
              {JARINGAN.simulasi && (
                <>
                  {' '}
                  <span data-testid="tanda-fork">{t.tentang.alamatFork}</span>
                </>
              )}
            </h3>
            <ul className="daftar-alamat" aria-labelledby="judul-alamat" data-testid="daftar-alamat">
              {daftar.map(([n, a]) => (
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
                </li>
              ))}
            </ul>
            <p className="catatan mono versi-kontrak" data-testid="versi-kontrak">
              {t.versi}
            </p>
          </div>
        )}
      </div>
      {/* Garis tinta kaki halaman SELEBAR LAYAR PENUH (seperti garis di bawah kepala halaman); isi di bawahnya
          tetap rata dengan isi halaman. */}
      <div className="kaki-bawah" data-testid="garis-kaki">
        <div className="isi-kaki" data-testid="isi-kaki-bawah">
          <p>{t.kaki.independen}</p>
          <p>
            <a href="#kelemahan">{t.kaki.kelemahan}</a> · <a href={DOKUMEN.audit}>{t.kaki.audit}</a> ·{' '}
            <span className="mono">{t.versi}</span>
          </p>
        </div>
      </div>
    </footer>
  )
}
