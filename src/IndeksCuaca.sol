// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {TickMath} from "uniswap-v4-math/TickMath.sol";
import {FullMath} from "uniswap-v4-math/FullMath.sol";

/// @notice Feed harga Chainlink (antarmuka standar AggregatorV3).
/// Sumber: docs.base.org (list-tokenized-stocks): "Feeds implement the standard Chainlink V3
/// aggregator interface ... read the latest value with `latestRoundData()`".
interface IChainlinkFeed {
  function decimals() external view returns (uint8);
  function latestRoundData()
    external
    view
    returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/// @notice Fungsi baca token yang dipakai (B20; dari USDC hanya `decimals`).
/// Sumber: github.com/base/base-std, src/interfaces/IB20.sol.
/// `isPaused` menerima enum PausableFeature { TRANSFER, MINT, BURN, SEIZE } (di ABI = uint8).
interface IB20Min {
  function decimals() external view returns (uint8);
  function totalSupply() external view returns (uint256);
  function isPaused(uint8 feature) external view returns (bool);
}

/// @notice Fungsi baca pool Aerodrome Slipstream (CL).
/// Sumber: github.com/aerodrome-finance/slipstream, contracts/core/interfaces/pool/*.sol.
interface ICLPoolMin {
  function token0() external view returns (address);
  function token1() external view returns (address);
  function observe(uint32[] calldata secondsAgos)
    external
    view
    returns (int56[] memory tickCumulatives, uint160[] memory secondsPerLiquidityCumulativeX128s);
}

/// @title IndeksCuaca — indeks "cuaca" risiko kustodian saham tokenisasi Coinbase di Base
/// @notice Analogi: stasiun cuaca. Setiap 30 menit siapa saja boleh "membaca alat ukur".
///         Setiap saham diperiksa: apakah harga di pasar on-chain (Aerodrome) jatuh >= 3% di
///         bawah harga resmi (Chainlink), atau apakah tokennya dijeda. Persentase saham
///         bermasalah = skor. Skor diterjemahkan menjadi Cerah / Waspada / Siaga.
///         Indeks hanya menilai saat pasar dianggap buka: bukan akhir pekan (kalender), dan
///         minimal 2 feed harga resmi diperbarui dalam 4 jam terakhir (menangkap hari libur).
/// @dev Sengaja sederhana: tanpa owner/admin, tanpa upgrade, tanpa fungsi ubah aturan,
///      dan tidak punya cara menerima, memindahkan, atau memakai dana (tidak ada fungsi
///      payable / transfer). Catatan jujur: seperti kontrak mana pun, ETH bisa DIPAKSA masuk
///      dari luar (mis. lewat selfdestruct) dan akan terjebak; itu bukan dana pengguna dan tidak
///      mengubah perilaku kontrak.
///      Semua panggilan keluar adalah STATICCALL (hanya membaca), dengan batas gas dan batas
///      ukuran balasan, dan balasannya diperiksa sendiri (bukan lewat try/catch) supaya satu
///      sumber data yang rusak tidak pernah bisa menggagalkan seluruh update.
contract IndeksCuaca {
  // ------------------------------------------------------------------
  // Aturan (dikunci selamanya)
  // ------------------------------------------------------------------
  uint256 public constant JEDA_UPDATE = 30 minutes; // update paling cepat tiap 30 menit
  uint256 public constant JENDELA_TWAP = 30 minutes; // harga pool dilihat selama 30 menit terakhir
  uint256 public constant POTONG_JENDELA = 30; // 30 menit dibagi 30 potong @ 1 menit; diambil nilai tengahnya
  // Batas umur feed dipilih dari data 16 minggu (Agu–Nov 2026): saham yang tenang wajar diam
  // 10–12 jam di malam hari. Batas ini menentukan saham mana yang DIHITUNG; hari libur ditangani
  // aturan "pasar buka" di bawah (MIN_FEED_BARU / JENDELA_FEED_BARU).
  uint256 public constant BATAS_UMUR_FEED = 12 hours; // feed lebih tua dari ini = basi
  uint256 public constant BATAS_UMUR_INDEKS = 2 hours; // indeks lebih tua dari ini = Tidak diketahui
  uint256 public constant DISKON_BPS = 300; // 3,00% lebih murah = bermasalah
  uint256 public constant MIN_SAHAM_SEGAR = 6; // kurang dari ini = Tidak diketahui
  uint256 public constant SKOR_WASPADA = 25;
  uint256 public constant SKOR_SIAGA = 50;
  uint256 public constant UPDATE_SIAGA = 4; // MASUK Siaga: 4 update "bahaya" berturut-turut
  uint256 public constant UPDATE_PULIH = 4; // KELUAR Siaga: 4 update "jelas normal" berturut-turut
  // Siaga butuh skor >= 50 DAN jumlah mutlak saham bermasalah >= 5. Tanpa syarat jumlah mutlak,
  // pada jam-jam ketika hanya 6–7 saham yang datanya segar, 3–4 pool saja sudah cukup.
  uint256 public constant MIN_BERMASALAH_SIAGA = 5;

  // "Pasar buka" disimpulkan dari feed itu sendiri: indeks hanya menilai kalau minimal 2 feed
  // diperbarui dalam 4 jam terakhir. Dipilih dari data 16 minggu (Agu–Nov 2026, 24.119 pembaruan):
  // pada hari kerja aturan ini salah mengira "tutup" hanya ±0,5% dari waktu (7 kejadian, paling
  // lama 2,5 jam), sedangkan pada hari libur (feed membeku) pasar terdeteksi tutup paling lama
  // 4 jam setelah sesi berakhir (rata-rata ±2,9 jam; sebelumnya feed beku dianggap segar sampai 12 jam).
  uint256 public constant MIN_FEED_BARU = 2;
  uint256 public constant JENDELA_FEED_BARU = 4 hours;

  // Kalender akhir pekan (UTC). Feed saham berjalan dari Minggu 20:00 sampai Jumat 20:00 waktu
  // New York. Dalam UTC itu berarti tutup Sabtu 00:00 (musim panas) atau 01:00 (musim dingin), dan
  // buka Senin 00:00 (musim panas) atau 01:00 (musim dingin). Supaya aman di kedua musim tanpa
  // tabel pergantian musim: dianggap TUTUP dari Sabtu 00:00 UTC (yang lebih awal) sampai
  // Senin 01:30 UTC (yang lebih lambat + 30 menit, supaya 30 menit harga pool yang dilihat
  // seluruhnya berasal dari sesi baru).
  uint256 internal constant AWAL_TUTUP = 5 days; // Sabtu 00:00 UTC, dihitung dari Senin 00:00 UTC
  uint256 internal constant AKHIR_TUTUP = 1 hours + 30 minutes; // Senin 01:30 UTC
  uint256 public constant MAKS_SAHAM = 32; // batas daftar supaya update tidak kehabisan gas
  // Kedalaman pool = "USDC virtual" dari likuiditas aktif RATA-RATA WAKTU selama 30 menit (dibaca
  // dari observe(): secondsPerLiquidityCumulative). Tidak bisa digelembungkan dalam satu transaksi,
  // karena yang dihitung adalah waktu yang sudah berlalu. Ambang $2.500 setara dengan aturan lama
  // "isi pool $5.000" untuk pool biasa (separuhnya USDC): di bawah ini, menggeser harga 3% hanya
  // butuh kurang dari ±$40. Pool di bawah ambang = "data pool lemah".
  // Batas yang jujur: yang diukur adalah likuiditas di sekitar harga saat ini. Modal kecil dalam
  // rentang harga sempit yang DITAHAN 30 menit penuh masih bisa membuat pool tampak dalam.
  uint256 public constant MIN_KEDALAMAN_POOL_USD = 2_500;

  uint256 internal constant GAS_BACA = 300_000; // batas gas tiap bacaan biasa
  uint256 internal constant GAS_OBSERVE = 2_000_000; // batas gas bacaan riwayat pool (31 titik; terukur 0,5–0,8 juta)
  uint256 internal constant BATAS_ANGKA = type(uint112).max; // angka di atas ini dianggap tidak wajar

  uint8 internal constant FITUR_TRANSFER = 0;
  uint8 internal constant FITUR_MINT = 1;
  uint8 internal constant FITUR_BURN = 2;

  enum Status {
    TidakDiketahui, // 0 — juga nilai awal sebelum update pertama
    Cerah, // 1
    Waspada, // 2
    Siaga // 3
  }

  struct Saham {
    address token; // token B20 (mis. NVDAc)
    address feed; // feed Chainlink
    address pool; // pool Aerodrome Slipstream X/USDC
  }

  struct Rincian {
    int256 hargaChainlink; // dalam desimal feed
    uint64 waktuChainlink; // updatedAt dari feed
    uint256 hargaTwap; // nilai tengah harga pool 30 menit, dalam desimal feed
    uint256 kedalamanPool; // USDC virtual (mentah, 6 desimal) dari likuiditas rata-rata waktu 30 menit
    uint256 totalPasokan; // info cetak-tukar saja, TIDAK masuk skor
    bool segar; // DIHITUNG di penyebut: status jeda terbaca DAN (harga resmi segar ATAU token dijeda)
    bool murah; // harga resmi segar, data pool kuat, dan harga pool <= 97% harga Chainlink
    bool dijeda; // TRANSFER, MINT, atau BURN dijeda (dibaca terpisah dari kesegaran harga resmi)
    bool bermasalah; // segar && (murah || dijeda)
    bool poolLemah; // "data pool lemah": harga resmi segar, tetapi harga pool tidak sah atau pool
    //                 terlalu dangkal. Saham ini TETAP di penyebut sebagai "tidak murah".
  }

  // ------------------------------------------------------------------
  // Data yang dikunci di konstruktor
  // ------------------------------------------------------------------
  address public immutable USDC;
  uint8 internal immutable _desimalUsdc;
  Saham[] internal _saham;
  uint8[] internal _desimalFeed;
  uint8[] internal _desimalToken;
  bool[] internal _usdcToken0;

  // ------------------------------------------------------------------
  // Hasil update terakhir
  // ------------------------------------------------------------------
  uint64 public waktuUpdateTerakhir;
  uint8 public skor; // 0..100
  uint8 public jumlahBermasalah;
  uint8 public jumlahSegar;
  uint8 public jumlahPoolLemah; // saham yang dihitung, tidak bermasalah, tetapi data pool-nya lemah
  /// @notice Hasil deteksi "pasar buka" pada update terakhir (minimal 2 feed diperbarui dalam 4 jam).
  bool public pasarBuka;
  /// @notice Waktu update terakhir yang BISA DINILAI (pasar buka, data cukup, dan hasilnya jelas
  ///         "bahaya" atau jelas "normal"). Hitungan beruntun hanya bertahan 2 jam sejak saat ini.
  uint64 public waktuNilaiTerakhir;
  uint32 public updateSkorTinggiBeruntun; // hitungan menuju Siaga (update "bahaya")
  uint32 public updateSkorRendahBeruntun; // hitungan menuju padam (update "jelas normal")
  /// @notice Sakelar Siaga. Menyala setelah 4 update "bahaya", dan HANYA padam setelah 4 update
  ///         "jelas normal" berturut-turut. Tidak padam sendiri karena waktu, akhir pekan, hari
  ///         libur, atau data yang kurang.
  bool public siagaAktif;
  uint32 public nomorUpdate;
  Rincian[] internal _rincian;

  // ------------------------------------------------------------------
  // Event
  // ------------------------------------------------------------------
  event IndeksDiperbarui(
    uint32 indexed nomorUpdate,
    uint64 waktu,
    uint8 skor,
    Status status,
    uint8 jumlahBermasalah,
    uint8 jumlahSegar,
    uint32 updateSkorTinggiBeruntun,
    uint32 updateSkorRendahBeruntun,
    uint8 jumlahPoolLemah,
    bool pasarBuka
  );
  event SiagaBerubah(uint32 indexed nomorUpdate, bool aktif);
  event SahamDiperiksa(
    uint32 indexed nomorUpdate,
    address indexed token,
    int256 hargaChainlink,
    uint64 waktuChainlink,
    uint256 hargaTwap,
    uint256 kedalamanPool,
    uint256 totalPasokan,
    bool segar,
    bool murah,
    bool dijeda,
    bool poolLemah
  );

  error TerlaluCepat(uint256 bolehMulai);
  error DaftarTidakSah();
  error SahamTidakSah(uint256 indeks);
  error GasKurang();
  error BursaTutup(uint256 bukaLagi);

  constructor(address usdc, Saham[] memory daftar) {
    // Daftar harus cukup panjang supaya status bisa selain "Tidak diketahui".
    if (usdc == address(0) || daftar.length < MIN_SAHAM_SEGAR || daftar.length > MAKS_SAHAM) revert DaftarTidakSah();
    USDC = usdc;
    uint8 desimalUsdc = IB20Min(usdc).decimals();
    for (uint256 i; i < daftar.length; i++) {
      Saham memory s = daftar[i];
      if (s.token == address(0) || s.feed == address(0) || s.pool == address(0)) revert SahamTidakSah(i);
      for (uint256 j; j < i; j++) {
        // tidak boleh dobel (token maupun feed)
        if (daftar[j].token == s.token || daftar[j].feed == s.feed) revert SahamTidakSah(i);
      }
      // Pool harus benar-benar pasangan token ini dengan USDC.
      address t0 = ICLPoolMin(s.pool).token0();
      address t1 = ICLPoolMin(s.pool).token1();
      bool usdcIs0 = (t0 == usdc && t1 == s.token);
      if (!usdcIs0 && !(t1 == usdc && t0 == s.token)) revert SahamTidakSah(i);
      uint8 dFeed = IChainlinkFeed(s.feed).decimals();
      uint8 dToken = IB20Min(s.token).decimals();
      if (dFeed > 18 || dToken > 18 || desimalUsdc > 18 || uint256(dFeed) + dToken < desimalUsdc) {
        revert SahamTidakSah(i);
      }

      _saham.push(s);
      _desimalFeed.push(dFeed);
      _desimalToken.push(dToken);
      _usdcToken0.push(usdcIs0);
      _rincian.push();
    }
    _desimalUsdc = desimalUsdc;
  }

  // ------------------------------------------------------------------
  // Update — boleh dipanggil siapa saja, paling cepat tiap 30 menit
  // ------------------------------------------------------------------
  function update() external {
    uint256 sekarang = block.timestamp;
    uint256 terakhir = waktuUpdateTerakhir;
    if (terakhir != 0 && sekarang < terakhir + JEDA_UPDATE) revert TerlaluCepat(terakhir + JEDA_UPDATE);
    // Akhir pekan: stasiun tutup. Tidak ada penilaian, tidak ada perubahan apa pun.
    if (bursaTutup(sekarang)) revert BursaTutup(bukaLagi(sekarang));

    uint32 nomor = nomorUpdate + 1;
    (uint256 segar, uint256 bermasalah, uint256 lemah, bool buka) = _periksaSemua(nomor, sekarang);
    uint256 skorBaru = segar == 0 ? 0 : (bermasalah * 100) / segar; // dibulatkan ke bawah

    waktuUpdateTerakhir = uint64(sekarang);
    skor = uint8(skorBaru);
    jumlahBermasalah = uint8(bermasalah);
    jumlahSegar = uint8(segar);
    jumlahPoolLemah = uint8(lemah);
    pasarBuka = buka;
    nomorUpdate = nomor;
    (uint32 tinggi, uint32 rendah) = _majukanHitungan(nomor, sekarang, buka, segar, bermasalah, lemah);

    emit IndeksDiperbarui(
      nomor, uint64(sekarang), uint8(skorBaru), status(), uint8(bermasalah), uint8(segar), tinggi, rendah, uint8(lemah), buka
    );
  }

  /// @dev Periksa semua saham, simpan rinciannya, dan hitung:
  ///      segar = penyebut; bermasalah = pembilang; lemah = dihitung, tidak bermasalah, tetapi data
  ///      pool-nya lemah; buka = "pasar buka" menurut feed (minimal 2 feed diperbarui dalam 4 jam).
  function _periksaSemua(uint32 nomor, uint256 sekarang)
    internal
    returns (uint256 segar, uint256 bermasalah, uint256 lemah, bool buka)
  {
    uint256 feedBaru = 0;
    uint256 n = _saham.length;
    for (uint256 i; i < n; i++) {
      (Rincian memory r, bool baru) = _periksa(i, sekarang);
      _rincian[i] = r;
      if (baru) feedBaru++;
      if (r.segar) {
        segar++;
        if (r.bermasalah) bermasalah++;
        else if (r.poolLemah) lemah++;
      }
      emit SahamDiperiksa(
        nomor,
        _saham[i].token,
        r.hargaChainlink,
        r.waktuChainlink,
        r.hargaTwap,
        r.kedalamanPool,
        r.totalPasokan,
        r.segar,
        r.murah,
        r.dijeda,
        r.poolLemah
      );
    }
    buka = feedBaru >= MIN_FEED_BARU;
  }

  /// @dev Mesin hitungan sakelar Siaga. Setiap update masuk tepat satu dari tiga kelompok:
  ///        BAHAYA       : pasar buka, data cukup, skor >= 50 DAN saham bermasalah >= 5.
  ///        JELAS NORMAL : pasar buka, data cukup, dan bahkan kalau semua saham "data pool lemah"
  ///                       dianggap bermasalah pun, syarat BAHAYA tetap tidak terpenuhi.
  ///        TIDAK BISA DINILAI : selain itu (pasar terdeteksi tutup, saham segar < 6, atau
  ///                       hasilnya bergantung pada pool yang datanya lemah).
  ///      BAHAYA menambah hitungan menuju Siaga dan mengulang hitungan menuju padam; JELAS NORMAL
  ///      sebaliknya. TIDAK BISA DINILAI: hitungan menuju Siaga DIBEKUKAN (tidak diulang dari
  ///      nol), hitungan menuju padam diulang dari nol, sakelar tidak berubah.
  ///      Bekuan hanya bertahan 2 jam: kalau sudah lebih dari 2 jam sejak update terakhir yang
  ///      bisa dinilai (termasuk jeda panjang, akhir pekan, dan hari libur), kedua hitungan mulai
  ///      dari nol.
  function _majukanHitungan(uint32 nomor, uint256 sekarang, bool buka, uint256 segar, uint256 bermasalah, uint256 lemah)
    internal
    returns (uint32 tinggi, uint32 rendah)
  {
    tinggi = updateSkorTinggiBeruntun;
    rendah = updateSkorRendahBeruntun;
    uint256 nilaiTerakhir = waktuNilaiTerakhir;
    if (nilaiTerakhir != 0 && sekarang - nilaiTerakhir > BATAS_UMUR_INDEKS) {
      tinggi = 0;
      rendah = 0;
    }
    bool siaga = siagaAktif;
    bool dinilai = false;
    if (buka && segar >= MIN_SAHAM_SEGAR) {
      uint256 denganLemah = bermasalah + lemah;
      if ((bermasalah * 100) / segar >= SKOR_SIAGA && bermasalah >= MIN_BERMASALAH_SIAGA) {
        // BAHAYA
        dinilai = true;
        tinggi += 1;
        rendah = 0;
        if (tinggi >= UPDATE_SIAGA) siaga = true;
      } else if (!((denganLemah * 100) / segar >= SKOR_SIAGA && denganLemah >= MIN_BERMASALAH_SIAGA)) {
        // JELAS NORMAL
        dinilai = true;
        rendah += 1;
        tinggi = 0;
        if (rendah >= UPDATE_PULIH) siaga = false;
      }
    }
    if (!dinilai) rendah = 0; // tidak bisa dinilai: hitungan Siaga dibekukan, hitungan padam diulang
    else waktuNilaiTerakhir = uint64(sekarang);

    updateSkorTinggiBeruntun = tinggi;
    updateSkorRendahBeruntun = rendah;
    if (siaga != siagaAktif) {
      siagaAktif = siaga;
      emit SiagaBerubah(nomor, siaga);
    }
  }

  // ------------------------------------------------------------------
  // Fungsi baca
  // ------------------------------------------------------------------

  /// @notice Status saat ini.
  /// @dev Kontrak lain sebaiknya memakai fungsi ini (atau `ringkasan`), BUKAN angka `skor` saja:
  ///      `skor` bisa 0 padahal statusnya Tidak diketahui. Saat status Tidak diketahui, `siagaAktif`
  ///      tetap bisa dibaca untuk tahu apakah sakelar Siaga masih menyala.
  function status() public view returns (Status) {
    uint256 terakhir = waktuUpdateTerakhir;
    if (terakhir == 0 || block.timestamp - terakhir > BATAS_UMUR_INDEKS) return Status.TidakDiketahui;
    if (bursaTutup(block.timestamp)) return Status.TidakDiketahui; // akhir pekan: tidak menilai
    if (!pasarBuka) return Status.TidakDiketahui; // feed tidak bergerak (mis. hari libur): tidak menilai
    if (jumlahSegar < MIN_SAHAM_SEGAR) return Status.TidakDiketahui;
    if (siagaAktif) return Status.Siaga;
    if (skor >= SKOR_WASPADA) return Status.Waspada; // termasuk skor tinggi yang belum memenuhi syarat Siaga
    return Status.Cerah;
  }

  /// @notice Apakah waktu `t` (detik Unix) jatuh di akhir pekan bursa: Sabtu 00:00 UTC sampai
  ///         Senin 01:30 UTC. Aman untuk musim panas maupun musim dingin di AS.
  function bursaTutup(uint256 t) public pure returns (bool) {
    uint256 w = _detikSejakSenin(t);
    return w >= AWAL_TUTUP || w < AKHIR_TUTUP;
  }

  /// @notice Kapan bursa buka lagi (Senin 01:30 UTC berikutnya) kalau `t` jatuh di akhir pekan.
  function bukaLagi(uint256 t) public pure returns (uint256) {
    uint256 w = _detikSejakSenin(t);
    if (w < AKHIR_TUTUP) return t - w + AKHIR_TUTUP;
    return t - w + 7 days + AKHIR_TUTUP;
  }

  /// @dev 1 Januari 1970 adalah hari Kamis, jadi Senin pertama = hari ke-4. (t + 3 hari) mod 7 hari
  ///      = detik yang sudah lewat sejak Senin 00:00 UTC.
  function _detikSejakSenin(uint256 t) internal pure returns (uint256) {
    return (t + 3 days) % 7 days;
  }

  /// @notice Ringkasan dalam satu panggilan (untuk aplikasi dan kontrak lain).
  function ringkasan()
    external
    view
    returns (
      uint8 skor_,
      Status status_,
      uint64 waktuUpdateTerakhir_,
      uint8 jumlahBermasalah_,
      uint8 jumlahSegar_,
      uint32 updateSkorTinggiBeruntun_,
      uint32 updateSkorRendahBeruntun_,
      bool siagaAktif_,
      uint8 jumlahPoolLemah_,
      bool pasarBuka_
    )
  {
    return (
      skor,
      status(),
      waktuUpdateTerakhir,
      jumlahBermasalah,
      jumlahSegar,
      updateSkorTinggiBeruntun,
      updateSkorRendahBeruntun,
      siagaAktif,
      jumlahPoolLemah,
      pasarBuka
    );
  }

  function jumlahSaham() external view returns (uint256) {
    return _saham.length;
  }

  function saham(uint256 i) external view returns (Saham memory) {
    return _saham[i];
  }

  function rincian(uint256 i) external view returns (Rincian memory) {
    return _rincian[i];
  }

  function semuaRincian() external view returns (Saham[] memory daftar, Rincian[] memory hasil) {
    return (_saham, _rincian);
  }

  /// @notice Harga pool saham ke-i saat ini (nilai tengah dari 30 rata-rata 1 menit dalam 30 menit
  ///         terakhir), dalam desimal feed. Bisa dipakai untuk cek manual.
  function hargaTwap(uint256 i) external view returns (bool ok, uint256 harga) {
    (ok, harga,) = _pool(i);
  }

  /// @notice Data pool saham ke-i saat ini: harga (seperti `hargaTwap`), kedalaman (USDC virtual
  ///         mentah dari likuiditas rata-rata waktu 30 menit), dan apakah datanya cukup kuat.
  function dataPool(uint256 i) external view returns (bool hargaOk, uint256 harga, uint256 kedalaman, bool kuat) {
    (hargaOk, harga, kedalaman) = _pool(i);
    kuat = _poolKuat(hargaOk, kedalaman);
  }

  // ------------------------------------------------------------------
  // Internal — pemeriksaan satu saham
  // ------------------------------------------------------------------

  /// @return r Rincian saham ke-i.
  /// @return feedBaru True kalau harga resminya sah dan diperbarui dalam 4 jam terakhir (dipakai
  ///         untuk menyimpulkan "pasar buka").
  function _periksa(uint256 i, uint256 sekarang) internal view returns (Rincian memory r, bool feedBaru) {
    Saham memory s = _saham[i];

    // 1) Harga Chainlink + umur + desimal feed masih sama seperti saat dipasang.
    bool feedOk;
    (feedOk, r.hargaChainlink, r.waktuChainlink) = _bacaFeed(i, s.feed, sekarang);
    feedBaru = feedOk && sekarang - r.waktuChainlink <= JENDELA_FEED_BARU;

    // 2) Data pool 30 menit dari Aerodrome: harga (nilai tengah) dan kedalaman (rata-rata waktu).
    bool hargaPoolOk;
    (hargaPoolOk, r.hargaTwap, r.kedalamanPool) = _pool(i);
    bool poolKuat = _poolKuat(hargaPoolOk, r.kedalamanPool);

    // 3) Status jeda token (TRANSFER, MINT, BURN). Dibaca TERPISAH dari kesegaran harga resmi:
    //    token yang dijeda tetap dihitung bermasalah walau feed-nya sendiri sedang basi/dibekukan.
    bool jedaTerbaca;
    (jedaTerbaca, r.dijeda) = _tokenDijeda(s.token);

    // 4) Total pasokan — info saja, tidak memengaruhi skor.
    (, r.totalPasokan) = _bacaAngka(s.token, abi.encodeCall(IB20Min.totalSupply, ()));

    // Masuk penyebut kalau status jeda terbaca DAN (harga resmi segar ATAU token dijeda).
    r.segar = jedaTerbaca && (feedOk || r.dijeda);
    if (r.segar) {
      if (feedOk) {
        if (poolKuat) {
          // Lebih murah 3% atau lebih: harga pool <= chainlink * 97%. Hanya arah "lebih murah".
          r.murah = r.hargaTwap * 10_000 <= uint256(r.hargaChainlink) * (10_000 - DISKON_BPS);
        } else {
          // Harga resmi segar tetapi data pool lemah/tidak sah: TETAP di penyebut sebagai
          // "tidak murah" (tidak keluar dari hitungan), dan dicatat.
          r.poolLemah = true;
        }
      }
      r.bermasalah = r.murah || r.dijeda;
    }
  }

  /// @dev Data pool "kuat" kalau harganya sah DAN kedalaman rata-rata waktunya minimal $2.500.
  function _poolKuat(bool hargaOk, uint256 kedalaman) internal view returns (bool) {
    return hargaOk && kedalaman >= MIN_KEDALAMAN_POOL_USD * 10 ** _desimalUsdc;
  }

  /// @dev Baca harga Chainlink. `ok` hanya kalau angkanya wajar, tidak basi, dan desimal feed
  ///      masih sama seperti saat kontrak dipasang.
  function _bacaFeed(uint256 i, address feed, uint256 sekarang)
    internal
    view
    returns (bool ok, int256 jawaban, uint64 waktu)
  {
    (bool terbaca, bytes memory b) = _baca(feed, abi.encodeCall(IChainlinkFeed.latestRoundData, ()), GAS_BACA, 160);
    if (!terbaca || b.length < 160) return (false, 0, 0);
    jawaban = int256(_kata(b, 1));
    uint256 updatedAt = _kata(b, 3);
    waktu = updatedAt > type(uint64).max ? type(uint64).max : uint64(updatedAt);
    // Angka mustahil (<= 0 atau sangat besar), waktu kosong / dari masa depan / basi -> tidak sah.
    if (jawaban <= 0 || uint256(jawaban) > BATAS_ANGKA) return (false, jawaban, waktu);
    if (updatedAt == 0 || updatedAt > sekarang || sekarang - updatedAt > BATAS_UMUR_FEED) return (false, jawaban, waktu);
    (bool okD, uint256 d) = _bacaAngka(feed, abi.encodeCall(IChainlinkFeed.decimals, ()));
    ok = okD && d == _desimalFeed[i];
  }

  /// @dev `terbaca` hanya kalau ketiga status (TRANSFER, MINT, BURN) berhasil dibaca.
  function _tokenDijeda(address token) internal view returns (bool terbaca, bool dijeda) {
    (bool p0, bool j0) = _bacaBool(token, abi.encodeCall(IB20Min.isPaused, (FITUR_TRANSFER)));
    (bool p1, bool j1) = _bacaBool(token, abi.encodeCall(IB20Min.isPaused, (FITUR_MINT)));
    (bool p2, bool j2) = _bacaBool(token, abi.encodeCall(IB20Min.isPaused, (FITUR_BURN)));
    return (p0 && p1 && p2, j0 || j1 || j2);
  }

  /// @dev Data pool 30 menit yang tahan gangguan sesaat.
  ///      HARGA: jendela 30 menit dibagi 30 potong @ 1 menit. Tiap potong dihitung rata-rata
  ///      tick-nya, lalu diambil NILAI TENGAH. Karena jumlah potong genap, ada dua angka tengah;
  ///      dipakai yang "kurang murah" di antara keduanya. Akibatnya, untuk membuat saham tampak
  ///      murah, penyerang harus merusak minimal 16 dari 30 potong. Satu dorongan harga yang
  ///      diletakkan tepat di batas dua potong masih bisa merusak dua potong sekaligus, jadi
  ///      batas bawah yang jujur adalah 8 dorongan terpisah (±16 detik) per pool per update, yang
  ///      tersebar di sedikitnya 15 menit. Itu jauh lebih mahal daripada rancangan lama
  ///      (2 dorongan, 3 detik), BUKAN mustahil.
  ///      KEDALAMAN: likuiditas aktif rata-rata waktu (rata-rata harmonik) selama 30 menit, dari
  ///      selisih secondsPerLiquidityCumulative, dinyatakan sebagai "USDC virtual". Tidak bisa
  ///      digelembungkan dalam satu transaksi: menambah likuiditas mencatat titik riwayat dengan
  ///      likuiditas LAMA (CLPool._modifyPosition), dan waktu yang sudah lewat tidak bisa diubah.
  ///      Hasil harga: harga 1 token saham dalam USDC, dengan jumlah desimal yang sama seperti feed.
  function _pool(uint256 i) internal view returns (bool ok, uint256 harga, uint256 kedalaman) {
    bool usdc0 = _usdcToken0[i];
    (bool okAmati, int24 tickTengah, uint256 likuiditas) = _amati(_saham[i].pool, usdc0);
    if (!okAmati) return (false, 0, 0);

    uint256 sqrtP = TickMath.getSqrtPriceAtTick(tickTengah);
    uint256 satuToken = 10 ** _desimalToken[i];

    // Berapa USDC mentah untuk 1 token saham utuh.
    // Harga pool (token1 per token0, satuan mentah) = sqrtP^2 / 2^192.
    // USDC virtual pada likuiditas L: L / sqrtP (kalau USDC = token0) atau L * sqrtP (token1).
    uint256 usdcMentah;
    if (usdc0) {
      // token0 = USDC, token1 = saham  ->  USDC per saham = 2^192 / sqrtP^2
      usdcMentah = FullMath.mulDiv(FullMath.mulDiv(satuToken, 1 << 96, sqrtP), 1 << 96, sqrtP);
      kedalaman = FullMath.mulDiv(likuiditas, 1 << 96, sqrtP);
    } else {
      // token0 = saham, token1 = USDC  ->  USDC per saham = sqrtP^2 / 2^192
      usdcMentah = FullMath.mulDiv(FullMath.mulDiv(satuToken, sqrtP, 1 << 96), sqrtP, 1 << 96);
      kedalaman = FullMath.mulDiv(likuiditas, sqrtP, 1 << 96);
    }
    if (kedalaman > BATAS_ANGKA) kedalaman = BATAS_ANGKA;
    if (usdcMentah > BATAS_ANGKA) return (false, 0, kedalaman); // harga mustahil; juga mencegah perkalian meluap

    // Setarakan desimal: USDC (6) -> desimal feed (biasanya 8).
    uint8 dFeed = _desimalFeed[i];
    uint8 dUsdc = _desimalUsdc;
    if (dFeed >= dUsdc) harga = usdcMentah * 10 ** (dFeed - dUsdc);
    else harga = usdcMentah / 10 ** (dUsdc - dFeed);
    if (harga == 0) return (false, 0, kedalaman);
    return (true, harga, kedalaman);
  }

  /// @dev Satu panggilan observe() dengan 31 titik (tiap 1 menit selama 30 menit). Menghasilkan:
  ///      - nilai tengah dari 30 rata-rata tick @ 1 menit (yang "kurang murah" dari dua angka tengah);
  ///      - likuiditas aktif rata-rata waktu selama 30 menit (0 kalau tidak bisa dihitung).
  function _amati(address pool, bool usdc0) internal view returns (bool ok, int24 tickTengah, uint256 likuiditas) {
    uint256 potong = POTONG_JENDELA;
    uint256 lama = JENDELA_TWAP / potong; // 60 detik
    uint32[] memory lalu = new uint32[](potong + 1);
    for (uint256 k; k <= potong; k++) {
      lalu[k] = uint32(JENDELA_TWAP - k * lama); // [1800, 1740, ..., 60, 0]
    }

    // Balasan observe(): (offsetA, offsetB, panjangA, A[0..30], panjangB, B[0..30]).
    (bool okPanggil, bytes memory b) =
      _baca(pool, abi.encodeCall(ICLPoolMin.observe, (lalu)), GAS_OBSERVE, 32 * (4 + 2 * (potong + 1)));
    if (!okPanggil || b.length < 64) return (false, 0, 0);
    uint256 awal = _kata(b, 0); // offset (dalam byte) ke panjang array tick
    uint256 awalL = _kata(b, 1); // offset (dalam byte) ke panjang array secondsPerLiquidity
    if (awal % 32 != 0 || awal > b.length || awalL % 32 != 0 || awalL > b.length) return (false, 0, 0);
    awal /= 32; // sekarang dalam satuan kata
    awalL /= 32;
    if (b.length < (awal + 1 + potong + 1) * 32 || b.length < (awalL + 1 + potong + 1) * 32) return (false, 0, 0);
    if (_kata(b, awal) != potong + 1 || _kata(b, awalL) != potong + 1) return (false, 0, 0);

    int256[] memory tick = new int256[](potong);
    for (uint256 k; k < potong; k++) {
      int256 sebelum = int256(_kata(b, awal + 1 + k));
      int256 berikut = int256(_kata(b, awal + 2 + k));
      if (sebelum < type(int56).min || sebelum > type(int56).max) return (false, 0, 0);
      if (berikut < type(int56).min || berikut > type(int56).max) return (false, 0, 0);
      int256 selisih = berikut - sebelum;
      int256 rata = selisih / int256(lama);
      // dibulatkan ke arah minus tak hingga (cara standar Uniswap OracleLibrary)
      if (selisih < 0 && (selisih % int256(lama) != 0)) rata--;
      if (rata < TickMath.MIN_TICK || rata > TickMath.MAX_TICK) return (false, 0, 0);
      tick[k] = rata;
    }

    // Urutkan (30 angka saja) dari kecil ke besar.
    for (uint256 a = 1; a < potong; a++) {
      int256 x = tick[a];
      uint256 c = a;
      while (c > 0 && tick[c - 1] > x) {
        tick[c] = tick[c - 1];
        c--;
      }
      tick[c] = x;
    }
    // Dua angka tengah: indeks 14 dan 15. Dipakai yang "kurang murah":
    // - USDC = token0: tick lebih TINGGI berarti saham lebih murah -> ambil yang lebih rendah (14);
    // - saham = token0: tick lebih RENDAH berarti saham lebih murah -> ambil yang lebih tinggi (15).
    int256 tengah = usdc0 ? tick[potong / 2 - 1] : tick[potong / 2];

    // Likuiditas rata-rata waktu: jendela / selisih secondsPerLiquidity (angka Q128, kumulatif
    // uint160 yang boleh berputar). Selisih 0 mustahil di pool sungguhan -> dianggap tidak terukur.
    uint256 lAwal = _kata(b, awalL + 1); // 30 menit lalu
    uint256 lAkhir = _kata(b, awalL + 1 + potong); // sekarang
    if (lAwal <= type(uint160).max && lAkhir <= type(uint160).max) {
      uint256 selisihL;
      unchecked {
        selisihL = (lAkhir - lAwal) & type(uint160).max;
      }
      if (selisihL != 0) {
        likuiditas = (JENDELA_TWAP << 128) / selisihL;
        if (likuiditas > type(uint128).max) likuiditas = type(uint128).max;
      }
    }
    // Aman diperkecil: sudah dicek berada di antara MIN_TICK dan MAX_TICK.
    // forge-lint: disable-next-line(unsafe-typecast)
    return (true, int24(tengah), likuiditas);
  }

  // ------------------------------------------------------------------
  // Internal — panggilan keluar yang aman
  // ------------------------------------------------------------------

  /// @dev Panggilan baca (STATICCALL) dengan batas gas dan batas ukuran balasan.
  ///      - Tidak pernah membuat update gagal hanya karena targetnya rusak, menolak, mengirim
  ///        balasan cacat, atau mengirim balasan raksasa.
  ///      - Kalau panggilan gagal DAN sisa gas sangat sedikit, berarti pemanggil update() sengaja
  ///        (atau tidak sengaja) memberi gas terlalu sedikit. Dalam hal itu seluruh update
  ///        dibatalkan (`GasKurang`), supaya tidak ada yang bisa "mematikan" bacaan tertentu
  ///        dengan mengatur jumlah gas.
  function _baca(address target, bytes memory data, uint256 batasGas, uint256 maksBalasan)
    internal
    view
    returns (bool ok, bytes memory balasan)
  {
    assembly ("memory-safe") {
      ok := staticcall(batasGas, target, add(data, 32), mload(data), 0, 0)
      let ukuran := returndatasize()
      if gt(ukuran, maksBalasan) { ukuran := maksBalasan }
      balasan := mload(0x40)
      mstore(balasan, ukuran)
      returndatacopy(add(balasan, 32), 0, ukuran)
      mstore(0x40, add(add(balasan, 32), and(add(ukuran, 31), not(31))))
    }
    if (!ok && gasleft() < batasGas / 63) revert GasKurang();
  }

  /// @dev Baca satu angka (32 byte). Alamat tanpa kode menghasilkan balasan kosong -> tidak terbaca.
  function _bacaAngka(address target, bytes memory data) internal view returns (bool terbaca, uint256 nilai) {
    (bool ok, bytes memory b) = _baca(target, data, GAS_BACA, 32);
    if (!ok || b.length < 32) return (false, 0);
    return (true, _kata(b, 0));
  }

  /// @dev Baca satu nilai benar/salah. Nilai selain 0 atau 1 dianggap tidak terbaca.
  function _bacaBool(address target, bytes memory data) internal view returns (bool terbaca, bool nilai) {
    (bool ok, uint256 v) = _bacaAngka(target, data);
    if (!ok || v > 1) return (false, false);
    return (true, v == 1);
  }

  /// @dev Ambil kata (32 byte) ke-`indeks` dari balasan. Pemanggil sudah memastikan panjangnya cukup.
  function _kata(bytes memory b, uint256 indeks) internal pure returns (uint256 w) {
    assert(b.length >= (indeks + 1) * 32);
    assembly ("memory-safe") {
      w := mload(add(add(b, 32), mul(indeks, 32)))
    }
  }
}
