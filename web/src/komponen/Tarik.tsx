import { useState } from 'react'
import { useConfig } from 'wagmi'
import { readContract } from '@wagmi/core'
import { spokeAbi } from '../abi/luar'
import { useBahasa } from '../lib/bahasa'
import { useAtomik } from '../lib/atomik'
import { jumlahTarik, kenaliGalat, periksaJumlahTarik, saranTarikSemua, type KodeGalat } from '../lib/dompet'
import { formatUsdcTeliti, formatUsdcTepat } from '../lib/indeks'
import { kirimTarik } from '../lib/setor'
import type { DataDompet, Dompet } from '../lib/useDompet'
import { JARINGAN } from '../konfigurasi'
import { TautanTx } from './Setor'

/**
 * Tarik dana LANGSUNG dari Aave Mag-7 Spoke, TIDAK lewat pintu: Spoke.withdraw(7, jumlah, pengguna) dari
 * repo resmi aave/aave-v4. Pintu tidak terlibat sama sekali. Ditampilkan dengan jujur bahwa penarikan bisa gagal.
 * Tidak butuh paket atomik (hanya satu panggilan), jadi tidak bergantung pada pemeriksaan atomik.
 */
export function Tarik({ data }: { data: DataDompet }) {
  const { t } = useBahasa()
  return (
    <section id="tarik" className="bagian-aksi" aria-labelledby="judul-tarik" data-testid="bagian-tarik">
      <h2 id="judul-tarik" className="judul-bagian">
        {t.tarik.judul}
      </h2>
      <p className="teks-baca">{t.tarik.intro}</p>
      {data.keadaan === 'tidak-tersambung' && <p className="catatan">{t.tarik.perluWallet}</p>}
      {data.keadaan === 'siap' && <FormulirTarik d={data.d} muatUlang={data.muatUlang} />}
    </section>
  )
}

type Pesan =
  | { jenis: 'berhasil'; posisi: bigint | null; hash: string | null }
  | { jenis: 'gagal'; hash: string | null }
  | { jenis: 'galat'; kode: KodeGalat; rincian: string }

function FormulirTarik({ d, muatUlang }: { d: Dompet; muatUlang: () => Promise<unknown> }) {
  const { t } = useBahasa()
  const config = useConfig()
  // Menentukan jalur pengiriman (paket dengan cap builder code, atau transaksi biasa); lihat lib/setor.ts pilihJalur.
  const atomik = useAtomik()
  const [teks, setTeks] = useState('')
  const [semua, setSemua] = useState(false)
  const [sibuk, setSibuk] = useState(false)
  const [pesan, setPesan] = useState<Pesan | null>(null)

  const cek = periksaJumlahTarik(teks, d.posisi, semua)
  // Sesi 8A: jumlah yang diketik = posisi atau sedikit di atasnya → sarankan "Tarik semuanya".
  const saran = !semua && saranTarikSemua(teks, d.posisi)
  const alasan: string[] = []
  if (d.posisi === 0n) alasan.push(t.tarik.tidakAdaPosisi)
  else if (!cek.ok) alasan.push(t.setor.alasan[cek.alasan])
  if (cek.ok && cek.jumlah > d.likuiditas) alasan.push(t.tarik.likuiditasKurang(formatUsdcTepat(d.likuiditas)))
  if (sibuk) alasan.push(t.setor.alasan.sibuk)
  const bisa = alasan.length === 0 && cek.ok

  async function tarik() {
    if (!cek.ok) return
    setPesan(null)
    setSibuk(true)
    try {
      const h = await kirimTarik(config, { jumlah: jumlahTarik(cek.jumlah, semua), pengguna: d.alamat, atomik })
      await muatUlang()
      if (h.berhasil) {
        const posisi = await readContract(config, {
          address: JARINGAN.mag7Spoke,
          abi: spokeAbi,
          functionName: 'getUserSuppliedAssets',
          args: [JARINGAN.reserveUsdc, d.alamat],
        }).catch(() => null)
        setPesan({ jenis: 'berhasil', posisi, hash: h.hash })
        setTeks('')
        setSemua(false)
      } else setPesan({ jenis: 'gagal', hash: h.hash })
    } catch (e) {
      setPesan({ jenis: 'galat', ...kenaliGalat(e) })
    } finally {
      setSibuk(false)
    }
  }

  return (
    <>
      <p className="kotak-peringatan" data-testid="tarik-bisa-gagal">
        {t.tarik.jujur(formatUsdcTepat(d.likuiditas))}
      </p>
      <p>
        {/* Angka teliti (sampai 6 desimal), supaya 0.999999 tidak tampil sebagai "1.00". */}
        {t.tarik.posisi}:{' '}
        <strong className="mono" data-testid="posisi-tarik">
          {formatUsdcTeliti(d.posisi)}
        </strong>
      </p>
      <form
        className="formulir"
        onSubmit={(e) => {
          e.preventDefault()
          if (bisa) void tarik()
        }}
      >
        <label htmlFor="jumlah-tarik">{t.tarik.jumlah}</label>
        <div className="baris-masukan">
          <input
            id="jumlah-tarik"
            className="mono"
            inputMode="decimal"
            autoComplete="off"
            placeholder={semua ? t.tarik.semuaKotak : '0.00'}
            value={semua ? '' : teks}
            disabled={semua}
            aria-describedby={semua ? 'penjelasan-tarik-semua' : saran ? 'saran-tarik-semua' : undefined}
            onChange={(e) => setTeks(e.target.value)}
            data-testid="masukan-tarik"
          />
          <button type="button" disabled={!bisa} onClick={() => bisa && void tarik()} data-testid="tombol-tarik">
            {t.tarik.tombol}
          </button>
        </div>
        <label className="centang">
          <input type="checkbox" checked={semua} onChange={(e) => setSemua(e.target.checked)} data-testid="tarik-semua" /> {t.tarik.semua}
        </label>
        {semua && d.posisi > 0n && (
          <p className="catatan" id="penjelasan-tarik-semua" data-testid="tarik-semua-penjelasan">
            {t.tarik.semuaPenjelasan(formatUsdcTeliti(d.posisi))}
          </p>
        )}
        {saran && (
          <div className="kotak-saran" id="saran-tarik-semua" data-testid="saran-tarik-semua">
            <p>{t.tarik.saranSemua}</p>
            <button type="button" className="tombol-teks" onClick={() => setSemua(true)} data-testid="pakai-tarik-semua">
              {t.tarik.pakaiSemua}
            </button>
          </div>
        )}
        {alasan.length > 0 && (teks !== '' || semua || d.posisi === 0n) && (
          <ul className="catatan" data-testid="alasan-tarik">
            {alasan.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
      </form>
      <div aria-live="polite" data-testid="hasil-tarik" data-pesan={pesan?.jenis ?? ''}>
        {sibuk && <p className="kotak-proses">{t.tarik.mengirim}</p>}
        {pesan?.jenis === 'berhasil' && (
          <p className="kotak-hasil hijau">
            {t.tarik.berhasil(pesan.posisi === null ? '—' : formatUsdcTeliti(pesan.posisi))} <TautanTx hash={pesan.hash} />
          </p>
        )}
        {pesan?.jenis === 'gagal' && (
          <p className="kotak-hasil merah">
            {t.tarik.gagal} <TautanTx hash={pesan.hash} />
          </p>
        )}
        {pesan?.jenis === 'galat' &&
          (pesan.kode === 'ditolak-pengguna' ? (
            <p className="catatan">{t.galat['ditolak-pengguna']}</p>
          ) : (
            <div className="kotak-hasil merah">
              <p>
                {t.tarik.gagal} {t.galat[pesan.kode]}
              </p>
              <small className="mono">{pesan.rincian}</small>
            </div>
          ))}
      </div>
    </>
  )
}
