import { useEffect, useRef, useState } from 'react'
import { useAccount, useDisconnect } from 'wagmi'
import { useBahasa } from '../lib/bahasa'
import { useTema } from '../lib/tema'
import { useAtomik } from '../lib/atomik'
import { JARINGAN, NAMA_MEREK } from '../konfigurasi'
import { IkonBulan, IkonMatahari } from './Ikon'
import { JendelaWallet } from './JendelaWallet'
import { MenuBahasa } from './MenuBahasa'
import { Navigasi } from './Navigasi'

/** Spanduk tinta di paling atas, HANYA di fork lokal. Di mainnet tidak merender apa pun (diuji). */
export function SpandukSimulasi() {
  const { t } = useBahasa()
  if (!JARINGAN.simulasi) return null
  return (
    <div className="spanduk-simulasi" role="status" data-testid="spanduk-simulasi">
      <strong>{t.simulasi.label}.</strong> <span className="spanduk-teks">{t.simulasi.teks}</span>
    </div>
  )
}

/**
 * BAGIAN YANG MENEMPEL DI ATAS saat halaman digulir (CSS position: sticky), di semua halaman:
 * spanduk simulasi (khusus fork) + kepala halaman satu baris. Di bawahnya satu garis tipis selebar layar penuh.
 * Tingginya diukur dan disimpan di variabel CSS --tinggi-atas, supaya tautan pagar (#saham, #posisi, …) berhenti
 * tepat di bawahnya dan tidak tertutup.
 */
export function AtasLengket() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ukur = () => document.documentElement.style.setProperty('--tinggi-atas', `${Math.ceil(el.getBoundingClientRect().height)}px`)
    ukur()
    const ro = new ResizeObserver(ukur)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div className="atas-lengket" ref={ref} data-testid="atas-lengket">
      <SpandukSimulasi />
      <Kepala />
    </div>
  )
}

/**
 * KEPALA HALAMAN satu baris: kiri = logo berupa tulisan "CustodyWeather" (nama merek, tidak diterjemahkan);
 * tengah = menu Weather / Your position / About; kanan = ikon bahasa, ikon gelap/terang (keduanya tanpa kotak),
 * dan Connect wallet.
 */
export function Kepala() {
  const { t } = useBahasa()
  const { tema, ganti: gantiTema } = useTema()
  const { address, isConnected } = useAccount()
  const { disconnect } = useDisconnect()
  const atomik = useAtomik()
  const [jendela, setJendela] = useState(false)
  const labelTema = tema === 'gelap' ? t.tema.keTerang : t.tema.keGelap

  return (
    <header className="kepala" data-testid="kepala">
      {/* Kembali ke atas halaman pembuka (juga dari halaman dokumen). */}
      <a className="logo-teks" href="#cuaca" data-testid="logo-teks" onClick={() => window.scrollTo?.(0, 0)}>
        {NAMA_MEREK}
      </a>
      <Navigasi />
      <div className="kepala-kanan">
        <MenuBahasa />
        <button className="tombol-polos" onClick={gantiTema} aria-label={labelTema} title={labelTema} data-testid="tombol-tema">
          {tema === 'gelap' ? <IkonMatahari /> : <IkonBulan />}
        </button>
        {isConnected && address ? (
          <div className="wallet-tersambung" data-testid="wallet-tersambung">
            <span className="mono">
              {address.slice(0, 6)}…{address.slice(-4)}
            </span>
            <button onClick={() => disconnect()}>{t.wallet.putuskan}</button>
          </div>
        ) : (
          // Tombol biasa (bukan jingga): jingga disimpan untuk satu ajakan utama per layar.
          <button onClick={() => setJendela(true)} data-testid="tombol-hubungkan">
            {t.wallet.hubungkan}
          </button>
        )}
      </div>
      {isConnected && atomik && (
        <p
          className={`status-atomik ${atomik === 'tidak' ? 'merah' : ''}`}
          role={atomik === 'tidak' ? 'alert' : undefined}
          data-testid="status-atomik"
          data-hasil={atomik}
        >
          {atomik === 'memeriksa' ? t.wallet.memeriksaAtomik : atomik === 'ya' ? t.wallet.atomikYa : t.wallet.atomikTidak}
        </p>
      )}
      {jendela && <JendelaWallet simulasi={JARINGAN.simulasi} tutup={() => setJendela(false)} />}
    </header>
  )
}
