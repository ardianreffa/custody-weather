import { useBahasa } from '../lib/bahasa'
import { varianStatus, type Ringkasan } from '../lib/indeks'
import { IkonCuaca } from './Ikon'

/**
 * RINGKASAN CUACA di samping formulir setor dan tarik: status, skor, saham bermasalah, dan data pool lemah.
 * Tujuannya satu: cuaca pasar tetap terlihat tepat saat orang akan menyetor. Hanya membaca; tidak ada ajakan.
 */
export function RingkasCuaca({ r }: { r: Ringkasan }) {
  const { t } = useBahasa()
  const varian = varianStatus(r)
  return (
    <aside className="ringkas-cuaca" aria-labelledby="judul-ringkas">
      <div className="kepala-catatan">
        <h3 id="judul-ringkas">{t.papan.judul}</h3>
      </div>
      <dl className={`ringkas-setor varian-${varian}`} data-testid="ringkas-setor">
        <div className="ringkas-status">
          <dt>{t.setor.ringkasStatus}</dt>
          <dd>
            <span className="ikon-status" aria-hidden="true">
              <IkonCuaca varian={varian} ukuran={28} />
            </span>
            {t.status[r.status]}
          </dd>
        </div>
        <div>
          <dt>{t.setor.ringkasSkor}</dt>
          <dd className="mono">{r.skor}</dd>
        </div>
        <div>
          <dt>{t.setor.ringkasBermasalah}</dt>
          <dd>{t.papan.dariDihitung(r.jumlahBermasalah, r.jumlahSegar)}</dd>
        </div>
        <div>
          <dt>{t.setor.ringkasLemah}</dt>
          <dd className="mono">{r.jumlahPoolLemah}</dd>
        </div>
      </dl>
    </aside>
  )
}
