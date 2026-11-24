import { useBahasa } from './lib/bahasa'
import { useIndeks } from './lib/useIndeks'
import { Kepala, SpandukSimulasi } from './komponen/Kepala'
import { PapanCuaca } from './komponen/PapanCuaca'
import { TabelSaham } from './komponen/TabelSaham'
import { Lanjutan } from './komponen/Lanjutan'
import { Kaki, Tentang } from './komponen/Tentang'

export function App() {
  const { t } = useBahasa()
  const data = useIndeks()
  return (
    <>
      <SpandukSimulasi />
      <div className="halaman">
        <Kepala />
        <main>
          <p className="subjudul">{t.subjudul}</p>
          {data.keadaan === 'belum-dipasang' && <p className="kotak-info">{t.belumDipasang}</p>}
          {data.keadaan === 'memuat' && <p>{t.memuat}</p>}
          {data.keadaan === 'gagal' && (
            <p className="kotak-info merah">
              {t.gagalMembaca} <small>{data.pesan.split('\n')[0]}</small>
            </p>
          )}
          {data.keadaan === 'siap' && (
            <>
              <PapanCuaca r={data.ringkasan} bursaTutup={data.bursaTutup} waktuBlok={data.waktuBlok} />
              <TabelSaham rincian={data.rincian} waktuBlok={data.waktuBlok} />
              <Lanjutan r={data.ringkasan} bursaTutup={data.bursaTutup} waktuBlok={data.waktuBlok} />
            </>
          )}
          <Tentang />
        </main>
        <Kaki />
      </div>
    </>
  )
}
