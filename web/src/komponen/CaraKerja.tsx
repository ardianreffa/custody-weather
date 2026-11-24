import { useBahasa } from '../lib/bahasa'
import { KartuTentang } from './KartuTentang'

/**
 * "HOW IT WORKS" dalam 3 langkah bergambar: stasiun cuaca (10 alat ukur) → sirene (4 update berturut-turut) →
 * penjaga pintu (pernyataan paham risiko). Gambarnya garis sederhana buatan sendiri dan disembunyikan dari pembaca
 * layar (judul dan teks langkah sudah menjelaskan semuanya). Isi teks mengikuti rancangan-indeks.md dan
 * rancangan-pintu.md.
 */
export function CaraKerja() {
  const { t } = useBahasa()
  const langkah = [
    { judul: t.caraKerja.langkah1Judul, teks: t.caraKerja.langkah1Teks, gambar: <GambarStasiun /> },
    { judul: t.caraKerja.langkah2Judul, teks: t.caraKerja.langkah2Teks, gambar: <GambarSirene /> },
    { judul: t.caraKerja.langkah3Judul, teks: t.caraKerja.langkah3Teks, gambar: <GambarPenjaga /> },
  ]
  return (
    <KartuTentang nama="cara-kerja" judul={t.caraKerja.judul} idJudul="cara-kerja" kelas="cara-kerja" testid="cara-kerja">
      <ol className="langkah-langkah">
        {langkah.map((l, i) => (
          <li key={i} className="langkah" data-testid={`langkah-${i + 1}`}>
            <span className="langkah-nomor" aria-hidden="true">
              {i + 1}
            </span>
            <span className="langkah-isi">
              <strong className="langkah-judul">{l.judul}</strong>
              <span className="langkah-teks">{l.teks}</span>
            </span>
            <span className="langkah-gambar" aria-hidden="true">
              {l.gambar}
            </span>
          </li>
        ))}
      </ol>
    </KartuTentang>
  )
}

const garis = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** 10 piringan kecil (satu per saham) di atas tiang stasiun. */
function GambarStasiun() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => {
        const cx = 14 + (i % 5) * 23
        const cy = i < 5 ? 16 : 40
        const sudut = [-50, 20, -10, 40, -30, 10, -60, 30, 0, -20][i]
        const rad = ((sudut - 90) * Math.PI) / 180
        return (
          <g key={i}>
            <path d={`M ${cx - 8} ${cy + 4} A 8 8 0 0 1 ${cx + 8} ${cy + 4}`} {...garis} />
            <line x1={cx} y1={cy + 4} x2={cx + 6 * Math.cos(rad)} y2={cy + 4 + 6 * Math.sin(rad)} {...garis} strokeWidth={1.6} className="aksen-gambar" />
          </g>
        )
      })}
      <path d="M 10 58 H 110 M 60 58 V 76 M 44 76 H 76" {...garis} />
    </svg>
  )
}

/** Sirene di atas 4 lampu berderet. */
function GambarSirene() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true">
      <path d="M 44 40 V 30 A 16 16 0 0 1 76 30 V 40 Z" {...garis} />
      <path d="M 38 46 H 82" {...garis} />
      <path d="M 60 6 V 1 M 36 14 l -4 -4 M 84 14 l 4 -4" {...garis} className="aksen-gambar" />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={30 + i * 20} cy={66} r={7} {...garis} className="lampu-gambar" />
      ))}
    </svg>
  )
}

/** Pintu dengan penjaga dan selembar pernyataan. */
function GambarPenjaga() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true">
      <path d="M 18 76 V 12 H 52 V 76" {...garis} />
      <circle cx="46" cy="46" r="2" fill="currentColor" />
      <circle cx="76" cy="26" r="7" {...garis} />
      <path d="M 64 76 V 50 A 12 12 0 0 1 88 50 V 76" {...garis} />
      <path d="M 92 40 h 18 v 22 h -18 z M 96 47 h 10 M 96 53 h 7" {...garis} className="aksen-gambar" />
      <path d="M 8 76 H 114" {...garis} />
    </svg>
  )
}
