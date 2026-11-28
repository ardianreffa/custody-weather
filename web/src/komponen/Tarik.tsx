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
import { JEJAK_AWAL, KartuHasil, LangkahTransaksi, TautanTx, type Jejak } from './Transaksi'

/**
 * TAB TARIK di meja kasir. Tarik dana LANGSUNG dari Aave Mag-7 Spoke, TIDAK lewat pintu: Spoke.withdraw(7, jumlah,
 * pengguna) dari repo resmi aave/aave-v4. Pintu tidak terlibat sama sekali.
 * Selalu terlihat (tidak dilipat): "Penarikan bisa gagal" (dengan angka likuiditas kalau wallet tersambung).
 * Tidak butuh paket atomik (hanya satu panggilan), jadi tidak bergantung pada pemeriksaan atomik.
 */
export function Tarik({ data, hidden = false }: { data: DataDompet; hidden?: boolean }) {
  const { t } = useBahasa()
  return (
    <section id="tarik" className="tab-isi" role="tabpanel" aria-labelledby="tab-tarik" hidden={hidden} tabIndex={0} data-testid="bagian-tarik">
      <h4 className="judul-tab-isi">{t.tarik.judul}</h4>
      <p className="kotak-peringatan" data-testid="tarik-bisa-gagal">
        {data.keadaan === 'siap' ? t.tarik.jujur(formatUsdcTepat(data.d.likuiditas)) : t.tarik.jujurUmum}
      </p>
      {data.keadaan === 'tidak-tersambung' && <p className="catatan">{t.tarik.perluWallet}</p>}
      {data.keadaan === 'siap' && <FormulirTarik d={data.d} muatUlang={data.muatUlang} />}
      <details className="rincian-meja" data-testid="rincian-tarik">
        <summary>{t.meja.rincian}</summary>
        <p className="teks-baca">{t.tarik.intro}</p>
        <p className="catatan">Aave Mag-7 Spoke: <span className="mono">{JARINGAN.mag7Spoke}</span></p>
      </details>
    </section>
  )
}

type Pesan =
  | { jenis: 'berhasil'; jumlah: bigint | 'semua'; posisi: bigint | null; hash: string | null }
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
  const [jejak, setJejak] = useState<Jejak>(JEJAK_AWAL)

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
    setJejak({ langkah: 1, akhir: null })
    // simulasi selesai → langkah 2 (wallet); wallet mengirim → langkah 3 (blockchain)
    const tahap = (k: 'wallet' | 'rantai') => setJejak({ langkah: k === 'wallet' ? 2 : 3, akhir: null })
    try {
      const h = await kirimTarik(config, { jumlah: jumlahTarik(cek.jumlah, semua), pengguna: d.alamat, tahap, atomik })
      await muatUlang()
      if (h.berhasil) {
        const posisi = await readContract(config, {
          address: JARINGAN.mag7Spoke,
          abi: spokeAbi,
          functionName: 'getUserSuppliedAssets',
          args: [JARINGAN.reserveUsdc, d.alamat],
        }).catch(() => null)
        setPesan({ jenis: 'berhasil', jumlah: semua ? 'semua' : cek.jumlah, posisi, hash: h.hash })
        setJejak({ langkah: 3, akhir: 'selesai' })
        setTeks('')
        setSemua(false)
      } else {
        setPesan({ jenis: 'gagal', hash: h.hash })
        setJejak((j) => ({ ...j, akhir: 'gagal' }))
      }
    } catch (e) {
      setPesan({ jenis: 'galat', ...kenaliGalat(e) })
      setJejak((j) => ({ ...j, akhir: 'gagal' }))
    } finally {
      setSibuk(false)
    }
  }

  return (
    <>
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
        {/* SATU tombol aksi jingga di tab ini: jingga pudar + alasan tertulis saat belum bisa, jingga penuh saat bisa. */}
        <button
          type="button"
          className="tombol-utama tombol-aksi"
          disabled={!bisa}
          aria-describedby={bisa ? undefined : 'alasan-tarik'}
          onClick={() => bisa && void tarik()}
          data-testid="tombol-tarik"
          data-siap={bisa ? 'ya' : 'tidak'}
        >
          {t.tarik.tombol}
        </button>
        {alasan.length > 0 && (
          <div className="alasan-aksi" id="alasan-tarik">
            {t.setor.alasanJudulTarik}
            <ul data-testid="alasan-tarik">
              {alasan.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        )}
      </form>
      <LangkahTransaksi jejak={jejak} testid="langkah-tarik" />
      <div aria-live="polite" data-testid="hasil-tarik" data-pesan={pesan?.jenis ?? ''}>
        {sibuk && <p className="kotak-proses">{t.tarik.mengirim}</p>}
        {pesan?.jenis === 'berhasil' && (
          <KartuHasil
            judul={t.meja.hasilTarik}
            jumlah={pesan.jumlah === 'semua' ? t.meja.hasilSemua : formatUsdcTeliti(pesan.jumlah)}
            posisi={pesan.posisi === null ? '—' : formatUsdcTeliti(pesan.posisi)}
            hash={pesan.hash}
            testid="kartu-hasil-tarik"
          />
        )}
        {pesan?.jenis === 'gagal' && (
          <div className="kotak-hasil merah">
            <p>{t.tarik.gagal}</p>
            <TautanTx hash={pesan.hash} />
          </div>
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
