import { useBahasa } from '../lib/bahasa'
// Angka TELITI (sampai 6 desimal; sesi 8A), supaya 0.999999 tidak tampil sebagai "1.00".
import { formatUsdcTeliti, varianStatus, type Ringkasan } from '../lib/indeks'
import type { DataDompet } from '../lib/useDompet'
import { JARINGAN } from '../konfigurasi'
import { IkonCuaca, IkonWallet } from './Ikon'

/**
 * PAPAN ANGKA di atas meja kasir (sesi 8B): dua angka besar (USDC di wallet, USDC di Aave) dan cuaca saat ini dalam
 * satu baris (status + gerbang terbuka/tertutup). Hanya membaca. Tidak ada kalimat yang menyuruh menyetor atau menarik.
 * Belum tersambung: pesan + SATU tombol jingga untuk menyambungkan wallet (di tempat angka).
 * Rincian lain (sisa ruang setoran, pernyataan risiko, jawaban gerbang, alamat) ada di "See details" tab Setor.
 */
export function CuacaDompet({ data, r, sambung }: { data: DataDompet; r: Ringkasan; sambung?: () => void }) {
  const { t } = useBahasa()
  const varian = varianStatus(r)
  // Gerbang: dengan wallet = jawaban bolehSetor(wallet); tanpa wallet = hanya dari sakelar Siaga.
  const siap = data.keadaan === 'siap'
  const terbuka = siap ? data.d.boleh : !r.siagaAktif
  const alasan = siap
    ? data.d.boleh
      ? data.d.siaga
        ? t.meja.gerbangPernyataan
        : t.meja.gerbangPadam
      : t.meja.gerbangPerluPernyataan
    : r.siagaAktif
      ? t.meja.gerbangTanpaWallet
      : t.meja.gerbangPadam
  return (
    <div className="kepala-meja" data-testid="cuaca-dompet">
      {data.keadaan === 'tidak-tersambung' && (
        <div className="meja-kosong" data-testid="meja-belum-tersambung">
          <IkonWallet ukuran={28} />
          <p>{t.meja.belumTersambung}</p>
          {sambung && (
            <button type="button" className="tombol-utama tombol-aksi" onClick={sambung} data-testid="meja-sambung">
              {t.meja.tombolSambung}
            </button>
          )}
        </div>
      )}
      {data.keadaan === 'memuat' && <p className="catatan">{t.dompet.memuat}</p>}
      {data.keadaan === 'belum-dipasang' && <p className="catatan">{t.belumDipasang}</p>}
      {data.keadaan === 'gagal' && (
        <p className="kotak-hasil merah">
          {t.dompet.gagal} <small>{data.pesan.split('\n')[0]}</small>
        </p>
      )}
      {data.keadaan === 'siap' && (
        <dl className="angka-meja">
          <div>
            <dt>{t.meja.diWallet}</dt>
            <dd className="mono" data-testid="saldo-usdc">
              {formatUsdcTeliti(data.d.saldo)}
            </dd>
          </div>
          <div>
            <dt>{t.meja.diAave}</dt>
            <dd className="mono" data-testid="posisi-aave">
              {formatUsdcTeliti(data.d.posisi)}
            </dd>
          </div>
        </dl>
      )}
      {/* Sesi 8D: riwayat transaksi wallet ada di Basescan (situs pihak lain). Hanya di jaringan yang punya
          penjelajah (mainnet); di fork lokal penjelajah = null, jadi tautan ini tidak tampil. */}
      {data.keadaan === 'siap' && JARINGAN.penjelajah && (
        <p className="catatan tautan-riwayat" data-testid="tautan-riwayat-wallet">
          <a href={`${JARINGAN.penjelajah}/address/${data.d.alamat}`} target="_blank" rel="noreferrer">
            {t.meja.semuaTransaksi}
          </a>
          <br />
          <small>{t.meja.catatanBasescan}</small>
        </p>
      )}
      <p className={`baris-cuaca-meja varian-${varian}`} data-testid="baris-cuaca-meja" data-gerbang={terbuka ? 'terbuka' : 'tertutup'}>
        <span className="ikon-status" aria-hidden="true">
          <IkonCuaca varian={varian} ukuran={24} />
        </span>
        <span>
          {t.meja.cuacaKini} <strong>{t.status[r.status]}</strong>
          <span aria-hidden="true"> · </span>
          <span className="tersembunyi">, </span>
          {/* "Gerbang tertutup" = keadaan gerbang saat Siaga → warna status Siaga (seperti "Deposits allowed: no" dulu). */}
          <strong className={terbuka ? '' : 'merah'}>{terbuka ? t.meja.gerbangTerbuka : t.meja.gerbangTertutup}</strong> ({alasan})
        </span>
      </p>
    </div>
  )
}
