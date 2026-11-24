/**
 * PETA ISOBAR: ciri khas tampilan ("buku catatan petugas stasiun cuaca"). Garis-garis tekanan udara seperti pada
 * peta cuaca, digambar sebagai SVG di belakang barometer.
 * HANYA HIASAN: tidak memuat data apa pun dari kontrak, tidak diberi angka, dan disembunyikan dari pembaca layar.
 * Bentuknya dihitung sekali dari rumus tetap (tanpa angka acak), sehingga selalu sama di setiap pemuatan.
 */
const PUSAT = { x: 120, y: 150 }
const JUMLAH_GARIS = 16
const TITIK_PER_GARIS = 96

function jalurIsobar(k: number): string {
  const dasar = 22 + k * 27
  const titik: string[] = []
  for (let i = 0; i < TITIK_PER_GARIS; i++) {
    const a = (i / TITIK_PER_GARIS) * Math.PI * 2
    const r = dasar * (1 + 0.17 * Math.sin(2 * a + 0.6) + 0.07 * Math.sin(3 * a + k * 0.33) + 0.04 * Math.cos(5 * a - k * 0.21))
    const x = PUSAT.x + 1.3 * r * Math.cos(a)
    const y = PUSAT.y + r * Math.sin(a)
    titik.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return titik.join(' ') + ' Z'
}

const GARIS = Array.from({ length: JUMLAH_GARIS }, (_, k) => jalurIsobar(k))

export function PetaIsobar() {
  return (
    <svg className="peta-isobar" viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true" data-testid="peta-isobar">
      {GARIS.map((d, k) => (
        <path key={k} d={d} className={k % 5 === 4 ? 'tebal' : undefined} />
      ))}
    </svg>
  )
}
