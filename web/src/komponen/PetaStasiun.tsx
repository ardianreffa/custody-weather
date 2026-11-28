import { useEffect, useMemo, useRef, useState } from 'react'
import { useBahasa } from '../lib/bahasa'
import { formatPersen, type Rincian } from '../lib/indeks'
import { JALUR_AS } from '../data/peta-as'
import { KANTOR_PUSAT } from '../data/kantor-pusat'
import { LATAR, LETAK_AS, PAPAN, garisAngin, garisLatar, jalurGaris, jalurTitik, jenisStasiun, selisihStasiun, titikPapan, type JenisStasiun, type Pusaran } from '../lib/peta'

/**
 * PETA CUACA STASIUN (halaman pembuka). Amerika Serikat digambar garis tinta tipis; 10 stasiun, satu per saham, di kota
 * kantor pusat perusahaannya (hanya untuk orientasi: lokasi bukan bagian dari indeks).
 * - Tiap stasiun adalah TOMBOL: bisa diarahkan kursor, diklik, disentuh, dan dipilih dengan Tab.
 * - Tiga keadaan dari tanda kontrak, dibedakan bentuk + warna + tulisan (lihat jenisStasiun di lib/peta.ts).
 * - Garis angin: tenang kalau tidak ada tanda; berpusar di sekitar stasiun yang ditandai kontrak. Gambar ulang dari
 *   tanda yang sama, bukan data pasar. Diam saat "kurangi gerakan" dan saat peta tidak terlihat di layar.
 * - Kaca pembesar: memperbesar peta di sekitar stasiun yang aktif (di pantai barat beberapa kota hampir berimpit).
 * Padanan teks lengkap: tabel saham di halaman 2. Seluruh gambar SVG disembunyikan dari pembaca layar; tombol
 * stasiun punya labelnya sendiri.
 */

/** Tata letak tiap stasiun di papan: tempat tombol (kalau tidak di titik kotanya), sisi label, dan letak kaca pembesar. */
type Tata = { tombol?: { x: number; y: number }; label: 'kanan' | 'kiri' | 'bawah'; kaca: { dx: number; dy: number; besar: number }; teksKaca: 'kanan' | 'kiri' | 'bawah' }
const BARAT = 18 // kolom tombol di "samudra" sebelah barat, untuk kota-kota pantai barat yang hampir berimpit
const TATA: Record<string, Tata> = {
  MSFTc: { tombol: { x: BARAT, y: 398 }, label: 'kanan', kaca: { dx: 96, dy: 74, besar: 21 }, teksKaca: 'kanan' },
  AMZNc: { tombol: { x: BARAT, y: 421 }, label: 'kanan', kaca: { dx: 96, dy: 74, besar: 21 }, teksKaca: 'kiri' },
  METAc: { tombol: { x: BARAT, y: 468 }, label: 'kanan', kaca: { dx: 100, dy: 12, besar: 21 }, teksKaca: 'kiri' },
  SNDKc: { tombol: { x: BARAT, y: 491 }, label: 'kanan', kaca: { dx: 100, dy: 12, besar: 21 }, teksKaca: 'kanan' },
  GOOGLc: { tombol: { x: BARAT, y: 514 }, label: 'kanan', kaca: { dx: 100, dy: 12, besar: 21 }, teksKaca: 'kiri' },
  NVDAc: { tombol: { x: BARAT, y: 537 }, label: 'kanan', kaca: { dx: 100, dy: 12, besar: 21 }, teksKaca: 'kanan' },
  AAPLc: { tombol: { x: BARAT, y: 560 }, label: 'kanan', kaca: { dx: 100, dy: 12, besar: 21 }, teksKaca: 'bawah' },
  MSTRc: { label: 'bawah', kaca: { dx: -96, dy: 26, besar: 7 }, teksKaca: 'kanan' },
  TSLAc: { label: 'kiri', kaca: { dx: 98, dy: -34, besar: 7 }, teksKaca: 'kiri' },
  SPCXc: { label: 'kanan', kaca: { dx: 96, dy: -76, besar: 7 }, teksKaca: 'kanan' },
}
const TATA_BAWAAN: Tata = { label: 'kanan', kaca: { dx: 96, dy: 0, besar: 7 }, teksKaca: 'kanan' }
/**
 * Daerah papan yang ditempati kartu catatan di desktop (kanan atas): dari x = kiri ke kanan, dari atas sampai
 * y = bawah. Tidak boleh ada stasiun (titik kota maupun tombolnya) di dalam daerah ini; diuji di test/peta.test.tsx.
 */
export const DAERAH_KARTU = { kiri: 200, bawah: 452 } as const
const JARI_KACA = 66
/** Garis latar dihitung sekali: tidak bergantung pada data apa pun. */
const GARIS_LATAR = garisLatar().map(jalurTitik)
/** Saat tidak ada stasiun yang aktif, kaca pembesar beristirahat di gugus Teluk San Francisco (lima stasiun berdekatan). */
const ISTIRAHAT = 'GOOGLc'

export type Stasiun = { s: Rincian; jenis: JenisStasiun; kota: string | null; dipastikan: boolean; x: number; y: number; tata: Tata }

/** Stasiun yang punya kota kantor pusat di data kita (kesepuluh saham). Yang tidak dikenal tidak digambar di peta. */
export function susunStasiun(rincian: readonly Rincian[]): Stasiun[] {
  return rincian.flatMap((s) => {
    const k = KANTOR_PUSAT[s.simbol]
    if (!k) return []
    return [{ s, jenis: jenisStasiun(s), kota: k.kota, dipastikan: k.dipastikan, ...titikPapan(k.bujur, k.lintang), tata: TATA[s.simbol] ?? TATA_BAWAAN }]
  })
}

/** Tulisan pendek di samping stasiun: selisih, atau kata keadaannya kalau tidak ada angka yang boleh dibaca. */
function useNilaiLabel() {
  const { t } = useBahasa()
  return (s: Rincian) => {
    if (s.dijeda) return t.tabel.dijeda
    if (!s.dihitung) return t.tabel.tidakDihitung
    if (s.poolLemah) return t.tabel.lemah
    return formatPersen(selisihStasiun(s))
  }
}

/** Bentuk stasiun (dipakai di tombol, di peta, di kaca pembesar, dan di legenda). Berpusat di (0,0). */
export function Bentuk({ jenis, r }: { jenis: JenisStasiun; r: number }) {
  if (jenis === 'bertanda') return <path className="bentuk bentuk-bertanda" d={`M0 ${-r * 1.15}L${r * 1.1} ${r * 0.8}L${-r * 1.1} ${r * 0.8}Z`} />
  return <circle className={`bentuk bentuk-${jenis}`} r={jenis === 'tanpa' ? r * 0.9 : r} />
}

/** Ikon kecil bentuk stasiun. Dipakai juga di kolom saham tabel per saham (sesi 8B), supaya tabel dan peta sama. */
export function IkonBentuk({ jenis }: { jenis: JenisStasiun }) {
  return (
    <svg className="ikon-bentuk" viewBox="-8 -8 16 16" width="16" height="16" aria-hidden="true">
      <Bentuk jenis={jenis} r={5.5} />
    </svg>
  )
}

export function PetaStasiun({
  rincian,
  aktif,
  terpilih,
  arahkan,
  pilih,
  kurangi,
}: {
  rincian: readonly Rincian[]
  /** Simbol stasiun yang sedang diarahkan atau dipilih (null = ringkasan). */
  aktif: string | null
  terpilih: string | null
  arahkan: (simbol: string | null) => void
  pilih: (simbol: string) => void
  kurangi: boolean
}) {
  const { t } = useBahasa()
  const nilaiLabel = useNilaiLabel()
  const stasiun = useMemo(() => susunStasiun(rincian), [rincian])
  const terlihat = useTerlihat<HTMLDivElement>()

  // Pusaran: satu per LOKASI yang punya stasiun bertanda (kota yang berimpit digabung; makin banyak makin kuat).
  const pusaran = useMemo(() => {
    const daftar: Pusaran[] = []
    for (const st of stasiun) {
      if (st.jenis !== 'bertanda') continue
      const ada = daftar.find((p) => Math.hypot(p.x - st.x, p.y - st.y) < 8)
      if (ada) ada.kuat += 1
      else daftar.push({ x: st.x, y: st.y, kuat: 1 })
    }
    return daftar
  }, [stasiun])
  const angin = useMemo(() => garisAngin(pusaran), [pusaran])

  const sasaran = stasiun.find((st) => st.s.simbol === aktif) ?? stasiun.find((st) => st.s.simbol === ISTIRAHAT) ?? null
  const adaAktif = sasaran !== null && sasaran.s.simbol === aktif
  const jalan = !kurangi && terlihat[1]

  return (
    <div
      className={`peta-stasiun ${jalan ? 'jalan' : ''}`}
      ref={terlihat[0]}
      data-testid="peta-stasiun"
      data-gerak={kurangi ? 'mati' : 'aktif'}
      data-jalan={jalan}
      data-pusaran={pusaran.length}
    >
      {/* LATAR halaman pembuka: garis angin tenang yang sama, selebar layar, lebih samar, TANPA pusaran (hiasan). */}
      <svg
        className="latar-angin"
        viewBox={`${LATAR.kiri} ${LATAR.atas} ${LATAR.kanan - LATAR.kiri} ${LATAR.bawah - LATAR.atas}`}
        aria-hidden="true"
        data-testid="latar-angin"
        style={{
          left: `${(LATAR.kiri / PAPAN.lebar) * 100}%`,
          width: `${((LATAR.kanan - LATAR.kiri) / PAPAN.lebar) * 100}%`,
          top: `${(LATAR.atas / PAPAN.tinggi) * 100}%`,
        }}
      >
        {GARIS_LATAR.map((d, i) => (
          <path key={i} d={d} style={{ animationDelay: `${-(i % 5) * 2.3}s` }} />
        ))}
      </svg>
      <svg className="peta-gambar" viewBox={`0 0 ${PAPAN.lebar} ${PAPAN.tinggi}`} aria-hidden="true" data-testid="peta-gambar">
        <defs>
          <clipPath id="klip-kaca">
            <circle r={JARI_KACA} />
          </clipPath>
        </defs>
        <g className="angin" data-testid="garis-angin">
          {angin.map((g, i) => (
            <path key={i} d={jalurGaris(g)} className={g.berakhirDi === null ? undefined : 'tertangkap'} style={{ animationDelay: `${-(i % 7) * 0.9}s` }} />
          ))}
        </g>
        <path className="daratan" d={JALUR_AS} transform={`translate(${LETAK_AS.x} ${LETAK_AS.y}) scale(${LETAK_AS.skala})`} />
        {/* mata pusaran: hanya di stasiun yang ditandai kontrak */}
        {stasiun
          .filter((st) => st.jenis === 'bertanda')
          .map((st) => (
            <circle key={st.s.simbol} className="mata-pusaran" cx={st.x} cy={st.y} r={9} data-testid={`pusaran-${st.s.simbol}`} />
          ))}
        {/* garis penunjuk dari tombol di kolom barat ke titik kotanya, lalu titik kota dengan bentuknya */}
        {stasiun.map((st) => st.tata.tombol && <line key={st.s.simbol} className="penunjuk" x1={st.tata.tombol.x + 112} y1={st.tata.tombol.y} x2={st.x} y2={st.y} />)}
        {stasiun.map((st) => (
          <g key={st.s.simbol} transform={`translate(${st.x} ${st.y})`} className={`titik-kota jenis-${st.jenis}`}>
            <Bentuk jenis={st.jenis} r={3.2} />
          </g>
        ))}
        {/* kaca pembesar */}
        {sasaran && (
          <g
            className={`kaca ${adaAktif ? 'aktif' : ''}`}
            data-testid="kaca-pembesar"
            data-stasiun={sasaran.s.simbol}
            data-aktif={adaAktif}
            style={{ transform: `translate(${sasaran.x + sasaran.tata.kaca.dx}px, ${sasaran.y + sasaran.tata.kaca.dy}px)` }}
          >
            <line className="gagang-kaca" x1={-sasaran.tata.kaca.dx} y1={-sasaran.tata.kaca.dy} x2={0} y2={0} />
            <circle className="kaca-latar" r={JARI_KACA} />
            <g clipPath="url(#klip-kaca)">
              <g transform={`scale(${sasaran.tata.kaca.besar}) translate(${-sasaran.x} ${-sasaran.y})`}>
                <path className="daratan" d={JALUR_AS} transform={`translate(${LETAK_AS.x} ${LETAK_AS.y}) scale(${LETAK_AS.skala})`} />
                {stasiun.map((st) => {
                  const z = sasaran.tata.kaca.besar
                  const sisi = st.tata.teksKaca
                  return (
                    <g key={st.s.simbol} transform={`translate(${st.x} ${st.y})`} className={`titik-kaca jenis-${st.jenis}`}>
                      {adaAktif && st.s.simbol === aktif && <circle className="cincin-pilih" r={10 / z} />}
                      <Bentuk jenis={st.jenis} r={5 / z} />
                      <text
                        fontSize={10.5 / z}
                        x={sisi === 'kanan' ? 9 / z : sisi === 'kiri' ? -9 / z : 0}
                        y={sisi === 'bawah' ? 17 / z : 3.5 / z}
                        textAnchor={sisi === 'kanan' ? 'start' : sisi === 'kiri' ? 'end' : 'middle'}
                      >
                        {st.s.simbol}
                      </text>
                    </g>
                  )
                })}
              </g>
            </g>
            <circle className="kaca-bingkai" r={JARI_KACA} />
          </g>
        )}
      </svg>

      {/* Tombol stasiun. Di desktop ditaruh di atas peta; di ponsel menjadi daftar di bawah peta (lihat gaya.css). */}
      <ul className="daftar-stasiun" aria-label={t.peta.daftar}>
        {stasiun.map((st) => {
          const titik = st.tata.tombol ?? st
          const nama = st.jenis === 'bertanda' ? t.peta.keadaanBertanda : st.jenis === 'tanpa' ? t.peta.keadaanTanpa : t.peta.keadaanBiasa
          return (
            <li
              key={st.s.simbol}
              className={`tempat-stasiun label-${st.tata.label}`}
              style={{ left: `${(titik.x / PAPAN.lebar) * 100}%`, top: `${(titik.y / PAPAN.tinggi) * 100}%` }}
            >
              <button
                type="button"
                className={`stasiun jenis-${st.jenis} ${aktif === st.s.simbol ? 'aktif' : ''}`}
                data-testid={`stasiun-${st.s.simbol}`}
                data-jenis={st.jenis}
                data-aktif={aktif === st.s.simbol}
                aria-pressed={terpilih === st.s.simbol}
                aria-label={`${t.peta.stasiunAria(st.s.simbol, st.kota ?? '')}. ${nama}. ${nilaiLabel(st.s)}`}
                // Sentuhan tidak punya "mengarahkan": di layar sentuh, kartu berganti lewat ketukan (onClick).
                onPointerEnter={(e) => e.pointerType !== 'touch' && arahkan(st.s.simbol)}
                onPointerLeave={(e) => e.pointerType !== 'touch' && arahkan(null)}
                onFocus={() => arahkan(st.s.simbol)}
                onBlur={() => arahkan(null)}
                onClick={() => pilih(st.s.simbol)}
              >
                <IkonBentuk jenis={st.jenis} />
                <span className="label-stasiun mono">
                  {st.s.simbol} <span className="nilai-stasiun">{nilaiLabel(st.s)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="keterangan-peta">
        <ul className="legenda-peta">
          <li>
            <IkonBentuk jenis="bertanda" /> {t.peta.legendaBertanda}
          </li>
          <li>
            <IkonBentuk jenis="biasa" /> {t.peta.legendaBiasa}
          </li>
          <li>
            <IkonBentuk jenis="tanpa" /> {t.peta.legendaTanpa}
          </li>
        </ul>
        <p data-testid="keterangan-pin">{t.peta.pin}</p>
        <p data-testid="keterangan-angin">{t.peta.angin}</p>
      </div>
    </div>
  )
}

/** Apakah elemen sedang terlihat di layar (untuk menghentikan gerak saat tidak terlihat). Tanpa pengamat: dianggap terlihat. */
function useTerlihat<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [terlihat, setTerlihat] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const pengamat = new IntersectionObserver((isi) => setTerlihat(isi[isi.length - 1]?.isIntersecting ?? true))
    pengamat.observe(el)
    return () => pengamat.disconnect()
  }, [])
  return [ref, terlihat]
}
