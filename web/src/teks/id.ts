// Bahasa Indonesia, supaya pemilik bisa memeriksa isi tampilan. Kuncinya harus sama persis dengan en.ts
// (dipaksa oleh tipe `Teks`).
import type { Teks } from './en'

export const id: Teks = {
  bahasa: 'Bahasa',
  judul: 'Cuaca Kustodian',
  subjudul:
    'Lampu peringatan risiko kustodian saham tokenisasi di Base. Ia membaca dua tanda di blockchain: diskon terhadap harga resmi, dan jeda token.',
  versi: 'Kontrak: v1-locked (v1-dikunci)',
  simulasi: {
    label: 'SIMULASI / FORK LOKAL',
    teks: 'Data berasal dari salinan Base yang berjalan di komputer ini. Tidak ada transaksi sungguhan yang bisa terjadi di sini.',
  },
  belumDipasang: 'Kontrak indeks belum dipasang di jaringan ini. Belum ada yang bisa ditampilkan.',
  gagalMembaca: 'Indeks tidak bisa dibaca. Apakah fork lokal sedang berjalan?',
  memuat: 'Memuat…',

  tema: {
    keGelap: 'Ganti ke mode gelap',
    keTerang: 'Ganti ke mode terang',
  },

  wallet: {
    hubungkan: 'Sambungkan wallet',
    judul: 'Pilih wallet',
    tutup: 'Tutup',
    putuskan: 'Putuskan',
    simulasi: 'Smart wallet simulasi',
    simulasiCatatan: 'Khusus fork lokal. Menjalankan semua langkah setoran sebagai satu paket. Tanpa dana sungguhan.',
    simulasiNonAtomik: 'Wallet simulasi TANPA paket atomik',
    simulasiNonAtomikCatatan: 'Khusus fork lokal. Dipakai untuk memeriksa bahwa wallet seperti ini ditolak untuk setoran.',
    catatanFork:
      'Halaman ini tersambung ke fork lokal. Wallet sungguhan tidak ditawarkan di sini, karena akan mengirim transaksi sungguhan ke Base.',
    baseAccountCatatan: 'Disarankan. Base Account bisa menjalankan semua langkah setoran sebagai satu paket.',
    lain: 'Wallet lain',
    lainCatatan:
      'Wajib mendukung paket atomik (EIP-5792, “supported” atau “ready”). Kalau tidak, setoran dimatikan untuk wallet itu.',
    memeriksaAtomik: 'Memeriksa apakah wallet ini mendukung paket atomik…',
    atomikYa: 'Paket atomik: didukung',
    atomikTidak: 'Wallet ini tidak bisa menjalankan langkah setoran sebagai satu paket. Setoran dimatikan untuk wallet ini.',
  },

  status: {
    TidakDiketahui: 'Tidak diketahui',
    Cerah: 'Cerah',
    Waspada: 'Waspada',
    Siaga: 'Siaga',
    penjelasan: {
      TidakDiketahui: 'Indeks tidak bisa menilai saat ini. Ini tidak sama dengan “semuanya baik-baik saja”.',
      Cerah: 'Tidak ada tanda bahaya yang terlihat di blockchain. Ini bukan berarti pasar aman.',
      Waspada: 'Seperempat atau lebih saham yang dihitung menunjukkan tanda bahaya.',
      Siaga: 'Separuh atau lebih saham yang dihitung (minimal 5) menunjukkan tanda bahaya selama ±2 jam.',
    },
  },
  poolLemah: (n: number) => `${n} data pool lemah`,
  denganPoolLemah: (n: number) => `dengan ${n} data pool lemah`,
  peringatanPoolLemah:
    'Beberapa pasar tidak bisa dibaca dengan andal (pool terlalu tipis atau tidak sah). Pasar itu dihitung “tidak murah”. Status cerah bukan berarti pasar-pasar itu sehat.',

  papan: {
    judul: 'Cuaca pasar',
    skor: 'Skor',
    bermasalah: 'Saham dengan tanda bahaya',
    dariDihitung: (b: number, d: number) => `${b} dari ${d} yang dihitung`,
    pasar: 'Pasar',
    pasarBuka: 'Buka',
    pasarTutupAkhirPekan: 'Tutup (akhir pekan)',
    pasarTutupFeed: 'Tutup (harga resmi tidak bergerak — mungkin hari libur)',
    updateTerakhir: 'Update terakhir',
    menitLalu: (m: number) => (m < 1 ? 'baru saja' : `${m} menit lalu`),
    jamLalu: (j: number) => `${j} jam lalu`,
    basi: 'basi (lebih dari 2 jam)',
    belumPernah: 'belum pernah',
    sakelar: 'Sakelar Siaga',
    sakelarMenyala: 'MENYALA',
    sakelarPadam: 'padam',
    sakelarCatatan: 'Sakelar bisa tetap MENYALA walau status Tidak diketahui (misalnya di akhir pekan).',
    hitunganSiaga: 'Menuju Siaga',
    hitunganPadam: 'Menuju padam',
    dariEmpat: (n: number) => `${n} dari 4 update`,
  },

  tabel: {
    judul: 'Rincian per saham',
    saham: 'Token saham',
    hargaResmi: 'Harga resmi (Chainlink)',
    hargaPasar: 'Harga pool (Aerodrome, nilai tengah 30 menit)',
    selisih: 'Selisih',
    umur: 'Umur harga resmi',
    kedalaman: 'Kedalaman pool (rata-rata 30 menit)',
    tanda: 'Tanda',
    pasokan: 'Total pasokan',
    dihitung: 'dihitung',
    tidakDihitung: 'tidak dihitung',
    murah: 'murah ≥3%',
    dijeda: 'DIJEDA',
    lemah: 'pool lemah',
    basi: 'basi',
    catatanSelisih:
      'Selisih dihitung ulang di peramban dari dua harga. Yang menentukan tetap tanda “murah” dari kontrak.',
  },

  lanjutan: {
    judul: 'Lanjutan: perbarui indeks sendiri',
    teks: 'Siapa saja boleh memperbarui indeks, paling cepat sekali tiap 30 menit dan tidak di akhir pekan. Biasanya bot yang melakukannya. Ini membayar gas dan tidak mengubah aturan apa pun.',
    tombol: 'Perbarui sekarang',
    biaya: (gas: string, usd: string) => `Perkiraan biaya: sekitar ${gas} gas (≈ ${usd})`,
    biayaTidakDiketahui: 'Perkiraan biaya: tidak diketahui',
    belum30Menit: (menit: number) => `Belum boleh: tunggu sekitar ${menit} menit lagi.`,
    akhirPekan: 'Tidak boleh di akhir pekan (Sabtu 00:00 – Senin 01:30 UTC).',
    perluWallet: 'Sambungkan wallet untuk mengirim transaksi ini.',
    terkirim: 'Update terkirim.',
  },

  kaki: {
    bukanNasihat: 'Bukan nasihat keuangan. Ini proyek percobaan yang belum diaudit pihak luar.',
    independen:
      'Proyek independen. Tidak berafiliasi dengan, tidak didukung, dan tidak disponsori oleh Coinbase, Base, Aave, Chainlink, Aerodrome, penerbit token, atau perusahaan mana pun yang sahamnya disebut.',
    kelemahan: 'Kelemahan yang diketahui',
    audit: 'Ringkasan audit',
  },

  tentang: {
    judul: 'Tentang dan kelemahan',
    caraKerja:
      'Indeks ini seperti stasiun cuaca dengan 10 alat ukur, satu untuk tiap saham tokenisasi. Tiap alat membandingkan harga pool di blockchain dengan harga resmi, dan memeriksa apakah tokennya dijeda. Pintu setoran seperti penjaga di depan pintu: saat sakelar Siaga menyala, ia hanya meloloskan wallet yang lebih dulu mencatat “saya paham risikonya”. Pintu tidak pernah memegang atau memindahkan dana.',
    kelemahanJudul: 'Kelemahan yang diketahui (ringkasan)',
    kelemahan: [
      'Pool tipis. Pihak bermodal bisa membuat Siaga palsu, atau mencegah Siaga asli, dengan biaya.',
      'Kalau pool terkuras sebelum sirene menyala, pasar terparah dihitung “tidak murah” dan sirene mungkin tidak pernah menyala. Selalu lihat jumlah pool lemah.',
      'Indeks tidak menilai di akhir pekan dan hari libur. Krisis pada saat itu baru terlihat setelah pasar buka.',
      'Siaga yang mulai hari Jumat tetap menyala sepanjang akhir pekan.',
      'Indeks butuh seseorang yang rutin memanggil update(). Tanpa itu, status menjadi Tidak diketahui.',
      'Kontrak tidak bisa diubah. Kalau sumber data mati, sakelar bisa terkunci. Perlu kontrak pengganti.',
      'Pintu bersifat sukarela. Siapa pun bisa menyetor ke Aave langsung. Lolos pintu bukan jaminan aman.',
      'Indeks hanya melihat diskon harga dan jeda. Ia tidak melihat cadangan, audit, atau berita.',
    ],
    dokumenJudul: 'Dokumen lengkap (terjemahan bahasa Inggris dari dokumen asli berbahasa Indonesia)',
    dokumenKelemahan: 'Daftar lengkap kelemahan (bahasa Inggris)',
    dokumenAudit: 'Ringkasan audit dan tanggapan atas setiap temuan (bahasa Inggris)',
    alamat: 'Alamat kontrak',
    alamatFork: '(fork lokal)',
  },
}
