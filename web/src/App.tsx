import { useEffect } from 'react'
import { useBahasa } from './lib/bahasa'
import { useIndeks } from './lib/useIndeks'
import { useDompet } from './lib/useDompet'
import { useAtomik } from './lib/atomik'
import { useRiwayat } from './lib/useRiwayat'
import { dokumenDariHash, useHash } from './lib/rute'
import { AtasLengket } from './komponen/Kepala'
import { PapanCuaca } from './komponen/PapanCuaca'
import { CuacaDompet } from './komponen/CuacaDompet'
import { TabelSaham } from './komponen/TabelSaham'
import { RingkasCuaca } from './komponen/RingkasCuaca'
import { RiwayatSkor } from './komponen/RiwayatSkor'
import { Setor } from './komponen/Setor'
import { Tarik } from './komponen/Tarik'
import { Lanjutan } from './komponen/Lanjutan'
import { WalletPosisi } from './komponen/WalletPosisi'
import { PanelSimulasi } from './komponen/PanelSimulasi'
import { HalamanDokumen } from './komponen/HalamanDokumen'
import { Kaki, Tentang } from './komponen/Tentang'
import { GAMBAR_UTAMA, JARINGAN } from './konfigurasi'

export function App() {
  const hash = useHash()
  const dokumen = dokumenDariHash(hash)
  // Setelah kembali dari halaman dokumen ke tautan seperti #tentang, gulir ke bagian itu.
  useEffect(() => {
    if (!dokumen && hash.length > 1) document.getElementById(hash.slice(1))?.scrollIntoView?.()
  }, [hash, dokumen])
  return (
    <>
      {/* Menempel di atas saat digulir: spanduk simulasi (khusus fork) + kepala halaman satu baris. */}
      <AtasLengket />
      <div className="halaman">
        <main>{dokumen ? <HalamanDokumen nama={dokumen} /> : <Utama />}</main>
      </div>
      {/* Kaki halaman berada DI LUAR wadah berlebar tetap, supaya garis tintanya membentang selebar layar penuh.
          Sama di semua halaman: kalimat penutup, garis, lalu keterangan kecil. */}
      <Kaki />
    </>
  )
}

/**
 * Halaman utama dalam TIGA kelompok: "Weather" (status, visual, tabel), "Your position" (posisi, setor, tarik),
 * "About" (cara kerja, kelemahan, dokumen, alamat). Navigasi di atas menautkan ketiganya.
 */
function Utama() {
  const { t } = useBahasa()
  const data = useIndeks()
  const dompet = useDompet()
  const atomik = useAtomik()
  const riwayat = useRiwayat(data.keadaan === 'siap' ? data.ringkasan.waktuUpdateTerakhir : 0)
  const keadaanData = (
    <>
      {data.keadaan === 'belum-dipasang' && <p className="kotak-info">{t.belumDipasang}</p>}
      {data.keadaan === 'memuat' && <p>{t.memuat}</p>}
      {data.keadaan === 'gagal' && (
        <p className="kotak-info merah">
          {t.gagalMembaca} <small>{data.pesan.split('\n')[0]}</small>
        </p>
      )}
    </>
  )
  return (
    <>
      {/* Kalimat pembuka ada di dalam halaman pembuka (PapanCuaca). Selama data belum terbaca, ditulis di sini. */}
      {data.keadaan !== 'siap' && <p className="subjudul">{t.subjudul}</p>}
      {/* Tempat SATU gambar utama buatan pemilik. Kosong (tidak merender apa pun) sampai GAMBAR_UTAMA diisi. */}
      {GAMBAR_UTAMA && (
        <figure className="gambar-utama" data-testid="gambar-utama">
          <img src={GAMBAR_UTAMA.berkas} alt={GAMBAR_UTAMA.alt} />
        </figure>
      )}
      {/* Khusus fork lokal. Di mainnet baris ini tidak merender apa pun (diuji di test/mainnet.test.tsx). */}
      {JARINGAN.simulasi && <PanelSimulasi />}

      <section id="cuaca" className="kelompok" aria-labelledby="judul-kelompok-cuaca" data-testid="kelompok-cuaca">
        {/* Kelompok pertama dibuka langsung oleh status besar (pola F); judulnya hanya untuk pembaca layar. */}
        <h2 id="judul-kelompok-cuaca" className="tersembunyi">
          {t.navigasi.cuaca}
        </h2>
        {keadaanData}
        {data.keadaan === 'siap' && (
          <>
            <PapanCuaca
              r={data.ringkasan}
              bursaTutup={data.bursaTutup}
              waktuBlok={data.waktuBlok}
              waktuNilaiTerakhir={data.waktuNilaiTerakhir}
              rincian={data.rincian}
              walletTersambung={dompet.keadaan !== 'tidak-tersambung'}
            />
            {/* Halaman 2: "buku" 10 saham (batang selisih ada di dalam baris). Halaman 3: riwayat skor.
                Sebelum update pertama, rincian kontrak masih kosong: tabel menulis alasan yang benar (sesi 8A). */}
            <TabelSaham rincian={data.rincian} waktuBlok={data.waktuBlok} belumUpdate={data.ringkasan.waktuUpdateTerakhir === 0} />
            <RiwayatSkor data={riwayat} />
            <Lanjutan r={data.ringkasan} bursaTutup={data.bursaTutup} waktuBlok={data.waktuBlok} />
          </>
        )}
      </section>

      <section id="posisi" className="kelompok" aria-labelledby="judul-kelompok-posisi" data-testid="kelompok-posisi">
        {/* Halaman 4. Kiri: penjelasan, posisi, setor, tarik. Kanan: ringkasan cuaca yang ikut menempel saat menggulir. */}
        <div className="dua-kolom">
          <div className="kolom-utama">
            <h2 id="judul-kelompok-posisi" className="judul-kelompok">
              {t.navigasi.posisi}
            </h2>
            {/* Layar sempit + wallet tersambung: alamat lengkap, tombol putuskan, status paket atomik (di layar
                lebar semuanya ada di kepala halaman dan baris ini tidak merender apa pun). */}
            <WalletPosisi />
            {/* Pesan keadaan data hanya ditulis sekali (di "Weather"); di sini cukup tanda memuat. */}
            {data.keadaan === 'memuat' && <p className="catatan">{t.memuat}</p>}
            {data.keadaan === 'siap' && (
              <>
                <CuacaDompet data={dompet} r={data.ringkasan} />
                <Setor data={dompet} r={data.ringkasan} atomik={atomik} />
                <Tarik data={dompet} />
              </>
            )}
          </div>
          {data.keadaan === 'siap' && <RingkasCuaca r={data.ringkasan} />}
        </div>
      </section>

      <Tentang />
    </>
  )
}
