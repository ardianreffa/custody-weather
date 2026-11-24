// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {PintuCuaca} from "src/PintuCuaca.sol";
import {IndeksTiruan, BukanIndeks} from "./mocks/Tiruan.sol";

/// Uji unit pintu dengan indeks tiruan.
contract PintuCuacaTest is Test {
  PintuCuaca pintu;
  IndeksTiruan indeks;
  address ani = address(0xA11);
  address budi = address(0xB0B);
  uint64 constant JEDA = 60;
  uint64 constant SEHARI = 24 hours;

  event PahamRisikoDinyatakan(address indexed pengguna, uint64 waktu, uint64 aktifMulai, uint64 berlakuSampai);

  function setUp() public {
    vm.warp(1_799_740_800);
    vm.roll(1000);
    indeks = new IndeksTiruan();
    pintu = new PintuCuaca(address(indeks));
  }

  /// Menyatakan, lalu menunggu 60 detik sampai pernyataan aktif.
  function _nyatakan(address siapa) internal {
    vm.prank(siapa);
    pintu.nyatakanPahamRisiko();
    _maju(JEDA);
  }

  function _maju(uint256 detik) internal {
    vm.warp(block.timestamp + detik);
    vm.roll(block.number + detik * 5); // blok Base 200 milidetik
  }

  function _harusDitolak(address siapa, uint64 aktifMulai, uint64 berlakuSampai) internal {
    vm.prank(siapa);
    vm.expectRevert(abi.encodeWithSelector(PintuCuaca.SiagaBelumPahamRisiko.selector, siapa, aktifMulai, berlakuSampai));
    pintu.cek();
  }

  // ---------------- skenario dasar ----------------

  function test_SakelarPadam_Lolos() public {
    vm.prank(ani);
    pintu.cek();
  }

  function test_SakelarMenyala_TanpaPernyataan_Ditolak() public {
    indeks.aturSiaga(true);
    _harusDitolak(ani, 0, 0);
  }

  function test_SakelarMenyala_PernyataanBerlaku_Lolos() public {
    indeks.aturSiaga(true);
    _nyatakan(ani);
    vm.prank(ani);
    pintu.cek();
  }

  function test_PernyataanKedaluwarsa_DitolakLagi() public {
    indeks.aturSiaga(true);
    uint64 mulai = uint64(block.timestamp);
    _nyatakan(ani);
    vm.warp(mulai + SEHARI); // tepat 24 jam: masih berlaku
    vm.prank(ani);
    pintu.cek();
    vm.warp(mulai + SEHARI + 1); // lewat 1 detik: kedaluwarsa
    _harusDitolak(ani, mulai + JEDA, mulai + SEHARI);
  }

  function test_PernyataanOrangLain_TidakBerlakuUntukWalletLain() public {
    indeks.aturSiaga(true);
    _nyatakan(ani);
    _harusDitolak(budi, 0, 0);
    vm.prank(ani);
    pintu.cek(); // milik Ani tetap berlaku
  }

  function test_TidakBisaMenyatakanSaatSakelarPadam() public {
    vm.prank(ani);
    vm.expectRevert(PintuCuaca.SiagaTidakMenyala.selector);
    pintu.nyatakanPahamRisiko();
  }

  function test_PernyataanMengirimEvent() public {
    indeks.aturSiaga(true);
    uint64 t = uint64(block.timestamp);
    vm.expectEmit(true, false, false, true, address(pintu));
    emit PahamRisikoDinyatakan(ani, t, t + JEDA, t + SEHARI);
    vm.prank(ani);
    pintu.nyatakanPahamRisiko();
  }

  // ---------------- perbaikan 9: jeda 60 detik ----------------

  function test_P9_PernyataanBaru_BelumAktifSebelum60Detik() public {
    indeks.aturSiaga(true);
    uint64 t = uint64(block.timestamp);
    vm.prank(ani);
    pintu.nyatakanPahamRisiko();

    // Di detik yang sama (seperti digabung dalam satu paket atau satu bundel): belum aktif.
    _harusDitolak(ani, t + JEDA, t + SEHARI);

    // Banyak blok kemudian tetapi belum 60 detik (blok Base 200 milidetik): tetap belum aktif.
    vm.roll(block.number + 1);
    _harusDitolak(ani, t + JEDA, t + SEHARI);
    _maju(59);
    assertEq(block.number, 1000 + 1 + 59 * 5);
    _harusDitolak(ani, t + JEDA, t + SEHARI);

    // Tepat 60 detik: aktif.
    _maju(1);
    vm.prank(ani);
    pintu.cek();
    assertEq(pintu.JEDA_AKTIF(), 60);
  }

  function test_P9_BolehSetor_MengikutiJeda60Detik() public {
    indeks.aturSiaga(true);
    vm.prank(ani);
    pintu.nyatakanPahamRisiko();
    (bool boleh, bool siaga, bool berlaku) = pintu.bolehSetor(ani);
    assertFalse(boleh);
    assertTrue(siaga);
    assertFalse(berlaku);
    _maju(JEDA);
    (boleh,, berlaku) = pintu.bolehSetor(ani);
    assertTrue(boleh);
    assertTrue(berlaku);
  }

  // ---------------- perbaikan 8: memperbarui tidak mengubah waktu aktif lama ----------------

  /// Pernyataan yang sudah aktif diperbarui: tetap lolos di detik yang sama (tidak terkunci
  /// sendiri), waktu aktif lama tidak berubah, dan masa berlakunya diperpanjang.
  function test_P8_MemperbaruiPernyataanAktif_TidakMengunci_WaktuAktifTetap() public {
    indeks.aturSiaga(true);
    uint64 pertama = uint64(block.timestamp);
    _nyatakan(ani);
    _maju(23 hours);
    uint64 kedua = uint64(block.timestamp);

    vm.expectEmit(true, false, false, true, address(pintu));
    emit PahamRisikoDinyatakan(ani, kedua, pertama + JEDA, kedua + SEHARI);
    vm.prank(ani);
    pintu.nyatakanPahamRisiko();

    vm.prank(ani);
    pintu.cek(); // langsung lolos, tanpa menunggu 60 detik lagi
    (uint64 waktu, uint64 aktifMulai) = pintu.pernyataan(ani);
    assertEq(waktu, kedua);
    assertEq(aktifMulai, pertama + JEDA, "waktu aktif yang lama tidak berubah");
    assertEq(pintu.berlakuSampai(ani), kedua + SEHARI, "masa berlaku diperpanjang");

    vm.warp(kedua + SEHARI);
    vm.prank(ani);
    pintu.cek();
    vm.warp(kedua + SEHARI + 1);
    _harusDitolak(ani, pertama + JEDA, kedua + SEHARI);
  }

  /// Memperbarui pernyataan yang BELUM aktif tidak mempercepat dan tidak menunda waktu aktifnya.
  function test_P8_MemperbaruiPernyataanBelumAktif_WaktuAktifTetap() public {
    indeks.aturSiaga(true);
    uint64 pertama = uint64(block.timestamp);
    vm.prank(ani);
    pintu.nyatakanPahamRisiko();
    _maju(30);
    vm.prank(ani);
    pintu.nyatakanPahamRisiko(); // diperbarui di detik ke-30
    (, uint64 aktifMulai) = pintu.pernyataan(ani);
    assertEq(aktifMulai, pertama + JEDA);
    _harusDitolak(ani, pertama + JEDA, pertama + 30 + SEHARI);
    _maju(30); // detik ke-60 sejak pernyataan pertama
    vm.prank(ani);
    pintu.cek();
  }

  /// Pernyataan yang SUDAH kedaluwarsa diperlakukan sebagai pernyataan baru: tunggu 60 detik lagi.
  function test_P8_SetelahKedaluwarsa_PernyataanBaruTunggu60DetikLagi() public {
    indeks.aturSiaga(true);
    _nyatakan(ani);
    _maju(25 hours);
    uint64 baru = uint64(block.timestamp);
    vm.prank(ani);
    pintu.nyatakanPahamRisiko();
    _harusDitolak(ani, baru + JEDA, baru + SEHARI);
    _maju(JEDA);
    vm.prank(ani);
    pintu.cek();
  }

  /// Tepat di detik terakhir masa berlaku masih dihitung "masih berlaku" (waktu aktif dipertahankan).
  function test_P8_MemperbaruiTepatDiAkhirMasaBerlaku() public {
    indeks.aturSiaga(true);
    uint64 pertama = uint64(block.timestamp);
    _nyatakan(ani);
    vm.warp(pertama + SEHARI);
    vm.prank(ani);
    pintu.nyatakanPahamRisiko();
    (, uint64 aktifMulai) = pintu.pernyataan(ani);
    assertEq(aktifMulai, pertama + JEDA);
    vm.prank(ani);
    pintu.cek();
  }

  // ---------------- uji lain ----------------

  function test_SakelarPadamLaluMenyalaLagi_PernyataanLamaMasihBerlakuSelama24Jam() public {
    indeks.aturSiaga(true);
    _nyatakan(ani);
    indeks.aturSiaga(false);
    vm.prank(budi);
    pintu.cek(); // padam: semua lolos
    _maju(3 hours);
    indeks.aturSiaga(true);
    vm.prank(ani);
    pintu.cek(); // pernyataan Ani (3 jam lalu) masih berlaku
    _harusDitolak(budi, 0, 0);
  }

  function test_BolehSetor_UntukTampilan() public {
    (bool boleh, bool siaga, bool berlaku) = pintu.bolehSetor(ani);
    assertTrue(boleh);
    assertFalse(siaga);
    assertFalse(berlaku);
    indeks.aturSiaga(true);
    (boleh, siaga, berlaku) = pintu.bolehSetor(ani);
    assertFalse(boleh);
    assertTrue(siaga);
    _nyatakan(ani);
    (boleh, siaga, berlaku) = pintu.bolehSetor(ani);
    assertTrue(boleh);
    assertTrue(berlaku);
    (boleh,,) = pintu.bolehSetor(budi);
    assertFalse(boleh);
  }

  function test_PintuTidakBisaMenerimaEth() public {
    vm.deal(ani, 1 ether);
    vm.prank(ani);
    (bool ok,) = address(pintu).call{value: 1 wei}("");
    assertFalse(ok);
    assertEq(address(pintu).balance, 0);
  }

  function test_Konstruktor_TolakAlamatYangBukanIndeks() public {
    vm.expectRevert(PintuCuaca.IndeksTidakSah.selector);
    new PintuCuaca(address(0));
    vm.expectRevert(PintuCuaca.IndeksTidakSah.selector);
    new PintuCuaca(address(0x1234)); // alamat tanpa kode
    BukanIndeks bukan = new BukanIndeks();
    vm.expectRevert(PintuCuaca.IndeksTidakSah.selector);
    new PintuCuaca(address(bukan)); // kontrak tanpa fungsi siagaAktif
  }

  function test_IndeksDikunci() public view {
    assertEq(address(pintu.INDEKS()), address(indeks));
    assertEq(pintu.MASA_BERLAKU(), 24 hours);
  }

  /// Uji acak: untuk urutan waktu apa pun, `cek()` lolos tepat ketika (sirene padam) atau
  /// (sudah lewat waktu aktif DAN belum lewat masa berlaku).
  function testFuzz_AturanPernyataan(uint32 tungguCek, uint32 tungguPerbarui, bool perbarui) public {
    tungguCek = uint32(bound(tungguCek, 0, 3 days));
    tungguPerbarui = uint32(bound(tungguPerbarui, 0, 2 days));
    indeks.aturSiaga(true);
    uint256 t0 = block.timestamp;
    vm.prank(ani);
    pintu.nyatakanPahamRisiko();
    uint256 aktif = t0 + JEDA;
    uint256 habis = t0 + SEHARI;
    if (perbarui) {
      vm.warp(t0 + tungguPerbarui);
      vm.prank(ani);
      pintu.nyatakanPahamRisiko();
      if (block.timestamp > t0 + SEHARI) aktif = block.timestamp + JEDA; // yang lama sudah kedaluwarsa
      habis = block.timestamp + SEHARI;
    }
    vm.warp(block.timestamp + tungguCek);
    bool harusLolos = block.timestamp >= aktif && block.timestamp <= habis;
    (bool boleh,,) = pintu.bolehSetor(ani);
    assertEq(boleh, harusLolos);
    (uint64 w, uint64 a) = pintu.pernyataan(ani);
    assertEq(a, aktif);
    assertEq(uint256(w) + SEHARI, habis);
  }
}
