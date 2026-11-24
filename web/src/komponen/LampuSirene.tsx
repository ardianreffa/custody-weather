import { useEffect, useRef } from 'react'
import { useBahasa } from '../lib/bahasa'
import { formatWaktuUtc, type Ringkasan } from '../lib/indeks'
import { keadaanLampu, lampuMenyala, transisi, useKurangiGerak } from '../lib/visual'

/**
 * LAMPU MENUJU SIRENE. Sirene padam: 4 lampu "Toward alert" (hitungan menuju Siaga dari kontrak).
 * Sirene menyala: diganti 4 lampu "Toward all-clear" (hitungan menuju padam).
 * Lampu menyala ditandai warna DAN bentuk (bulat penuh dengan titik tengah; yang padam hanya garis), dan
 * hitungannya selalu ditulis ("2 of 4 updates").
 * Kalau update terakhir tidak bisa dinilai, hal itu ditulis terus terang (ikon jam + keterangan).
 */
export function LampuSirene({ r, waktuNilaiTerakhir, waktuBlok }: { r: Ringkasan; waktuNilaiTerakhir: number; waktuBlok: number }) {
  const { t } = useBahasa()
  const kurangi = useKurangiGerak()
  const k = keadaanLampu(r, waktuNilaiTerakhir, waktuBlok)
  const menujuSiaga = k.arah === 'menuju-siaga'

  // Lampu yang BARU menyala dinyalakan satu per satu (jeda kecil antar lampu). Yang sudah menyala tidak bergerak.
  const sebelum = useRef<{ arah: string; nyala: number } | null>(null)
  const dasarJeda = sebelum.current && sebelum.current.arah === k.arah ? sebelum.current.nyala : k.nyala
  useEffect(() => {
    sebelum.current = { arah: k.arah, nyala: k.nyala }
  })

  let keterangan: string | null = null
  if (k.akanDiulang) keterangan = t.lampu.akanDiulang
  else if (k.beku) keterangan = t.lampu.bekuRinci(k.bekuSampai ? formatWaktuUtc(k.bekuSampai) : '—')
  else if (k.tidakDinilai) keterangan = menujuSiaga ? t.lampu.tidakDinilai : t.lampu.diulangPadam

  return (
    <div
      className={`lampu-sirene ${menujuSiaga ? 'arah-siaga' : 'arah-padam'} ${k.beku ? 'beku' : ''}`}
      data-testid={menujuSiaga ? 'hitungan-siaga' : 'hitungan-padam'}
      data-arah={k.arah}
      data-nyala={k.nyala}
      data-beku={k.beku}
      data-gerak={kurangi ? 'mati' : 'aktif'}
    >
      <p className="lampu-judul">
        <strong>{menujuSiaga ? t.papan.hitunganSiaga : t.papan.hitunganPadam}</strong>{' '}
        <span className="mono" data-testid="teks-hitungan">
          {t.papan.dariEmpat(k.nyala)}
        </span>
      </p>
      <div className="deret-lampu" aria-hidden="true">
        {lampuMenyala(k.nyala).map((nyala, i) => (
          <span
            key={i}
            className={`lampu ${nyala ? 'nyala' : ''}`}
            data-testid={`lampu-${i}`}
            data-nyala={nyala}
            style={{ transition: transisi(kurangi, transisiLampu(nyala ? Math.max(0, i - dasarJeda) * 220 : 0)) }}
          >
            <span className="lampu-nomor">{i + 1}</span>
          </span>
        ))}
      </div>
      <p className="catatan lampu-penjelasan">{menujuSiaga ? t.lampu.penjelasanSiaga : t.lampu.penjelasanPadam}</p>
      {keterangan && (
        <p className="lampu-beku" data-testid="lampu-keterangan">
          {(k.beku || k.akanDiulang) && <IkonJam />}
          {k.beku && !k.akanDiulang && <strong data-testid="lampu-beku">{t.lampu.beku}. </strong>}
          <span>{keterangan}</span>
        </p>
      )}
    </div>
  )
}

/** Transisi satu lampu, dengan jeda supaya lampu yang baru menyala tampak menyala satu per satu. */
function transisiLampu(jedaMs: number): string {
  return ['background-color', 'border-color', 'box-shadow'].map((p) => `${p} 350ms ease ${jedaMs}ms`).join(', ')
}

function IkonJam() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" className="ikon-jam" data-testid="ikon-jam">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}
