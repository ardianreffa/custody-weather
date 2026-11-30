import { useState } from 'react'
import { useConfig } from 'wagmi'
import { readContract } from '@wagmi/core'
import { formatUnits } from 'viem'
import { pintuAbi } from '../abi/PintuCuaca'
import { spokeAbi } from '../abi/luar'
import { useBahasa } from '../lib/bahasa'
import { useAtomik, type HasilAtomik } from '../lib/atomik'
import { kenaliGalat, periksaJumlahSetor, susunPaketSetor, type KodeGalat } from '../lib/dompet'
import { formatUsdcTeliti, formatUsdcTepat, formatWaktuUtc, type Ringkasan } from '../lib/indeks'
import { kirimPaketSetor, kirimPernyataan, simulasikanPaket } from '../lib/setor'
import { pastikanBase } from '../lib/jaringan'
import type { DataDompet, Dompet } from '../lib/useDompet'
import { JARINGAN } from '../konfigurasi'
import { JEJAK_AWAL, KartuHasil, LangkahTransaksi, TautanTx, type Jejak } from './Transaksi'

type Tahap = 'isi' | 'cek-gerbang' | 'simulasi' | 'wallet' | 'hasil'
type Pesan =
  | { jenis: 'berhasil'; jumlah: bigint; posisi: bigint | null; hash: string | null }
  | { jenis: 'gagal-simulasi'; kode: KodeGalat; rincian: string }
  | { jenis: 'gagal-terkirim'; hash: string | null }
  | { jenis: 'galat'; kode: KodeGalat; rincian: string }
  | { jenis: 'gerbang-berubah' }

/**
 * TAB SETOR di meja kasir (rancangan-tampilan.md Bagian 2; susunan sesi 8B):
 * 1. wallet tanpa paket atomik DITOLAK sejak awal (formulir tidak ditampilkan sama sekali);
 * 2. bolehSetor() dibaca sebelum mengirim apa pun;
 * 3. kalau sirene menyala: penjelasan risiko, nyatakanPahamRisiko() sebagai transaksi tersendiri, hitung mundur dari waktu blok;
 * 4. paket [cek(), approve pas, supply(7, jumlah, pengguna)] lewat wallet_sendCalls dengan atomicRequired: true.
 * Selalu terlihat (tidak dilipat): "Passing the gate is not a guarantee of safety" dan catatan "Unlimited USDC".
 * Dilipat di "See details": penjelasan paket tiga langkah, rincian gerbang, dan deretan alamat kontrak.
 */
export function Setor({ data, r, atomik, hidden = false }: { data: DataDompet; r: Ringkasan; atomik: HasilAtomik | null; hidden?: boolean }) {
  const { t } = useBahasa()
  return (
    <section id="setor" className="tab-isi" role="tabpanel" aria-labelledby="tab-setor" hidden={hidden} tabIndex={0} data-testid="bagian-setor">
      <h4 className="judul-tab-isi">{t.setor.judul}</h4>
      {/* Ringkasan status/skor/saham bermasalah/pool lemah ada di RingkasCuaca.tsx, di samping panel (selalu terlihat). */}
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

      <details className="rincian-meja" data-testid="rincian-setor">
        <summary>{t.meja.rincian}</summary>
        <p className="teks-baca">{t.setor.intro}</p>
        {data.keadaan === 'siap' && <DaftarGerbang data={data} />}
        <p className="catatan" data-testid="alamat-setor">
          {t.setor.periksaAlamat(JARINGAN.pintu ?? '—', JARINGAN.usdc, JARINGAN.mag7Spoke)}
        </p>
      </details>
    </section>
  )
}

/** Rincian yang dulu ada di daftar "Your position": sisa ruang, pernyataan risiko, jawaban gerbang, alamat wallet. */
function DaftarGerbang({ data }: { data: Extract<DataDompet, { keadaan: 'siap' }> }) {
  const { t } = useBahasa()
  const d = data.d
  return (
    <>
      <dl className="daftar-dompet">
        <div>
          <dt>{t.dompet.ruang}</dt>
          <dd className="mono" data-testid="ruang-setor">
            {d.ruang === null ? t.dompet.tanpaBatas : formatUsdcTepat(d.ruang)}
          </dd>
        </div>
        <div>
          <dt>{t.dompet.pernyataan}</dt>
          <dd data-testid="keadaan-pernyataan" data-jenis={d.pernyataan.jenis}>
            {teksPernyataan(t, d)}
          </dd>
        </div>
        <div>
          <dt>{t.dompet.boleh}</dt>
          <dd data-testid="boleh-setor" data-boleh={String(d.boleh)} className={d.boleh ? '' : 'merah'}>
            {!d.boleh ? t.dompet.bolehTidak : d.siaga ? t.dompet.bolehYaPernyataan : t.dompet.bolehYaPadam}
          </dd>
        </div>
      </dl>
      <p className="catatan">
        {t.dompet.catatanAlamat} <span className="mono">{d.alamat}</span>
      </p>
    </>
  )
}

function teksPernyataan(t: ReturnType<typeof useBahasa>['t'], d: Dompet): string {
  const p = d.pernyataan
  switch (p.jenis) {
    case 'belum':
      return t.dompet.pernyataanBelum
    case 'menunggu':
      return t.dompet.pernyataanMenunggu(p.sisaDetik)
    case 'berlaku':
      return t.dompet.pernyataanBerlaku(formatWaktuUtc(p.berlakuSampai))
    case 'kedaluwarsa':
      return t.dompet.pernyataanKedaluwarsa(formatWaktuUtc(p.berlakuSampai))
  }
}

function FormulirSetor({ d, r, muatUlang }: { d: Dompet; r: Ringkasan; muatUlang: () => Promise<unknown> }) {
  const { t } = useBahasa()
  const config = useConfig()
  const [teks, setTeks] = useState('')
  const [tahap, setTahap] = useState<Tahap>('isi')
  const [pesan, setPesan] = useState<Pesan | null>(null)
  const [jejak, setJejak] = useState<Jejak>(JEJAK_AWAL)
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
    // Langkah 1 (simulasi) mencakup membaca ulang gerbang dan mensimulasikan seluruh paket.
    setJejak({ langkah: 1, akhir: null })
    const gagal = () => setJejak((j) => ({ ...j, akhir: 'gagal' }))
    try {
      // 0. Sesi 9E: wallet harus di Base. Kalau belum, wallet diminta pindah SEKARANG (saat tombol ditekan).
      await pastikanBase(config)
      // 1. Baca ulang pintu tepat sebelum mengirim (jawaban bisa berubah sejak layar terakhir diperbarui).
      setTahap('cek-gerbang')
      const [boleh] = await readContract(config, { address: JARINGAN.pintu!, abi: pintuAbi, functionName: 'bolehSetor', args: [d.alamat] })
      if (!boleh) {
        setPesan({ jenis: 'gerbang-berubah' })
        gagal()
        return
      }
      // 2. Simulasi seluruh paket dari alamat wallet: kegagalan terlihat sebelum membayar gas.
      setTahap('simulasi')
      const sim = await simulasikanPaket(config, susunPaketSetor(JARINGAN, jumlah, d.alamat), d.alamat)
      if (sim.jenis === 'gagal') {
        setPesan({ jenis: 'gagal-simulasi', kode: sim.kode, rincian: sim.rincian })
        gagal()
        return
      }
      setCatatanSimulasi(sim.jenis === 'tidak-tersedia')
      // 3. Satu permintaan wallet_sendCalls, atomicRequired: true.
      setTahap('wallet')
      setJejak({ langkah: 2, akhir: null })
      const hasil = await kirimPaketSetor(config, {
        jumlah,
        pengguna: d.alamat,
        atomik: 'ya',
        terkirim: () => {
          setTahap('hasil')
          setJejak({ langkah: 3, akhir: null })
        },
      })
      await muatUlang()
      if (hasil.berhasil) {
        const posisi = await bacaPosisi()
        setPesan({ jenis: 'berhasil', jumlah, posisi, hash: hasil.hashTransaksi })
        setJejak({ langkah: 3, akhir: 'selesai' })
        setTeks('')
      } else {
        setPesan({ jenis: 'gagal-terkirim', hash: hasil.hashTransaksi })
        gagal()
      }
    } catch (e) {
      const g = kenaliGalat(e)
      setPesan({ jenis: 'galat', ...g })
      gagal()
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
        </div>
        {/* SATU tombol aksi jingga di tab ini: jingga pudar + alasan tertulis saat belum bisa, jingga penuh saat bisa. */}
        <button
          type="button"
          className="tombol-utama tombol-setor tombol-aksi"
          disabled={!bisa}
          aria-describedby={bisa ? undefined : 'alasan-setor'}
          onClick={() => bisa && void setor()}
          data-testid="tombol-setor"
          data-siap={bisa ? 'ya' : 'tidak'}
        >
          {t.setor.tombol}
        </button>
        {alasan.length > 0 && (
          <div className="alasan-aksi" id="alasan-setor" data-testid="alasan-setor">
            {t.setor.alasanJudul}
            <ul>
              {alasan.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        )}
      </form>
      <LangkahTransaksi jejak={jejak} testid="langkah-setor" />
      <div aria-live="polite" data-testid="hasil-setor" data-tahap={tahap} data-pesan={pesan?.jenis ?? ''}>
        {tahap !== 'isi' && <p className="kotak-proses">{t.setor.tahap[tahap]}</p>}
        {catatanSimulasi && <p className="catatan">{t.setor.simulasiTidakTersedia}</p>}
        {pesan && <TampilPesan p={pesan} />}
      </div>
      {/* Sesi 8A: penjelasan jujur tentang izin USDC yang bisa ditambahkan wallet sendiri (bukti: TODO-akhir.md 1c).
          Sesi 8B: tetap TERLIHAT (tidak dilipat), tepat di bawah langkah dan hasil. */}
      <div className="kotak-catatan" data-testid="catatan-izin-wallet">
        <p>
          <strong>{t.setor.izinWalletJudul}</strong>
        </p>
        <p>{t.setor.izinWallet}</p>
        <p>{t.setor.izinWalletEth}</p>
      </div>
    </>
  )
}

function TampilPesan({ p }: { p: Pesan }) {
  const { t } = useBahasa()
  switch (p.jenis) {
    case 'berhasil':
      return (
        <KartuHasil
          judul={t.meja.hasilSetor}
          jumlah={formatUsdcTeliti(p.jumlah)}
          posisi={p.posisi === null ? '—' : formatUsdcTeliti(p.posisi)}
          hash={p.hash}
          testid="kartu-hasil-setor"
        />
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

/** Langkah 4: sirene menyala. Penjelasan risiko, pernyataan sebagai transaksi tersendiri, lalu hitung mundur.
 *  Sesi 8B: tombol pernyataan bergaris tinta tebal (bukan jingga), supaya tab Setor tetap punya SATU tombol jingga. */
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
      <h5 id="judul-risiko">{t.risiko.judul}</h5>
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
            <button className="tombol-tebal" disabled={!dibaca || mengirim} onClick={() => void nyatakan()} data-testid="tombol-pernyataan">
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
