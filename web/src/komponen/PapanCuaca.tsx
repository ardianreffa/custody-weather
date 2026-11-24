import { useEffect, useRef, useState } from 'react'
import { useBahasa } from '../lib/bahasa'
import { BATAS_UMUR_INDEKS, keadaanPasar, varianStatus, type NamaStatus, type Ringkasan } from '../lib/indeks'
import { useKurangiGerak } from '../lib/visual'
import { IkonCuaca } from './Ikon'
import { Barometer } from './Barometer'
import { LampuSirene } from './LampuSirene'

/**
 * Pola F: (1) kiri atas = status cuaca besar + ikon, dengan jumlah data pool lemah TEPAT di sebelahnya;
 * (2) instrumen: barometer skor dan lampu menuju sirene; (3) angka-angka kunci berderet.
 * Warna tidak pernah jadi satu-satunya tanda: selalu ada nama status (teks) dan ikon.
 * `waktuNilaiTerakhir` (fungsi baca kontrak) dipakai lampu untuk tahu apakah hitungan sedang dibekukan.
 */
export function PapanCuaca({
  r,
  bursaTutup,
  waktuBlok,
  waktuNilaiTerakhir = r.waktuUpdateTerakhir,
}: {
  r: Ringkasan
  bursaTutup: boolean
  waktuBlok: number
  waktuNilaiTerakhir?: number
}) {
  const { t } = useBahasa()
  const kurangi = useKurangiGerak()
  const berubah = useStatusBerubah(r.status)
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

      <div
        className={`kartu-status varian-${varian} ${berubah && !kurangi ? 'baru-berubah' : ''}`}
        data-testid="kartu-status"
        data-varian={varian}
        data-berubah={berubah ? `${berubah.dari}>${berubah.ke}` : undefined}
      >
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
        {/* Perubahan status diumumkan untuk pembaca layar, dan tertulis sebentar di kartu. */}
        <p className="status-berubah" aria-live="polite" data-testid="status-berubah">
          {berubah ? t.barometer.statusBerubah(t.status[berubah.dari], t.status[berubah.ke]) : ''}
        </p>
      </div>

      <div className="instrumen">
        <Barometer r={r} />
        <LampuSirene r={r} waktuNilaiTerakhir={waktuNilaiTerakhir} waktuBlok={waktuBlok} />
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
      </dl>
      {r.siagaAktif && r.status === 'TidakDiketahui' && <p className="catatan">{t.papan.sakelarCatatan}</p>}
    </section>
  )
}

/** Status sebelumnya → status sekarang, selama 6 detik setelah berubah (bukan saat halaman pertama dimuat). */
function useStatusBerubah(status: NamaStatus): { dari: NamaStatus; ke: NamaStatus } | null {
  const sebelum = useRef(status)
  const [berubah, setBerubah] = useState<{ dari: NamaStatus; ke: NamaStatus } | null>(null)
  useEffect(() => {
    if (sebelum.current === status) return
    setBerubah({ dari: sebelum.current, ke: status })
    sebelum.current = status
    const id = setTimeout(() => setBerubah(null), 6000)
    return () => clearTimeout(id)
  }, [status])
  return berubah
}
