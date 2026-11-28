import { useBahasa } from '../lib/bahasa'
// Posisi dan saldo memakai angka TELITI (sampai 6 desimal; sesi 8A), sisa ruang tetap 2 desimal.
import { formatUsdcTeliti, formatUsdcTepat, formatWaktuUtc, type Ringkasan } from '../lib/indeks'
import type { DataDompet } from '../lib/useDompet'
import { IkonWallet } from './Ikon'

/**
 * Cuaca dompet: posisi USDC pengguna di Aave Mag-7 Spoke, ditampilkan berdampingan dengan status indeks
 * (kiri "cuaca pasar", kanan "posisi Anda"). Hanya membaca. Tidak ada kalimat yang menyuruh menyetor atau menarik.
 */
export function CuacaDompet({ data, r }: { data: DataDompet; r: Ringkasan }) {
  const { t } = useBahasa()
  return (
    <section className="dompet" aria-labelledby="judul-dompet" data-testid="cuaca-dompet">
      <h2 id="judul-dompet" className="tersembunyi">
        {t.dompet.judul}
      </h2>
      {data.keadaan === 'tidak-tersambung' && (
        <div className="kartu-dompet kosong">
          <IkonWallet />
          <p>{t.dompet.sambungkan}</p>
        </div>
      )}
      {data.keadaan === 'memuat' && <div className="kartu-dompet">{t.dompet.memuat}</div>}
      {data.keadaan === 'belum-dipasang' && <div className="kartu-dompet">{t.belumDipasang}</div>}
      {data.keadaan === 'gagal' && (
        <div className="kartu-dompet merah">
          {t.dompet.gagal} <small>{data.pesan.split('\n')[0]}</small>
        </div>
      )}
      {data.keadaan === 'siap' && (
        <div className="kartu-dompet">
          <p className="penghubung" data-testid="kalimat-penghubung">
            {t.dompet.penghubungA} <strong>{t.status[r.status]}</strong>. {t.dompet.penghubungB}{' '}
            <strong className="mono">{formatUsdcTeliti(data.d.posisi)}</strong> {t.dompet.penghubungC}
          </p>
          <dl className="daftar-dompet">
            <div>
              <dt>{t.dompet.posisi}</dt>
              <dd className="mono" data-testid="posisi-aave">
                {formatUsdcTeliti(data.d.posisi)}
              </dd>
            </div>
            <div>
              <dt>{t.dompet.saldo}</dt>
              <dd className="mono" data-testid="saldo-usdc">
                {formatUsdcTeliti(data.d.saldo)}
              </dd>
            </div>
            <div>
              <dt>{t.dompet.ruang}</dt>
              <dd className="mono" data-testid="ruang-setor">
                {data.d.ruang === null ? t.dompet.tanpaBatas : formatUsdcTepat(data.d.ruang)}
              </dd>
            </div>
            <div>
              <dt>{t.dompet.pernyataan}</dt>
              <dd data-testid="keadaan-pernyataan" data-jenis={data.d.pernyataan.jenis}>
                {teksPernyataan(t, data)}
              </dd>
            </div>
            <div>
              <dt>{t.dompet.boleh}</dt>
              <dd data-testid="boleh-setor" data-boleh={String(data.d.boleh)} className={data.d.boleh ? '' : 'merah'}>
                {!data.d.boleh ? t.dompet.bolehTidak : data.d.siaga ? t.dompet.bolehYaPernyataan : t.dompet.bolehYaPadam}
              </dd>
            </div>
          </dl>
          <p className="catatan">
            {t.dompet.catatanAlamat} <span className="mono">{data.d.alamat}</span>
          </p>
        </div>
      )}
    </section>
  )
}

function teksPernyataan(t: ReturnType<typeof useBahasa>['t'], data: Extract<DataDompet, { keadaan: 'siap' }>): string {
  const p = data.d.pernyataan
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
