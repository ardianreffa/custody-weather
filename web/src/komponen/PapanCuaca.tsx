import { useBahasa } from '../lib/bahasa'
import { BATAS_UMUR_INDEKS, keadaanPasar, varianStatus, type Ringkasan } from '../lib/indeks'
import { IkonCuaca } from './Ikon'

/**
 * Pola F: (1) kiri atas = status cuaca besar + ikon, dengan jumlah data pool lemah TEPAT di sebelahnya;
 * (2) baris kedua = angka-angka kunci berderet. Warna tidak pernah jadi satu-satunya tanda: selalu ada
 * nama status (teks) dan ikon.
 */
export function PapanCuaca({ r, bursaTutup, waktuBlok }: { r: Ringkasan; bursaTutup: boolean; waktuBlok: number }) {
  const { t } = useBahasa()
  const varian = varianStatus(r)
  const pasar = keadaanPasar(r, bursaTutup)
  const umur = r.waktuUpdateTerakhir ? waktuBlok - r.waktuUpdateTerakhir : -1
  const teksUmur =
    umur < 0
      ? t.papan.belumPernah
      : umur < 3600
        ? t.papan.menitLalu(Math.floor(umur / 60))
        : t.papan.jamLalu(Math.floor(umur / 3600))
  const lemah = r.jumlahPoolLemah > 0
  const tambahanLemah = lemah && r.status !== 'Siaga' && r.status !== 'TidakDiketahui'

  return (
    <section className="papan" aria-labelledby="judul-papan">
      <h2 id="judul-papan" className="label-bagian">
        {t.papan.judul}
      </h2>

      <div className={`kartu-status varian-${varian}`} data-testid="kartu-status" data-varian={varian}>
        <div className="baris-status">
          <span className="ikon-status">
            <IkonCuaca varian={varian} />
          </span>
          <h1 className="nama-status" data-testid="nama-status">
            {t.status[r.status]}
            {tambahanLemah && <span className="tambahan-lemah"> — {t.denganPoolLemah(r.jumlahPoolLemah)}</span>}
          </h1>
          <span className={`lencana-lemah ${lemah ? 'ada' : ''}`} data-testid="jumlah-pool-lemah">
            <span className="mono">{r.jumlahPoolLemah}</span> {t.poolLemah(r.jumlahPoolLemah).replace(/^\d+\s*/, '')}
          </span>
        </div>
        <p className="penjelasan-status">{t.status.penjelasan[r.status]}</p>
        {lemah && (
          <p className="peringatan-lemah" data-testid="peringatan-lemah">
            {t.peringatanPoolLemah}
          </p>
        )}
      </div>

      <dl className="angka">
        <div>
          <dt>{t.papan.skor}</dt>
          <dd className="mono angka-besar" data-testid="skor">
            {r.skor}
          </dd>
        </div>
        <div>
          <dt>{t.papan.bermasalah}</dt>
          <dd data-testid="bermasalah">{t.papan.dariDihitung(r.jumlahBermasalah, r.jumlahSegar)}</dd>
        </div>
        <div>
          <dt>{t.papan.pasar}</dt>
          <dd data-testid="pasar">
            {pasar === 'buka'
              ? t.papan.pasarBuka
              : pasar === 'tutup-akhir-pekan'
                ? t.papan.pasarTutupAkhirPekan
                : t.papan.pasarTutupFeed}
          </dd>
        </div>
        <div>
          <dt>{t.papan.updateTerakhir}</dt>
          <dd data-testid="update-terakhir">
            {teksUmur}
            {umur > BATAS_UMUR_INDEKS && <span className="tanda-basi"> · {t.papan.basi}</span>}
          </dd>
        </div>
        <div>
          <dt>{t.papan.sakelar}</dt>
          <dd data-testid="sakelar" className={r.siagaAktif ? 'sakelar-menyala' : ''}>
            {r.siagaAktif ? t.papan.sakelarMenyala : t.papan.sakelarPadam}
          </dd>
        </div>
        <div>
          <dt>{t.papan.hitunganSiaga}</dt>
          <dd>{t.papan.dariEmpat(r.hitunganSiaga)}</dd>
        </div>
        {r.siagaAktif && (
          <div data-testid="hitungan-padam">
            <dt>{t.papan.hitunganPadam}</dt>
            <dd>{t.papan.dariEmpat(r.hitunganPadam)}</dd>
          </div>
        )}
      </dl>
      {r.siagaAktif && r.status === 'TidakDiketahui' && <p className="catatan">{t.papan.sakelarCatatan}</p>}
    </section>
  )
}
