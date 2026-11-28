import { useBahasa } from '../lib/bahasa'
import { JARINGAN } from '../konfigurasi'

// Bagian bersama tab Setor dan Tarik di meja kasir (sesi 8B).

// ---------------------------------------------------------------------------------------------------------------
// Langkah transaksi yang terlihat: 1. Simulasi → 2. Setujui di wallet → 3. Tercatat di blockchain.

export type KeadaanLangkah = 'menunggu' | 'berjalan' | 'selesai' | 'gagal'
/** langkah = langkah yang sedang dikerjakan (0 = belum mulai); akhir = hasil akhir, kalau sudah ada. */
export type Jejak = { langkah: 0 | 1 | 2 | 3; akhir: 'selesai' | 'gagal' | null }
export const JEJAK_AWAL: Jejak = { langkah: 0, akhir: null }

export function keadaanLangkah(j: Jejak, nomor: 1 | 2 | 3): KeadaanLangkah {
  if (j.akhir === 'selesai') return 'selesai'
  if (nomor < j.langkah) return 'selesai'
  if (nomor === j.langkah) return j.akhir === 'gagal' ? 'gagal' : 'berjalan'
  return 'menunggu'
}

/** Daftar tiga langkah, selalu terlihat di bawah tombol aksi, supaya orang tahu apa yang akan terjadi sebelum
 *  menekan, dan sampai mana prosesnya saat berjalan. Hanya tinta (bukan warna status, bukan jingga). */
export function LangkahTransaksi({ jejak, testid }: { jejak: Jejak; testid: string }) {
  const { t } = useBahasa()
  const nama = [t.meja.langkah.simulasi, t.meja.langkah.wallet, t.meja.langkah.rantai]
  return (
    <div className="langkah-transaksi" data-testid={testid}>
      <p className="label-langkah">{t.meja.langkahJudul}</p>
      <ol>
        {nama.map((n, i) => {
          const k = keadaanLangkah(jejak, (i + 1) as 1 | 2 | 3)
          return (
            <li key={i} data-keadaan={k} aria-current={k === 'berjalan' ? 'step' : undefined}>
              <span className="nomor-langkah" aria-hidden="true">
                {k === 'selesai' ? '✓' : k === 'gagal' ? '×' : i + 1}
              </span>
              <span>
                <span className="tersembunyi">{i + 1}. </span>
                {n}
                <span className="tersembunyi"> ({t.meja.keadaanLangkah[k]})</span>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** Kartu hasil sesudah transaksi tercatat: jumlah, posisi baru, dan tautan Basescan (di fork: nomor transaksi saja). */
export function KartuHasil({ judul, jumlah, posisi, hash, testid }: { judul: string; jumlah: string; posisi: string; hash: string | null; testid: string }) {
  const { t } = useBahasa()
  return (
    <div className="kartu-hasil" data-testid={testid}>
      <p className="judul-hasil">
        <span aria-hidden="true">✓ </span>
        {judul}
      </p>
      <dl>
        <div>
          <dt>{t.meja.hasilJumlah}</dt>
          <dd className="mono">{jumlah}</dd>
        </div>
        <div>
          <dt>{t.meja.hasilPosisi}</dt>
          <dd className="mono" data-testid={`${testid}-posisi`}>
            {posisi}
          </dd>
        </div>
      </dl>
      <TautanTx hash={hash} />
    </div>
  )
}

/** Nomor transaksi pendek; di mainnet ditambah tautan "View on Basescan" (penjelajah dari konfigurasi). */
export function TautanTx({ hash }: { hash: string | null }) {
  const { t } = useBahasa()
  if (!hash) return null
  const pendek = `${hash.slice(0, 10)}…${hash.slice(-6)}`
  return (
    <p className="catatan tautan-tx">
      {t.setor.transaksi}:{' '}
      <span className="mono" title={hash}>
        {pendek}
      </span>
      {JARINGAN.penjelajah && (
        <>
          {' · '}
          <a href={`${JARINGAN.penjelajah}/tx/${hash}`} target="_blank" rel="noreferrer" data-testid="tautan-basescan">
            {t.meja.lihatBasescan}
          </a>
        </>
      )}
    </p>
  )
}
