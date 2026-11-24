import { useBahasa } from '../lib/bahasa'
import type { Ringkasan } from '../lib/indeks'
import { SKOR_SIAGA, SKOR_WASPADA, jalurBusur, sudutJarum, titikBusur, transisi, useKurangiGerak } from '../lib/visual'

const R = 80 // jari-jari busur
const C = { x: 100, y: 100 } // pusat jarum

/**
 * BAROMETER SKOR: piringan setengah lingkaran 0–100 dengan jarum.
 * - Batas 25 (Waspada) dan 50 (garis Siaga) tergambar di piringan, dengan tulisan (bukan hanya warna).
 * - Angka skor selalu tertulis di bawah jarum; pembaca layar mendapat kalimat lengkap (aria-label).
 * - Status Unknown: jarum redup dan putus-putus, ditambah tulisan "sedang tidak menilai", supaya skor lama tidak
 *   terlihat seperti bacaan yang berlaku.
 * - Jarum bergerak halus ke skor baru; gerak dimatikan kalau "kurangi gerakan" aktif.
 */
export function Barometer({ r }: { r: Ringkasan }) {
  const { t } = useBahasa()
  const kurangi = useKurangiGerak()
  const tidakMenilai = r.status === 'TidakDiketahui'
  const sudut = sudutJarum(r.skor)
  const label = tidakMenilai ? t.barometer.ariaTidakMenilai(r.skor) : t.barometer.aria(r.skor)

  const garisBatas = (s: number) => {
    const dalam = titikBusur(s, R - 16)
    const luar = titikBusur(s, R + 9)
    return <line x1={dalam.x} y1={dalam.y} x2={luar.x} y2={luar.y} className="baro-batas" />
  }
  const labelBatas = (s: number, teks: string, kelas: string) => {
    const p = titikBusur(s, R + 18)
    return (
      <text x={p.x} y={p.y} className={`baro-label ${kelas}`} textAnchor={s < 50 ? 'end' : s > 50 ? 'start' : 'middle'}>
        {s} {teks}
      </text>
    )
  }

  return (
    <figure
      className={`barometer ${tidakMenilai ? 'tidak-menilai' : ''}`}
      data-testid="barometer"
      data-tidak-menilai={tidakMenilai}
      data-gerak={kurangi ? 'mati' : 'aktif'}
    >
      <svg viewBox="-40 -14 280 146" role="img" aria-label={label} data-testid="barometer-svg">
        <title>{label}</title>
        {/* piringan: tiga zona */}
        <path d={jalurBusur(0, SKOR_WASPADA, R)} className="baro-zona zona-cerah" />
        <path d={jalurBusur(SKOR_WASPADA, SKOR_SIAGA, R)} className="baro-zona zona-waspada" />
        <path d={jalurBusur(SKOR_SIAGA, 100, R)} className="baro-zona zona-siaga" />
        {/* skala kecil tiap 10 */}
        {Array.from({ length: 11 }, (_, i) => {
          const a = titikBusur(i * 10, R - 11)
          const b = titikBusur(i * 10, R - 6)
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="baro-skala" />
        })}
        {garisBatas(SKOR_WASPADA)}
        {garisBatas(SKOR_SIAGA)}
        {labelBatas(SKOR_WASPADA, t.barometer.waspada, 'kuning')}
        {labelBatas(SKOR_SIAGA, t.barometer.siaga, 'merah')}
        <text x={C.x - R} y={C.y + 16} className="baro-ujung" textAnchor="middle">
          0
        </text>
        <text x={C.x + R} y={C.y + 16} className="baro-ujung" textAnchor="middle">
          100
        </text>
        {/* jarum: diputar dari arah tegak; -90° = skor 0, +90° = skor 100 */}
        <g
          className="baro-jarum"
          data-testid="jarum"
          data-sudut={sudut}
          style={{
            transform: `rotate(${sudut}deg)`,
            transformOrigin: `${C.x}px ${C.y}px`,
            transformBox: 'view-box',
            transition: transisi(kurangi, 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1)'),
          }}
        >
          <line x1={C.x} y1={C.y + 8} x2={C.x} y2={C.y - R + 14} />
        </g>
        <circle cx={C.x} cy={C.y} r={5.5} className="baro-poros" />
      </svg>
      <figcaption>
        {tidakMenilai ? (
          <>
            <strong className="baro-tidak-menilai" data-testid="barometer-tidak-menilai">
              {t.barometer.tidakMenilai}
            </strong>
            <span className="catatan"> {t.barometer.skorLama(r.skor)}</span>
          </>
        ) : (
          <>
            <span className="mono baro-angka" data-testid="barometer-skor">
              {r.skor}
            </span>{' '}
            <span className="catatan">/ 100 · {t.barometer.skorKini}</span>
          </>
        )}
        <span className="catatan baro-catatan">{t.barometer.catatan}</span>
      </figcaption>
    </figure>
  )
}
