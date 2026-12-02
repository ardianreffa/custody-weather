import { useEffect, useRef, useState } from 'react'
import { useBahasa } from '../lib/bahasa'
import {
  BATAS_UMUR_INDEKS,
  formatHarga,
  formatPersen,
  formatUsdc,
  keadaanPasar,
  varianStatus,
  type NamaStatus,
  type Rincian,
  type Ringkasan,
} from '../lib/indeks'
import { useKurangiGerak } from '../lib/visual'
import { selisihStasiun } from '../lib/peta'
import { IkonCuaca } from './Ikon'
import { Barometer } from './Barometer'
import { LampuSirene } from './LampuSirene'
import { Bentuk, PetaStasiun, susunStasiun, type Stasiun } from './PetaStasiun'

/**
 * HALAMAN PEMBUKA.
 * KIRI : cap status, status sebagai judul sangat besar dengan jumlah data pool lemah TEPAT di sampingnya, satu kalimat
 *        penjelasan, dua tombol, kalimat tentang proyek, lalu barometer skor.
 * KANAN: peta cuaca stasiun (10 stasiun, satu per saham) dengan KARTU CATATAN mengapung di atasnya. Halaman pertama
 *        kartu = ringkasan "Market weather" (skor, saham bertanda, pasar, sakelar, lampu menuju sirene). Saat sebuah
 *        stasiun diarahkan atau dipilih, kartu berganti ke rincian saham itu. Tombol ‹ › berpindah antar stasiun.
 * Semua angka dari kontrak (`ringkasan()` dan `semuaRincian()`). Warna tidak pernah jadi satu-satunya tanda.
 * `waktuNilaiTerakhir` (fungsi baca kontrak) dipakai lampu untuk tahu apakah hitungan sedang dibekukan.
 */
export function PapanCuaca({
  r,
  bursaTutup,
  waktuBlok,
  waktuNilaiTerakhir = r.waktuUpdateTerakhir,
  rincian = [],
  walletTersambung = false,
}: {
  r: Ringkasan
  bursaTutup: boolean
  waktuBlok: number
  waktuNilaiTerakhir?: number
  rincian?: readonly Rincian[]
  walletTersambung?: boolean
}) {
  const { t } = useBahasa()
  const kurangi = useKurangiGerak()
  const berubah = useStatusBerubah(r.status)
  const varian = varianStatus(r)
  const pasar = keadaanPasar(r, bursaTutup)
  // Sesi 9K: -1 HANYA berarti "belum pernah ada update". Kalau update terakhir ada tetapi jam blok yang dipegang situs
  // masih tertinggal (umur negatif sesaat, mis. ringkasan sudah dari blok baru), umur dianggap 0 = "baru saja".
  const umur = r.waktuUpdateTerakhir ? Math.max(0, waktuBlok - r.waktuUpdateTerakhir) : -1
  const teksUmur =
    umur < 0
      ? t.papan.belumPernah
      : umur < 3600
        ? t.papan.menitLalu(Math.floor(umur / 60))
        : t.papan.jamLalu(Math.floor(umur / 3600))
  const lemah = r.jumlahPoolLemah > 0
  const tambahanLemah = lemah && r.status !== 'Siaga' && r.status !== 'TidakDiketahui'

  // Stasiun yang DIPILIH (klik, sentuh, atau tombol ‹ ›) menetap; yang DIARAHKAN (kursor atau Tab) hanya sementara.
  const [terpilih, setTerpilih] = useState<string | null>(null)
  const [diarahkan, setDiarahkan] = useState<string | null>(null)
  const stasiun = susunStasiun(rincian)
  const aktif = stasiun.find((st) => st.s.simbol === (diarahkan ?? terpilih)) ?? null
  // Urutan halaman kartu: ringkasan, lalu stasiun 1..n, lalu kembali ke ringkasan.
  const urutan: (string | null)[] = [null, ...stasiun.map((st) => st.s.simbol)]
  const pindah = (arah: 1 | -1) => {
    const kini = urutan.indexOf(aktif?.s.simbol ?? null)
    setDiarahkan(null)
    setTerpilih(urutan[(kini + arah + urutan.length) % urutan.length])
  }

  return (
    <section className="lembar pembuka papan" aria-labelledby="judul-papan">
      {/* KIRI */}
      <div
        className={`kartu-status varian-${varian} ${berubah && !kurangi ? 'baru-berubah' : ''}`}
        data-testid="kartu-status"
        data-varian={varian}
        data-berubah={berubah ? `${berubah.dari}>${berubah.ke}` : undefined}
      >
        <div className="isi-status">
          {/* Cap status: satu-satunya tempat warna status di kolom ini (ikon + arsir/garis untuk varian). */}
          <span className="ikon-status">
            <IkonCuaca varian={varian} />
          </span>
          <div className="baris-status">
            <h1 className="nama-status" data-testid="nama-status">
              <span className="kata-status">{t.status[r.status]}</span>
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
          {/* Ajakan: melihat data, bukan menyetor. Hanya tombol pertama yang berwarna jingga.
              Sesi 8A: kalau wallet TERSAMBUNG, tombol jingga pertama menuju "Your position" (posisi, setor, tarik);
              namanya sama dengan menu, tanpa kata yang menyuruh menyetor. "See the 10 stocks" menjadi tombol biasa. */}
          <p className="ajakan">
            {walletTersambung && (
              <a className="tombol tombol-utama" href="#posisi" data-testid="ajakan-posisi">
                {t.navigasi.posisi}
              </a>
            )}
            <a className={walletTersambung ? 'tombol' : 'tombol tombol-utama'} href="#saham" data-testid="ajakan-saham">
              {t.pembuka.lihatSaham}
            </a>
            <a className="tombol" href="#cara-kerja" data-testid="ajakan-cara-kerja">
              {t.pembuka.caraKerja}
            </a>
          </p>
          <p className="subjudul">{t.subjudul}</p>
        </div>
        <Barometer r={r} />
      </div>

      {/* KANAN */}
      <div className="instrumen">
        <PetaStasiun
          rincian={rincian}
          aktif={aktif?.s.simbol ?? null}
          terpilih={terpilih}
          arahkan={setDiarahkan}
          pilih={(simbol) => setTerpilih((kini) => (kini === simbol ? null : simbol))}
          kurangi={kurangi}
        />
        <div className="kartu-catatan" data-testid="kartu-catatan" data-halaman={aktif?.s.simbol ?? 'ringkasan'}>
          {aktif ? (
            <RincianStasiun st={aktif} nomor={urutan.indexOf(aktif.s.simbol)} jumlah={stasiun.length} />
          ) : (
            <>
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
              <LampuSirene r={r} waktuNilaiTerakhir={waktuNilaiTerakhir} waktuBlok={waktuBlok} />
            </>
          )}
          {/* Kaki kartu: berpindah antar stasiun dan kembali ke ringkasan. Hanya ada kalau ada stasiun. */}
          {stasiun.length > 0 && (
            <div className="kaki-kartu">
              <button type="button" className="tombol-ikon" onClick={() => pindah(-1)} aria-label={t.peta.sebelumnya} data-testid="kartu-sebelumnya">
                <span aria-hidden="true">‹</span>
              </button>
              <span className="halaman-kartu" aria-live="polite" data-testid="halaman-kartu">
                {aktif ? t.peta.nomor(urutan.indexOf(aktif.s.simbol), stasiun.length) : t.peta.ringkasan}
              </span>
              <button type="button" className="tombol-ikon" onClick={() => pindah(1)} aria-label={t.peta.berikutnya} data-testid="kartu-berikutnya">
                <span aria-hidden="true">›</span>
              </button>
            </div>
          )}
        </div>
      </div>
      {r.siagaAktif && r.status === 'TidakDiketahui' && <p className="catatan">{t.papan.sakelarCatatan}</p>}
    </section>
  )
}

/** Halaman kartu untuk satu stasiun: harga resmi, harga pool, selisih, kedalaman pool, dan tanda dari kontrak. */
function RincianStasiun({ st, nomor, jumlah }: { st: Stasiun; nomor: number; jumlah: number }) {
  const { t } = useBahasa()
  const s = st.s
  const adaTanda = s.murah || s.dijeda || s.poolLemah || !s.dihitung
  return (
    <div className={`rincian-stasiun jenis-${st.jenis}`} data-testid="rincian-stasiun" data-simbol={s.simbol} data-jenis={st.jenis}>
      <div className="kepala-catatan">
        <h2 id="judul-papan">
          <svg className="ikon-bentuk" viewBox="-8 -8 16 16" width="16" height="16" aria-hidden="true">
            <Bentuk jenis={st.jenis} r={5.5} />
          </svg>{' '}
          {s.simbol}
        </h2>
        <p>{st.jenis === 'bertanda' ? t.peta.keadaanBertanda : st.jenis === 'tanpa' ? t.peta.keadaanTanpa : t.peta.keadaanBiasa}</p>
      </div>
      <dl className="baris-rincian">
        <div>
          <dt>{t.tabel.hargaResmi}</dt>
          <dd className="mono" data-testid="kartu-harga-resmi">
            {formatHarga(s.hargaResmi)}
          </dd>
        </div>
        <div>
          <dt>{t.tabel.hargaPasar}</dt>
          <dd className="mono" data-testid="kartu-harga-pool">
            {s.poolLemah ? '—' : formatHarga(s.hargaPasar)}
          </dd>
        </div>
        <div>
          <dt>{t.tabel.selisih}</dt>
          <dd className={`mono ${s.murah ? 'selisih-murah' : ''}`} data-testid="kartu-selisih">
            {formatPersen(selisihStasiun(s))}
          </dd>
        </div>
        <div>
          <dt>{t.tabel.kedalaman}</dt>
          <dd className="mono" data-testid="kartu-kedalaman">
            {s.kedalaman > 0n ? formatUsdc(s.kedalaman) : '—'}
          </dd>
        </div>
        <div>
          <dt>{t.tabel.tanda}</dt>
          <dd data-testid="kartu-tanda">
            {s.murah && <span className="lencana merah">{t.tabel.murah}</span>}
            {s.dijeda && <span className="lencana merah">{t.tabel.dijeda}</span>}
            {s.poolLemah && <span className="lencana kuning">{t.tabel.lemah}</span>}
            {!s.dihitung && <span className="lencana abu">{t.tabel.tidakDihitung}</span>}
            {!adaTanda && <span className="tanda-biasa">{t.peta.tanpaTanda}</span>}
          </dd>
        </div>
        <div>
          <dt>{t.peta.kota}</dt>
          <dd data-testid="kartu-kota">
            {st.kota}
            {!st.dipastikan && <span className="catatan"> ({t.peta.kotaBelum})</span>}
          </dd>
        </div>
      </dl>
      <span className="tersembunyi">{t.peta.nomor(nomor, jumlah)}</span>
    </div>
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
