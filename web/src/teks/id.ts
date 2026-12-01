// Bahasa Indonesia, supaya pemilik bisa memeriksa isi tampilan. Kuncinya harus sama persis dengan en.ts
// (dipaksa oleh tipe `Teks`).
import type { InfoBahasa, Teks } from './en'

export const id: Teks = {
  bahasa: 'Bahasa',
  judul: 'Cuaca Kustodian',
  subjudul:
    'Lampu peringatan risiko kustodian saham tokenisasi di Base. Ia membaca dua tanda di blockchain: diskon terhadap harga resmi, dan jeda token.',
  versi: 'Kontrak: v1-locked (v1-dikunci)',
  simulasi: {
    // Sesi 9G: tulisan besar spanduk, khusus mode fork. Di build mainnet kalimat ini diganti teks kosong saat
    // situs dibangun, jadi tidak ada di berkas hasil build (diperiksa scripts/cek-build-mainnet.mjs).
    label: import.meta.env.MODE === 'mainnet' ? '' : 'SIMULASI · salinan lokal Base, bukan mainnet',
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
    hubungkanPendek: 'Sambungkan',
    judul: 'Pilih wallet',
    tutup: 'Tutup',
    putuskan: 'Putuskan',
    alamatTersambung: (alamat: string) => `Wallet tersambung: ${alamat}. Ke bagian Posisi Anda.`,
    tersambung: 'Wallet tersambung',
    simulasi: 'Smart wallet simulasi',
    simulasiCatatan: 'Khusus fork lokal. Menjalankan semua langkah setoran sebagai satu paket. Tanpa dana sungguhan.',
    simulasiNonAtomik: 'Wallet simulasi TANPA paket atomik',
    simulasiNonAtomikCatatan: 'Khusus fork lokal. Dipakai untuk memeriksa bahwa wallet seperti ini ditolak untuk setoran.',
    catatanFork:
      'Halaman ini tersambung ke fork lokal. Wallet sungguhan tidak ditawarkan di sini, karena akan mengirim transaksi sungguhan ke Base.',
    baseAccountCatatan: 'Disarankan. Coinbase Wallet (Base Account) bisa menjalankan semua langkah setoran sebagai satu paket.',
    lain: 'Wallet lain',
    lainCatatan:
      'Wajib mendukung paket atomik (EIP-5792, “supported” atau “ready”). Kalau tidak, setoran dimatikan untuk wallet itu.',
    memeriksaAtomik: 'Memeriksa apakah wallet ini mendukung paket atomik…',
    atomikYa: 'Paket atomik: didukung',
    atomikTidak: 'Wallet ini tidak bisa menjalankan langkah setoran sebagai satu paket. Setoran dimatikan untuk wallet ini.',
    // Sesi 9E: tampil selama wallet berada di jaringan lain. Wallet baru diminta pindah saat tombol aksi ditekan.
    jaringanSalah: (jaringan: string) => `Jaringan salah: ${jaringan}. Situs ini hanya bekerja di Base.`,
    // Sesi 9E: hanya tampil kalau wallet melapor status atomic "ready" (EIP-5792).
    perluUpgrade:
      'Wallet Anda melaporkan bahwa akun Anda harus di-upgrade (EIP-7702) sebelum bisa menjalankan langkah-langkah sebagai satu paket. Wallet Anda akan meminta persetujuan upgrade itu lebih dulu. Upgrade itu ditawarkan dan dijalankan oleh wallet Anda, bukan oleh situs ini, dan mengubah cara kerja akun Anda di blockchain. Bacalah penjelasan dari wallet Anda sebelum memutuskan.',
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
      Siaga: 'Separuh atau lebih saham yang dihitung (minimal 5) menunjukkan tanda bahaya selama sekitar 2 sampai 4 jam, tergantung seberapa sering update() dipanggil (tiap 30 sampai 60 menit).',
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
    kosongJudul: 'Belum ada pengukuran',
    kosong:
      'Indeks belum pernah diperbarui sejak kontrak dipasang, jadi belum ada saham yang diukur. Update dikirim oleh bot penjaga (siapa saja juga boleh mengirimnya, lihat “Lanjutan” di bawah). Angka muncul di sini sesudah update pertama. Kontrak menolak update selama ia menganggap bursa saham AS tutup (akhir pekan).',
    kosongTutup: 'Menurut kontrak, bursa sedang tutup sekarang, jadi update belum bisa dilakukan.',
    penanda: {
      bertanda: 'ditandai kontrak',
      biasa: 'dihitung, tanpa tanda',
      tanpa: 'tidak dihitung atau pool lemah',
    },
  },

  pembuka: {
    lihatSaham: 'Lihat 10 saham',
    caraKerja: 'Cara kerja',
  },

  saring: {
    label: 'Saring saham',
    semua: 'Semua',
    bertanda: 'Bertanda',
    lemah: 'Pool lemah',
    tidakDihitung: 'Tidak dihitung',
    kosong: 'Saat ini tidak ada saham yang cocok dengan saringan ini.',
  },

  peta: {
    aria: 'Peta stasiun Amerika Serikat: satu stasiun untuk tiap token saham, di kota kantor pusat perusahaannya. Data lengkapnya ada di tabel di bawah.',
    daftar: 'Stasiun',
    pin: 'Pin menandai kantor pusat perusahaan, hanya untuk orientasi. Lokasi bukan bagian dari indeks.',
    angin: 'Garis angin menggambar ulang tanda yang sama sebagai gambar; bukan data pasar.',
    legendaBertanda: 'Segitiga: ditandai oleh kontrak',
    legendaBiasa: 'Lingkaran: dihitung, tanpa tanda',
    legendaTanpa: 'Lingkaran putus-putus: tidak dihitung atau data pool lemah',
    keadaanBertanda: 'Ditandai oleh kontrak',
    keadaanBiasa: 'Dihitung, tanpa tanda bahaya',
    keadaanTanpa: 'Tidak dihitung atau data pool lemah',
    stasiunAria: (simbol: string, kota: string) => `Stasiun ${simbol}, ${kota}`,
    ringkasan: 'Ringkasan',
    sebelumnya: 'Stasiun sebelumnya',
    berikutnya: 'Stasiun berikutnya',
    nomor: (k: number, n: number) => `Stasiun ${k} dari ${n}`,
    kota: 'Kantor pusat (hanya orientasi)',
    kotaBelum: 'belum dipastikan',
    tanpaTanda: 'tanpa tanda',
  },

  lanjutan: {
    judul: 'Lanjutan: perbarui indeks sendiri',
    teks: 'Siapa saja boleh memperbarui indeks, paling cepat sekali tiap 30 menit dan tidak di akhir pekan. Biasanya bot yang melakukannya. Ini membayar gas dan tidak mengubah aturan apa pun.',
    tombol: 'Perbarui sekarang',
    biaya: (gas: string, gwei: string, usd: string) => `Perkiraan biaya saat ini: sekitar ${gas} gas × ${gwei} gwei ≈ ${usd}`,
    biayaFork: (gas: string, gwei: string, usd: string) =>
      `Perkiraan di fork lokal: sekitar ${gas} gas × ${gwei} gwei ≈ ${usd}. Harga gas fork TIDAK mewakili Base: itu angka bawaan simulator lokal, jauh di atas harga gas Base yang biasa.`,
    // Sesi 9E: rentang jujur, bukan jadwal pasti "tiap 30 menit".
    biayaTerukur: (perUpdate: string) =>
      `Di Base mainnet, setiap update bot sejauh ini berbiaya sekitar 0,000052–0,000057 ETH. Bot proyek memanggil update() secara rutin, tiap 30 sampai 60 menit tergantung anggaran gas, jadi kira-kira 23–46 update per hari bursa. Kontrak hanya mengizinkan paling banyak satu update per 30 menit. Ini angka pengamatan, bukan janji: harga gas berubah-ubah. Sebelum pemasangan, hasil ukur di fork sekitar ${perUpdate} per update.`,
    biayaSumber:
      'Sumber angka fork: rancangan-indeks.md, Bagian 5 “Biaya” (diukur di fork dengan token asli; harga gas 0,006 gwei, ETH $1.681,67, 24 November 2026). Angka yang sama ada di',
    biayaSumberTautan: 'ringkasan audit',
    biayaTidakDiketahui: 'Perkiraan biaya: tidak diketahui',
    belum30Menit: (menit: number) => `Belum boleh: tunggu sekitar ${menit} menit lagi.`,
    akhirPekan: 'Tidak boleh di akhir pekan (Sabtu 00:00 – Senin 01:30 UTC).',
    perluWallet: 'Sambungkan wallet untuk mengirim transaksi ini.',
    terkirim: 'Update terkirim.',
  },

  dompet: {
    judul: 'Posisi Anda',
    sambungkan: 'Sambungkan wallet untuk melihat posisi USDC Anda di Aave Mag-7 Spoke, di samping cuaca pasar.',
    memuat: 'Membaca posisi Anda…',
    gagal: 'Posisi Anda tidak bisa dibaca.',
    penghubungA: 'Indeks saat ini menunjukkan',
    penghubungB: 'Anda memegang',
    penghubungC: 'di pasar ini.',
    posisi: 'USDC yang disetor di Aave Mag-7 Spoke',
    saldo: 'USDC di wallet Anda',
    ruang: 'Sisa ruang setoran di Spoke',
    tanpaBatas: 'tanpa batas',
    pernyataan: 'Pernyataan paham risiko',
    pernyataanBelum: 'belum ada',
    pernyataanMenunggu: (detik: number) => `tercatat; aktif dalam ${detik} detik (waktu blockchain)`,
    pernyataanBerlaku: (sampai: string) => `berlaku sampai ${sampai}`,
    pernyataanKedaluwarsa: (sampai: string) => `kedaluwarsa (${sampai})`,
    boleh: 'Pintu membolehkan setor sekarang?',
    bolehYaPadam: 'ya (sakelar Siaga padam)',
    bolehYaPernyataan: 'ya (pernyataan paham risiko Anda berlaku)',
    bolehTidak: 'tidak (sakelar Siaga MENYALA; perlu pernyataan paham risiko yang berlaku)',
    catatanAlamat: 'Dibaca dari blockchain untuk wallet',
  },

  meja: {
    judul: 'Setor dan tarik',
    diWallet: 'USDC di wallet',
    diAave: 'USDC di Aave (Mag-7 Spoke)',
    cuacaKini: 'Cuaca saat ini:',
    gerbangTerbuka: 'gerbang terbuka',
    gerbangTertutup: 'gerbang tertutup',
    gerbangPadam: 'sakelar Siaga padam',
    gerbangPernyataan: 'pernyataan risiko Anda berlaku',
    gerbangPerluPernyataan: 'sakelar Siaga MENYALA; perlu pernyataan risiko yang berlaku',
    gerbangTanpaWallet: 'sakelar Siaga MENYALA; tiap wallet perlu pernyataan risiko yang berlaku',
    belumTersambung:
      'Sambungkan wallet untuk melihat USDC Anda di sini dan untuk menyetor atau menarik. Menyambungkan wallet tidak memindahkan dana apa pun.',
    tombolSambung: 'Sambungkan wallet',
    tabLabel: 'Setor atau tarik',
    tabSetor: 'Setor',
    tabTarik: 'Tarik',
    rincian: 'Lihat rincian',
    langkahJudul: 'Yang terjadi saat tombol ditekan',
    langkah: {
      simulasi: 'Simulasi',
      wallet: 'Setujui di wallet',
      rantai: 'Tercatat di blockchain',
    },
    keadaanLangkah: {
      menunggu: 'belum mulai',
      berjalan: 'sedang berjalan',
      selesai: 'selesai',
      gagal: 'berhenti di sini',
    },
    hasilSetor: 'Setoran tercatat',
    hasilTarik: 'Penarikan tercatat',
    hasilJumlah: 'Jumlah',
    hasilSemua: 'Semuanya (posisi + bunga)',
    hasilPosisi: 'USDC Anda di Aave sekarang',
    lihatBasescan: 'Lihat di Basescan',
    semuaTransaksi: 'Lihat semua transaksi wallet ini di Basescan',
    catatanBasescan: 'Basescan adalah situs lain (penjelajah blockchain publik), bukan bagian situs ini. Terbuka di tab baru.',
  },

  setor: {
    judul: 'Setor lewat pintu',
    intro:
      'Setoran adalah satu paket tiga langkah yang dijalankan wallet Anda bersamaan: (1) periksa pintu, (2) izinkan Aave mengambil USDC sejumlah pas, (3) setor ke Aave Mag-7 Spoke. Kalau satu langkah gagal, seluruh paket batal dan tidak ada USDC yang berpindah.',
    ringkasStatus: 'Status',
    ringkasSkor: 'Skor',
    ringkasBermasalah: 'Saham dengan tanda bahaya',
    ringkasLemah: 'Data pool lemah',
    tidakJaminanA: 'Lolos pintu bukan jaminan aman.',
    tidakJaminanB: 'Pintu hanya memeriksa sakelar Siaga.',
    perluWallet: 'Sambungkan wallet untuk menyetor.',
    ditolakAtomik:
      'Wallet ini tidak bisa menjalankan langkah setoran sebagai satu paket. Untuk melindungi Anda, setoran dimatikan untuk wallet ini. Pakailah wallet yang mendukung paket atomik, misalnya Coinbase Wallet (Base Account) atau MetaMask (sesudah upgrade smart account-nya). Tidak ada jalan pintas langkah demi langkah.',
    memeriksaAtomik: 'Memeriksa apakah wallet ini bisa menjalankan langkah-langkah sebagai satu paket…',
    jumlah: 'Jumlah (USDC)',
    maks: 'Maks',
    tombol: 'Setor',
    alasanJudul: 'Tombol setor mati karena:',
    alasanJudulTarik: 'Tombol tarik mati karena:',
    alasan: {
      kosong: 'Isi jumlahnya.',
      'tidak-sah': 'Pakai angka dengan titik untuk desimal (misalnya 250.5), tanpa pemisah ribuan, paling banyak 6 angka desimal.',
      nol: 'Jumlah harus lebih dari 0.',
      'melebihi-saldo': 'Jumlahnya lebih besar daripada USDC di wallet Anda.',
      'melebihi-ruang': 'Jumlahnya lebih besar daripada sisa ruang setoran di Spoke.',
      'melebihi-posisi': 'Jumlahnya lebih besar daripada posisi Anda.',
      'spoke-berhenti': 'Aave menghentikan atau menonaktifkan Spoke ini.',
      'gerbang-tertutup': 'Sakelar Siaga MENYALA dan wallet ini belum punya pernyataan paham risiko yang berlaku (lihat di atas).',
      sibuk: 'Ada permintaan yang sedang berjalan.',
    },
    periksaAlamat: (pintu: string, usdc: string, spoke: string) =>
      `Situs ini mengirim tiga panggilan. Periksa tujuannya di wallet Anda: pintu (PintuCuaca) ${pintu}, USDC ${usdc}, Aave Mag-7 Spoke ${spoke}. Alamat yang sama tercantum di “Alamat kontrak”. Sebagian wallet menambahkan satu panggilan sendiri untuk biaya jaringan (lihat catatan di atas).`,
    izinWalletJudul: 'Kalau wallet Anda menulis “Unlimited USDC”',
    izinWallet:
      'Sebagian wallet, misalnya Coinbase Wallet (Base Account), bisa menambahkan izin USDC miliknya sendiri, supaya biaya jaringan bisa dibayar dengan USDC. Layar wallet lalu bisa menulis “Unlimited USDC” atau “This app can withdraw all your USDC”. Izin itu untuk pembayaran biaya oleh wallet. Izin itu tidak berasal dari situs ini: situs ini hanya meminta izin sebesar jumlah yang Anda setor.',
    izinWalletEth:
      'Kalau wallet Anda membolehkan memilih cara membayar biaya jaringan, Anda bisa memilih ETH. Di uji kami sendiri (28 November 2026), wallet menambahkan izin 5 USDC untuk layanan biayanya saat biaya dibayar dengan USDC (di blockchain 5 USDC, bukan tak terbatas); transaksi berikutnya yang dibayar dengan ETH tidak membawa izin tambahan.',
    tahap: {
      'cek-gerbang': 'Membaca ulang pintu (bolehSetor)…',
      simulasi: 'Menyimulasikan seluruh paket dari alamat wallet Anda (tidak ada yang dikirim)…',
      wallet: 'Setujui paketnya di wallet Anda…',
      hasil: 'Paket terkirim. Menunggu hasilnya…',
    },
    simulasiTidakTersedia: 'Catatan: jaringan ini tidak mengizinkan simulasi penuh. Wallet Anda tetap akan memeriksa paketnya.',
    berhasil: (posisi: string) => `Setoran selesai. Posisi Anda sekarang ${posisi}.`,
    gagalSimulasi: 'Tidak ada yang dikirim. Simulasi menunjukkan paket ini akan gagal:',
    gagalTerkirim: 'Paket gagal. Tidak ada USDC yang berpindah: seluruh paket dibatalkan.',
    catatanR4: 'Dengan sebagian smart wallet, misalnya Coinbase Wallet (Base Account), paket yang gagal mungkin tetap membayar sedikit gas.',
    gerbangBerubah: 'Jawaban pintu berubah: sakelar Siaga sekarang MENYALA. Tidak ada yang dikirim.',
    transaksi: 'Transaksi',
  },

  risiko: {
    judul: 'Sakelar Siaga MENYALA',
    artiSiaga:
      'Siaga artinya: separuh atau lebih saham yang dihitung (minimal 5) menunjukkan tanda bahaya selama 4 update berturut-turut: sekitar 2 sampai 4 jam, tergantung seberapa sering update() dipanggil (tiap 30 sampai 60 menit).',
    angka: (skor: number, b: number, d: number, lemah: number) =>
      `Saat ini: skor ${skor}, ${b} dari ${d} saham yang dihitung punya tanda bahaya, ${lemah} data pool lemah.`,
    duaArah:
      'Sirene bisa salah ke dua arah: ia bisa dinyalakan dengan menekan harga di pool yang tipis, dan krisis sungguhan bisa gagal menyalakannya.',
    publik:
      'Pernyataan Anda tercatat terbuka di blockchain, terhubung dengan alamat wallet Anda. Berlaku 24 jam. Pernyataan baru baru aktif 60 detik setelah tercatat.',
    bukanNasihat: 'Situs ini bukan nasihat keuangan. Situs ini tidak menyuruh Anda menyetor atau menarik dana.',
    centang: 'Saya sudah membaca ini',
    tombol: 'Catat bahwa saya paham risikonya',
    catatanTombol: 'Ini transaksi tersendiri dari wallet Anda. Membayar gas dan tidak memindahkan dana.',
    kedaluwarsa: (sampai: string) => `Pernyataan Anda sebelumnya sudah kedaluwarsa (${sampai}). Perlu pernyataan baru.`,
    mengirim: 'Setujui pernyataannya di wallet Anda…',
    menunggu: (detik: number) => `Pernyataan Anda sudah tercatat. Aktif dalam ${detik} detik (waktu blockchain).`,
    catatanWaktu:
      'Hitung mundur memakai waktu blok blockchain terbaru, bukan jam komputer Anda. Di Base, blok baru muncul sekitar tiap 2 detik.',
    catatanWaktuFork:
      'Di fork lokal, waktu blockchain hanya bergerak kalau ada blok baru. Pakai “Simulation controls → Advance 60 seconds”.',
    berlaku: (sampai: string) => `Pernyataan paham risiko Anda aktif dan berlaku sampai ${sampai}. Pintu meloloskan wallet ini.`,
    gagal: 'Pernyataan tidak tercatat.',
  },

  tarik: {
    judul: 'Tarik dari Aave (langsung, tidak lewat pintu)',
    intro:
      'Penarikan langsung ke Aave Mag-7 Spoke dengan fungsi withdraw milik Aave sendiri. Pintu tidak terlibat: pintu tidak bisa menghalangi penarikan dan tidak bisa membantunya.',
    jujur: (likuiditas: string) =>
      `Penarikan bisa gagal. Misalnya: sebagian besar USDC di Aave sedang dipinjamkan (yang bebas ditarik saat ini: ${likuiditas}), Aave menjeda pasar ini, atau hub menghentikan Spoke ini. Halaman ini tidak bisa memaksa penarikan.`,
    jujurUmum:
      'Penarikan bisa gagal. Misalnya: sebagian besar USDC di Aave sedang dipinjamkan, Aave menjeda pasar ini, atau hub menghentikan Spoke ini. Halaman ini tidak bisa memaksa penarikan.',
    posisi: 'Posisi Anda',
    jumlah: 'Jumlah (USDC)',
    semua: 'Tarik semuanya (termasuk bunga sampai transaksi dijalankan)',
    saranSemua:
      'Ini seluruh posisi Anda, atau sedikit lebih. Bunga terus bertambah, jadi jumlah pas bisa menyisakan sedikit atau ditolak. Untuk menarik semuanya, pakai “Tarik semuanya”.',
    pakaiSemua: 'Centang “Tarik semuanya”',
    semuaKotak: 'Semuanya + bunga',
    semuaPenjelasan: (posisi: string) =>
      `Anda menarik seluruh posisi: ${posisi} saat ini, ditambah bunga sampai transaksi dijalankan. Jumlah pastinya ditentukan Aave saat transaksi dijalankan.`,
    tombol: 'Tarik',
    likuiditasKurang: (likuiditas: string) => `Aave hanya punya ${likuiditas} yang bebas saat ini. Penarikan sebesar ini akan gagal.`,
    tidakAdaPosisi: 'Anda tidak punya posisi USDC di Spoke ini.',
    mengirim: 'Menyimulasikan, lalu setujui penarikannya di wallet Anda…',
    berhasil: (posisi: string) => `Penarikan selesai. Posisi Anda sekarang ${posisi}.`,
    gagal: 'Penarikan gagal. Tidak ada yang berpindah.',
    perluWallet: 'Sambungkan wallet untuk menarik dana.',
  },

  galat: {
    'ditolak-pengguna': 'Anda membatalkan permintaan di wallet. Tidak ada yang dikirim.',
    'siaga-belum-paham': 'Pintu menolak: sakelar Siaga MENYALA dan wallet ini belum punya pernyataan paham risiko yang aktif dan berlaku.',
    'siaga-tidak-menyala': 'Pernyataan paham risiko hanya bisa dicatat saat sakelar Siaga menyala. Sekarang sakelar padam, jadi tidak diperlukan.',
    'batas-setoran': 'Batas setoran Aave untuk Spoke ini akan terlampaui. Coba jumlah yang lebih kecil.',
    likuiditas: 'USDC yang bebas di Aave tidak cukup saat ini: sebagian besar sedang dipinjamkan. Coba jumlah lebih kecil atau coba lagi nanti.',
    'reserve-dijeda': 'Aave menjeda pasar ini. Setoran dan penarikan terhalang sampai Aave mencabut jedanya.',
    'reserve-dibekukan': 'Aave membekukan pasar ini: setoran baru terhalang.',
    'spoke-berhenti': 'Aave menghentikan Spoke ini. Setoran dan penarikan terhalang.',
    'spoke-tidak-aktif': 'Spoke ini tidak aktif di Aave.',
    'jumlah-tidak-sah': 'Jumlahnya tidak sah.',
    'saldo-kurang': 'USDC di wallet Anda tidak cukup untuk jumlah ini.',
    'izin-kurang': 'Izin USDC untuk Aave terlalu kecil.',
    'atomik-tidak-didukung':
      'Wallet Anda menolak menjalankan langkah-langkah sebagai satu paket. Tidak ada yang dikirim. Setoran butuh wallet yang mendukung paket atomik.',
    'jaringan-ditolak': 'Perpindahan ke Base tidak disetujui. Pindahkan wallet Anda ke Base, lalu coba lagi.',
    'wallet-tidak-menerima':
      'Wallet Anda tidak menerima permintaan ini. Pastikan wallet Anda berada di jaringan Base, lalu coba lagi. Pesan asli dari wallet ada di bawah.',
    'tidak-diketahui': 'Permintaan gagal karena alasan yang tidak bisa dikenali halaman ini.',
  },

  panel: {
    judul: 'Simulation controls (khusus fork lokal)',
    intro:
      'Untuk latihan dan video demo. Tombol-tombol ini hanya berbicara dengan simulator lokal di komputer ini. Ini bukan bagian dari aplikasi sungguhan dan tidak ada di mainnet.',
    rpc: (rpc: string) => `Hanya mengirim ke ${rpc}.`,
    maju30: 'Majukan 30 menit',
    maju60: 'Majukan 60 detik',
    update: 'Panggil update()',
    siaga: 'Buat keadaan Siaga',
    reset: 'Kembalikan ke keadaan awal',
    palsuJudul: 'Apa yang dipalsukan untuk membuat keadaan Siaga',
    palsu: [
      'Yang dipalsukan: SIAPA yang menjeda token. Token saham (B20) hanya bisa dijeda oleh akun pemegang peran PAUSE. Di fork, akun pemegang peran admin token-token ini (0x3846…72b1, ditemukan di log publik saat token dibuat) dipinjam tanpa kuncinya, sesuatu yang hanya bisa dilakukan simulator lokal. Akun itu memberi peran PAUSE ke alamat khusus fork, lalu alamat itu menjeda TRANSFER pada 5 token: AAPLc, AMZNc, GOOGLc, METAc, MSFTc, dengan fungsi jeda milik token itu sendiri.',
      'Lalu waktu blockchain dimajukan 30 menit dan update() dipanggil, 4 kali. Kontrak indeks yang dikunci menilainya dengan aturannya sendiri yang tidak diubah, lalu menyalakan sirene.',
      'Yang asli: kontrak IndeksCuaca dan PintuCuaca yang dikunci, token saham beserta aturannya, feed harga Chainlink, dan pool Aerodrome seperti pada blok patokan. Harga tidak bergerak di fork, jadi setelah waktu dimajukan berjam-jam, harga resmi tampak beku dan indeks bisa menjawab Tidak diketahui.',
      'Di mainnet hal seperti ini tidak mungkin: tidak ada yang bisa meminjam akun admin token di sana. Di mainnet hanya jeda sungguhan atau diskon sungguhan yang bisa menyalakan sirene.',
    ],
    berjalan: 'Sedang bekerja…',
    selesai: 'Selesai.',
    siagaNyala: 'Selesai: sakelar Siaga MENYALA.',
    siagaGagal:
      'Sakelar Siaga tidak menyala. Kalau waktu sudah dimajukan jauh, harga resmi bisa tampak beku; kembalikan ke keadaan awal lalu coba lagi.',
    resetSelesai: 'Kembali ke keadaan awal. Halaman dimuat ulang; sambungkan wallet simulasi lagi.',
    tidakAdaFoto: 'Fork ini tidak punya catatan keadaan awal. Jalankan ulang ./web/scripts/fork-lokal.sh untuk fork yang bersih.',
    gagal: 'Gagal:',
  },

  dokumen: {
    kembali: 'Kembali ke halaman utama',
    catatanBahasa:
      'Dokumen ini berbahasa Inggris: terjemahan setia untuk juri dari dokumen asli berbahasa Indonesia di repo (rancangan-indeks.md, rancangan-pintu.md, audit-independen.md).',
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
      'Pool tipis. Pihak bermodal bisa membuat Siaga palsu, dengan biaya. Mencegah sirene menyala justru LEBIH MURAH daripada membuat Siaga palsu: cukup mengganggu 1 dari tiap 4 update (temuan audit S-1, diterima). Walau begitu, skor dan jumlah saham bermasalah tetap terlihat.',
      'Kalau pool terkuras sebelum sirene menyala, saham yang paling parah dihitung “tidak murah” dan sirene mungkin tidak pernah menyala. Selalu lihat jumlah pool lemah.',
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

  bukti: {
    judul: 'Bukti di Base mainnet',
    pengantar:
      'Semua di bawah ini adalah kontrak atau transaksi sungguhan di Base mainnet. Tiap tautan membuka Basescan atau Sourcify, jadi Anda bisa memeriksanya sendiri. Basescan dan Sourcify adalah situs pihak lain, bukan bagian situs ini.',
    hanyaMainnet:
      'Bukti hanya ada di Base mainnet. Fork lokal ini simulasi, jadi tidak ada tautan Basescan di sini.',
    blok: (blok: string, waktu: string) => `Blok ${blok} · ${waktu}`,

    kontrakJudul: '1. Kontrak yang terpasang',
    kontrakTeks:
      'Kedua kontrak dipasang pada 28 Nov 2026 (UTC). Keduanya tidak punya pemilik atau admin: tidak ada yang bisa mengubah, menjeda, atau memperbaruinya, dan keduanya tidak pernah memegang dana.',
    alamat: 'Alamat',
    transaksiPasang: 'Transaksi pemasangan',
    kodeLabel: 'Kode sumber terverifikasi',
    kodeBasescan: 'Basescan (Exact Match)',
    kodeSourcify: 'Sourcify (exact match)',
    dipasangDari: 'Dipasang dari (wallet proyek)',

    builderJudul: '2. Builder code di transaksi sungguhan',
    builderLabel: 'Uji oleh pemilik proyek, bukan oleh pengguna.',
    builderTeks:
      'Pemilik proyek menyetor 1 USDC lalu menarik semuanya lewat situs ini, dengan Coinbase Wallet (Base Account). Kedua transaksi membawa builder code proyek bc_mbd243sv (ERC-8021).',
    wallet: 'Coinbase Wallet (Base Account)',
    setor: 'Setor 1 USDC',
    tarik: 'Tarik semuanya',
    userOp: 'Hash UserOperation',
    caraJudul: 'Cara memeriksa sendiri',
    cara: [
      'Coinbase Wallet (Base Account) adalah smart wallet. Di Basescan, transaksinya dikirim oleh bundler ke kontrak EntryPoint, jadi kodenya tidak ada di ujung data transaksi luar. Kodenya ada di ujung callData UserOperation di dalamnya.',
      'Buka transaksinya di Basescan dan uraikan data input-nya (handleOps). Cari operasi yang sender-nya wallet di atas.',
    ],
    caraAkhiran: (akhiran: string) =>
      `callData-nya berakhir dengan …${akhiran}: “bc_mbd243sv” dalam heksadesimal, panjangnya (0b), skema (00), dan penanda 8021 yang diulang 8 kali.`,
    caraAlat: 'Atau tempel hash UserOperation ke alat Builder Code Validation yang ditautkan dokumentasi Base (alat pihak lain):',
    alatPemeriksa: 'Alat Builder Code Validation',
    dokumenBase: 'Dokumentasi Base: Verify Attribution',

    // Sesi 9E: uji MetaMask oleh pemilik.
    metaMaskJudul: '3. Uji MetaMask',
    metaMaskTeks:
      'Pemilik proyek menyetor 1 USDC lalu menarik semuanya lewat situs ini dengan MetaMask. Sebelum setoran, MetaMask meng-upgrade akun menjadi smart account miliknya sendiri (EIP-7702, fitur wallet itu sendiri), lalu menjalankan tiga langkah (cek, approve tepat 1 USDC, supply) sebagai satu paket. Penarikan mengembalikan 0,999999 USDC.',
    metaMaskBuilder:
      'Builder code TIDAK menempel di kedua transaksi MetaMask: MetaMask mengabaikan permintaan dataSuffix yang opsional. Situs ini tidak menempelkannya dengan cara lain.',
    metaMaskWallet: 'Wallet MetaMask (milik pemilik)',
    metaMaskDelegasi: 'Kontrak smart account yang disebut di otorisasi EIP-7702',
    metaMaskSetor: 'Setor 1 USDC (transaksi EIP-7702)',
    metaMaskTarik: 'Tarik semuanya',

    botJudul: '4. Siapa yang memanggil update()',
    botTeks:
      'Sebuah bot kecil yang dijalankan proyek memanggil update() di IndeksCuaca. Setiap update yang dikirimnya terlihat di riwayat wallet ini di Basescan. Ini transaksi proyek sendiri, bukan aktivitas pengguna, dan TIDAK membawa builder code.',
    botWallet: 'Wallet bot',
    botCatatan:
      'Transaksi pertamanya (28 Nov 2026) adalah kiriman ETH biasa saat menyiapkan wallet, bukan update.',
    botUpdatePertama: 'update() pertama oleh bot',
    botJadwal:
      'Bot proyek memanggil update() secara rutin, tiap 30 sampai 60 menit tergantung anggaran gas. Kontrak hanya mengizinkan paling banyak satu update per 30 menit.',

    hidupJudul: '5. Dibaca langsung dari kontrak',
    jumlahUpdate: 'Jumlah update sejauh ini',
    updateTerakhir: 'Update terakhir',
    belumAda: 'belum ada',
    sumberHidup: 'Dibaca langsung dari IndeksCuaca (nomorUpdate dan waktuUpdateTerakhir), kira-kira tiap menit.',
    gagalHidup: 'Tidak bisa dibaca saat ini.',

    diperiksa: (tanggal: string, blok: string) =>
      `Setiap hash dan alamat di bagian ini sudah dicocokkan dengan Base mainnet pada ${tanggal} (sampai blok ${blok}).`,
  },

  navigasi: {
    label: 'Bagian halaman',
    cuaca: 'Cuaca',
    posisi: 'Posisi Anda',
    tentang: 'Tentang',
  },

  barometer: {
    judul: 'Barometer skor',
    aria: (skor: number) => `Skor ${skor} dari 100. Waspada mulai 25. Garis Siaga di 50.`,
    ariaTidakMenilai: (skor: number) =>
      `Indeks sedang tidak menilai. Skor terakhir, ${skor}, bukan bacaan yang berlaku.`,
    waspada: 'Waspada',
    siaga: 'Garis Siaga',
    skorKini: 'skor sekarang',
    tidakMenilai: 'Sedang tidak menilai',
    skorLama: (skor: number) => `Skor terakhir ${skor} bukan bacaan yang berlaku.`,
    catatan:
      'Skor 50 saja tidak menyalakan sirene. Perlu 4 update berturut-turut dengan skor 50 atau lebih, dan minimal 5 saham bertanda bahaya.',
    statusBerubah: (dari: string, ke: string) => `Status berubah: ${dari} → ${ke}`,
  },

  lampu: {
    penjelasanSiaga:
      'Satu lampu untuk tiap update berturut-turut dengan skor 50 atau lebih dan minimal 5 saham bertanda bahaya. 4 lampu menyalakan sirene.',
    penjelasanPadam: 'Satu lampu untuk tiap update berturut-turut yang jelas normal. 4 lampu memadamkan sirene.',
    beku: 'Dibekukan, paling lama 2 jam',
    bekuRinci: (sampai: string) =>
      `Update terakhir tidak bisa dinilai (pasar tutup, saham yang dihitung terlalu sedikit, atau hasilnya bergantung pada data pool lemah). Hitungan ditahan, tidak diulang, paling lama sampai ${sampai}.`,
    tidakDinilai: 'Update terakhir tidak bisa dinilai. Tidak ada lampu yang bertambah.',
    diulangPadam: 'Update terakhir tidak bisa dinilai, jadi hitungan menuju padam diulang dari nol.',
    akanDiulang: 'Sudah lebih dari 2 jam sejak update terakhir yang bisa dinilai: hitungan mulai dari nol di update berikutnya.',
  },

  batang: {
    judul: 'Harga pool dibanding harga resmi',
    intro:
      'Tiap batang menunjukkan seberapa jauh harga pool dari harga resmi. Garis putus-putus adalah −3%, ambang kontrak. Batang merah berarti kontrak sendiri menandai saham itu "murah".',
    garis: '−3%',
    murahKontrak: 'murah (tanda dari kontrak)',
    tidakMurah: 'tidak murah',
    tanpaBatang: 'tanpa batang: tidak dihitung, atau data pool lemah',
    tidakDihitung: 'Tidak dihitung kontrak (harga resmi terlalu lama, atau status jeda tidak terbaca).',
    belumUpdate: 'Belum diukur: belum ada update sejak kontrak dipasang.',
    poolLemah: 'Data pool lemah (harga pool tidak sah atau pool terlalu dangkal). Dihitung sebagai "tidak murah".',
    tanpaHarga: 'Tidak ada selisih: salah satu dari dua harga tidak ada.',
    terpotong: 'di luar skala',
    skala: 'Skala: −6% sampai +6%. Angkanya selalu nilai lengkap.',
  },

  riwayat: {
    judul: 'Riwayat skor',
    intro: (n: number) =>
      `${n === 1 ? 'Update' : `${n} update`} terakhir, dibaca dari event kontrak sendiri (IndeksDiperbarui dan SiagaBerubah).`,
    memuat: 'Membaca riwayat dari blockchain…',
    gagal: 'Riwayat tidak bisa dibaca dari jaringan ini.',
    tidakTersedia: 'Riwayat tidak tersedia: blok awal kontrak belum diatur untuk jaringan ini.',
    kosong: 'Belum ada update yang tercatat.',
    satu: 'Baru ada satu update. Garis muncul mulai update kedua.',
    akhirPekan: 'akhir pekan',
    tanpaUpdate: 'tidak ada update lebih dari 2 jam',
    tidakDiketahui: 'Tidak diketahui (tidak menilai)',
    siagaNyala: 'Siaga MENYALA',
    siagaPadam: 'Siaga padam',
    legendaCelah:
      'Arsir = tidak ada bacaan yang berlaku (akhir pekan, update terlewat, atau status Tidak diketahui). Garisnya sengaja diputus di situ.',
    legendaPenanda: 'Penanda tegak = sakelar Siaga berubah pada update itu.',
    aria: (n: number) =>
      `Grafik garis skor dari ${n} update terakhir, dengan pita 25 dan 50. Data lengkap ada di tabel di bawahnya.`,
    tabel: 'Tampilkan sebagai tabel',
    kolomNomor: 'Update ke-',
    kolomWaktu: 'Waktu (UTC)',
    kolomSkor: 'Skor',
    kolomStatus: 'Status',
    kolomSakelar: 'Sakelar Siaga',
    celahBaris: (jam: string) => `celah ${jam} jam`,
  },

  caraKerja: {
    judul: 'Cara kerja',
    langkah1Judul: 'Stasiun cuaca: 10 alat ukur',
    langkah1Teks:
      'Satu alat ukur untuk tiap token saham. Di setiap update (paling sering tiap 30 menit) alat itu membandingkan harga pool dengan harga resmi (3% lebih murah atau lebih = tanda bahaya) dan memeriksa apakah tokennya dijeda. Skor = saham bertanda bahaya ÷ saham yang dihitung.',
    langkah2Judul: 'Sirene: 4 update berturut-turut',
    langkah2Teks:
      'Sirene menyala setelah 4 update berturut-turut dengan skor 50 atau lebih dan minimal 5 saham bertanda bahaya: sekitar 2 sampai 4 jam, tergantung seberapa sering update() dipanggil (tiap 30 sampai 60 menit). Sirene hanya padam setelah 4 update berturut-turut yang jelas normal.',
    langkah3Judul: 'Penjaga pintu: "saya paham risikonya"',
    langkah3Teks:
      'Selama sirene menyala, pintu setoran hanya meloloskan wallet yang sudah mencatat "saya paham risikonya" (aktif setelah 60 detik, berlaku 24 jam). Pintu tidak pernah memegang dana. Lolos pintu bukan jaminan aman.',
  },
}

/** Pendaftaran bahasa (lihat penjelasan di en.ts): nama bahasa ditulis dalam bahasanya sendiri. */
export const bahasa: InfoBahasa = { kode: 'id', nama: 'Bahasa Indonesia', teks: id }
