import { useBahasa } from '../lib/bahasa'
import { RUTE_DOKUMEN } from '../lib/rute'
import { JARINGAN } from '../konfigurasi'
import { CaraKerja } from './CaraKerja'
import { Bukti } from './Bukti'

/** Dokumen lengkap untuk juri (terjemahan bahasa Inggris yang setia), ditampilkan sebagai halaman di dalam situs
 *  (src/dokumen/*.md, lihat HalamanDokumen.tsx), bukan file .md mentah. */
export const DOKUMEN = RUTE_DOKUMEN

/**
 * BAGIAN "ABOUT", di atas kertas biasa (susunan sesi poles 4, dikembalikan di sesi poles 5F): judul di kolom kiri,
 * isi di kolom kanan pada lebar baca. Sub-judul adalah <h3> biasa; tidak ada kartu dan tidak ada latar jingga.
 * Urutan: cara kerja, tentang, kelemahan, dokumen lengkap, alamat kontrak, versi kontrak.
 */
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
      <h3 id="judul-dokumen">{t.tentang.dokumenJudul}</h3>
      <ul data-testid="dokumen-lengkap">
        <li>
          <a href={DOKUMEN.kelemahan}>{t.tentang.dokumenKelemahan}</a>
        </li>
        <li>
          <a href={DOKUMEN.audit}>{t.tentang.dokumenAudit}</a>
        </li>
      </ul>
      {/* "(local fork)" ditulis SEKALI di judul (khusus fork), bukan diulang di tiap baris. Di mainnet tidak ada. */}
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
          </li>
        ))}
      </ul>
      {/* Bukti di Base mainnet (sesi 8E): tepat sesudah daftar alamat, karena alamat yang sama dibuktikan di sini.
          Satu elemen pembungkus, supaya susunan kolom About (judul menempel, span 12 baris) tidak berubah. */}
      <Bukti />
      {/* Versi kontrak: di akhir About, dan juga di bawah garis kaki halaman. */}
      <p className="catatan mono versi-kontrak" data-testid="versi-kontrak">
        {t.versi}
      </p>
    </section>
  )
}

/**
 * PENUTUP + KAKI HALAMAN, di setiap halaman (halaman utama dan halaman dokumen).
 * - PENUTUP (tepat DI ATAS garis tinta kaki halaman): kalimat "Not financial advice…" sebesar judul "About", rata
 *   kiri, di atas kertas milimeter yang sama dengan Score history (selebar layar, berhenti di garis kaki).
 *   Tidak memuat daftar alamat (daftar itu ada di bagian About).
 * - DI BAWAH GARIS (garisnya selebar layar penuh): keterangan tidak berafiliasi, tautan kelemahan dan ringkasan
 *   audit, dan versi kontrak.
 * Karena kalimat itu ada di komponen yang dirender di semua halaman, ia muncul TEPAT SEKALI di setiap halaman.
 */
export function Kaki() {
  const { t } = useBahasa()
  return (
    <footer className="kaki" data-testid="kaki">
      {/* .isi-kaki memberi lebar dan tepi isi halaman; .penutup di dalamnya mulai tepat di tepi kiri isi halaman,
          sehingga kertas milimeternya sejajar dengan kertas milimeter Score history (lihat gaya.css). */}
      <div className="isi-kaki">
        <div className="penutup" data-testid="penutup">
          {/* Latar kertas milimeter selebar layar, dari tepi atas penutup sampai garis kaki: hiasan saja. */}
          <div className="kertas-milimeter" aria-hidden="true" data-testid="kertas-penutup" />
          <p className="kalimat-penutup" data-testid="bukan-nasihat">
            {t.kaki.bukanNasihat}
          </p>
        </div>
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
