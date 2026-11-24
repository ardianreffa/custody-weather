import { useState } from 'react'
import { useAccount, useDisconnect } from 'wagmi'
import { useBahasa } from '../lib/bahasa'
import { useTema } from '../lib/tema'
import { useAtomik } from '../lib/atomik'
import { JARINGAN } from '../konfigurasi'
import { IkonBulan, IkonMatahari, Logo } from './Ikon'
import { JendelaWallet } from './JendelaWallet'

export function SpandukSimulasi() {
  const { t } = useBahasa()
  if (!JARINGAN.simulasi) return null
  return (
    <div className="spanduk-simulasi" role="status" data-testid="spanduk-simulasi">
      <strong>{t.simulasi.label}.</strong> {t.simulasi.teks}
    </div>
  )
}

export function Kepala() {
  const { t, kode, ganti } = useBahasa()
  const { tema, ganti: gantiTema } = useTema()
  const { address, isConnected } = useAccount()
  const { disconnect } = useDisconnect()
  const atomik = useAtomik()
  const [jendela, setJendela] = useState(false)

  return (
    <header className="kepala">
      <div className="merek">
        <Logo />
        <div>
          <p className="nama-proyek">{t.judul}</p>
          <p className="versi mono">{t.versi}</p>
        </div>
      </div>
      <div className="kepala-kanan">
        <button
          className="tombol-ikon"
          onClick={gantiTema}
          aria-label={tema === 'gelap' ? t.tema.keTerang : t.tema.keGelap}
          title={tema === 'gelap' ? t.tema.keTerang : t.tema.keGelap}
          data-testid="tombol-tema"
        >
          {tema === 'gelap' ? <IkonMatahari /> : <IkonBulan />}
        </button>
        <div className="pilih-bahasa" role="group" aria-label={t.bahasa}>
          <button aria-pressed={kode === 'en'} onClick={() => ganti('en')}>
            EN
          </button>
          <button aria-pressed={kode === 'id'} onClick={() => ganti('id')}>
            ID
          </button>
        </div>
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
