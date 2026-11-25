import { useAccount, useDisconnect } from 'wagmi'
import { useBahasa } from '../lib/bahasa'
import { useAtomik } from '../lib/atomik'
import { useKepalaRingkas } from '../lib/layar'

/** Baris status "paket atomik" wallet yang tersambung. Dipakai di kepala halaman (layar lebar) ATAU di bagian
 *  "Your position" (layar sempit), tidak pernah di keduanya sekaligus. */
export function StatusAtomik() {
  const { t } = useBahasa()
  const { isConnected } = useAccount()
  const atomik = useAtomik()
  if (!isConnected || !atomik) return null
  return (
    <p className={`status-atomik ${atomik === 'tidak' ? 'merah' : ''}`} role={atomik === 'tidak' ? 'alert' : undefined} data-testid="status-atomik" data-hasil={atomik}>
      {atomik === 'memeriksa' ? t.wallet.memeriksaAtomik : atomik === 'ya' ? t.wallet.atomikYa : t.wallet.atomikTidak}
    </p>
  )
}

/**
 * WALLET DI BAGIAN "YOUR POSITION" (hanya layar sempit, hanya saat wallet tersambung; sesi 5J).
 * Di layar sempit kepala halaman hanya memuat alamat pendek, jadi di sini ditulis: alamat lengkap, tombol untuk
 * memutus wallet, dan status paket atomik. Blok ini bagian dari isi halaman, jadi TIDAK ikut menempel di atas.
 * Di layar lebar tidak merender apa pun (di sana semuanya tetap di kepala halaman).
 */
export function WalletPosisi() {
  const { t } = useBahasa()
  const ringkas = useKepalaRingkas()
  const { address, isConnected } = useAccount()
  const { disconnect } = useDisconnect()
  if (!ringkas || !isConnected || !address) return null
  return (
    <div className="wallet-posisi" role="group" aria-labelledby="judul-wallet-posisi" data-testid="wallet-posisi">
      <p id="judul-wallet-posisi" className="label-wallet-posisi">
        {t.wallet.tersambung}
      </p>
      <p className="mono alamat-lengkap" data-testid="alamat-lengkap">
        {address}
      </p>
      <button onClick={() => disconnect()} data-testid="tombol-putuskan">
        {t.wallet.putuskan}
      </button>
      <StatusAtomik />
    </div>
  )
}
