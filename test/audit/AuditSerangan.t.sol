// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IndeksCuaca} from "src/IndeksCuaca.sol";
import {PintuCuaca} from "src/PintuCuaca.sol";
import {FeedTiruan} from "../mocks/Tiruan.sol";
import {IndeksUjiDasar} from "../IndeksCuaca.t.sol";

// AUDIT, PUTARAN PERBAIKAN — serangan A1–A9 dari audit, dijalankan lagi terhadap kontrak yang
// sudah diperbaiki. Nama tiap uji menyebut hasilnya dengan jujur:
//   GAGAL          = serangannya sekarang tidak berhasil (uji membuktikan serangan gagal);
//   LEBIH_MAHAL    = masih mungkin, tetapi butuh jauh lebih banyak usaha/modal;
//   MASIH_BERHASIL = tidak diperbaiki (diterima sebagai kelemahan); uji membuktikan serangan
//                    masih berhasil, supaya tidak ada yang mengira sudah tertutup.

contract PenghancurDiri {
  constructor() payable {}

  function hancur(address payable tujuan) external {
    selfdestruct(tujuan);
  }
}

contract AuditSeranganTest is IndeksUjiDasar {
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

  // =====================================================================
  // A1 (S-1) — MASIH BERHASIL (diterima sebagai kelemahan; tidak ada di daftar perbaikan).
  // Krisis sungguhan: 6 dari 10 saham murah terus-menerus selama 12 jam. Pihak yang berkepentingan
  // menormalkan harga pada SATU dari tiap empat update. Sirene tidak pernah menyala.
  // =====================================================================
  function test_A1_MASIH_BERHASIL_MencegahSiagaDenganMengganggu1Dari4Update() public {
    uint256 updateDiganggu;
    uint256 terlihat;
    for (uint256 u = 1; u <= 24; u++) {
      _semuaNormal();
      if (u % 4 == 0) updateDiganggu++; // penyerang menahan harga normal selama satu jendela update
      else _poolMurah(6); // keadaan sebenarnya: 6 saham murah
      indeks.update();
      assertFalse(indeks.siagaAktif(), "sirene tidak pernah menyala");
      if (u % 4 != 0) {
        // Yang TETAP terlihat saat sirene dicegah: skor dan jumlah saham bermasalah apa adanya.
        assertEq(indeks.skor(), 60);
        assertEq(indeks.jumlahBermasalah(), 6);
        assertEq(_status(), WASPADA);
        terlihat++;
      }
      _maju(30 minutes);
    }
    assertEq(terlihat, 18, "18 dari 24 update tetap menunjukkan skor 60 dan 6 saham bermasalah");
    assertEq(updateDiganggu, 6); // hanya 6 dari 24 update yang perlu diganggu
    assertLe(indeks.updateSkorTinggiBeruntun(), 3);
    assertFalse(_pintuMenolak(), "pintu meloloskan semua orang sepanjang krisis");
  }

  // =====================================================================
  // A2 (S-5) — MASIH BERHASIL (keputusan yang disengaja: Siaga lengket melewati akhir pekan).
  // Yang berubah: gangguannya sekarang harus di minimal 5 pool dan lebih dari separuh waktu
  // (16 dari 30 potong) di tiap update. Akibatnya tetap: 1,5 jam gangguan = 51,5 jam terkunci.
  // =====================================================================
  function test_A2_MASIH_BERHASIL_SiagaPalsuJumatMalam_Terkunci51Jam() public {
    vm.warp(SABTU - 2 hours); // Jumat 22:00 UTC
    _semuaNormal();
    _poolMurah(5);
    indeks.update(); // 22:00
    for (uint256 k; k < 3; k++) _majuDanUpdate(); // 22:30, 23:00, 23:30
    assertTrue(indeks.siagaAktif());
    uint256 mulaiTerkunci = block.timestamp; // Jumat 23:30 UTC

    // Penyerang berhenti. Harga normal lagi. Tetapi bursa tutup: tidak ada update yang bisa mematikannya.
    vm.warp(SABTU + 1 days + 12 hours);
    assertEq(_status(), TIDAK_DIKETAHUI);
    assertTrue(indeks.siagaAktif());
    assertTrue(_pintuMenolak(), "pintu menolak sepanjang akhir pekan");
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.BursaTutup.selector, SENIN_BUKA));
    indeks.update();

    // Senin: butuh 4 update normal.
    vm.warp(SENIN_BUKA);
    for (uint256 k; k < 4; k++) {
      _semuaNormal();
      indeks.update();
      if (k < 3) {
        assertTrue(indeks.siagaAktif());
        _maju(30 minutes);
      }
    }
    assertFalse(indeks.siagaAktif());
    assertEq(block.timestamp - mulaiTerkunci, 51 hours + 30 minutes); // Jumat 23:30 -> Senin 03:00
  }

  // =====================================================================
  // A3 (S-4) — GAGAL. Dulu: 4 feed basi membuat penyebut 6, sehingga 3 pool cukup untuk Siaga.
  // Sekarang Siaga butuh minimal 5 saham bermasalah (jumlah mutlak).
  // =====================================================================
  function test_A3_GAGAL_EmpatFeedBasi_3PoolTidakCukupLagi() public {
    _maju(13 hours); // semua feed berumur 13 jam...
    _segarkan(0, 6); // ...6 saham diperbarui; saham 6..9 basi
    _poolMurah(3);
    for (uint256 u = 1; u <= 8; u++) {
      indeks.update();
      assertEq(indeks.jumlahSegar(), 6);
      assertEq(indeks.jumlahBermasalah(), 3);
      assertEq(indeks.skor(), 50);
      assertEq(indeks.updateSkorTinggiBeruntun(), 0, "skor 50 dengan 3 saham bukan 'bahaya'");
      assertFalse(indeks.siagaAktif());
      _maju(30 minutes);
      _segarkan(0, 6);
    }
    assertFalse(_pintuMenolak());
  }

  /// Pembanding: dengan 4 pool pun belum cukup; baru dengan 5 pool Siaga menyala.
  function test_A3_LEBIH_MAHAL_ButuhTepat5Pool() public {
    _maju(13 hours);
    _segarkan(0, 6);
    _poolMurah(4);
    for (uint256 u = 1; u <= 4; u++) {
      indeks.update();
      _maju(30 minutes);
      _segarkan(0, 6);
    }
    assertFalse(indeks.siagaAktif(), "4 pool: belum");
    _poolMurah(5);
    for (uint256 u = 1; u <= 4; u++) {
      indeks.update();
      _maju(30 minutes);
      _segarkan(0, 6);
    }
    assertTrue(indeks.siagaAktif(), "5 pool: menyala");
  }

  // =====================================================================
  // A4 (S-4) — GAGAL. Dulu: menarik likuiditas dari 4 pool mengeluarkan 4 saham dari hitungan,
  // sehingga 3 pool cukup. Sekarang saham dengan data pool lemah tetap di penyebut.
  // =====================================================================
  function test_A4_GAGAL_TarikLikuiditas4Pool_PenyebutTidakMengecil() public {
    for (uint256 i = 6; i < 10; i++) _poolLemah(i);
    _poolMurah(3);
    for (uint256 u = 1; u <= 8; u++) {
      _segarkan(0, N);
      indeks.update();
      assertEq(indeks.jumlahSegar(), 10, "penyebut tetap 10");
      assertEq(indeks.jumlahPoolLemah(), 4);
      assertEq(indeks.skor(), 30);
      _maju(30 minutes);
    }
    assertFalse(indeks.siagaAktif());
  }

  // =====================================================================
  // A5 (S-6) — MASIH BERHASIL kalau tidak ada penjaga (diterima; butuh bot yang rajin).
  // Update berjarak tepat 2 jam tetap dihitung "berturut-turut". Yang berubah: gangguan
  // "menjelang update" sekarang harus menutup lebih dari separuh jendela 30 menit, di 5 pool.
  // =====================================================================
  function test_A5_MASIH_BERHASIL_UpdateBerjarak2Jam_TanpaPenjaga() public {
    for (uint256 u = 1; u <= 4; u++) {
      _semuaNormal();
      // hanya 16 menit terakhir sebelum update miliknya sendiri, di 5 pool
      for (uint256 i; i < 5; i++) {
        for (uint256 k = 14; k < 30; k++) pool[i].aturTickPotong(k, _tickLebihMurah(i, GESER_50_PERSEN));
      }
      indeks.update();
      if (u < 4) _maju(2 hours); // tepat 2 jam: hitungan tidak diulang
    }
    assertTrue(indeks.siagaAktif());
    assertEq(indeks.nomorUpdate(), 4); // hanya 4 update dalam 6 jam, semuanya milik penyerang
  }

  /// Pembanding: gangguan 15 menit menjelang update (dulu cukup beberapa detik) tidak cukup lagi.
  function test_A5_GAGAL_Gangguan15MenitMenjelangUpdate_TidakCukup() public {
    for (uint256 u = 1; u <= 4; u++) {
      _semuaNormal();
      for (uint256 i; i < 6; i++) {
        for (uint256 k = 15; k < 30; k++) pool[i].aturTickPotong(k, _tickLebihMurah(i, GESER_50_PERSEN));
      }
      indeks.update();
      assertEq(indeks.jumlahBermasalah(), 0);
      if (u < 4) _maju(2 hours);
    }
    assertFalse(indeks.siagaAktif());
  }

  // =====================================================================
  // A6 (S-7) — MASIH BERHASIL (akibat "tanpa admin"; diterima, butuh rencana pindah kontrak).
  // Kalau data kurang secara permanen, sakelar terkunci pada keadaan terakhirnya selamanya.
  // =====================================================================
  function test_A6_MASIH_BERHASIL_DataKurangPermanen_SakelarTerkunciSelamanya() public {
    _buatSiaga();
    for (uint256 u = 1; u <= 200; u++) this.putaranA6(); // ±4 hari update normal tanpa henti
    assertTrue(indeks.siagaAktif(), "sirene tidak pernah bisa padam lagi");
    assertEq(indeks.jumlahSegar(), 5);
    assertTrue(_pintuMenolak(), "pintu meminta pernyataan selamanya");
  }

  /// Satu putaran A6 (dipanggil dari luar supaya memori uji tidak membengkak).
  function putaranA6() external {
    _maju(30 minutes);
    if (indeks.bursaTutup(block.timestamp)) vm.warp(indeks.bukaLagi(block.timestamp)); // lewati akhir pekan
    _semuaNormal(); // keadaan sudah normal
    for (uint256 i; i < 5; i++) feed[i].aturMode(FeedTiruan.Mode.Menolak); // 5 feed mati permanen
    indeks.update();
  }

  // =====================================================================
  // A7 (I-1) — MASIH BERLAKU, sesuai rancangan: pintu meloloskan semua orang kalau indeks tidak
  // pernah di-update. "Lolos pintu" bukan bukti aman.
  // =====================================================================
  function test_A7_MASIH_BERLAKU_IndeksTidakDiupdate_PintuSelaluLolos() public {
    _poolMurah(10); // krisis total, tapi tidak ada yang memanggil update()
    _maju(30 days);
    assertEq(_status(), TIDAK_DIKETAHUI);
    assertEq(indeks.nomorUpdate(), 0);
    assertFalse(_pintuMenolak());
  }

  // =====================================================================
  // A8 (R-1) — GAGAL. Dulu: pernyataan lalu cek() satu blok (200 milidetik) kemudian lolos.
  // Sekarang pernyataan baru aktif 60 detik kemudian.
  // =====================================================================
  function test_A8_GAGAL_PernyataanLaluCekSatuBlokKemudian_Ditolak() public {
    _buatSiaga();
    uint64 t = uint64(block.timestamp);
    vm.prank(pengguna);
    pintu.nyatakanPahamRisiko();

    vm.roll(block.number + 1); // satu blok = 200 milidetik
    vm.prank(pengguna);
    vm.expectRevert(abi.encodeWithSelector(PintuCuaca.SiagaBelumPahamRisiko.selector, pengguna, t + 60, t + 24 hours));
    pintu.cek();

    _maju(59); // 295 blok kemudian, tetapi baru 59 detik
    vm.prank(pengguna);
    vm.expectRevert(abi.encodeWithSelector(PintuCuaca.SiagaBelumPahamRisiko.selector, pengguna, t + 60, t + 24 hours));
    pintu.cek();

    _maju(1); // tepat 60 detik
    assertFalse(_pintuMenolak());
  }

  // =====================================================================
  // A9 (I-2) — MASIH BERLAKU untuk kontrak mana pun: ETH bisa dipaksa masuk dan terjebak.
  // Klaim di dokumen dan komentar kontrak sudah dibetulkan menjadi "tidak punya cara menerima,
  // memindahkan, atau memakai dana".
  // =====================================================================
  function test_A9_MASIH_BERLAKU_EthBisaDipaksaMasukDanTerjebak() public {
    PenghancurDiri p = new PenghancurDiri{value: 1 wei}();
    p.hancur(payable(address(pintu)));
    assertEq(address(pintu).balance, 1);
    PenghancurDiri q = new PenghancurDiri{value: 1 wei}();
    q.hancur(payable(address(indeks)));
    assertEq(address(indeks).balance, 1);
    // perilaku tidak berubah
    indeks.update();
    assertEq(_status(), CERAH);
    assertFalse(_pintuMenolak());
  }
}
