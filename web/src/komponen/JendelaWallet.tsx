import { useEffect, useRef } from 'react'
import { useConnect } from 'wagmi'
import { SignInWithBaseButton } from '@base-org/account-ui/react'
import { useBahasa } from '../lib/bahasa'
import { useTema } from '../lib/tema'
import { ID_KONEKTOR } from '../lib/wagmi'
import { IkonWallet } from './Ikon'

/**
 * Jendela pilihan wallet.
 * - Mode fork (simulasi): HANYA dua wallet simulasi.
 * - Mode mainnet: Base Account lebih dulu, memakai tombol RESMI `SignInWithBaseButton` dari paket
 *   `@base-org/account-ui` (repo resmi github.com/base/account-sdk), yang sudah memuat logo Base. Kami tidak
 *   menggambar logo Base sendiri. Lalu satu "wallet lain" dengan ikon wallet umum.
 */
export function JendelaWallet({ simulasi, tutup }: { simulasi: boolean; tutup: () => void }) {
  const { t } = useBahasa()
  const { tema } = useTema()
  const { connectors, connect, isPending, error } = useConnect()
  const kotak = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const tombolEsc = (e: KeyboardEvent) => e.key === 'Escape' && tutup()
    window.addEventListener('keydown', tombolEsc)
    kotak.current?.focus()
    return () => window.removeEventListener('keydown', tombolEsc)
  }, [tutup])

  const cari = (id: string) => connectors.find((c) => c.id === id)
  const sambung = (id: string) => {
    const c = cari(id)
    if (c) connect({ connector: c }, { onSuccess: tutup })
  }

  const pilihan = simulasi
    ? [
        { id: ID_KONEKTOR.simulasi, nama: t.wallet.simulasi, catatan: t.wallet.simulasiCatatan },
        { id: ID_KONEKTOR.simulasiNonAtomik, nama: t.wallet.simulasiNonAtomik, catatan: t.wallet.simulasiNonAtomikCatatan },
      ]
    : [{ id: ID_KONEKTOR.lain, nama: t.wallet.lain, catatan: t.wallet.lainCatatan }]

  return (
    <div className="latar-jendela" onClick={tutup}>
      <div
        className="jendela"
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-jendela-wallet"
        tabIndex={-1}
        ref={kotak}
        onClick={(e) => e.stopPropagation()}
        data-testid="jendela-wallet"
      >
        <div className="jendela-kepala">
          <h2 id="judul-jendela-wallet">{t.wallet.judul}</h2>
          <button className="tombol-teks" onClick={tutup}>
            {t.wallet.tutup}
          </button>
        </div>

        {simulasi && <p className="catatan">{t.wallet.catatanFork}</p>}

        {!simulasi && cari(ID_KONEKTOR.baseAccount) && (
          <div className="pilihan-wallet utama" data-testid="pilihan-base-account">
            <SignInWithBaseButton
              align="center"
              variant="solid"
              colorScheme={tema === 'gelap' ? 'dark' : 'light'}
              onClick={() => sambung(ID_KONEKTOR.baseAccount)}
            />
            <p className="catatan">{t.wallet.baseAccountCatatan}</p>
          </div>
        )}

        <ul className="daftar-wallet">
          {pilihan.map((p) => (
            <li key={p.id}>
              <button
                className="pilihan-wallet"
                disabled={isPending || !cari(p.id)}
                onClick={() => sambung(p.id)}
                data-testid={`pilih-${p.id}`}
              >
                <IkonWallet />
                <span>
                  <strong>{p.nama}</strong>
                  <small>{p.catatan}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {error && <p className="merah">{error.message.split('\n')[0]}</p>}
      </div>
    </div>
  )
}
