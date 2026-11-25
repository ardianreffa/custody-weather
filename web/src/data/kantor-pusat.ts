// KOTA KANTOR PUSAT tiap perusahaan, HANYA untuk menaruh pin di peta halaman pembuka (orientasi).
// Lokasi BUKAN bagian dari indeks: kontrak tidak membaca dan tidak tahu lokasi apa pun.
//
// - `kota`: kota "principal executive offices" di halaman sampul laporan resmi perusahaan ke SEC (lihat `sumber`).
// - `dipastikan`: true kalau halaman sumber itu dibuka pada sesi pengerjaan (24 November 2026). Catatan jujur:
//   halaman dibuka oleh pembantu riset lewat alat yang meringkas halaman, jadi tanda baca alamat bisa sedikit
//   berbeda dari cetakannya; yang dipakai di sini hanya nama KOTA. Kalau false, layar menulis "not confirmed".
// - `lintang`/`bujur`: koordinat PUSAT KOTA (bukan gedung), dibulatkan dua desimal (kira-kira ±1 km). Ini fakta
//   geografi umum tentang kotanya, dipakai hanya untuk menggambar; TIDAK diambil dari dokumen perusahaan dan
//   belum dicocokkan dengan sumber resmi koordinat.
export type KantorPusat = {
  kota: string
  lintang: number
  bujur: number
  dipastikan: boolean
  /** Dokumen resmi (SEC EDGAR) yang memuat alamat kantor pusat. */
  sumber: string
}

const SEC = 'https://www.sec.gov/Archives/edgar/data/'

export const KANTOR_PUSAT: Record<string, KantorPusat> = {
  AAPLc: {
    kota: 'Cupertino, California',
    lintang: 37.32,
    bujur: -122.03,
    dipastikan: true,
    sumber: `Apple Inc., Form 10-K (tahun buku berakhir 26 Sep 2026): ${SEC}320193/000032019326000026/aapl-20260926.htm`,
  },
  AMZNc: {
    kota: 'Seattle, Washington',
    lintang: 47.61,
    bujur: -122.33,
    dipastikan: true,
    sumber: `Amazon.com, Inc., Form 10-Q (30 Sep 2026): ${SEC}1018724/000101872426000040/amzn-20260930.htm`,
  },
  GOOGLc: {
    kota: 'Mountain View, California',
    lintang: 37.39,
    bujur: -122.08,
    dipastikan: true,
    sumber: `Alphabet Inc., Form 10-Q (30 Sep 2026): ${SEC}1652044/000165204426000084/goog-20260930.htm`,
  },
  METAc: {
    kota: 'Menlo Park, California',
    lintang: 37.45,
    bujur: -122.18,
    dipastikan: true,
    sumber: `Meta Platforms, Inc., Form 10-Q (30 Sep 2026): ${SEC}1326801/000162828026066773/meta-20260930.htm`,
  },
  MSFTc: {
    kota: 'Redmond, Washington',
    lintang: 47.67,
    bujur: -122.12,
    dipastikan: true,
    sumber: `Microsoft Corporation, Form 10-Q (30 Sep 2026): ${SEC}789019/000119312526436133/msft-20260930.htm`,
  },
  MSTRc: {
    kota: 'Tysons Corner, Virginia',
    lintang: 38.92,
    bujur: -77.23,
    dipastikan: true,
    sumber: `Strategy Inc, Form 10-Q (30 Sep 2026): ${SEC}1050446/000105044626000060/mstr-20260930.htm`,
  },
  NVDAc: {
    kota: 'Santa Clara, California',
    lintang: 37.35,
    bujur: -121.96,
    dipastikan: true,
    sumber: `NVIDIA Corporation, Form 10-Q (26 Jul 2026): ${SEC}1045810/000104581026000075/nvda-20260726.htm`,
  },
  SNDKc: {
    kota: 'Milpitas, California',
    lintang: 37.43,
    bujur: -121.9,
    dipastikan: true,
    sumber: `Sandisk Corporation, Form 10-Q (2 Okt 2026): ${SEC}2023554/000162828026068601/sndk-20261002.htm`,
  },
  SPCXc: {
    kota: 'Starbase, Texas',
    lintang: 25.99,
    bujur: -97.19,
    dipastikan: true,
    sumber: `Space Exploration Technologies Corp., Form 10-Q (30 Sep 2026): ${SEC}1181412/000162828026066880/spcx-20260930.htm`,
  },
  TSLAc: {
    kota: 'Austin, Texas',
    lintang: 30.27,
    bujur: -97.74,
    dipastikan: true,
    sumber: `Tesla, Inc., Form 10-Q (30 Sep 2026): ${SEC}1318605/000162828026066775/tsla-20260930.htm`,
  },
}
