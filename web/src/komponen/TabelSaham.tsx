import { useState } from 'react'
import { useBahasa } from '../lib/bahasa'
import { BATAS_UMUR_FEED, formatHarga, formatUmur, formatUsdc, type Rincian } from '../lib/indeks'
import { useKurangiGerak } from '../lib/visual'
import { SelBatang, SkalaBatang } from './BatangSelisih'

type Saringan = 'semua' | 'bertanda' | 'lemah' | 'tidakDihitung'
const SARINGAN: Saringan[] = ['semua', 'bertanda', 'lemah', 'tidakDihitung']

const cocok = (s: Rincian, f: Saringan) =>
  f === 'semua' ? true : f === 'bertanda' ? s.bermasalah : f === 'lemah' ? s.poolLemah : !s.dihitung

/**
 * "BUKU" SAHAM: satu tabel di atas lembar putih. Nama saham di kolom paling kiri; angka memakai huruf mono.
 * Batang selisih (dulu bagian tersendiri) sekarang berada di dalam baris, di kolom "Difference".
 * Saringan di kanan atas hanya menyembunyikan baris di layar; tidak mengubah data, dan jumlah tiap saringan tertulis.
 */
export function TabelSaham({ rincian, waktuBlok, belumUpdate = false }: { rincian: Rincian[]; waktuBlok: number; belumUpdate?: boolean }) {
  const { t } = useBahasa()
  const kurangi = useKurangiGerak()
  const [saring, setSaring] = useState<Saringan>('semua')
  const tampil = rincian.filter((s) => cocok(s, saring))
  return (
    <section
      id="saham"
      className="lembar buku"
      aria-labelledby="judul-tabel"
      data-testid="batang-selisih"
      data-gerak={kurangi ? 'mati' : 'aktif'}
    >
      <div className="kepala-lembar">
        <div>
          <h2 id="judul-tabel" className="judul-lembar">
            {t.tabel.judul}
          </h2>
          <p className="catatan teks-baca">{t.batang.intro}</p>
        </div>
        <div className="saringan" role="group" aria-label={t.saring.label} data-testid="saringan">
          {SARINGAN.map((f) => (
            <button key={f} type="button" aria-pressed={saring === f} onClick={() => setSaring(f)} data-testid={`saring-${f}`}>
              {t.saring[f]} <span className="mono">{rincian.filter((s) => cocok(s, f)).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="gulir-tabel">
        <table className="tabel-saham" data-testid="tabel-saham">
          <thead>
            <tr>
              <th scope="col">{t.tabel.saham}</th>
              <th scope="col">{t.tabel.hargaResmi}</th>
              <th scope="col">{t.tabel.hargaPasar}</th>
              <th scope="col" className="kepala-batang">
                {t.tabel.selisih}
                <SkalaBatang />
              </th>
              <th scope="col">{t.tabel.umur}</th>
              <th scope="col">{t.tabel.kedalaman}</th>
              <th scope="col">{t.tabel.tanda}</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((s) => {
              const umur = s.waktuResmi ? waktuBlok - s.waktuResmi : -1
              return (
                <tr key={s.token} data-testid={`baris-${s.simbol}`} className={s.bermasalah ? 'baris-bermasalah' : ''}>
                  <th scope="row" className="nama-saham">
                    {s.simbol}
                  </th>
                  <td className="mono">{formatHarga(s.hargaResmi)}</td>
                  <td className="mono">{s.poolLemah ? '—' : formatHarga(s.hargaPasar)}</td>
                  <SelBatang s={s} kurangi={kurangi} belumUpdate={belumUpdate} />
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
            {tampil.length === 0 && (
              <tr data-testid="saring-kosong">
                <td colSpan={7} className="baris-kosong">
                  {t.saring.kosong}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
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
      <p className="catatan">
        {t.batang.skala} {t.tabel.catatanSelisih}
      </p>
    </section>
  )
}
