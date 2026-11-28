import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useBahasa } from '../lib/bahasa'
import type { HasilAtomik } from '../lib/atomik'
import type { Ringkasan } from '../lib/indeks'
import { useHash } from '../lib/rute'
import type { DataDompet } from '../lib/useDompet'
import { JARINGAN } from '../konfigurasi'
import { CuacaDompet } from './CuacaDompet'
import { JendelaWallet } from './JendelaWallet'
import { Setor } from './Setor'
import { Tarik } from './Tarik'

type Tab = 'setor' | 'tarik'
const TAB: Tab[] = ['setor', 'tarik']

/**
 * MEJA KASIR (sesi 8B): SATU panel, satu-satunya tempat uang pengguna bergerak. Ibarat loket bank: di atas papan
 * angka (USDC di wallet, USDC di Aave, cuaca dan gerbang saat ini), di bawahnya dua loket bergiliran (tab Setor |
 * Tarik), dan di tiap loket hanya ada SATU tombol aksi jingga.
 *
 * Tab mengikuti pola WAI-ARIA "Tabs" (automatic activation): Tab masuk ke tab yang terpilih, panah kiri/kanan
 * pindah dan langsung membuka, Home/End ke ujung. Panel yang tidak terpilih memakai atribut `hidden`, tetapi
 * TETAP dirender, supaya isian dan transaksi yang sedang berjalan tidak hilang saat berpindah tab.
 * Tautan lama #setor dan #tarik tetap bekerja: membuka tab yang sesuai.
 */
export function MejaKasir({ data, r, atomik }: { data: DataDompet; r: Ringkasan; atomik: HasilAtomik | null }) {
  const { t } = useBahasa()
  const hash = useHash()
  const [tab, setTab] = useState<Tab>(hash === '#tarik' ? 'tarik' : 'setor')
  const [jendela, setJendela] = useState(false)
  const tombol = useRef<Record<Tab, HTMLButtonElement | null>>({ setor: null, tarik: null })

  useEffect(() => {
    if (hash === '#tarik') setTab('tarik')
    else if (hash === '#setor') setTab('setor')
  }, [hash])

  function tombolPapan(e: KeyboardEvent<HTMLButtonElement>) {
    const i = TAB.indexOf(tab)
    let ke: Tab | null = null
    if (e.key === 'ArrowRight') ke = TAB[(i + 1) % TAB.length]
    else if (e.key === 'ArrowLeft') ke = TAB[(i + TAB.length - 1) % TAB.length]
    else if (e.key === 'Home') ke = TAB[0]
    else if (e.key === 'End') ke = TAB[TAB.length - 1]
    if (!ke) return
    e.preventDefault()
    setTab(ke)
    tombol.current[ke]?.focus()
  }

  return (
    <section className="meja-kasir" aria-labelledby="judul-meja" data-testid="meja-kasir" data-tab={tab}>
      <h3 id="judul-meja" className="judul-meja">
        {t.meja.judul}
      </h3>
      <CuacaDompet data={data} r={r} sambung={() => setJendela(true)} />

      <div className="tab-meja" role="tablist" aria-label={t.meja.tabLabel} data-testid="tab-meja">
        {TAB.map((k) => (
          <button
            key={k}
            ref={(el) => {
              tombol.current[k] = el
            }}
            id={`tab-${k}`}
            type="button"
            role="tab"
            aria-selected={tab === k}
            aria-controls={k}
            tabIndex={tab === k ? 0 : -1}
            onClick={() => setTab(k)}
            onKeyDown={tombolPapan}
            data-testid={`tab-${k}`}
          >
            {k === 'setor' ? t.meja.tabSetor : t.meja.tabTarik}
          </button>
        ))}
      </div>
      <Setor data={data} r={r} atomik={atomik} hidden={tab !== 'setor'} />
      <Tarik data={data} hidden={tab !== 'tarik'} />
      {jendela && <JendelaWallet simulasi={JARINGAN.simulasi} tutup={() => setJendela(false)} />}
    </section>
  )
}
