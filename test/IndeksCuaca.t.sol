// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {IndeksCuaca} from "src/IndeksCuaca.sol";
import {FeedTiruan, TokenTiruan, PoolTiruan} from "./mocks/Tiruan.sol";

/// Alat bantu bersama untuk uji unit IndeksCuaca: 10 saham tiruan (sama seperti daftar asli).
abstract contract IndeksUjiDasar is Test {
  uint256 constant N = 10;
  int24 constant TICK = -4898; // ±$163,20 per token (sama seperti NVDAc saat dicek)
  int24 constant GESER_50_PERSEN = 7000; // ±50% harga
  int24 constant TICK_EKSTREM = 800_000; // lonjakan ke harga mustahil

  // Waktu uji (UTC). Semua uji mulai hari Selasa supaya tidak menabrak akhir pekan tanpa sengaja.
  uint256 constant SELASA_PAGI = 1_799_740_800; // Selasa 12 Jan 2027 08:00 UTC
  uint256 constant SABTU = 1_800_057_600; // Sabtu 16 Jan 2027 00:00 UTC = awal tutup
  uint256 constant SENIN_BUKA = SABTU + 2 days + 90 minutes; // Senin 18 Jan 2027 01:30 UTC

  uint8 constant TIDAK_DIKETAHUI = uint8(IndeksCuaca.Status.TidakDiketahui);
  uint8 constant CERAH = uint8(IndeksCuaca.Status.Cerah);
  uint8 constant WASPADA = uint8(IndeksCuaca.Status.Waspada);
  uint8 constant SIAGA = uint8(IndeksCuaca.Status.Siaga);

  IndeksCuaca indeks;
  TokenTiruan usdc;
  TokenTiruan[] token;
  FeedTiruan[] feed;
  PoolTiruan[] pool;
  uint256[] hargaNormal; // harga pool saat normal (tick dasar), dihitung sekali oleh kontrak

  function _pasang() internal {
    vm.warp(SELASA_PAGI);
    vm.roll(1_000_000);
    usdc = new TokenTiruan(6);
    indeks = new IndeksCuaca(address(usdc), _buatDaftar());
    for (uint256 i; i < N; i++) {
      (bool ok, uint256 twap) = indeks.hargaTwap(i);
      assertTrue(ok);
      hargaNormal.push(twap);
    }
    _semuaNormal();
  }

  function _buatDaftar() internal returns (IndeksCuaca.Saham[] memory daftar) {
    daftar = new IndeksCuaca.Saham[](N);
    for (uint256 i; i < N; i++) {
      TokenTiruan t = new TokenTiruan(8);
      t.aturPasokan(1_000e8);
      FeedTiruan f = new FeedTiruan();
      // Separuh pool USDC=token0, separuh saham=token0 (menguji dua arah rumus).
      PoolTiruan p = _usdcDulu(i)
        ? new PoolTiruan(address(usdc), address(t), TICK)
        : new PoolTiruan(address(t), address(usdc), -TICK);
      token.push(t);
      feed.push(f);
      pool.push(p);
      daftar[i] = IndeksCuaca.Saham(address(t), address(f), address(p));
    }
  }

  function _usdcDulu(uint256 i) internal pure returns (bool) {
    return i % 2 == 0;
  }

  /// Tick yang membuat saham i lebih MURAH sebesar `geser` tick (arah tergantung orientasi pool).
  function _tickLebihMurah(uint256 i, int24 geser) internal pure returns (int24) {
    return _usdcDulu(i) ? TICK + geser : -TICK - geser;
  }

  function _tickLebihMahal(uint256 i, int24 geser) internal pure returns (int24) {
    return _usdcDulu(i) ? TICK - geser : -TICK + geser;
  }

  /// Feed mengikuti harga pool saat ini (tanpa mengubah pool), waktu feed = sekarang.
  function _feedIkutPool() internal {
    for (uint256 i; i < N; i++) {
      (, uint256 twap) = indeks.hargaTwap(i);
      feed[i].atur(int256(twap), block.timestamp);
    }
  }

  /// Semua pool normal dan dalam; feed = harga pool (selisih 0%), waktu feed = sekarang.
  function _semuaNormal() internal {
    for (uint256 i; i < N; i++) {
      pool[i].aturTick(_tickLebihMurah(i, 0));
      pool[i].aturLikuiditas(pool[i].LIKUIDITAS_AWAL());
      feed[i].aturMode(FeedTiruan.Mode.Normal);
      feed[i].atur(int256(hargaNormal[i]), block.timestamp);
    }
  }

  /// `berapa` pool pertama jatuh ±50% dan bertahan.
  function _poolMurah(uint256 berapa) internal {
    for (uint256 i; i < berapa; i++) pool[i].aturTick(_tickLebihMurah(i, GESER_50_PERSEN));
  }

  /// Pool saham i menjadi sangat dangkal ("data pool lemah").
  function _poolLemah(uint256 i) internal {
    pool[i].aturLikuiditas(1_000_000); // ±$1,3 USDC virtual, jauh di bawah $2.500
  }

  /// Buat harga pool saham i tepat di sisi "murah" batas 3% (dibulatkan ke atas).
  function _murah3persen(uint256 i) internal {
    (, uint256 twap) = indeks.hargaTwap(i);
    uint256 cl = (twap * 100 + 96) / 97; // dibulatkan ke atas -> twap/cl <= 97%
    feed[i].atur(int256(cl), block.timestamp);
  }

  function _segarkanWaktuFeed() internal {
    for (uint256 i; i < N; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
  }

  function _maju(uint256 detik) internal {
    vm.warp(block.timestamp + detik);
    vm.roll(block.number + detik * 5); // blok Base 200 milidetik
  }

  /// Maju 30 menit, waktu feed disegarkan (harga feed tetap), lalu update.
  function _majuDanUpdate() internal {
    _maju(30 minutes);
    _segarkanWaktuFeed();
    indeks.update();
  }

  /// Maju 30 menit, semua harga kembali normal, lalu update.
  function _majuDanUpdateNormal() internal {
    _maju(30 minutes);
    _semuaNormal();
    indeks.update();
  }

  /// Buat Siaga sungguhan: 6 pool jatuh ±50% dan bertahan 4 update.
  function _buatSiaga() internal {
    _poolMurah(6);
    indeks.update();
    _majuDanUpdate();
    _majuDanUpdate();
    _majuDanUpdate();
    assertEq(_status(), SIAGA);
    assertTrue(indeks.siagaAktif());
  }

  function _status() internal view returns (uint8) {
    return uint8(indeks.status());
  }
}

/// Uji unit dengan data tiruan.
contract IndeksCuacaTest is IndeksUjiDasar {
  function setUp() public {
    _pasang();
  }

  // =====================================================================
  // A. Skenario dasar
  // =====================================================================

  function test_SemuaNormal_Cerah() public {
    indeks.update();
    assertEq(indeks.skor(), 0);
    assertEq(indeks.jumlahSegar(), 10);
    assertEq(indeks.jumlahPoolLemah(), 0);
    assertTrue(indeks.pasarBuka());
    assertEq(_status(), CERAH);
  }

  function test_TigaSahamMurah3Persen_Waspada() public {
    for (uint256 i; i < 3; i++) _murah3persen(i);
    indeks.update();
    assertEq(indeks.jumlahBermasalah(), 3);
    assertEq(indeks.skor(), 30);
    assertEq(_status(), WASPADA);
  }

  function test_EnamSahamMurah_4Update_Siaga() public {
    for (uint256 i; i < 6; i++) _murah3persen(i);
    indeks.update(); // 1
    assertEq(_status(), WASPADA);
    _majuDanUpdate(); // 2
    assertEq(_status(), WASPADA);
    _majuDanUpdate(); // 3
    assertEq(_status(), WASPADA);
    assertFalse(indeks.siagaAktif());
    _majuDanUpdate(); // 4
    assertEq(indeks.skor(), 60);
    assertEq(indeks.updateSkorTinggiBeruntun(), 4);
    assertEq(_status(), SIAGA);
  }

  function test_LimaDari10_4Update_Siaga() public {
    for (uint256 i; i < 5; i++) _murah3persen(i);
    indeks.update();
    _majuDanUpdate();
    _majuDanUpdate();
    _majuDanUpdate();
    assertEq(indeks.skor(), 50);
    assertEq(_status(), SIAGA);
  }

  function test_EnamSahamMurah_Hanya1Update_BelumSiaga() public {
    for (uint256 i; i < 6; i++) _murah3persen(i);
    indeks.update();
    assertEq(indeks.skor(), 60);
    assertEq(indeks.updateSkorTinggiBeruntun(), 1);
    assertEq(_status(), WASPADA);
  }

  function test_Hanya1PoolDimanipulasi_TetapCerah() public {
    // Harga pool saham 0 dijatuhkan ±50% dan DITAHAN selama 30 menit penuh.
    pool[0].aturTick(_tickLebihMurah(0, GESER_50_PERSEN));
    indeks.update();
    assertTrue(indeks.rincian(0).murah);
    assertEq(indeks.jumlahBermasalah(), 1);
    assertEq(indeks.skor(), 10);
    assertEq(_status(), CERAH);
  }

  function test_BanyakHargaBasi_TidakDiketahui() public {
    // 5 feed terakhir diperbarui 2 hari lalu; 5 lainnya baru saja (pasar buka).
    vm.warp(block.timestamp + 3 days);
    for (uint256 i; i < N; i++) {
      uint256 w = i < 5 ? block.timestamp - 2 days : block.timestamp;
      feed[i].atur(feed[i].jawaban(), w);
    }
    indeks.update();
    assertTrue(indeks.pasarBuka());
    assertEq(indeks.jumlahSegar(), 5);
    assertEq(_status(), TIDAK_DIKETAHUI);
  }

  function test_UpdateSebelum30Menit_Ditolak() public {
    indeks.update();
    vm.warp(block.timestamp + 29 minutes);
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.TerlaluCepat.selector, block.timestamp + 1 minutes));
    indeks.update();
    vm.warp(block.timestamp + 1 minutes);
    indeks.update(); // tepat 30 menit: boleh
    assertEq(indeks.nomorUpdate(), 2);
  }

  // =====================================================================
  // B. Aturan dasar lainnya
  // =====================================================================

  function test_LebihMahal_TidakDihitung() public {
    (, uint256 twap) = indeks.hargaTwap(0);
    feed[0].atur(int256((twap * 100) / 110), block.timestamp); // pool 10% lebih MAHAL
    indeks.update();
    assertFalse(indeks.rincian(0).murah);
    assertEq(indeks.skor(), 0);
  }

  function test_Murah2koma9Persen_BelumBermasalah() public {
    (, uint256 twap) = indeks.hargaTwap(0);
    feed[0].atur(int256((twap * 1000) / 971), block.timestamp); // ±2,9% lebih murah
    indeks.update();
    assertFalse(indeks.rincian(0).murah);
  }

  /// Titik batas PERSIS 3%: harga pool x 10.000 == harga resmi x 9.700 -> sudah "murah".
  /// Satu satuan terkecil di atasnya -> belum. (Menutup mutasi "<= menjadi <".)
  function test_Murah_TitikBatasPersis3Persen() public {
    // Cari tick yang harga pool-nya habis dibagi 97, supaya harga resmi yang pas bisa dibuat.
    uint256 twap;
    for (int24 t = TICK; t < TICK + 5000; t++) {
      pool[0].aturTick(t);
      (, twap) = indeks.hargaTwap(0);
      if (twap % 97 == 0) break;
    }
    assertEq(twap % 97, 0, "tick yang cocok harus ditemukan");
    uint256 cl = (twap / 97) * 100; // twap * 10.000 == cl * 9.700 persis
    assertEq(twap * 10_000, cl * 9_700);

    feed[0].atur(int256(cl), block.timestamp);
    indeks.update();
    assertTrue(indeks.rincian(0).murah, "persis 3% lebih murah = murah");

    _maju(30 minutes);
    _segarkanWaktuFeed();
    feed[0].atur(int256(cl - 1), block.timestamp); // selisih sedikit di bawah 3%
    indeks.update();
    assertFalse(indeks.rincian(0).murah, "sedikit di bawah 3% = belum murah");
  }

  function test_TokenDijeda_Bermasalah() public {
    token[0].aturJeda(0, true); // TRANSFER
    token[1].aturJeda(1, true); // MINT
    token[2].aturJeda(2, true); // BURN
    token[3].aturJeda(3, true); // SEIZE -> tidak dihitung sesuai aturan
    indeks.update();
    assertTrue(indeks.rincian(0).dijeda);
    assertTrue(indeks.rincian(1).dijeda);
    assertTrue(indeks.rincian(2).dijeda);
    assertFalse(indeks.rincian(3).dijeda);
    assertEq(indeks.jumlahBermasalah(), 3);
  }

  function test_IndeksLebihDari2JamTidakDiupdate_TidakDiketahui() public {
    indeks.update();
    assertEq(_status(), CERAH);
    vm.warp(block.timestamp + 2 hours);
    assertEq(_status(), CERAH); // tepat 2 jam masih sah
    vm.warp(block.timestamp + 1);
    assertEq(_status(), TIDAK_DIKETAHUI);
  }

  function test_JedaPanjangMengulangHitunganSiaga() public {
    for (uint256 i; i < 6; i++) _murah3persen(i);
    indeks.update();
    _majuDanUpdate();
    _majuDanUpdate(); // 3 beruntun
    assertEq(indeks.updateSkorTinggiBeruntun(), 3);
    vm.warp(block.timestamp + 2 hours + 1); // lebih dari 2 jam tanpa update
    _segarkanWaktuFeed();
    indeks.update();
    assertEq(indeks.updateSkorTinggiBeruntun(), 1); // mulai lagi dari 1, bukan 4
    assertEq(_status(), WASPADA);
  }

  function test_JedaTepat2Jam_HitunganTidakDiulang() public {
    for (uint256 i; i < 6; i++) _murah3persen(i);
    indeks.update();
    vm.warp(block.timestamp + 2 hours); // tepat 2 jam: masih "berturut-turut"
    _segarkanWaktuFeed();
    indeks.update();
    assertEq(indeks.updateSkorTinggiBeruntun(), 2);
  }

  function test_TotalPasokanDicatatTapiTidakMasukSkor() public {
    token[0].aturPasokan(1e8); // pasokan anjlok 99,9%
    indeks.update();
    assertEq(indeks.rincian(0).totalPasokan, 1e8);
    assertEq(indeks.skor(), 0);
  }

  function test_RumusHarga_DuaArahPool() public view {
    // tick -4898 (USDC=token0) dan +4898 (saham=token0) harus ±$163,195 (8 desimal).
    (bool ok0, uint256 h0) = indeks.hargaTwap(0);
    (bool ok1, uint256 h1) = indeks.hargaTwap(1);
    assertTrue(ok0 && ok1);
    assertApproxEqRel(h0, 163.195e8, 0.0001e18); // toleransi 0,01%
    assertApproxEqRel(h1, 163.195e8, 0.0001e18);
  }

  function test_RumusHarga_Tick0_Sama100Dolar() public {
    pool[0].aturTick(0); // 1 unit mentah saham (1e-8) = 1 unit mentah USDC (1e-6) -> $100
    (, uint256 h) = indeks.hargaTwap(0);
    assertEq(h, 100e8);
  }

  function test_SebelumUpdatePertama_TidakDiketahui() public view {
    assertEq(_status(), TIDAK_DIKETAHUI);
  }

  function test_SiapaSajaBolehUpdate() public {
    vm.prank(address(0xBEEF));
    indeks.update();
    assertEq(indeks.nomorUpdate(), 1);
  }

  // =====================================================================
  // C. Perbaikan 1 — harga pool: nilai tengah dari 30 potong @ 1 menit
  // =====================================================================

  /// Satu lonjakan 1 detik ke harga mustahil di 6 pool: tidak berpengaruh.
  function test_P1_LonjakanTurunSesaatDi6Pool_TetapCerah() public {
    for (uint256 i; i < 6; i++) pool[i].tambahLonjakan(100, 99, _tickLebihMurah(i, TICK_EKSTREM - 10_000));
    indeks.update();
    assertEq(indeks.jumlahBermasalah(), 0);
    assertEq(_status(), CERAH);
  }

  /// 15 dari 30 potong murah (separuh waktu!) belum cukup; 16 dari 30 baru cukup.
  /// Diuji untuk DUA arah pool (saham 0: USDC=token0; saham 1: saham=token0).
  function test_P1_LimaBelasDari30PotongMurah_BelumBermasalah() public {
    for (uint256 i; i < 2; i++) {
      for (uint256 k = 15; k < 30; k++) pool[i].aturTickPotong(k, _tickLebihMurah(i, GESER_50_PERSEN));
    }
    indeks.update();
    assertFalse(indeks.rincian(0).murah);
    assertFalse(indeks.rincian(1).murah);
    assertEq(indeks.jumlahBermasalah(), 0);
  }

  function test_P1_EnamBelasDari30PotongMurah_Bermasalah() public {
    for (uint256 i; i < 2; i++) {
      for (uint256 k = 14; k < 30; k++) pool[i].aturTickPotong(k, _tickLebihMurah(i, GESER_50_PERSEN));
    }
    indeks.update();
    assertTrue(indeks.rincian(0).murah);
    assertTrue(indeks.rincian(1).murah);
  }

  /// Arah sebaliknya: saat harga benar-benar murah, 14 potong "dinormalkan" tidak menyembunyikannya;
  /// butuh 15 potong. (Angka tengah yang dipakai adalah yang "kurang murah".)
  function test_P1_MenyembunyikanMurah_Butuh15Potong() public {
    pool[0].aturTick(_tickLebihMurah(0, GESER_50_PERSEN));
    for (uint256 k; k < 14; k++) pool[0].aturTickPotong(k, _tickLebihMurah(0, 0));
    indeks.update();
    assertTrue(indeks.rincian(0).murah, "14 potong normal: masih murah");

    _maju(30 minutes);
    _segarkanWaktuFeed();
    pool[0].aturTickPotong(14, _tickLebihMurah(0, 0)); // potong ke-15
    indeks.update();
    assertFalse(indeks.rincian(0).murah, "15 potong normal: tidak terlihat murah lagi");
  }

  /// Serangan sebaliknya: saat krisis sungguhan (Siaga), satu lonjakan NAIK sesaat tidak boleh
  /// menghapus Siaga.
  function test_P1_LonjakanNaikSesaat_TidakMenghapusSiaga() public {
    _buatSiaga();
    for (uint256 i; i < 6; i++) pool[i].tambahLonjakan(100, 99, _tickLebihMahal(i, TICK_EKSTREM - 10_000));
    _majuDanUpdate();
    assertEq(indeks.jumlahBermasalah(), 6);
    assertEq(_status(), SIAGA);
  }

  /// Rata-rata tick tiap potong dibulatkan ke arah minus tak hingga (bukan ke nol).
  /// Tiap menit: 59 detik di tick 0 dan 1 detik di tick -30 -> rata-rata -0,5 -> harus -1.
  /// (Menutup mutasi "pembulatan tick dihapus".)
  function test_P1_PembulatanTickKeBawah() public {
    pool[0].aturTick(0);
    for (uint32 k; k < 30; k++) pool[0].tambahLonjakan(1800 - 60 * k, 1800 - 60 * k - 1, -30);
    pool[2].aturTick(-1); // pembanding: harga rata persis di tick -1 (arah pool sama)
    (, uint256 h) = indeks.hargaTwap(0);
    (, uint256 hMinus1) = indeks.hargaTwap(2);
    assertEq(h, hMinus1, "rata-rata -0,5 harus dibulatkan ke -1");
    pool[2].aturTick(0);
    (, uint256 h0) = indeks.hargaTwap(2);
    assertTrue(h != h0, "bukan dibulatkan ke 0");
  }

  /// Harga pool yang mustahil besar ditolak (bukan dipakai). (Menutup mutasi "batas harga dihapus".)
  function test_P1_HargaPoolMustahil_Ditolak_DicatatPoolLemah() public {
    pool[0].aturTick(-887_272); // USDC=token0: harga saham menjadi angka raksasa
    (bool ok, uint256 h) = indeks.hargaTwap(0);
    assertFalse(ok);
    assertEq(h, 0);
    indeks.update();
    assertEq(indeks.rincian(0).hargaTwap, 0);
    assertTrue(indeks.rincian(0).poolLemah);
    assertFalse(indeks.rincian(0).murah);
    assertTrue(indeks.rincian(0).segar);
  }

  function test_P1_HargaPoolEkstrem_TidakMeluap() public {
    // Harga pool didorong ke dua ujung paling ekstrem dan ditahan: update tidak boleh gagal.
    pool[0].aturTick(887_272);
    pool[1].aturTick(-887_272);
    pool[2].aturTick(-887_272);
    pool[3].aturTick(887_272);
    indeks.update();
    assertEq(indeks.nomorUpdate(), 1);
    assertEq(indeks.jumlahSegar(), 10); // tetap di penyebut
    assertEq(indeks.jumlahBermasalah(), 0);
  }

  // =====================================================================
  // D. Perbaikan 2 — syarat isi pool: likuiditas rata-rata waktu
  // =====================================================================

  /// Titik batas PERSIS: kedalaman $2.500 -> kuat; kurang 1 satuan terkecil -> lemah.
  /// Di tick 0 (USDC=token0), USDC virtual = likuiditas, jadi angkanya bisa dibuat pas.
  /// (Menutup mutasi ">= menjadi >".)
  function test_P2_TitikBatasPersisAmbangKedalaman() public {
    pool[0].aturTick(0);
    _feedIkutPool();
    pool[0].aturLikuiditas(2_500e6);
    (, , uint256 kedalaman, bool kuat) = indeks.dataPool(0);
    assertEq(kedalaman, 2_500e6);
    assertTrue(kuat, "persis di ambang = kuat");

    pool[0].aturLikuiditas(2_500e6 - 1);
    (, , kedalaman, kuat) = indeks.dataPool(0);
    assertEq(kedalaman, 2_500e6 - 1);
    assertFalse(kuat, "satu satuan di bawah ambang = lemah");
    assertEq(indeks.MIN_KEDALAMAN_POOL_USD(), 2_500);
  }

  /// Titik batas yang sama, tetapi lewat update(): persis $2.500 -> boleh dinilai murah;
  /// satu satuan di bawahnya -> "data pool lemah", tidak boleh dinilai murah.
  function test_P2_TitikBatasPersisAmbangKedalaman_LewatUpdate() public {
    pool[0].aturTick(0); // harga pool $100, USDC virtual = likuiditas
    feed[0].atur(int256(200e8), block.timestamp); // harga resmi $200: pool 50% lebih murah
    pool[0].aturLikuiditas(2_500e6);
    indeks.update();
    assertEq(indeks.rincian(0).kedalamanPool, 2_500e6);
    assertFalse(indeks.rincian(0).poolLemah, "persis di ambang: data pool kuat");
    assertTrue(indeks.rincian(0).murah);

    _maju(30 minutes);
    _segarkanWaktuFeed();
    pool[0].aturLikuiditas(2_500e6 - 1);
    indeks.update();
    assertTrue(indeks.rincian(0).poolLemah, "satu satuan di bawah ambang: data pool lemah");
    assertFalse(indeks.rincian(0).murah);
    assertTrue(indeks.rincian(0).segar);
  }

  function test_P2_KedalamanDuaArahPool() public view {
    // Likuiditas 4e10 pada harga ±$163: ±$51 ribu USDC virtual, sama untuk dua arah pool.
    (, , uint256 k0,) = indeks.dataPool(0);
    (, , uint256 k1,) = indeks.dataPool(1);
    assertApproxEqRel(k0, 51_100e6, 0.01e18);
    assertApproxEqRel(k1, 51_100e6, 0.01e18);
  }

  /// Rata-rata WAKTU: likuiditas yang hanya hadir sebentar tidak mengangkat pool dangkal.
  /// Pool dangkal 29 menit 59 detik, lalu "disuntik" likuiditas raksasa selama 1 detik terakhir.
  function test_P2_SuntikanSesaat_TidakMengangkatPoolDangkal() public {
    pool[0].aturLikuiditas(1_000_000); // dangkal
    pool[0].tambahDangkal(1, 0, type(uint128).max); // 1 detik terakhir: likuiditas raksasa
    (, , uint256 kedalaman, bool kuat) = indeks.dataPool(0);
    assertFalse(kuat);
    assertLt(kedalaman, 10e6); // tetap hanya beberapa dolar
  }

  /// Sebaliknya (ditulis jujur): pool dalam yang likuiditasnya hilang 60 detik saja sudah
  /// dianggap lemah, karena rata-ratanya rata-rata harmonik (peka terhadap saat-saat tipis).
  function test_P2_LikuiditasHilangSebentar_PoolJadiLemah() public {
    pool[0].tambahDangkal(900, 840, 1); // 60 detik nyaris tanpa likuiditas
    (, , , bool kuat) = indeks.dataPool(0);
    assertFalse(kuat);
  }

  // =====================================================================
  // E. Perbaikan 5 — harga resmi segar + data pool lemah: tetap di penyebut, "tidak murah"
  // =====================================================================

  function test_P5_PoolLemah_TetapDiPenyebut_TidakMurah_Dicatat() public {
    _poolLemah(0);
    pool[0].aturTick(_tickLebihMurah(0, GESER_50_PERSEN)); // harganya ngawur, tapi datanya lemah
    indeks.update();
    IndeksCuaca.Rincian memory r = indeks.rincian(0);
    assertTrue(r.segar, "tetap dihitung di penyebut");
    assertTrue(r.poolLemah, "dicatat sebagai data pool lemah");
    assertFalse(r.murah, "tidak boleh dianggap murah");
    assertFalse(r.bermasalah);
    assertEq(indeks.jumlahSegar(), 10);
    assertEq(indeks.jumlahBermasalah(), 0);
    assertEq(indeks.jumlahPoolLemah(), 1);
  }

  function test_P5_PoolTidakSah_TetapDiPenyebut() public {
    pool[0].aturMode(PoolTiruan.Mode.Menolak);
    pool[1].aturMode(PoolTiruan.Mode.Cacat);
    pool[2].aturMode(PoolTiruan.Mode.Kosong);
    indeks.update();
    for (uint256 i; i < 3; i++) {
      assertTrue(indeks.rincian(i).segar);
      assertTrue(indeks.rincian(i).poolLemah);
      assertFalse(indeks.rincian(i).bermasalah);
    }
    assertEq(indeks.jumlahSegar(), 10);
    assertEq(indeks.jumlahPoolLemah(), 3);
    assertEq(_status(), CERAH);
  }

  /// Penyebut tidak mengecil: 4 saham murah + 4 pool lemah = skor 40 (4 dari 10), bukan 66 (4 dari 6).
  function test_P5_PenyebutTidakMengecil() public {
    _poolMurah(4);
    for (uint256 i = 6; i < 10; i++) _poolLemah(i);
    indeks.update();
    assertEq(indeks.jumlahSegar(), 10);
    assertEq(indeks.jumlahBermasalah(), 4);
    assertEq(indeks.skor(), 40);
  }

  /// Pool lemah tidak bisa MENYALAKAN sirene: 4 murah + 6 lemah, selama 8 update.
  function test_P5_PoolLemah_TidakBisaMenyalakanSiaga() public {
    _poolMurah(4);
    for (uint256 i = 4; i < 10; i++) _poolLemah(i);
    indeks.update();
    for (uint256 u; u < 7; u++) _majuDanUpdate();
    assertFalse(indeks.siagaAktif());
    assertEq(indeks.updateSkorTinggiBeruntun(), 0);
  }

  /// Pool lemah juga tidak bisa MEMADAMKAN sirene (keputusan pemilik): 2 murah + 4 lemah = 6
  /// saham "mungkin bermasalah" -> bukan "jelas normal" -> hitungan padam tidak berjalan.
  function test_P5_PoolLemah_TidakBisaMemadamkanSiaga() public {
    _buatSiaga();
    for (uint256 i; i < 4; i++) _poolLemah(i); // 4 pool terparah ditinggalkan penyedia likuiditas
    for (uint256 u; u < 12; u++) {
      _majuDanUpdate();
      assertEq(indeks.jumlahBermasalah(), 2);
      assertEq(indeks.jumlahPoolLemah(), 4);
      assertEq(indeks.updateSkorRendahBeruntun(), 0);
      assertTrue(indeks.siagaAktif(), "sirene tidak boleh padam karena pool lemah");
    }
  }

  /// Tetapi kalau jumlah lemah + bermasalah di bawah 5, keadaan "jelas normal" dan sirene bisa padam.
  function test_P5_SedikitPoolLemah_TetapBisaPadam() public {
    _buatSiaga();
    _semuaNormal();
    for (uint256 i; i < 4; i++) _poolLemah(i); // 0 bermasalah + 4 lemah = 4 < 5
    for (uint256 u; u < 4; u++) _majuDanUpdate();
    assertFalse(indeks.siagaAktif());
  }

  // =====================================================================
  // F. Perbaikan 3 — "pasar buka" disimpulkan dari feed (K = 2 feed, X = 4 jam)
  // =====================================================================

  function _umurFeed(uint256 dari, uint256 sampai, uint256 umur) internal {
    for (uint256 i = dari; i < sampai; i++) feed[i].atur(feed[i].jawaban(), block.timestamp - umur);
  }

  function test_P3_DuaFeedBaru_PasarBuka() public {
    _umurFeed(0, 2, 4 hours); // tepat 4 jam: masih dihitung "baru"
    _umurFeed(2, N, 5 hours); // sisanya 5 jam: tidak baru, tapi masih segar (< 12 jam)
    indeks.update();
    assertTrue(indeks.pasarBuka());
    assertEq(indeks.jumlahSegar(), 10);
    assertEq(_status(), CERAH);
    assertEq(indeks.updateSkorRendahBeruntun(), 1);
  }

  function test_P3_HanyaSatuFeedBaru_PasarTutup_TidakDinilai() public {
    _umurFeed(0, 1, 4 hours);
    _umurFeed(1, 2, 4 hours + 1); // lewat 1 detik: tidak baru
    _umurFeed(2, N, 5 hours);
    _poolMurah(6);
    indeks.update();
    assertFalse(indeks.pasarBuka());
    assertEq(indeks.jumlahSegar(), 10); // tetap dicatat...
    assertEq(indeks.jumlahBermasalah(), 6);
    assertEq(_status(), TIDAK_DIKETAHUI); // ...tetapi tidak dinilai
    assertEq(indeks.updateSkorTinggiBeruntun(), 0);
    assertEq(indeks.updateSkorRendahBeruntun(), 0);
    assertEq(indeks.waktuNilaiTerakhir(), 0);
  }

  function test_P3_Konstanta() public view {
    assertEq(indeks.MIN_FEED_BARU(), 2);
    assertEq(indeks.JENDELA_FEED_BARU(), 4 hours);
  }

  /// Hari libur: semua feed membeku. 6 pool jatuh ±50% dan bertahan seharian. Setelah feed beku
  /// lebih dari 4 jam, pasar terdeteksi tutup: tidak ada penilaian, tidak ada alarm.
  function test_P3_Libur_FeedBekuLebih4Jam_TidakAdaAlarm() public {
    indeks.update(); // feed terakhir bergerak sekarang
    _maju(4 hours + 1);
    _poolMurah(6);
    for (uint256 u; u < 20; u++) {
      indeks.update(); // feed TIDAK pernah diperbarui (libur)
      assertFalse(indeks.pasarBuka());
      assertEq(_status(), TIDAK_DIKETAHUI);
      assertEq(indeks.updateSkorTinggiBeruntun(), 0);
      assertFalse(indeks.siagaAktif());
      _maju(30 minutes);
    }
  }

  /// Hari libur seperti Labor Day (menyusul akhir pekan): Senin 01:30 UTC bursa "buka" menurut
  /// kalender, tetapi feed masih beku sejak Jumat -> terdeteksi tutup sepanjang hari.
  function test_P3_LiburSetelahAkhirPekan_TerdeteksiTutup() public {
    vm.warp(SABTU - 1 hours);
    _semuaNormal(); // feed terakhir bergerak Jumat 23:00 UTC
    vm.warp(SENIN_BUKA);
    _poolMurah(6);
    for (uint256 u; u < 45; u++) {
      // Senin 01:30 sampai Selasa 00:00 UTC
      indeks.update();
      assertFalse(indeks.pasarBuka());
      assertEq(_status(), TIDAK_DIKETAHUI);
      assertFalse(indeks.siagaAktif());
      _maju(30 minutes);
    }
    // Selasa: feed hidup lagi dan mengikuti harga pasar yang baru -> langsung dinilai lagi.
    _feedIkutPool();
    indeks.update();
    assertTrue(indeks.pasarBuka());
    assertEq(_status(), CERAH);
  }

  /// Kejujuran: masa rawan hari libur menyempit dari 12 jam menjadi paling lama 4 jam, tetapi
  /// tidak hilang. Feed beku 3 jam: masih dinilai. Feed beku 4,5 jam: tidak dinilai lagi, dan
  /// hitungan menuju Siaga dibekukan lalu diulang dari nol setelah 2 jam.
  function test_P3_Libur_MasaRawan4JamPertama_LaluBerhenti() public {
    indeks.update();
    _poolMurah(6);
    _maju(3 hours);
    indeks.update(); // feed beku 3 jam
    assertEq(_status(), WASPADA);
    assertEq(indeks.updateSkorTinggiBeruntun(), 1);
    _maju(30 minutes);
    indeks.update(); // 3,5 jam
    _maju(30 minutes);
    indeks.update(); // tepat 4 jam: masih buka
    assertEq(indeks.updateSkorTinggiBeruntun(), 3);
    _maju(30 minutes);
    indeks.update(); // 4,5 jam: pasar terdeteksi tutup
    assertFalse(indeks.pasarBuka());
    assertEq(_status(), TIDAK_DIKETAHUI);
    assertEq(indeks.updateSkorTinggiBeruntun(), 3, "dibekukan");
    assertFalse(indeks.siagaAktif());
    for (uint256 u; u < 4; u++) {
      _maju(30 minutes);
      indeks.update();
    }
    assertEq(indeks.updateSkorTinggiBeruntun(), 0, "lebih dari 2 jam tanpa penilaian: diulang dari nol");
    assertFalse(indeks.siagaAktif());
  }

  function test_FeedBasi12Jam_BatasPersis() public {
    indeks.update();
    _maju(12 hours);
    for (uint256 i; i < 2; i++) feed[i].atur(feed[i].jawaban(), block.timestamp); // pasar buka
    indeks.update();
    assertEq(indeks.jumlahSegar(), 10, "tepat 12 jam masih segar");
    _maju(30 minutes);
    for (uint256 i; i < 2; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
    indeks.update();
    assertEq(indeks.jumlahSegar(), 2, "12,5 jam: basi");
  }

  // =====================================================================
  // G. Perbaikan 4 — Siaga butuh skor >= 50 DAN minimal 5 saham bermasalah
  // =====================================================================

  /// 4 feed basi -> penyebut 6. Tiga saham murah = skor 50, tetapi hanya 3 saham: BUKAN bahaya.
  function test_P4_Skor50Tapi3Saham_BukanBahaya() public {
    _maju(13 hours);
    for (uint256 i; i < 6; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
    _poolMurah(3);
    for (uint256 u; u < 8; u++) {
      indeks.update();
      assertEq(indeks.jumlahSegar(), 6);
      assertEq(indeks.skor(), 50);
      assertEq(indeks.updateSkorTinggiBeruntun(), 0);
      assertFalse(indeks.siagaAktif());
      assertEq(_status(), WASPADA);
      _maju(30 minutes);
      for (uint256 i; i < 6; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
    }
  }

  function test_P4_EmpatSahamDari8_Skor50_BukanBahaya() public {
    _maju(13 hours);
    for (uint256 i; i < 8; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
    _poolMurah(4);
    for (uint256 u; u < 5; u++) {
      indeks.update();
      assertEq(indeks.skor(), 50);
      assertEq(indeks.jumlahBermasalah(), 4);
      _maju(30 minutes);
      for (uint256 i; i < 8; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
    }
    assertFalse(indeks.siagaAktif());
  }

  /// 5 saham bermasalah dari 9 saham segar (skor 55): bahaya.
  function test_P4_LimaSahamDari9_Bahaya() public {
    feed[9].aturMode(FeedTiruan.Mode.Menolak);
    _poolMurah(5);
    indeks.update();
    _majuDanUpdate();
    _majuDanUpdate();
    _majuDanUpdate();
    assertEq(indeks.jumlahSegar(), 9);
    assertEq(indeks.skor(), 55);
    assertTrue(indeks.siagaAktif());
    assertEq(indeks.MIN_BERMASALAH_SIAGA(), 5);
  }

  // =====================================================================
  // H. Perbaikan 6 — status jeda dibaca terpisah dari kesegaran harga resmi
  // =====================================================================

  /// 6 token dijeda dan feed keenamnya basi (mis. dibekukan saat aksi korporasi), 4 feed lain
  /// hidup (pasar buka): keenamnya dihitung bermasalah, dan Siaga menyala setelah 4 update.
  function test_P6_TokenDijeda_FeedBasi_TetapDihitungSaatPasarBuka() public {
    for (uint256 i; i < 6; i++) token[i].aturJeda(0, true);
    _maju(13 hours);
    for (uint256 u; u < 4; u++) {
      for (uint256 i = 6; i < N; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
      indeks.update();
      assertTrue(indeks.pasarBuka());
      assertEq(indeks.jumlahSegar(), 10);
      assertEq(indeks.jumlahBermasalah(), 6);
      assertTrue(indeks.rincian(0).dijeda);
      assertTrue(indeks.rincian(0).bermasalah);
      assertFalse(indeks.rincian(0).murah);
      _maju(30 minutes);
    }
    assertTrue(indeks.siagaAktif());
  }

  /// Saat pasar terdeteksi tutup (semua feed diam), jeda tetap dicatat tetapi tidak dinilai.
  function test_P6_TokenDijeda_PasarTutup_TidakDinilai() public {
    for (uint256 i; i < 6; i++) token[i].aturJeda(0, true);
    _maju(13 hours);
    for (uint256 u; u < 6; u++) {
      indeks.update();
      assertFalse(indeks.pasarBuka());
      assertEq(indeks.jumlahBermasalah(), 6); // tercatat
      assertEq(_status(), TIDAK_DIKETAHUI);
      _maju(30 minutes);
    }
    assertFalse(indeks.siagaAktif());
  }

  /// Token yang feed-nya basi dan TIDAK dijeda tetap tidak dihitung (tidak ada datanya).
  function test_P6_FeedBasiTanpaJeda_TidakDihitung() public {
    _maju(13 hours);
    for (uint256 i = 3; i < N; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
    token[0].aturJeda(1, true); // saham 0: feed basi + MINT dijeda -> dihitung, bermasalah
    indeks.update();
    assertTrue(indeks.rincian(0).segar);
    assertFalse(indeks.rincian(1).segar);
    assertFalse(indeks.rincian(2).segar);
    assertEq(indeks.jumlahSegar(), 8);
    assertEq(indeks.jumlahBermasalah(), 1);
  }

  // =====================================================================
  // I. Perbaikan 7 — data kurang: hitungan menuju Siaga DIBEKUKAN, hitungan padam DIULANG
  // =====================================================================

  function _dataKurang() internal {
    for (uint256 i; i < 5; i++) feed[i].aturMode(FeedTiruan.Mode.Menolak); // tinggal 5 saham segar
  }

  function _dataCukup() internal {
    for (uint256 i; i < 5; i++) feed[i].aturMode(FeedTiruan.Mode.Normal);
  }

  function test_P7_DataKurang_HitunganSiagaDibekukan_LaluLanjut() public {
    _poolMurah(6);
    indeks.update();
    _majuDanUpdate();
    _majuDanUpdate();
    assertEq(indeks.updateSkorTinggiBeruntun(), 3);

    _dataKurang();
    _majuDanUpdate();
    assertEq(indeks.jumlahSegar(), 5);
    assertEq(_status(), TIDAK_DIKETAHUI);
    assertEq(indeks.updateSkorTinggiBeruntun(), 3, "dibekukan, tidak diulang dari nol");
    assertFalse(indeks.siagaAktif());

    _dataCukup();
    _majuDanUpdate(); // update bahaya ke-4
    assertEq(indeks.updateSkorTinggiBeruntun(), 4);
    assertTrue(indeks.siagaAktif());
  }

  /// Bekuan bertahan paling lama 2 jam sejak update terakhir yang bisa dinilai.
  function test_P7_BekuPalingLama2Jam() public {
    _poolMurah(6);
    indeks.update();
    _majuDanUpdate();
    _majuDanUpdate(); // 3 update bahaya; yang terakhir = "nilai terakhir"
    uint256 nilaiTerakhir = block.timestamp;
    assertEq(indeks.waktuNilaiTerakhir(), nilaiTerakhir);

    _dataKurang();
    for (uint256 u; u < 4; u++) {
      _majuDanUpdate(); // +30, +60, +90, +120 menit
      assertEq(indeks.updateSkorTinggiBeruntun(), 3, "sampai tepat 2 jam: masih beku");
    }
    assertEq(indeks.waktuNilaiTerakhir(), nilaiTerakhir, "update data kurang bukan penilaian");
    _majuDanUpdate(); // +150 menit: lebih dari 2 jam
    assertEq(indeks.updateSkorTinggiBeruntun(), 0, "lebih dari 2 jam: diulang dari nol");

    _dataCukup();
    _majuDanUpdate();
    assertEq(indeks.updateSkorTinggiBeruntun(), 1);
    assertFalse(indeks.siagaAktif());
  }

  /// Tepat 2 jam beku lalu data kembali: hitungan lanjut (batasnya "lebih dari 2 jam").
  function test_P7_BekuTepat2Jam_MasihLanjut() public {
    _poolMurah(6);
    indeks.update();
    _majuDanUpdate();
    _majuDanUpdate();
    _dataKurang();
    _majuDanUpdate();
    _majuDanUpdate();
    _majuDanUpdate(); // +90 menit
    _dataCukup();
    _majuDanUpdate(); // +120 menit: tepat 2 jam sejak nilai terakhir
    assertEq(indeks.updateSkorTinggiBeruntun(), 4);
    assertTrue(indeks.siagaAktif());
  }

  function test_P7_DataKurang_HitunganPadamDiulang_SakelarTetapMenyala() public {
    _buatSiaga();
    _majuDanUpdateNormal();
    _majuDanUpdateNormal(); // 2 update normal
    assertEq(indeks.updateSkorRendahBeruntun(), 2);
    _maju(30 minutes);
    _semuaNormal();
    _dataKurang();
    indeks.update();
    assertEq(_status(), TIDAK_DIKETAHUI);
    assertTrue(indeks.siagaAktif());
    assertEq(indeks.updateSkorRendahBeruntun(), 0, "data kurang tidak dihitung sebagai normal: diulang");
    // butuh 4 update normal lagi dari awal
    for (uint256 u; u < 3; u++) _majuDanUpdateNormal();
    assertTrue(indeks.siagaAktif());
    _majuDanUpdateNormal();
    assertFalse(indeks.siagaAktif());
  }

  // =====================================================================
  // J. Mesin sakelar Siaga
  // =====================================================================

  /// "Berturut-turut" untuk MASUK Siaga benar-benar harus berturut-turut: satu update normal
  /// di tengah mengulang hitungan. (Menutup mutasi "skor rendah tidak mengulang hitungan masuk".)
  function test_Siaga_SatuUpdateNormalMengulangHitunganMasuk() public {
    _poolMurah(6);
    indeks.update();
    _majuDanUpdate();
    _majuDanUpdate();
    assertEq(indeks.updateSkorTinggiBeruntun(), 3);
    _majuDanUpdateNormal(); // satu update normal
    assertEq(indeks.updateSkorTinggiBeruntun(), 0);
    assertEq(indeks.updateSkorRendahBeruntun(), 1);
    _poolMurah(6);
    _majuDanUpdate();
    assertEq(indeks.updateSkorTinggiBeruntun(), 1);
    assertFalse(indeks.siagaAktif(), "3 + 1 yang terputus bukan 4 berturut-turut");
    _majuDanUpdate();
    _majuDanUpdate();
    assertFalse(indeks.siagaAktif());
    _majuDanUpdate();
    assertTrue(indeks.siagaAktif());
  }

  function test_KeluarSiaga_Butuh4UpdateNormal() public {
    _buatSiaga();
    _majuDanUpdateNormal(); // 1
    assertEq(indeks.skor(), 0);
    assertEq(_status(), SIAGA);
    _majuDanUpdateNormal(); // 2
    assertEq(_status(), SIAGA);
    _majuDanUpdateNormal(); // 3
    assertEq(indeks.updateSkorRendahBeruntun(), 3);
    assertEq(_status(), SIAGA);
    _majuDanUpdateNormal(); // 4
    assertFalse(indeks.siagaAktif());
    assertEq(_status(), CERAH);
  }

  function test_KeluarSiaga_TerputusOlehSkorTinggi_MulaiDariNol() public {
    _buatSiaga();
    _majuDanUpdateNormal();
    _majuDanUpdateNormal();
    _majuDanUpdateNormal(); // 3 update normal
    _poolMurah(6);
    _majuDanUpdate(); // bahaya lagi -> hitungan padam kembali ke nol
    assertEq(indeks.updateSkorRendahBeruntun(), 0);
    _majuDanUpdateNormal();
    _majuDanUpdateNormal();
    _majuDanUpdateNormal();
    assertEq(_status(), SIAGA); // baru 3 lagi
    _majuDanUpdateNormal();
    assertEq(_status(), CERAH);
  }

  function test_KeluarSiaga_SatuUpdateNormal_TidakMematikanSiaga() public {
    _buatSiaga();
    _majuDanUpdateNormal();
    assertEq(indeks.skor(), 0);
    assertTrue(indeks.siagaAktif());
    assertEq(_status(), SIAGA);
    _poolMurah(6);
    _majuDanUpdate();
    assertEq(_status(), SIAGA);
  }

  function test_Siaga_BertahanMelewatiAkhirPekan() public {
    vm.warp(SABTU - 4 hours); // Jumat 20:00 UTC
    _semuaNormal();
    _buatSiaga(); // Siaga pada Jumat 21:30 UTC
    vm.warp(SABTU + 1 days);
    assertEq(_status(), TIDAK_DIKETAHUI); // akhir pekan: tidak menilai
    assertTrue(indeks.siagaAktif()); // tapi sakelar Siaga tetap menyala
    vm.warp(SENIN_BUKA + 30 minutes);
    _semuaNormal();
    indeks.update();
    assertEq(_status(), SIAGA); // Senin: masih Siaga walau skor 0
    _majuDanUpdateNormal();
    _majuDanUpdateNormal();
    assertEq(_status(), SIAGA);
    _majuDanUpdateNormal(); // update normal ke-4
    assertEq(_status(), CERAH);
  }

  function test_Ringkasan_MemuatSemuaAngka() public {
    _buatSiaga();
    _poolLemah(9);
    _majuDanUpdate();
    (
      uint8 sk,
      IndeksCuaca.Status st,
      uint64 waktu,
      uint8 bm,
      uint8 sg,
      uint32 tinggi,
      uint32 rendah,
      bool siaga,
      uint8 lemah,
      bool buka
    ) = indeks.ringkasan();
    assertEq(sk, 60);
    assertEq(uint8(st), SIAGA);
    assertEq(waktu, block.timestamp);
    assertEq(bm, 6);
    assertEq(sg, 10);
    assertEq(tinggi, 5);
    assertEq(rendah, 0);
    assertTrue(siaga);
    assertEq(lemah, 1);
    assertTrue(buka);
  }

  // =====================================================================
  // K. Sumber data rusak tidak boleh menggagalkan update
  // =====================================================================

  function test_K2_FeedMenolak_TidakDihitung_UpdateTetapJalan() public {
    feed[0].aturMode(FeedTiruan.Mode.Menolak);
    indeks.update();
    assertFalse(indeks.rincian(0).segar);
    assertEq(indeks.jumlahSegar(), 9);
    assertEq(_status(), CERAH);
  }

  function test_K2_FeedBalasanCacatAtauKosong_UpdateTetapJalan() public {
    feed[0].aturMode(FeedTiruan.Mode.Pendek);
    feed[1].aturMode(FeedTiruan.Mode.Kosong);
    indeks.update();
    assertFalse(indeks.rincian(0).segar);
    assertFalse(indeks.rincian(1).segar);
    assertEq(indeks.jumlahSegar(), 8);
  }

  function test_K2_FeedMembakarGas_UpdateTetapJalan() public {
    feed[0].aturMode(FeedTiruan.Mode.BakarGas);
    indeks.update{gas: 10_000_000}();
    assertFalse(indeks.rincian(0).segar);
    assertEq(indeks.jumlahSegar(), 9);
  }

  function test_K2_PoolMembakarGas_UpdateTetapJalan() public {
    pool[0].aturMode(PoolTiruan.Mode.BakarGas);
    indeks.update{gas: 12_000_000}();
    assertTrue(indeks.rincian(0).poolLemah);
    assertEq(indeks.jumlahSegar(), 10);
  }

  function test_K2_FeedBalasanRaksasa_UpdateTetapJalan() public {
    feed[0].aturMode(FeedTiruan.Mode.Raksasa);
    indeks.update{gas: 10_000_000}();
    assertTrue(indeks.rincian(0).segar); // 160 byte pertama sah, sisanya diabaikan
    assertEq(indeks.jumlahSegar(), 10);
  }

  function test_K2_FeedKirimAngkaMustahil_TidakDihitung() public {
    feed[0].atur(type(int256).max, block.timestamp);
    feed[1].atur(-5, block.timestamp);
    feed[2].atur(0, block.timestamp);
    feed[3].atur(feed[3].jawaban(), block.timestamp + 1 hours); // waktu dari masa depan
    indeks.update();
    for (uint256 i; i < 4; i++) assertFalse(indeks.rincian(i).segar);
    assertEq(indeks.jumlahSegar(), 6);
  }

  function test_K2_StatusJedaBukanBenarSalah_TidakDihitung() public {
    token[0].aturJedaMentah(0, 2);
    indeks.update();
    assertFalse(indeks.rincian(0).segar);
    assertEq(indeks.jumlahSegar(), 9);
  }

  function test_K5_DesimalFeedBerubah_TidakDihitung() public {
    feed[0].aturDesimal(18);
    indeks.update();
    assertFalse(indeks.rincian(0).segar);
    assertEq(indeks.jumlahSegar(), 9);
  }

  // =====================================================================
  // L. Mengatur jumlah gas tidak boleh mengubah hasil
  // =====================================================================

  /// Pemanggil mencoba semua jumlah gas dari 100 ribu sampai 6 juta. Hasilnya hanya boleh dua:
  /// transaksi batal seluruhnya, atau berhasil dengan hasil LENGKAP (10 saham segar, 0 pool lemah).
  function test_K3_GasPasPasan_TidakBisaMematikanSebagianBacaan() public {
    uint256 berhasil;
    uint256 batal;
    for (uint256 g = 100_000; g <= 6_000_000; g += 20_000) {
      uint256 foto = vm.snapshotState();
      try indeks.update{gas: g}() {
        assertEq(indeks.jumlahSegar(), 10, "hasil tidak lengkap");
        assertEq(indeks.jumlahPoolLemah(), 0, "bacaan pool dimatikan");
        assertEq(indeks.skor(), 0);
        berhasil++;
      } catch (bytes memory alasan) {
        // batal seluruhnya: kehabisan gas (tanpa pesan) atau pengaman GasKurang
        assertTrue(alasan.length == 0 || bytes4(alasan) == IndeksCuaca.GasKurang.selector, "alasan batal tak dikenal");
        batal++;
      }
      vm.revertToState(foto);
    }
    assertGt(berhasil, 0);
    assertGt(batal, 0);
  }

  /// Bacaan yang gagal KARENA gas dari pemanggil tidak cukup harus membatalkan seluruh update
  /// dengan pesan `GasKurang` (bukan diam-diam menganggap sahamnya "tidak dihitung").
  /// Feed pertama membakar semua gas yang diberikan; pemanggil hanya memberi 250 ribu gas,
  /// jadi bacaan itu mendapat kurang dari jatah 300 ribu. (Menutup mutasi "pengaman GasKurang dihapus".)
  function test_K3_BacaanGagalKarenaGasPemanggil_BatalDenganGasKurang() public {
    feed[0].aturMode(FeedTiruan.Mode.BakarGas);
    vm.expectRevert(IndeksCuaca.GasKurang.selector);
    indeks.update{gas: 250_000}();
    assertEq(indeks.nomorUpdate(), 0);
    // Dengan gas yang cukup, bacaan yang sama gagal karena feed-nya sendiri: update tetap jalan.
    indeks.update{gas: 10_000_000}();
    assertEq(indeks.nomorUpdate(), 1);
    assertEq(indeks.jumlahSegar(), 9);
  }

  /// Sama untuk bacaan riwayat pool (jatah 2 juta gas).
  function test_K3_BacaanPoolGagalKarenaGasPemanggil_BatalDenganGasKurang() public {
    pool[0].aturMode(PoolTiruan.Mode.BakarGas);
    vm.expectRevert(IndeksCuaca.GasKurang.selector);
    indeks.update{gas: 1_500_000}();
    assertEq(indeks.nomorUpdate(), 0);
  }

  // =====================================================================
  // M. Kalender akhir pekan
  // =====================================================================

  function test_Kalender_BatasTutupDanBuka() public view {
    assertFalse(indeks.bursaTutup(SABTU - 1)); // Jumat 23:59:59 UTC: masih buka
    assertTrue(indeks.bursaTutup(SABTU)); // Sabtu 00:00 UTC: tutup
    assertTrue(indeks.bursaTutup(SABTU + 1 days + 12 hours)); // Minggu siang
    assertTrue(indeks.bursaTutup(SENIN_BUKA - 1)); // Senin 01:29:59 UTC: masih tutup
    assertFalse(indeks.bursaTutup(SENIN_BUKA)); // Senin 01:30 UTC: buka
    assertFalse(indeks.bursaTutup(SELASA_PAGI));
    assertEq(indeks.bukaLagi(SABTU), SENIN_BUKA);
    assertEq(indeks.bukaLagi(SENIN_BUKA - 1), SENIN_BUKA);
    // Minggu yang sama di musim panas (Juli 2026): Sabtu 11 Juli 00:00 UTC tutup, Senin 13 Juli 01:30 buka.
    assertTrue(indeks.bursaTutup(1_783_728_000));
    assertFalse(indeks.bursaTutup(1_783_728_000 - 1));
    assertFalse(indeks.bursaTutup(1_783_728_000 + 2 days + 90 minutes));
  }

  function test_AkhirPekan_UpdateDitolak_StatusTidakDiketahui() public {
    vm.warp(SABTU - 40 minutes); // Jumat 23:20 UTC
    _semuaNormal();
    indeks.update();
    assertEq(_status(), CERAH);
    vm.warp(SABTU + 10 minutes); // update terakhir baru 50 menit lalu, tapi sudah akhir pekan
    assertEq(_status(), TIDAK_DIKETAHUI);
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.BursaTutup.selector, SENIN_BUKA));
    indeks.update();
    vm.warp(SENIN_BUKA - 1);
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.BursaTutup.selector, SENIN_BUKA));
    indeks.update();
  }

  function test_AkhirPekan_HargaJatuh_TidakMemicuAlarm() public {
    vm.warp(SABTU - 40 minutes);
    _semuaNormal();
    indeks.update();
    assertEq(_status(), CERAH);

    // Sabtu–Minggu: 6 pool jatuh ±50% dan bertahan. Feed membeku di harga Jumat.
    _poolMurah(6);
    uint256[4] memory waktu = [SABTU + 1 hours, SABTU + 20 hours, SABTU + 1 days + 12 hours, SENIN_BUKA - 5 minutes];
    for (uint256 k; k < 4; k++) {
      vm.warp(waktu[k]);
      assertEq(_status(), TIDAK_DIKETAHUI);
      vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.BursaTutup.selector, SENIN_BUKA));
      indeks.update();
    }
    assertEq(indeks.nomorUpdate(), 1); // tidak ada update yang tercatat selama akhir pekan
    assertEq(indeks.updateSkorTinggiBeruntun(), 0);
    assertFalse(indeks.siagaAktif());

    // Senin 01:30 UTC: kalender buka, tapi feed belum diperbarui -> pasar terdeteksi tutup.
    vm.warp(SENIN_BUKA);
    indeks.update();
    assertFalse(indeks.pasarBuka());
    assertEq(indeks.jumlahSegar(), 0);
    assertEq(indeks.updateSkorTinggiBeruntun(), 0);
    assertEq(_status(), TIDAK_DIKETAHUI);

    // 30 menit kemudian feed hidup lagi dan mengikuti harga pasar yang baru -> Cerah.
    vm.warp(block.timestamp + 30 minutes);
    _feedIkutPool();
    indeks.update();
    assertEq(indeks.skor(), 0);
    assertEq(_status(), CERAH);
    assertFalse(indeks.siagaAktif());
  }

  // =====================================================================
  // N. Konstruktor
  // =====================================================================

  function _daftarSaatIni() internal view returns (IndeksCuaca.Saham[] memory d) {
    d = new IndeksCuaca.Saham[](N);
    for (uint256 i; i < N; i++) d[i] = IndeksCuaca.Saham(address(token[i]), address(feed[i]), address(pool[i]));
  }

  function test_Konstruktor_TolakPoolYangBukanPasangannya() public {
    IndeksCuaca.Saham[] memory d = _daftarSaatIni();
    d[3].pool = address(pool[4]); // pool saham lain
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.SahamTidakSah.selector, 3));
    new IndeksCuaca(address(usdc), d);
  }

  function test_Konstruktor_TolakTokenDobel() public {
    IndeksCuaca.Saham[] memory d = _daftarSaatIni();
    d[7] = d[2];
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.SahamTidakSah.selector, 7));
    new IndeksCuaca(address(usdc), d);
  }

  function test_Konstruktor_TolakFeedDobel() public {
    IndeksCuaca.Saham[] memory d = _daftarSaatIni();
    d[7].feed = d[2].feed;
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.SahamTidakSah.selector, 7));
    new IndeksCuaca(address(usdc), d);
  }

  function test_Konstruktor_TolakDaftarKurangDari6() public {
    IndeksCuaca.Saham[] memory d = new IndeksCuaca.Saham[](5);
    for (uint256 i; i < 5; i++) d[i] = IndeksCuaca.Saham(address(token[i]), address(feed[i]), address(pool[i]));
    vm.expectRevert(IndeksCuaca.DaftarTidakSah.selector);
    new IndeksCuaca(address(usdc), d);
  }
}

/// Daftar 12 saham: memastikan syarat PERSENTASE (skor >= 50) tetap berlaku di samping syarat
/// jumlah mutlak (>= 5 saham). Dengan 10 saham keduanya selalu jatuh bersamaan (5 dari 10 = 50).
contract IndeksDuaBelasSahamTest is Test {
  IndeksCuaca indeks;
  TokenTiruan usdc;
  FeedTiruan[] feed;
  PoolTiruan[] pool;

  function setUp() public {
    vm.warp(1_799_740_800); // Selasa 12 Jan 2027 08:00 UTC
    usdc = new TokenTiruan(6);
    IndeksCuaca.Saham[] memory d = new IndeksCuaca.Saham[](12);
    for (uint256 i; i < 12; i++) {
      TokenTiruan t = new TokenTiruan(8);
      FeedTiruan f = new FeedTiruan();
      PoolTiruan p = new PoolTiruan(address(usdc), address(t), -4898);
      feed.push(f);
      pool.push(p);
      d[i] = IndeksCuaca.Saham(address(t), address(f), address(p));
    }
    indeks = new IndeksCuaca(address(usdc), d);
    for (uint256 i; i < 12; i++) {
      (, uint256 h) = indeks.hargaTwap(i);
      feed[i].atur(int256(h), block.timestamp);
    }
  }

  function _empatUpdate(uint256 murah) internal {
    for (uint256 i; i < 12; i++) pool[i].aturTick(i < murah ? int24(-4898 + 7000) : int24(-4898));
    for (uint256 u; u < 4; u++) {
      for (uint256 i; i < 12; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
      indeks.update();
      vm.warp(block.timestamp + 30 minutes);
    }
  }

  function test_P4_LimaDari12_Skor41_BukanBahaya() public {
    _empatUpdate(5);
    assertEq(indeks.jumlahBermasalah(), 5);
    assertEq(indeks.skor(), 41);
    assertEq(indeks.updateSkorTinggiBeruntun(), 0);
    assertFalse(indeks.siagaAktif(), "5 saham tetapi skor di bawah 50: bukan bahaya");
  }

  function test_P4_EnamDari12_Skor50_Bahaya() public {
    _empatUpdate(6);
    assertEq(indeks.skor(), 50);
    assertTrue(indeks.siagaAktif());
  }
}
