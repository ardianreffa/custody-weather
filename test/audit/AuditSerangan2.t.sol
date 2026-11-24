// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IndeksCuaca} from "src/IndeksCuaca.sol";
import {PintuCuaca} from "src/PintuCuaca.sol";
import {TokenTiruan, PoolTiruan} from "../mocks/Tiruan.sol";
import {IndeksUjiDasar} from "../IndeksCuaca.t.sol";

// AUDIT, PUTARAN PERBAIKAN — temuan pemeriksa kedua (B1–B7) dijalankan lagi terhadap kontrak yang
// sudah diperbaiki, ditambah serangan baru (C1–C2) yang muncul dari perbaikan itu sendiri.
//   GAGAL          = serangannya sekarang tidak berhasil;
//   LEBIH_MAHAL    = masih mungkin, tetapi butuh jauh lebih banyak usaha/modal;
//   MASIH_BERHASIL = masih berhasil (ditulis jujur sebagai kelemahan yang diterima).

/// Penyerang yang mencoba menggelembungkan pool HANYA selama satu transaksi (seperti pinjaman kilat):
/// menitipkan USDC ke pool dan menambah likuiditas raksasa, memanggil update(), lalu menarik semuanya.
contract PenyerangKilat {
  function serang(IndeksCuaca indeks, TokenTiruan usdc, PoolTiruan[] calldata poolMati, uint256 pinjam) external {
    for (uint256 i; i < poolMati.length; i++) {
      usdc.aturSaldo(address(poolMati[i]), pinjam); // trik lama: saldo sesaat
      // trik baru: likuiditas raksasa yang hadir 0 detik (masuk dan keluar di transaksi yang sama)
      poolMati[i].tambahDangkal(0, 0, type(uint128).max);
    }
    indeks.update();
    for (uint256 i; i < poolMati.length; i++) usdc.aturSaldo(address(poolMati[i]), 100e6);
  }
}

/// "Perantara bersama" (seperti Multicall/router): meneruskan panggilan siapa pun.
contract PerantaraBersama {
  function teruskan(address tujuan, bytes calldata data) external returns (bytes memory) {
    (bool ok, bytes memory r) = tujuan.call(data);
    if (!ok) {
      assembly {
        revert(add(r, 32), mload(r))
      }
    }
    return r;
  }
}

contract AuditSerangan2Test is IndeksUjiDasar {
  PintuCuaca pintu;
  address pengguna = address(0xA11);

  function setUp() public {
    _pasang();
    pintu = new PintuCuaca(address(indeks));
  }

  function _pintuMenolak() internal returns (bool) {
    vm.prank(pengguna);
    try pintu.cek() {
      return false;
    } catch (bytes memory alasan) {
      // harus ditolak dengan pesan yang tepat, bukan gagal karena sebab lain
      assertEq(bytes4(alasan), PintuCuaca.SiagaBelumPahamRisiko.selector, "alasan penolakan pintu");
      return true;
    }
  }

  function _segarkan(uint256 dari, uint256 sampai) internal {
    for (uint256 i = dari; i < sampai; i++) feed[i].atur(feed[i].jawaban(), block.timestamp);
  }

  function _ekstremMurah(uint256 i) internal pure returns (int24) {
    return _tickLebihMurah(i, TICK_EKSTREM); // harga didorong ke tingkat mustahil
  }

  // =====================================================================
  // B1 (T-1) — GAGAL. Serangan lama: 2 dorongan, total 3 detik per pool per update (satu dorongan
  // 2 detik tepat di batas dua potong + satu lonjakan 1 detik). Dengan 30 potong: tidak berpengaruh.
  // =====================================================================
  function test_B1_GAGAL_3DetikGangguanPerPool_TidakBerpengaruhLagi() public {
    for (uint256 u = 1; u <= 4; u++) {
      for (uint256 i; i < 5; i++) {
        pool[i].hapusLonjakan();
        pool[i].tambahLonjakan(361, 359, _ekstremMurah(i)); // 2 detik, tepat di batas potong
        pool[i].tambahLonjakan(900, 899, _ekstremMurah(i)); // 1 detik di potong lain
      }
      _segarkan(0, N);
      indeks.update();
      assertEq(indeks.jumlahSegar(), 10);
      assertEq(indeks.jumlahBermasalah(), 0, "3 potong rusak dari 30: nilai tengah tidak bergeser");
      _maju(30 minutes);
    }
    assertFalse(indeks.siagaAktif());
  }

  /// B1 — LEBIH MAHAL, BUKAN MUSTAHIL (ditulis jujur). Trik "batas potong" masih berlaku: satu
  /// dorongan 2 detik di batas merusak dua potong. Untuk merusak 16 dari 30 potong butuh 8 dorongan
  /// terpisah (16 detik) per pool per update, tersebar di sedikitnya 15 menit, di 5 pool, 4 update.
  /// Total: 160 dorongan / 320 detik dalam 2 jam (dulu: 40 dorongan / 60 detik).
  function test_B1_LEBIH_MAHAL_8DoronganDiBatasPotong_MasihBisaSiagaPalsu() public {
    for (uint256 u = 1; u <= 4; u++) {
      for (uint256 i; i < 5; i++) {
        pool[i].hapusLonjakan();
        for (uint32 d; d < 8; d++) {
          uint32 batas = 120 + d * 120; // batas potong: 120, 240, ..., 960 detik yang lalu
          pool[i].tambahLonjakan(batas + 1, batas - 1, _ekstremMurah(i));
        }
      }
      _segarkan(0, N);
      indeks.update();
      assertEq(indeks.jumlahBermasalah(), 5, "16 potong rusak: 5 saham dianggap murah");
      _maju(30 minutes);
    }
    assertTrue(indeks.siagaAktif(), "Siaga palsu masih mungkin, dengan 8 dorongan per pool per update");
  }

  /// Pembanding: 7 dorongan di batas + 1 lonjakan tunggal (15 potong rusak) tidak cukup.
  function test_B1_GAGAL_15PotongRusak_TidakCukup() public {
    for (uint256 i; i < 6; i++) {
      for (uint32 d; d < 7; d++) {
        uint32 batas = 120 + d * 120;
        pool[i].tambahLonjakan(batas + 1, batas - 1, _ekstremMurah(i));
      }
      pool[i].tambahLonjakan(1500, 1499, _ekstremMurah(i)); // potong ke-15
    }
    indeks.update();
    assertEq(indeks.jumlahBermasalah(), 0);
  }

  // =====================================================================
  // B2 (S-3) — GAGAL. Dulu: pool mati digelembungkan sesaat (saldo dibaca saat itu juga) sehingga
  // ikut dihitung sebagai "murah". Sekarang kedalaman dibaca sebagai rata-rata WAKTU 30 menit:
  // likuiditas yang masuk dan keluar dalam satu transaksi hadir 0 detik, jadi tidak dihitung.
  // (Bukti terhadap pool Aerodrome ASLI ada di test/IndeksFork.t.sol.)
  // =====================================================================
  function test_B2_GAGAL_PoolMatiDigelembungkanSesaat_TetapLemah() public {
    PoolTiruan[] memory mati = new PoolTiruan[](3);
    for (uint256 i; i < 3; i++) {
      _poolLemah(i); // pool ditinggalkan
      pool[i].aturDasar(_tickLebihMurah(i, GESER_50_PERSEN)); // harganya ngawur (gratis digeser di pool kosong)
      mati[i] = pool[i];
    }
    PenyerangKilat penyerang = new PenyerangKilat();
    penyerang.serang(indeks, usdc, mati, 5_000_000e6);
    assertEq(indeks.jumlahSegar(), 10);
    assertEq(indeks.jumlahBermasalah(), 0, "pool mati tidak bisa dijadikan 'murah'");
    assertEq(indeks.jumlahPoolLemah(), 3);
    assertEq(indeks.skor(), 0);
    for (uint256 i; i < 3; i++) assertTrue(indeks.rincian(i).poolLemah);
  }

  /// Arah sebaliknya dari B2 (penyedia likuiditas menarik dana sesaat untuk mengeluarkan saham
  /// dari hitungan) — GAGAL mengecilkan penyebut: sahamnya tetap dihitung sebagai "tidak murah".
  function test_B2_GAGAL_TarikLikuiditasSesaat_TidakMengeluarkanSahamDariPenyebut() public {
    for (uint256 i = 5; i < 10; i++) pool[i].tambahDangkal(60, 0, 1); // 60 detik terakhir tanpa likuiditas
    _poolMurah(3);
    indeks.update();
    assertEq(indeks.jumlahSegar(), 10);
    assertEq(indeks.skor(), 30);
  }

  // =====================================================================
  // B3 (S-2) — GAGAL. Dulu: Siaga ASLI padam saat pool terparah ditinggalkan penyedia likuiditas
  // (keluar dari hitungan). Sekarang pool lemah tidak bisa memadamkan sirene.
  // =====================================================================
  function test_B3_GAGAL_SiagaAsliTidakPadamSaatPoolTerparahDitinggalkan() public {
    _buatSiaga(); // 6 saham jatuh ±50%
    for (uint256 i; i < 4; i++) _poolLemah(i); // penyedia likuiditas kabur dari 4 pool yang jatuh
    for (uint256 u = 1; u <= 16; u++) {
      _majuDanUpdate();
      assertEq(indeks.jumlahSegar(), 10);
      assertEq(indeks.jumlahBermasalah(), 2);
      assertEq(indeks.jumlahPoolLemah(), 4);
      assertTrue(indeks.siagaAktif(), "sirene tetap menyala");
    }
    assertTrue(_pintuMenolak());
  }

  /// B3b — MASIH BERHASIL (kelemahan yang diterima, akibat butir 5): kalau penyedia likuiditas kabur
  /// SEBELUM sirene sempat menyala (di sini: setelah 2 update), saham terparah menjadi "data pool
  /// lemah" = "tidak murah", dan sirene tidak pernah menyala walau 6 dari 10 saham jatuh.
  function test_B3b_MASIH_BERHASIL_PoolTerkurasSebelumSiaga_SireneTidakMenyala() public {
    _poolMurah(6);
    indeks.update();
    _majuDanUpdate(); // 2 update bahaya
    for (uint256 i; i < 4; i++) _poolLemah(i); // pool terkuras / ditinggalkan
    for (uint256 u = 1; u <= 12; u++) {
      _majuDanUpdate();
      assertEq(indeks.jumlahBermasalah(), 2);
      assertFalse(indeks.siagaAktif());
    }
    assertEq(indeks.updateSkorTinggiBeruntun(), 0, "bekuan habis setelah 2 jam");
    assertEq(_status(), CERAH, "status bahkan Cerah (skor 20); rincian mencatat 4 pool lemah");
    assertEq(indeks.jumlahPoolLemah(), 4);
    assertFalse(_pintuMenolak());
  }

  // =====================================================================
  // B4 (T-2) — GAGAL. Dulu: hari libur Jumat, feed membeku tetapi dianggap segar sampai 12 jam;
  // saat tinggal 6 saham segar, 3 pool turun 4% cukup untuk Siaga palsu yang terkunci 69 jam.
  // Sekarang: (1) butuh 5 saham; (2) feed yang diam lebih dari 4 jam = pasar tutup, tidak dinilai.
  // =====================================================================
  function test_B4_GAGAL_LiburJumat_SiagaPalsu3Pool() public {
    // Jumat 01:00 UTC: sesi ditutup, semua feed membeku. 4 saham tenang terakhir bergerak 9 jam lalu.
    vm.warp(SABTU - 23 hours);
    _semuaNormal();
    for (uint256 i = 6; i < N; i++) feed[i].atur(feed[i].jawaban(), block.timestamp - 9 hours);

    // Skenario audit: Jumat 04:30 UTC, 3 pool turun ±4% tanpa lawan arbitrase.
    _maju(3 hours + 30 minutes);
    for (uint256 i; i < 3; i++) pool[i].aturDasar(_tickLebihMurah(i, 400));
    for (uint256 u = 1; u <= 20; u++) {
      indeks.update(); // feed TIDAK pernah diperbarui (libur)
      assertEq(indeks.updateSkorTinggiBeruntun(), 0);
      assertFalse(indeks.siagaAktif());
      _maju(30 minutes);
    }
    assertFalse(indeks.pasarBuka());
    assertFalse(_pintuMenolak());
  }

  /// Bahkan dengan 6 pool sekaligus, kalau gangguannya dimulai 3,5 jam setelah feed membeku,
  /// hanya 2 update yang masih "pasar buka": tidak cukup untuk Siaga.
  function test_B4_GAGAL_LiburJumat_6Pool_Mulai3koma5JamSetelahBeku() public {
    vm.warp(SABTU - 23 hours);
    _semuaNormal();
    _maju(3 hours + 30 minutes);
    _poolMurah(6);
    for (uint256 u = 1; u <= 20; u++) {
      indeks.update();
      assertLe(indeks.updateSkorTinggiBeruntun(), 2);
      assertFalse(indeks.siagaAktif());
      _maju(30 minutes);
    }
  }

  /// B4b — MASIH BERHASIL, LEBIH SEMPIT (ditulis jujur): masa rawan hari libur tidak hilang, hanya
  /// menyempit dari 12 jam menjadi 4 jam. Kalau 5 pool ditekan mulai dalam 2,5 jam pertama setelah
  /// feed membeku dan ditahan 4 update, Siaga palsu masih menyala, dan pada libur Jumat tetap
  /// terkunci sampai Senin.
  function test_B4b_MASIH_BERHASIL_LiburJumat_5PoolDalam4JamPertama_Terkunci() public {
    vm.warp(SABTU - 23 hours); // Jumat 01:00 UTC: feed membeku
    _semuaNormal();
    _maju(2 hours + 30 minutes); // Jumat 03:30 UTC
    _poolMurah(5);
    for (uint256 u = 1; u <= 4; u++) {
      indeks.update(); // 03:30, 04:00, 04:30, 05:00 (feed beku 2,5–4 jam: masih "buka")
      if (u < 4) _maju(30 minutes);
    }
    assertTrue(indeks.siagaAktif());
    uint256 mulai = block.timestamp; // Jumat 05:00 UTC

    _maju(30 minutes);
    _poolMurah(0);
    for (uint256 i; i < 5; i++) pool[i].aturTick(_tickLebihMurah(i, 0)); // harga normal lagi
    indeks.update(); // pasar sudah terdeteksi tutup: tidak ada yang bisa memadamkan
    assertFalse(indeks.pasarBuka());
    assertTrue(indeks.siagaAktif());
    vm.warp(SABTU + 1 days);
    assertTrue(_pintuMenolak());

    vm.warp(SENIN_BUKA);
    for (uint256 u = 1; u <= 4; u++) {
      _semuaNormal();
      indeks.update();
      if (u < 4) _maju(30 minutes);
    }
    assertFalse(indeks.siagaAktif());
    assertEq(block.timestamp - mulai, 70 hours); // Jumat 05:00 -> Senin 03:00
  }

  // =====================================================================
  // B5 (S-2) — GAGAL saat pasar buka. Dulu: tanda JEDA token diabaikan kalau feed saham itu basi.
  // Sekarang status jeda dibaca terpisah dari kesegaran harga resmi.
  // =====================================================================
  function test_B5_GAGAL_TokenDijedaDenganFeedBasi_SekarangDihitung() public {
    for (uint256 i; i < 6; i++) token[i].aturJeda(0, true); // 6 token: TRANSFER dijeda
    _maju(13 hours); // feed keenamnya basi (mis. dibekukan saat aksi korporasi)
    for (uint256 u = 1; u <= 4; u++) {
      _segarkan(6, N); // 4 feed lain hidup: pasar buka
      indeks.update();
      assertEq(indeks.jumlahBermasalah(), 6, "6 token dijeda dihitung bermasalah");
      assertTrue(indeks.rincian(0).bermasalah);
      _maju(30 minutes);
    }
    assertTrue(indeks.siagaAktif());
    assertTrue(_pintuMenolak());
  }

  /// B5b — MASIH BERLAKU (sesuai keputusan "hanya saat pasar dianggap buka"): di akhir pekan dan
  /// saat semua feed diam, jeda token tetap tidak dinilai.
  function test_B5b_MASIH_BERLAKU_JedaSaatPasarTutup_TidakDinilai() public {
    for (uint256 i; i < 10; i++) token[i].aturJeda(0, true); // SEMUA token dijeda
    vm.warp(SABTU + 6 hours);
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.BursaTutup.selector, SENIN_BUKA));
    indeks.update();
    vm.warp(SENIN_BUKA); // hari libur: feed masih diam
    for (uint256 u = 1; u <= 6; u++) {
      indeks.update();
      assertEq(indeks.jumlahBermasalah(), 10); // tercatat
      assertEq(_status(), TIDAK_DIKETAHUI); // tetapi tidak dinilai
      _maju(30 minutes);
    }
    assertFalse(indeks.siagaAktif());
    assertFalse(_pintuMenolak());
  }

  // =====================================================================
  // B6 (R-2) — MASIH BERHASIL (tidak bisa dicegah kontrak; ditulis sebagai SYARAT bagi aplikasi di
  // dokumen dan komentar kontrak): lewat "perantara bersama", pemanggil cek() adalah perantara itu,
  // sehingga satu pernyataan oleh siapa pun berlaku untuk semua penggunanya.
  // =====================================================================
  function test_B6_MASIH_BERHASIL_PerantaraBersama_SatuPernyataanBerlakuUntukSemua() public {
    _buatSiaga();
    PerantaraBersama perantara = new PerantaraBersama();
    address orangA = address(0xAAA);
    address orangB = address(0xBBB);

    vm.prank(orangB);
    vm.expectRevert(
      abi.encodeWithSelector(PintuCuaca.SiagaBelumPahamRisiko.selector, address(perantara), uint64(0), uint64(0))
    );
    perantara.teruskan(address(pintu), abi.encodeCall(PintuCuaca.cek, ()));

    vm.prank(orangA);
    perantara.teruskan(address(pintu), abi.encodeCall(PintuCuaca.nyatakanPahamRisiko, ()));
    _maju(60);

    vm.prank(orangB); // B tidak pernah menyatakan apa pun
    perantara.teruskan(address(pintu), abi.encodeCall(PintuCuaca.cek, ()));
  }

  // =====================================================================
  // B7 (R-3) — GAGAL. Dulu: memperbarui pernyataan yang masih berlaku mengunci diri sendiri.
  // Sekarang waktu aktif yang lama dipertahankan.
  // =====================================================================
  function test_B7_GAGAL_MemperbaruiPernyataanYangMasihBerlaku_TidakMengunci() public {
    _buatSiaga();
    vm.prank(pengguna);
    pintu.nyatakanPahamRisiko();
    _maju(60);
    assertFalse(_pintuMenolak()); // berlaku

    vm.prank(pengguna);
    pintu.nyatakanPahamRisiko(); // diperbarui padahal masih berlaku
    assertFalse(_pintuMenolak(), "di detik dan blok yang sama: tetap lolos");
  }

  // =====================================================================
  // C1 — SERANGAN BARU, MASIH BERHASIL (akibat perbaikan 2 + 5; ditulis jujur).
  // Rata-rata likuiditas yang dipakai adalah rata-rata harmonik, yang peka terhadap saat-saat tipis.
  // Penyedia likuiditas yang menguasai (hampir) seluruh likuiditas aktif sebuah pool bisa menarik
  // dananya 60 detik per 30 menit, sehingga pool itu "lemah" = "tidak murah". Dengan membutakan
  // 2 dari 6 pool yang jatuh, jumlah saham bermasalah turun ke 4 dan sirene tidak pernah menyala.
  // (Sirene yang SUDAH menyala tidak bisa dipadamkan dengan cara ini; lihat B3.)
  // =====================================================================
  function test_C1_MASIH_BERHASIL_MembutakanPoolDenganMenarikLikuiditas60Detik() public {
    for (uint256 u = 1; u <= 16; u++) {
      _semuaNormal();
      _poolMurah(6); // krisis sungguhan
      for (uint256 i; i < 2; i++) pool[i].tambahDangkal(900, 840, 1); // 60 detik tanpa likuiditas
      indeks.update();
      assertEq(indeks.jumlahBermasalah(), 4);
      assertEq(indeks.jumlahPoolLemah(), 2);
      assertFalse(indeks.siagaAktif());
      _maju(30 minutes);
    }
    assertFalse(_pintuMenolak());
  }

  // =====================================================================
  // C2 — Mencoba MENYALAKAN sirene dengan pool lemah: GAGAL. Pool yang datanya lemah tidak pernah
  // dihitung murah, berapa pun harganya.
  // =====================================================================
  function test_C2_GAGAL_PoolLemahBerhargaNgawur_TidakBisaMenyalakanSiaga() public {
    for (uint256 i; i < 10; i++) {
      _poolLemah(i);
      pool[i].aturDasar(_tickLebihMurah(i, GESER_50_PERSEN));
    }
    for (uint256 u = 1; u <= 8; u++) {
      _segarkan(0, N);
      indeks.update();
      assertEq(indeks.jumlahBermasalah(), 0);
      assertEq(indeks.jumlahPoolLemah(), 10);
      _maju(30 minutes);
    }
    assertFalse(indeks.siagaAktif());
  }
}
