import { useEffect, useRef, useState } from 'react'
import { useBahasa } from '../lib/bahasa'
import { formatWaktuUtc } from '../lib/indeks'
import type { DataRiwayat } from '../lib/useRiwayat'
import { SKOR_SIAGA, SKOR_WASPADA, ruasGaris, type ButirRiwayat } from '../lib/visual'

// Bidang gambar. Lebar mengikuti lebar SEBENARNYA di layar (1 satuan = 1 piksel), supaya huruf tidak membesar di
// layar lebar dan tidak mengecil di ponsel.
const H = 210
const KIRI = 34
const ATAS = 28
const BAWAH = 180

/** Lebar elemen dalam piksel, mengikuti perubahan ukuran (tanpa ResizeObserver: 600). */
function useLebar<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [lebar, setLebar] = useState(600)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ukur = () => setLebar(Math.max(280, Math.round(el.clientWidth - 16)))
    ukur()
    const ro = new ResizeObserver(ukur)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, lebar]
}

const y = (skor: number) => BAWAH - (Math.min(100, Math.max(0, skor)) / 100) * (BAWAH - ATAS)

/**
 * RIWAYAT SKOR dari event kontrak. Sumbu mendatar = urutan update (bukan jam), supaya akhir pekan tidak memakan
 * seluruh grafik; jeda waktu dan status Unknown digambar sebagai CELAH berarsir, dan garis sengaja diputus di sana.
 * Penanda tegak = sakelar Siaga menyala/padam (event SiagaBerubah). Padanan teks: tabel lengkap di bawahnya.
 */
export function RiwayatSkor({ data }: { data: DataRiwayat }) {
  const { t } = useBahasa()
  // Sesi 8A: tanpa grafik (riwayat kosong, tidak tersedia, atau gagal) bagian ini TIDAK setinggi satu layar; dulu
  // satu kalimat ditaruh di tengah layar sehingga ada ruang kosong besar di atas judul. Selama memuat tinggi tetap,
  // supaya halaman tidak melompat saat grafik muncul.
  const ringkas = data.keadaan === 'tidak-tersedia' || data.keadaan === 'gagal' || (data.keadaan === 'siap' && data.butir.length === 0)
  return (
    <section
      id="riwayat"
      className={`lembar riwayat${ringkas ? ' riwayat-ringkas' : ''}`}
      aria-labelledby="judul-riwayat"
      data-testid="riwayat-skor"
      data-keadaan={data.keadaan}
      data-ringkas={ringkas ? 'ya' : 'tidak'}
    >
      {/* Latar kertas milimeter selebar layar (hanya di bagian riwayat): hiasan, tidak memuat data. */}
      <div className="kertas-milimeter" aria-hidden="true" data-testid="kertas-milimeter" />
      <h2 id="judul-riwayat" className="judul-lembar">
        {t.riwayat.judul}
      </h2>
      {data.keadaan === 'tidak-tersedia' && <p className="kotak-info">{t.riwayat.tidakTersedia}</p>}
      {data.keadaan === 'memuat' && <p className="catatan">{t.riwayat.memuat}</p>}
      {data.keadaan === 'gagal' && (
        <p className="kotak-info merah">
          {t.riwayat.gagal} <small>{data.pesan.split('\n')[0]}</small>
        </p>
      )}
      {data.keadaan === 'siap' &&
        (data.butir.length === 0 ? <p className="kotak-info">{t.riwayat.kosong}</p> : <Grafik butir={data.butir} jumlah={data.jumlahUpdate} />)}
    </section>
  )
}

function Grafik({ butir, jumlah }: { butir: ButirRiwayat[]; jumlah: number }) {
  const { t } = useBahasa()
  const [bingkai, W] = useLebar<HTMLDivElement>()
  const KANAN = W - 8
  const n = butir.length
  const lebar = (KANAN - KIRI) / n
  const x = (i: number) => KIRI + lebar * (i + 0.5)
  const ruas = ruasGaris(butir)
  const jumlahTitik = butir.filter((b) => b.jenis === 'titik').length
  const namaCelah = (b: ButirRiwayat) =>
    b.jenis !== 'celah' ? '' : b.alasan === 'akhir-pekan' ? t.riwayat.akhirPekan : b.alasan === 'tanpa-update' ? t.riwayat.tanpaUpdate : t.riwayat.tidakDiketahui
  const pertama = butir[0]
  const terakhir = butir[n - 1]
  const waktuAwal = pertama.jenis === 'titik' ? pertama.waktu : pertama.dari
  const waktuAkhir = terakhir.jenis === 'titik' ? terakhir.waktu : terakhir.sampai

  return (
    <>
      <p className="catatan teks-baca">{t.riwayat.intro(jumlah)}</p>
      <div className="bingkai-grafik" ref={bingkai}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.riwayat.aria(jumlah)} data-testid="grafik-riwayat" className="grafik-riwayat">
          <title>{t.riwayat.aria(jumlah)}</title>
          <defs>
            <pattern id="arsir-riwayat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" className="arsir-latar" />
              <line x1="0" y1="0" x2="0" y2="6" className="arsir-garis" />
            </pattern>
          </defs>
          {/* pita 25–50 dan 50–100 */}
          <rect x={KIRI} y={y(100)} width={KANAN - KIRI} height={y(SKOR_SIAGA) - y(100)} className="pita-siaga" />
          <rect x={KIRI} y={y(SKOR_SIAGA)} width={KANAN - KIRI} height={y(SKOR_WASPADA) - y(SKOR_SIAGA)} className="pita-waspada" />
          {[0, SKOR_WASPADA, SKOR_SIAGA, 100].map((s) => (
            <g key={s}>
              <line x1={KIRI} x2={KANAN} y1={y(s)} y2={y(s)} className={s === SKOR_WASPADA || s === SKOR_SIAGA ? 'garis-pita' : 'garis-sumbu'} />
              <text x={KIRI - 6} y={y(s) + 4} textAnchor="end" className="label-sumbu">
                {s}
              </text>
            </g>
          ))}
          {/* celah: akhir pekan, tanpa update, atau status Unknown */}
          {butir.map((b, i) =>
            b.jenis === 'celah' ? (
              <rect
                key={`c${i}`}
                x={KIRI + lebar * i + 1}
                y={ATAS}
                width={Math.max(2, lebar - 2)}
                height={BAWAH - ATAS}
                fill="url(#arsir-riwayat)"
                className="celah"
                data-testid="celah-riwayat"
                data-alasan={b.alasan}
              >
                <title>{namaCelah(b)}</title>
              </rect>
            ) : null,
          )}
          {/* garis skor, terputus di setiap celah */}
          {ruas.map((r, i) =>
            r.length > 1 ? (
              <polyline
                key={`r${i}`}
                className="garis-skor"
                data-testid="ruas-garis"
                points={r.map((j) => `${x(j)},${y((butir[j] as { skor: number }).skor)}`).join(' ')}
              />
            ) : null,
          )}
          {butir.map((b, i) =>
            b.jenis === 'titik' ? (
              <circle key={`t${i}`} cx={x(i)} cy={y(b.skor)} r={3.6} className={`titik-skor status-${b.status}`} data-testid="titik-riwayat">
                <title>
                  #{b.nomor} · {formatWaktuUtc(b.waktu)} · {b.skor} · {t.status[b.status]}
                </title>
              </circle>
            ) : null,
          )}
          {/* penanda sakelar Siaga */}
          {butir.map((b, i) => {
            const ubah = b.jenis === 'titik' ? b.siaga : (b.update.find((u) => u.siaga)?.siaga ?? null)
            if (!ubah) return null
            const tengah = x(i)
            const anchor = tengah < KIRI + 60 ? 'start' : tengah > KANAN - 60 ? 'end' : 'middle'
            return (
              <g key={`p${i}`} className={`penanda penanda-${ubah}`} data-testid="penanda-siaga" data-ubah={ubah}>
                <line x1={tengah} x2={tengah} y1={ATAS - 6} y2={BAWAH} />
                <path d={ubah === 'nyala' ? `M ${tengah - 5} ${ATAS - 6} l 5 -8 l 5 8 z` : `M ${tengah - 5} ${ATAS - 14} l 5 8 l 5 -8 z`} />
                <text x={tengah + (anchor === 'start' ? 8 : anchor === 'end' ? -8 : 0)} y={ATAS - 16} textAnchor={anchor} className="label-penanda">
                  {ubah === 'nyala' ? t.riwayat.siagaNyala : t.riwayat.siagaPadam}
                </text>
              </g>
            )
          })}
          <text x={KIRI} y={H - 8} className="label-sumbu">
            {formatWaktuUtc(waktuAwal)}
          </text>
          {n > 1 && (
            <text x={KANAN} y={H - 8} textAnchor="end" className="label-sumbu">
              {formatWaktuUtc(waktuAkhir)}
            </text>
          )}
        </svg>
      </div>
      {jumlahTitik === 1 && <p className="catatan">{t.riwayat.satu}</p>}
      <ul className="legenda catatan">
        <li>
          <span className="contoh contoh-arsir" aria-hidden="true" /> {t.riwayat.legendaCelah}
        </li>
        <li>
          <span className="contoh contoh-penanda" aria-hidden="true" /> {t.riwayat.legendaPenanda}
        </li>
      </ul>
      <TabelRiwayat butir={butir} namaCelah={namaCelah} />
    </>
  )
}

function TabelRiwayat({ butir, namaCelah }: { butir: ButirRiwayat[]; namaCelah: (b: ButirRiwayat) => string }) {
  const { t } = useBahasa()
  const sakelar = (s: 'nyala' | 'padam' | null) => (s === 'nyala' ? t.riwayat.siagaNyala : s === 'padam' ? t.riwayat.siagaPadam : '')
  return (
    <details className="tabel-riwayat">
      <summary>{t.riwayat.tabel}</summary>
      <div className="gulir-tabel">
        <table className="tabel-saham" data-testid="tabel-riwayat">
          <thead>
            <tr>
              <th scope="col">{t.riwayat.kolomNomor}</th>
              <th scope="col">{t.riwayat.kolomWaktu}</th>
              <th scope="col">{t.riwayat.kolomSkor}</th>
              <th scope="col">{t.riwayat.kolomStatus}</th>
              <th scope="col">{t.riwayat.kolomSakelar}</th>
            </tr>
          </thead>
          <tbody>
            {butir.flatMap((b, i) => {
              if (b.jenis === 'titik')
                return [
                  <tr key={`t${i}`}>
                    <th scope="row" className="mono">
                      {b.nomor}
                    </th>
                    <td className="mono">{formatWaktuUtc(b.waktu)}</td>
                    <td className="mono">{b.skor}</td>
                    <td>{t.status[b.status]}</td>
                    <td>{sakelar(b.siaga)}</td>
                  </tr>,
                ]
              if (b.alasan !== 'tidak-diketahui')
                return [
                  <tr key={`c${i}`} className="baris-celah">
                    <td colSpan={5}>
                      — {namaCelah(b)} ({t.riwayat.celahBaris(((b.sampai - b.dari) / 3600).toFixed(1))}) —
                    </td>
                  </tr>,
                ]
              return b.update.map((u) => (
                <tr key={`u${u.nomor}`} className="baris-celah">
                  <th scope="row" className="mono">
                    {u.nomor}
                  </th>
                  <td className="mono">{formatWaktuUtc(u.waktu)}</td>
                  <td className="mono">({u.skor})</td>
                  <td>{namaCelah(b)}</td>
                  <td>{sakelar(u.siaga)}</td>
                </tr>
              ))
            })}
          </tbody>
        </table>
      </div>
    </details>
  )
}
