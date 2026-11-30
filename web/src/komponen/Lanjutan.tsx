import { useState } from 'react'
import { encodeFunctionData } from 'viem'
import { useAccount, useConfig, useEstimateGas, useGasPrice, useReadContract } from 'wagmi'
import { indeksAbi } from '../abi/IndeksCuaca'
import { useBahasa } from '../lib/bahasa'
import { useAtomik } from '../lib/atomik'
import { BIAYA_TERUKUR_MAINNET, bolehUpdate, formatDolar, formatGwei, type Ringkasan } from '../lib/indeks'
import { RUTE_DOKUMEN } from '../lib/rute'
import { kirimUpdate } from '../lib/setor'
import { kenaliGalat, type KodeGalat } from '../lib/dompet'
import { JARINGAN } from '../konfigurasi'

/** Feed Chainlink ETH/USD di Base (WETH_ORACLE di aave-address-book AaveV3Base.sol). Hanya untuk perkiraan biaya. */
const FEED_ETH_USD = '0x9dA00D23465282005DB222a441a663eE7B9dfCc8' as const
const feedAbi = [
  {
    type: 'function',
    name: 'latestRoundData',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { type: 'uint80' },
      { type: 'int256' },
      { type: 'uint256' },
      { type: 'uint256' },
      { type: 'uint80' },
    ],
  },
] as const

/** Gas terukur update() di fork dengan token asli (cek-teknis.md 13.6). Dipakai kalau perkiraan langsung gagal. */
const GAS_TERUKUR = 9_516_737n

/** Biaya dalam dolar dari gas, harga gas (wei), dan harga ETH (8 desimal). */
export function biayaDolar(gas: bigint, hargaGasWei: bigint, ethUsd8: bigint): number {
  return (Number(gas * hargaGasWei) / 1e18) * (Number(ethUsd8) / 1e8)
}

/**
 * Bagian "lanjutan": siapa saja boleh memanggil update().
 * Tombol hanya aktif kalau aturan kontrak membolehkan, dibaca dari kontrak sendiri:
 * - bukan akhir pekan: `bursaTutup(waktu blok)`;
 * - sudah lewat 30 menit: `waktuUpdateTerakhir` (dari `ringkasan()`).
 * Di fork lokal, harga gas adalah angka bawaan simulator (±1 gwei), jauh di atas Base. Karena itu di mode fork
 * perkiraan diberi label jelas, dan hasil ukur untuk mainnet ditampilkan beserta sumbernya.
 */
export function Lanjutan({ r, bursaTutup, waktuBlok }: { r: Ringkasan; bursaTutup: boolean; waktuBlok: number }) {
  const { t } = useBahasa()
  const { isConnected } = useAccount()
  const indeks = JARINGAN.indeks!
  const syarat = bolehUpdate(r.waktuUpdateTerakhir, waktuBlok, bursaTutup)
  const perkiraan = useEstimateGas({
    to: indeks,
    data: encodeFunctionData({ abi: indeksAbi, functionName: 'update' }),
    query: { enabled: syarat.boleh },
  })
  const hargaGas = useGasPrice()
  const eth = useReadContract({ address: FEED_ETH_USD, abi: feedAbi, functionName: 'latestRoundData' })
  // Pengiriman (sesi 6B): lewat paket dengan cap builder code kalau wallet mendukung paket, selain itu transaksi biasa
  // dengan cap di ujung data (lib/setor.ts kirimUpdate). Tulisan di layar sama seperti sebelumnya.
  const config = useConfig()
  const atomik = useAtomik()
  const [isPending, setPending] = useState(false)
  const [isSuccess, setSuccess] = useState(false)
  // Sesi 9E: galat dijelaskan lewat kenaliGalat (sama seperti setor/tarik); pesan asli wallet tetap tampil di bawahnya.
  const [error, setError] = useState<{ kode: KodeGalat; rincian: string } | null>(null)
  async function kirim() {
    setPending(true)
    setSuccess(false)
    setError(null)
    try {
      const h = await kirimUpdate(config, { atomik, gas })
      if (h.berhasil) setSuccess(true)
      else setError({ kode: 'tidak-diketahui', rincian: '' })
    } catch (e) {
      setError(kenaliGalat(e))
    } finally {
      setPending(false)
    }
  }

  const gas = perkiraan.data ?? GAS_TERUKUR
  let teksBiaya = t.lanjutan.biayaTidakDiketahui
  if (hargaGas.data && eth.data) {
    const usd = formatDolar(biayaDolar(gas, hargaGas.data, eth.data[1]))
    const jutaGas = (Number(gas) / 1e6).toFixed(1) + 'M'
    teksBiaya = (JARINGAN.simulasi ? t.lanjutan.biayaFork : t.lanjutan.biaya)(jutaGas, formatGwei(hargaGas.data), usd)
  }

  return (
    <details className="lanjutan">
      <summary>{t.lanjutan.judul}</summary>
      <p>{t.lanjutan.teks}</p>
      <p data-testid="biaya-update" className={JARINGAN.simulasi ? 'biaya-fork' : undefined}>
        {teksBiaya}
      </p>
      <p data-testid="biaya-terukur">
        {t.lanjutan.biayaTerukur(formatDolar(BIAYA_TERUKUR_MAINNET.perUpdate))}{' '}
        <span className="catatan">
          {t.lanjutan.biayaSumber} <a href={RUTE_DOKUMEN.audit}>{t.lanjutan.biayaSumberTautan}</a>.
        </span>
      </p>
      {!syarat.boleh && (
        <p className="catatan" data-testid="alasan-update">
          {syarat.alasan === 'akhir-pekan' ? t.lanjutan.akhirPekan : t.lanjutan.belum30Menit(syarat.sisaMenit)}
        </p>
      )}
      {!isConnected && <p className="catatan">{t.lanjutan.perluWallet}</p>}
      <button
        data-testid="tombol-update"
        disabled={!syarat.boleh || !isConnected || isPending}
        onClick={() => void kirim()}
      >
        {t.lanjutan.tombol}
      </button>
      {isSuccess && <p>{t.lanjutan.terkirim}</p>}
      {error &&
        (error.kode === 'ditolak-pengguna' ? (
          <p className="catatan" data-testid="galat-update">
            {t.galat['ditolak-pengguna']}
          </p>
        ) : (
          <div className="merah" role="alert" data-testid="galat-update" data-kode={error.kode}>
            <p>{t.galat[error.kode]}</p>
            {error.rincian && <small className="mono">{error.rincian}</small>}
          </div>
        ))}
    </details>
  )
}
