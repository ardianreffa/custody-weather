import { useState } from 'react'
import { useConfig } from 'wagmi'
import { readContract } from '@wagmi/core'
import { formatUnits } from 'viem'
import { pintuAbi } from '../abi/PintuCuaca'
import { spokeAbi } from '../abi/luar'
import { useBahasa } from '../lib/bahasa'
import { useAtomik, type HasilAtomik } from '../lib/atomik'
import { kenaliGalat, periksaJumlahSetor, susunPaketSetor, type KodeGalat } from '../lib/dompet'
import { formatUsdcTeliti, formatWaktuUtc, type Ringkasan } from '../lib/indeks'
import { kirimPaketSetor, kirimPernyataan, simulasikanPaket } from '../lib/setor'
import type { DataDompet, Dompet } from '../lib/useDompet'
import { JARINGAN } from '../konfigurasi'

type Tahap = 'isi' | 'cek-gerbang' | 'simulasi' | 'wallet' | 'hasil'
type Pesan =
  | { jenis: 'berhasil'; posisi: bigint | null; hash: string | null }
  | { jenis: 'gagal-simulasi'; kode: KodeGalat; rincian: string }
  | { jenis: 'gagal-terkirim'; hash: string | null }
  | { jenis: 'galat'; kode: KodeGalat; rincian: string }
  | { jenis: 'gerbang-berubah' }

/**
 * Layar 3 — Setor lewat pintu (rancangan-tampilan.md Bagian 2):
 * 1. wallet tanpa paket atomik DITOLAK sejak awal (formulir tidak ditampilkan sama sekali);
 * 2. bolehSetor() dibaca sebelum mengirim apa pun;
 * 3. kalau sirene menyala: penjelasan risiko, nyatakanPahamRisiko() sebagai transaksi tersendiri, hitung mundur dari waktu blok;
 * 4. paket [cek(), approve pas, supply(7, jumlah, pengguna)] lewat wallet_sendCalls dengan atomicRequired: true.
 */
export function Setor({ data, r, atomik }: { data: DataDompet; r: Ringkasan; atomik: HasilAtomik | null }) {
  const { t } = useBahasa()
  return (
    <section id="setor" className="bagian-aksi" aria-labelledby="judul-setor" data-testid="bagian-setor">
      <h2 id="judul-setor" className="judul-bagian">
        {t.setor.judul}
      </h2>
      <p className="teks-baca">{t.setor.intro}</p>
      {/* Ringkasan status/skor/saham bermasalah/pool lemah ada di RingkasCuaca.tsx, di kolom kanan (selalu terlihat). */}
      <p className="kalimat-tetap" data-testid="bukan-jaminan">
        <strong>{t.setor.tidakJaminanA}</strong> {t.setor.tidakJaminanB}
      </p>

      {data.keadaan === 'tidak-tersambung' && <p className="catatan">{t.setor.perluWallet}</p>}
      {data.keadaan !== 'tidak-tersambung' && atomik === 'memeriksa' && <p className="catatan">{t.setor.memeriksaAtomik}</p>}
      {data.keadaan !== 'tidak-tersambung' && atomik === 'tidak' && (
        <p className="kotak-peringatan merah" role="alert" data-testid="setor-ditolak-atomik">
          {t.setor.ditolakAtomik}
        </p>
      )}
      {data.keadaan === 'siap' && atomik === 'ya' && <FormulirSetor d={data.d} r={r} muatUlang={data.muatUlang} />}
    </section>
  )
}

function FormulirSetor({ d, r, muatUlang }: { d: Dompet; r: Ringkasan; muatUlang: () => Promise<unknown> }) {
  const { t } = useBahasa()
  const config = useConfig()
  const [teks, setTeks] = useState('')
  const [tahap, setTahap] = useState<Tahap>('isi')
  const [pesan, setPesan] = useState<Pesan | null>(null)
  const [catatanSimulasi, setCatatanSimulasi] = useState(false)

  const cekJumlah = periksaJumlahSetor(teks, d.saldo, d.ruang)
  const alasan: string[] = []
  if (!cekJumlah.ok) alasan.push(t.setor.alasan[cekJumlah.alasan])
  if (!d.spokeAktif || d.spokeBerhenti) alasan.push(t.setor.alasan['spoke-berhenti'])
  if (!d.boleh) alasan.push(t.setor.alasan['gerbang-tertutup'])
  if (tahap !== 'isi') alasan.push(t.setor.alasan.sibuk)
  const bisa = alasan.length === 0 && cekJumlah.ok

  const maks = d.ruang === null || d.saldo < d.ruang ? d.saldo : d.ruang

  async function setor() {
    if (!cekJumlah.ok) return
    const jumlah = cekJumlah.jumlah
    setPesan(null)
    setCatatanSimulasi(false)
    try {
      // 1. Baca ulang pintu tepat sebelum mengirim (jawaban bisa berubah sejak layar terakhir diperbarui).
      setTahap('cek-gerbang')
      const [boleh] = await readContract(config, { address: JARINGAN.pintu!, abi: pintuAbi, functionName: 'bolehSetor', args: [d.alamat] })
      if (!boleh) {
        setPesan({ jenis: 'gerbang-berubah' })
        return
      }
      // 2. Simulasi seluruh paket dari alamat wallet: kegagalan terlihat sebelum membayar gas.
      setTahap('simulasi')
      const sim = await simulasikanPaket(config, susunPaketSetor(JARINGAN, jumlah, d.alamat), d.alamat)
      if (sim.jenis === 'gagal') {
        setPesan({ jenis: 'gagal-simulasi', kode: sim.kode, rincian: sim.rincian })
        return
      }
      setCatatanSimulasi(sim.jenis === 'tidak-tersedia')
      // 3. Satu permintaan wallet_sendCalls, atomicRequired: true.
      setTahap('wallet')
      const hasil = await kirimPaketSetor(config, { jumlah, pengguna: d.alamat, atomik: 'ya', terkirim: () => setTahap('hasil') })
      await muatUlang()
      if (hasil.berhasil) {
        const posisi = await bacaPosisi()
        setPesan({ jenis: 'berhasil', posisi, hash: hasil.hashTransaksi })
        setTeks('')
      } else setPesan({ jenis: 'gagal-terkirim', hash: hasil.hashTransaksi })
    } catch (e) {
      const g = kenaliGalat(e)
      setPesan({ jenis: 'galat', ...g })
    } finally {
      setTahap('isi')
    }
  }

  async function bacaPosisi(): Promise<bigint | null> {
    try {
      return await readContract(config, {
        address: JARINGAN.mag7Spoke,
        abi: spokeAbi,
        functionName: 'getUserSuppliedAssets',
        args: [JARINGAN.reserveUsdc, d.alamat],
      })
    } catch {
      return null
    }
  }

  return (
    <>
      {d.siaga && <PanelRisiko d={d} r={r} muatUlang={muatUlang} />}
      <form
        className="formulir"
        onSubmit={(e) => {
          e.preventDefault()
          if (bisa) void setor()
        }}
      >
        <label htmlFor="jumlah-setor">{t.setor.jumlah}</label>
        <div className="baris-masukan">
          <input
            id="jumlah-setor"
            className="mono"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            data-testid="masukan-setor"
          />
          <button type="button" onClick={() => setTeks(formatUnits(maks, 6))} disabled={maks === 0n}>
            {t.setor.maks}
          </button>
          <button
            type="button"
            className="tombol-utama tombol-setor"
            disabled={!bisa}
            onClick={() => bisa && void setor()}
            data-testid="tombol-setor"
            data-siap={bisa ? 'ya' : 'tidak'}
          >
            {t.setor.tombol}
          </button>
        </div>
        {alasan.length > 0 && teks !== '' && (
          <div className="catatan" data-testid="alasan-setor">
            {t.setor.alasanJudul}
            <ul>
              {alasan.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        )}
        {alasan.length > 0 && teks === '' && !d.boleh && (
          <p className="catatan" data-testid="alasan-setor">
            {t.setor.alasan['gerbang-tertutup']}
          </p>
        )}
      </form>
      {/* Sesi 8A: penjelasan jujur tentang izin USDC yang bisa ditambahkan wallet sendiri (bukti: TODO-akhir.md 1c). */}
      <div className="kotak-catatan" data-testid="catatan-izin-wallet">
        <p>
          <strong>{t.setor.izinWalletJudul}</strong>
        </p>
        <p>{t.setor.izinWallet}</p>
        <p>{t.setor.izinWalletEth}</p>
      </div>
      <p className="catatan">{t.setor.periksaAlamat(JARINGAN.pintu!, JARINGAN.usdc, JARINGAN.mag7Spoke)}</p>
      <div aria-live="polite" data-testid="hasil-setor" data-tahap={tahap} data-pesan={pesan?.jenis ?? ''}>
        {tahap !== 'isi' && <p className="kotak-proses">{t.setor.tahap[tahap]}</p>}
        {catatanSimulasi && <p className="catatan">{t.setor.simulasiTidakTersedia}</p>}
        {pesan && <TampilPesan p={pesan} />}
      </div>
    </>
  )
}

function TampilPesan({ p }: { p: Pesan }) {
  const { t } = useBahasa()
  switch (p.jenis) {
    case 'berhasil':
      return (
        <p className="kotak-hasil hijau">
          {t.setor.berhasil(p.posisi === null ? '—' : formatUsdcTeliti(p.posisi))} <TautanTx hash={p.hash} />
        </p>
      )
    case 'gagal-simulasi':
      return (
        <div className="kotak-hasil merah">
          <p>
            {t.setor.gagalSimulasi} {t.galat[p.kode]}
          </p>
          <small className="mono">{p.rincian}</small>
        </div>
      )
    case 'gagal-terkirim':
      return (
        <div className="kotak-hasil merah">
          <p>{t.setor.gagalTerkirim}</p>
          <p className="catatan">{t.setor.catatanR4}</p>
          <TautanTx hash={p.hash} />
        </div>
      )
    case 'gerbang-berubah':
      return <p className="kotak-hasil merah">{t.setor.gerbangBerubah}</p>
    case 'galat':
      return p.kode === 'ditolak-pengguna' ? (
        <p className="catatan">{t.galat['ditolak-pengguna']}</p>
      ) : (
        <div className="kotak-hasil merah">
          <p>{t.galat[p.kode]}</p>
          <small className="mono">{p.rincian}</small>
        </div>
      )
  }
}

export function TautanTx({ hash }: { hash: string | null }) {
  const { t } = useBahasa()
  if (!hash) return null
  const pendek = `${hash.slice(0, 10)}…${hash.slice(-6)}`
  return (
    <span className="catatan">
      {t.setor.transaksi}:{' '}
      {JARINGAN.penjelajah ? (
        <a className="mono" href={`${JARINGAN.penjelajah}/tx/${hash}`} target="_blank" rel="noreferrer">
          {pendek}
        </a>
      ) : (
        <span className="mono" title={hash}>
          {pendek}
        </span>
      )}
    </span>
  )
}

/** Langkah 4: sirene menyala. Penjelasan risiko, pernyataan sebagai transaksi tersendiri, lalu hitung mundur. */
function PanelRisiko({ d, r, muatUlang }: { d: Dompet; r: Ringkasan; muatUlang: () => Promise<unknown> }) {
  const { t } = useBahasa()
  const config = useConfig()
  // Menentukan jalur pengiriman (paket dengan cap builder code, atau transaksi biasa); lihat lib/setor.ts pilihJalur.
  const atomik = useAtomik()
  const [dibaca, setDibaca] = useState(false)
  const [mengirim, setMengirim] = useState(false)
  const [galat, setGalat] = useState<{ kode: KodeGalat; rincian: string } | null>(null)
  const p = d.pernyataan

  async function nyatakan() {
    setGalat(null)
    setMengirim(true)
    try {
      const h = await kirimPernyataan(config, d.alamat, atomik)
      if (!h.berhasil) setGalat({ kode: 'tidak-diketahui', rincian: t.risiko.gagal })
      await muatUlang()
    } catch (e) {
      setGalat(kenaliGalat(e))
    } finally {
      setMengirim(false)
    }
  }

  return (
    <div className="panel-risiko" role="region" aria-labelledby="judul-risiko" data-testid="panel-risiko">
      <h3 id="judul-risiko">{t.risiko.judul}</h3>
      <ul>
        <li>{t.risiko.artiSiaga}</li>
        <li>{t.risiko.angka(r.skor, r.jumlahBermasalah, r.jumlahSegar, r.jumlahPoolLemah)}</li>
        <li>{t.risiko.duaArah}</li>
        <li>{t.risiko.publik}</li>
        <li>
          <strong>{t.risiko.bukanNasihat}</strong>
        </li>
      </ul>

      {(p.jenis === 'belum' || p.jenis === 'kedaluwarsa') && (
        <>
          {p.jenis === 'kedaluwarsa' && <p className="catatan">{t.risiko.kedaluwarsa(formatWaktuUtc(p.berlakuSampai))}</p>}
          <label className="centang">
            <input type="checkbox" checked={dibaca} onChange={(e) => setDibaca(e.target.checked)} data-testid="centang-risiko" />{' '}
            {t.risiko.centang}
          </label>
          <p>
            <button className="tombol-utama" disabled={!dibaca || mengirim} onClick={() => void nyatakan()} data-testid="tombol-pernyataan">
              {t.risiko.tombol}
            </button>
          </p>
          <p className="catatan">{t.risiko.catatanTombol}</p>
          {mengirim && <p className="kotak-proses">{t.risiko.mengirim}</p>}
        </>
      )}

      {p.jenis === 'menunggu' && (
        <div className="hitung-mundur" data-testid="hitung-mundur" data-sisa={p.sisaDetik} aria-live="polite">
          <p>
            <strong>{t.risiko.menunggu(p.sisaDetik)}</strong>
          </p>
          <p className="catatan">{JARINGAN.simulasi ? t.risiko.catatanWaktuFork : t.risiko.catatanWaktu}</p>
        </div>
      )}

      {p.jenis === 'berlaku' && (
        <p className="kotak-hasil hijau" data-testid="pernyataan-berlaku">
          {t.risiko.berlaku(formatWaktuUtc(p.berlakuSampai))}
        </p>
      )}

      {galat && (
        <div className="kotak-hasil merah" role="alert">
          <p>{galat.kode === 'tidak-diketahui' ? t.risiko.gagal : t.galat[galat.kode]}</p>
          <small className="mono">{galat.rincian}</small>
        </div>
      )}
    </div>
  )
}
