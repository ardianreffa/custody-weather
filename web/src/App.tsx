import { useEffect } from 'react'
import { useBahasa } from './lib/bahasa'
import { useIndeks } from './lib/useIndeks'
import { useDompet } from './lib/useDompet'
import { useAtomik } from './lib/atomik'
import { dokumenDariHash, useHash } from './lib/rute'
import { Kepala, SpandukSimulasi } from './komponen/Kepala'
import { PapanCuaca } from './komponen/PapanCuaca'
import { CuacaDompet } from './komponen/CuacaDompet'
import { TabelSaham } from './komponen/TabelSaham'
import { Setor } from './komponen/Setor'
import { Tarik } from './komponen/Tarik'
import { Lanjutan } from './komponen/Lanjutan'
import { PanelSimulasi } from './komponen/PanelSimulasi'
import { HalamanDokumen } from './komponen/HalamanDokumen'
import { Kaki, Tentang } from './komponen/Tentang'
import { JARINGAN } from './konfigurasi'

export function App() {
  const hash = useHash()
  const dokumen = dokumenDariHash(hash)
  // Setelah kembali dari halaman dokumen ke tautan seperti #tentang, gulir ke bagian itu.
  useEffect(() => {
    if (!dokumen && hash.length > 1) document.getElementById(hash.slice(1))?.scrollIntoView?.()
  }, [hash, dokumen])
  return (
    <>
      <SpandukSimulasi />
      <div className="halaman">
        <Kepala />
        <main>{dokumen ? <HalamanDokumen nama={dokumen} /> : <Utama />}</main>
        <Kaki />
      </div>
    </>
  )
}

function Utama() {
  const { t } = useBahasa()
  const data = useIndeks()
  const dompet = useDompet()
  const atomik = useAtomik()
  return (
    <>
      <p className="subjudul">{t.subjudul}</p>
      {/* Khusus fork lokal. Di mainnet baris ini tidak merender apa pun (diuji di test/mainnet.test.tsx). */}
      {JARINGAN.simulasi && <PanelSimulasi />}
      {data.keadaan === 'belum-dipasang' && <p className="kotak-info">{t.belumDipasang}</p>}
      {data.keadaan === 'memuat' && <p>{t.memuat}</p>}
      {data.keadaan === 'gagal' && (
        <p className="kotak-info merah">
          {t.gagalMembaca} <small>{data.pesan.split('\n')[0]}</small>
        </p>
      )}
      {data.keadaan === 'siap' && (
        <>
          <div className="berdampingan">
            <PapanCuaca r={data.ringkasan} bursaTutup={data.bursaTutup} waktuBlok={data.waktuBlok} />
            <CuacaDompet data={dompet} r={data.ringkasan} />
          </div>
          <TabelSaham rincian={data.rincian} waktuBlok={data.waktuBlok} />
          <Setor data={dompet} r={data.ringkasan} atomik={atomik} />
          <Tarik data={dompet} />
          <Lanjutan r={data.ringkasan} bursaTutup={data.bursaTutup} waktuBlok={data.waktuBlok} />
        </>
      )}
      <Tentang />
    </>
  )
}
