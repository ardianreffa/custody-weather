import { useAccount, useDisconnect } from 'wagmi'
import { useBahasa } from '../lib/bahasa'
import { useRincianAtomik } from '../lib/atomik'
import { jaringanSalah, namaJaringan } from '../lib/jaringan'
import { useKepalaRingkas } from '../lib/layar'

/** Baris status "paket atomik" wallet yang tersambung. Dipakai di kepala halaman (layar lebar) ATAU di bagian
 *  "Your position" (layar sempit), tidak pernah di keduanya sekaligus. */
export function StatusAtomik() {
  const { t } = useBahasa()
  const { isConnected, chainId } = useAccount()
  const rincian = useRincianAtomik()
  if (!isConnected || !rincian) return null
  const atomik = rincian.hasil
  const salah = jaringanSalah(chainId)
  return (
    <>
      {/* Sesi 9E: peringatan selama jaringan wallet bukan Base. Wallet baru diminta pindah saat tombol aksi ditekan. */}
      {salah && chainId !== undefined && (
        <p className="status-atomik merah status-jaringan" role="alert" data-testid="status-jaringan" data-chain={chainId}>
          {t.wallet.jaringanSalah(namaJaringan(chainId))}
        </p>
      )}
      <p className={`status-atomik ${atomik === 'tidak' ? 'merah' : ''}`} role={atomik === 'tidak' ? 'alert' : undefined} data-testid="status-atomik" data-hasil={atomik}>
        {atomik === 'memeriksa' ? t.wallet.memeriksaAtomik : atomik === 'ya' ? t.wallet.atomikYa : t.wallet.atomikTidak}
      </p>
      {/* Sesi 9E: hanya kalau wallet melapor atomic "ready" (wallet akan meminta upgrade akun EIP-7702 dulu). */}
      {atomik === 'ya' && rincian.perluUpgrade && (
        <p className="status-atomik status-upgrade" data-testid="status-upgrade">
          {t.wallet.perluUpgrade}
        </p>
      )}
    </>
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
