import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useBahasa } from '../lib/bahasa'
import { JARINGAN, type Jaringan } from '../konfigurasi'
import { buatSiaga, kembalikanAwal, majukanWaktu, panggilUpdate } from '../simulasi/kendali'

/**
 * PANEL "Simulation controls" — HANYA di fork lokal, untuk latihan dan video demo.
 * Di mode mainnet komponen ini tidak merender apa pun (diuji di test/mainnet.test.tsx), dan semua
 * tombolnya memakai src/simulasi/kendali.ts yang menolak alamat RPC selain komputer ini.
 */
export function PanelSimulasi({ jaringan = JARINGAN }: { jaringan?: Jaringan }) {
  if (!jaringan.simulasi) return null
  return <IsiPanel jaringan={jaringan} />
}

function IsiPanel({ jaringan }: { jaringan: Jaringan }) {
  const { t } = useBahasa()
  const qc = useQueryClient()
  const [sibuk, setSibuk] = useState(false)
  const [log, setLog] = useState<string[]>([])

  async function jalankan(aksi: () => Promise<string | void>) {
    setSibuk(true)
    setLog([t.panel.berjalan])
    try {
      const hasil = await aksi()
      setLog((l) => [...l.slice(1), hasil ?? t.panel.selesai])
    } catch (e) {
      const pesan = (e as Error).message
      setLog((l) => [...l.slice(1), pesan.includes('TIDAK_ADA_FOTO') ? t.panel.tidakAdaFoto : `${t.panel.gagal} ${pesan}`])
    } finally {
      setSibuk(false)
      await qc.invalidateQueries()
    }
  }

  const tombol = [
    { id: 'maju-30', label: t.panel.maju30, aksi: () => majukanWaktu(jaringan, 30 * 60) },
    { id: 'maju-60', label: t.panel.maju60, aksi: () => majukanWaktu(jaringan, 60) },
    {
      id: 'update',
      label: t.panel.update,
      aksi: async () => ((await panggilUpdate(jaringan)) ? t.panel.selesai : `${t.panel.gagal} update()`),
    },
    {
      id: 'siaga',
      label: t.panel.siaga,
      aksi: async () =>
        (await buatSiaga(jaringan, (langkah) => setLog((l) => [...l, langkah]))) ? t.panel.siagaNyala : t.panel.siagaGagal,
    },
    {
      id: 'reset',
      label: t.panel.reset,
      aksi: async () => {
        await kembalikanAwal(jaringan)
        // Nomor blok mundur setelah reset; pemantau blok di halaman tidak mengikuti mundur, jadi halaman dimuat ulang.
        setTimeout(() => window.location.reload(), 1200)
        return t.panel.resetSelesai
      },
    },
  ]

  return (
    <details className="panel-simulasi" data-testid="panel-simulasi" id="simulasi">
      <summary>{t.panel.judul}</summary>
      <p className="teks-baca">{t.panel.intro}</p>
      <p className="catatan">{t.panel.rpc(jaringan.rpc)}</p>
      <div className="deret-tombol">
        {tombol.map((b) => (
          <button key={b.id} disabled={sibuk} onClick={() => void jalankan(b.aksi)} data-testid={`simulasi-${b.id}`}>
            {b.label}
          </button>
        ))}
      </div>
      {log.length > 0 && (
        <ul className="log-simulasi mono" aria-live="polite" data-testid="log-simulasi">
          {log.map((baris, i) => (
            <li key={i}>{baris}</li>
          ))}
        </ul>
      )}
      <details className="palsu" open>
        <summary>{t.panel.palsuJudul}</summary>
        <ul data-testid="yang-dipalsukan">
          {t.panel.palsu.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </details>
    </details>
  )
}
