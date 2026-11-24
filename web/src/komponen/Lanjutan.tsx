import { encodeFunctionData, formatGwei } from 'viem'
import { useAccount, useEstimateGas, useGasPrice, useReadContract, useWriteContract } from 'wagmi'
import { indeksAbi } from '../abi/IndeksCuaca'
import { useBahasa } from '../lib/bahasa'
import { bolehUpdate, type Ringkasan } from '../lib/indeks'
import { DATA_SUFFIX } from '../lib/wagmi'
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

/**
 * Bagian "lanjutan": siapa saja boleh memanggil update().
 * Tombol hanya aktif kalau aturan kontrak membolehkan, dibaca dari kontrak sendiri:
 * - bukan akhir pekan: `bursaTutup(waktu blok)`;
 * - sudah lewat 30 menit: `waktuUpdateTerakhir` (dari `ringkasan()`).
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
  const { writeContract, isPending, isSuccess, error } = useWriteContract()

  const gas = perkiraan.data ?? GAS_TERUKUR
  let teksBiaya = t.lanjutan.biayaTidakDiketahui
  if (hargaGas.data && eth.data) {
    const usd = (Number(gas * hargaGas.data) / 1e18) * (Number(eth.data[1]) / 1e8)
    teksBiaya =
      t.lanjutan.biaya((Number(gas) / 1e6).toFixed(1) + 'M', `$${usd.toFixed(3)}`) + ` · ${formatGwei(hargaGas.data)} gwei`
  }

  return (
    <details className="lanjutan">
      <summary>{t.lanjutan.judul}</summary>
      <p>{t.lanjutan.teks}</p>
      <p data-testid="biaya-update">{teksBiaya}</p>
      {!syarat.boleh && (
        <p className="catatan" data-testid="alasan-update">
          {syarat.alasan === 'akhir-pekan' ? t.lanjutan.akhirPekan : t.lanjutan.belum30Menit(syarat.sisaMenit)}
        </p>
      )}
      {!isConnected && <p className="catatan">{t.lanjutan.perluWallet}</p>}
      <button
        data-testid="tombol-update"
        disabled={!syarat.boleh || !isConnected || isPending}
        onClick={() =>
          writeContract({
            address: indeks,
            abi: indeksAbi,
            functionName: 'update',
            gas: (gas * 12n) / 10n,
            dataSuffix: DATA_SUFFIX,
          })
        }
      >
        {t.lanjutan.tombol}
      </button>
      {isSuccess && <p>{t.lanjutan.terkirim}</p>}
      {error && <p className="merah">{error.message.split('\n')[0]}</p>}
    </details>
  )
}
