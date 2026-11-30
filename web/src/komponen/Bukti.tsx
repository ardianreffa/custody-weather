import { useReadContracts } from 'wagmi'
import { indeksAbi } from '../abi/IndeksCuaca'
import { BUKTI_MAINNET as B, pendekkan, type TxBukti } from '../data/bukti'
import { JARINGAN } from '../konfigurasi'
import { formatWaktuUtc } from '../lib/indeks'
import { useBahasa } from '../lib/bahasa'

const angka = (n: number) => n.toLocaleString('en-US')

/** Tautan ke situs pihak lain (Basescan, Sourcify, alat Base): tab baru, tanpa perujuk. Tautan biasa (tinta). */
function Luar({ href, children, mono, judul }: { href: string; children: string; mono?: boolean; judul?: string }) {
  return (
    <a className={mono ? 'mono' : undefined} href={href} target="_blank" rel="noreferrer" title={judul}>
      {children}
    </a>
  )
}

/** Bukti hanya berlaku di Base mainnet (ada penjelajah, bukan simulasi). */
export function buktiBerlaku(): boolean {
  return JARINGAN.nama === 'base-mainnet' && !JARINGAN.simulasi && JARINGAN.penjelajah !== null
}

/**
 * BAGIAN "PROOF" / "BUKTI" (sesi 8E), di About sesudah daftar alamat kontrak.
 * Semua hash dan alamat dari src/data/bukti.ts (diperiksa di mainnet). Di fork lokal: hanya satu kalimat bahwa
 * bukti hanya ada di mainnet, TANPA tautan. Gaya: daftar bergaris yang sama dengan daftar alamat; hanya tinta,
 * tidak ada tombol, tidak ada warna baru.
 */
export function Bukti() {
  const { t } = useBahasa()
  const b = t.bukti
  const berlaku = buktiBerlaku()
  return (
    <div className="bukti" id="bukti" data-testid="bukti" aria-labelledby="judul-bukti">
      <h3 id="judul-bukti">{b.judul}</h3>
      {!berlaku ? (
        <p className="catatan" data-testid="bukti-hanya-mainnet">
          {b.hanyaMainnet}
        </p>
      ) : (
        <IsiBukti />
      )}
    </div>
  )
}

function IsiBukti() {
  const { t } = useBahasa()
  const b = t.bukti
  const bs = JARINGAN.penjelajah as string
  const tx = (x: TxBukti) => (
    <>
      <Luar mono href={`${bs}/tx/${x.hash}`} judul={x.hash}>
        {pendekkan(x.hash)}
      </Luar>{' '}
      <span className="catatan">{b.blok(angka(x.blok), x.waktuUtc)}</span>
    </>
  )
  const alamat = (a: string) => (
    <Luar mono href={`${bs}/address/${a}`}>
      {a}
    </Luar>
  )
  const u = B.ujiPemilik
  return (
    <>
      <p className="teks-baca">{b.pengantar}</p>

      <h4 data-testid="bukti-a">{b.kontrakJudul}</h4>
      <p className="teks-baca">{b.kontrakTeks}</p>
      {B.kontrak.map((k) => (
        <ul key={k.nama} className="daftar-alamat daftar-bukti" data-testid={`bukti-${k.nama}`}>
          <li>
            <span>{k.nama}</span> {alamat(k.alamat)}
          </li>
          <li>
            <span>{b.transaksiPasang}</span> {tx(k.pasang)}
          </li>
          <li>
            <span>{b.kodeLabel}</span>{' '}
            <Luar href={`${bs}/address/${k.alamat}#code`}>{b.kodeBasescan}</Luar> ·{' '}
            <Luar href={B.sourcify(k.alamat)}>{b.kodeSourcify}</Luar>
          </li>
        </ul>
      ))}
      <ul className="daftar-alamat daftar-bukti">
        <li>
          <span>{b.dipasangDari}</span> {alamat(B.pemasang)}
        </li>
      </ul>

      <h4 data-testid="bukti-b">{b.builderJudul}</h4>
      <p className="teks-baca">
        <strong data-testid="bukti-label-pemilik">{b.builderLabel}</strong> {b.builderTeks}
      </p>
      <ul className="daftar-alamat daftar-bukti" data-testid="bukti-builder">
        <li>
          <span>{b.wallet}</span> {alamat(u.wallet)}
        </li>
        <li>
          <span>{b.setor}</span> {tx(u.setor)}
          <br />
          <span className="catatan">
            {b.userOp}: <span className="mono">{u.setor.userOp}</span>
          </span>
        </li>
        <li>
          <span>{b.tarik}</span> {tx(u.tarik)}
          <br />
          <span className="catatan">
            {b.userOp}: <span className="mono">{u.tarik.userOp}</span>
          </span>
        </li>
      </ul>
      <p className="teks-baca">
        <strong>{b.caraJudul}</strong>
      </p>
      <ol className="teks-baca" data-testid="bukti-cara">
        {b.cara.map((c) => (
          <li key={c}>{c}</li>
        ))}
        <li>{b.caraAkhiran(B.akhiran)}</li>
        <li>
          {b.caraAlat} <Luar href={B.alatPemeriksa}>{b.alatPemeriksa}</Luar> (
          <Luar href={B.dokumenBase}>{b.dokumenBase}</Luar>)
        </li>
      </ol>

      {/* Sesi 9E: uji MetaMask oleh pemilik (builder code tidak menempel). */}
      <h4 data-testid="bukti-metamask-judul">{b.metaMaskJudul}</h4>
      <p className="teks-baca">
        <strong data-testid="bukti-label-pemilik-metamask">{b.builderLabel}</strong> {b.metaMaskTeks}
      </p>
      <ul className="daftar-alamat daftar-bukti" data-testid="bukti-metamask">
        <li>
          <span>{b.metaMaskWallet}</span> {alamat(B.ujiMetaMask.wallet)}
        </li>
        <li>
          <span>{b.metaMaskSetor}</span> {tx(B.ujiMetaMask.setor)}
        </li>
        <li>
          <span>{b.metaMaskTarik}</span> {tx(B.ujiMetaMask.tarik)}
        </li>
        <li>
          <span>{b.metaMaskDelegasi}</span> {alamat(B.ujiMetaMask.delegasi)}
        </li>
      </ul>
      <p className="teks-baca" data-testid="bukti-metamask-builder">
        {b.metaMaskBuilder}
      </p>

      <h4 data-testid="bukti-c">{b.botJudul}</h4>
      <p className="teks-baca">{b.botTeks}</p>
      <ul className="daftar-alamat daftar-bukti" data-testid="bukti-bot">
        <li>
          <span>{b.botWallet}</span> {alamat(B.bot)}
        </li>
        <li>
          <span>{b.botUpdatePertama}</span> {tx(B.updatePertama)}
        </li>
      </ul>
      <p className="catatan teks-baca">{b.botCatatan}</p>
      <p className="catatan teks-baca">{b.botJadwal}</p>

      {JARINGAN.indeks !== null && <AngkaHidup />}

      <p className="catatan teks-baca" data-testid="bukti-diperiksa">
        {b.diperiksa(B.diperiksa.tanggal, angka(B.diperiksa.blok))}
      </p>
    </>
  )
}

/** Dua angka dibaca langsung dari IndeksCuaca dengan SATU panggilan baca (multicall), kira-kira tiap menit.
 *  Tanpa eth_getLogs. */
function AngkaHidup() {
  const { t } = useBahasa()
  const b = t.bukti
  const alamatIndeks = JARINGAN.indeks!
  const baca = useReadContracts({
    allowFailure: false,
    contracts: [
      { address: alamatIndeks, abi: indeksAbi, functionName: 'nomorUpdate' },
      { address: alamatIndeks, abi: indeksAbi, functionName: 'waktuUpdateTerakhir' },
    ] as const,
    query: { refetchInterval: 60_000 },
  })
  let jumlah = '…'
  let terakhir = '…'
  if (baca.data) {
    jumlah = angka(Number(baca.data[0]))
    const w = Number(baca.data[1])
    terakhir = w === 0 ? b.belumAda : formatWaktuUtc(w)
  } else if (baca.error) {
    jumlah = terakhir = '—'
  }
  return (
    <>
      <h4 data-testid="bukti-d">{b.hidupJudul}</h4>
      <ul className="daftar-alamat daftar-bukti" data-testid="bukti-hidup">
        <li>
          <span>{b.jumlahUpdate}</span> <span className="mono" data-testid="bukti-jumlah-update">{jumlah}</span>
        </li>
        <li>
          <span>{b.updateTerakhir}</span> <span className="mono" data-testid="bukti-update-terakhir">{terakhir}</span>
        </li>
      </ul>
      <p className="catatan teks-baca">{baca.error ? b.gagalHidup : b.sumberHidup}</p>
    </>
  )
}
