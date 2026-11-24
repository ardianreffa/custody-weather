import { useEffect, useRef, useState } from 'react'
import { useBahasa } from '../lib/bahasa'
import { BATAS_UMUR_INDEKS, keadaanPasar, varianStatus, type NamaStatus, type Ringkasan } from '../lib/indeks'
import { useKurangiGerak } from '../lib/visual'
import { IkonCuaca } from './Ikon'
import { Barometer } from './Barometer'
import { LampuSirene } from './LampuSirene'
import { PetaIsobar } from './PetaIsobar'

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
      {/* Lembar catatan (seperti halaman buku catatan petugas): kepala tinta, status besar, lalu sel-sel angka. */}
      <div
        className={`kartu-status varian-${varian} ${berubah && !kurangi ? 'baru-berubah' : ''}`}
        data-testid="kartu-status"
        data-varian={varian}
        data-berubah={berubah ? `${berubah.dari}>${berubah.ke}` : undefined}
      >
        <div className="kepala-catatan">
          <h2 id="judul-papan">{t.papan.judul}</h2>
          <p>
            {t.papan.updateTerakhir}:{' '}
            <span data-testid="update-terakhir">
              {teksUmur}
              {umur > BATAS_UMUR_INDEKS && <span className="tanda-basi"> · {t.papan.basi}</span>}
            </span>
          </p>
        </div>
        <div className="isi-status">
          <div className="baris-status">
            <span className="ikon-status">
              <IkonCuaca varian={varian} />
            </span>
            <h1 className="nama-status" data-testid="nama-status">
              {t.status[r.status]}
              {tambahanLemah && (
                <span className="tambahan-lemah">
                  {/* Tanda pisah tetap ada di teks (untuk pembaca layar dan uji), tetapi tidak digambar. */}
                  <span className="tersembunyi"> — </span>
                  {t.denganPoolLemah(r.jumlahPoolLemah)}
                </span>
              )}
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
        {/* Lampu menuju sirene: langsung di bawah status, karena keduanya satu cerita. */}
        <LampuSirene r={r} waktuNilaiTerakhir={waktuNilaiTerakhir} waktuBlok={waktuBlok} />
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
            <dt>{t.papan.sakelar}</dt>
            <dd data-testid="sakelar" className={r.siagaAktif ? 'sakelar-menyala' : ''}>
              {r.siagaAktif ? t.papan.sakelarMenyala : t.papan.sakelarPadam}
            </dd>
          </div>
        </dl>
      </div>

      {/* Instrumen: barometer skor di atas peta isobar. */}
      <div className="instrumen">
        <PetaIsobar />
        <Barometer r={r} />
      </div>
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
