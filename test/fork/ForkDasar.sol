// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {IndeksCuaca} from "src/IndeksCuaca.sol";
import {DaftarSaham} from "script/DaftarSaham.sol";
import {TokenB20Tiruan} from "../mocks/Tiruan.sol";

/// Dasar bersama untuk semua uji fork.
/// - Fork Base mainnet DIPATOK ke satu nomor blok, supaya hasilnya sama setiap kali dijalankan.
/// - Memakai kontrak IndeksCuaca ASLI (bukan tiruan) dengan daftar saham asli dari
///   `DaftarSaham.semua()`: feed Chainlink asli, pool Aerodrome asli, USDC asli.
/// - Satu-satunya yang diganti: kode ke-10 token B20. Token B20 adalah precompile khusus Base yang
///   tidak dikenali mesin `forge test`, jadi kodenya ditempel (vm.etch) dengan token tiruan.
///   Itu sekaligus memberi cara menyalakan sirene di fork: menjeda 5 token.
/// - Hanya lokal: tidak ada transaksi sungguhan.
/// Jalankan: FORK_BASE=true forge test --match-path "test/fork/*" -vv
abstract contract ForkDasar is Test {
  /// Selasa 24 Nov 2026 09:59:35 UTC (hari bursa; 8 dari 10 feed diperbarui dalam 1 jam terakhir).
  uint256 internal constant BLOK_FORK = 61_620_000;
  uint256 internal constant WAKTU_BLOK_FORK = 1_795_514_375;

  IndeksCuaca internal indeks;
  IndeksCuaca.Saham[] internal daftar;

  /// @return jalan False kalau uji fork dilewati (FORK_BASE tidak diisi).
  function _mulaiFork() internal returns (bool jalan) {
    if (!vm.envOr("FORK_BASE", false)) {
      vm.skip(true); // terlihat sebagai [SKIP] di hasil uji, bukan [PASS]
      return false;
    }
    vm.createSelectFork("base", BLOK_FORK);
    assertEq(block.number, BLOK_FORK);
    assertEq(block.timestamp, WAKTU_BLOK_FORK, "blok patokan harus persis blok yang dimaksud");
    return true;
  }

  function _pasangIndeksAsli() internal {
    IndeksCuaca.Saham[] memory d = DaftarSaham.semua();
    bytes memory kodeToken = address(new TokenB20Tiruan()).code;
    for (uint256 i; i < d.length; i++) {
      vm.etch(d[i].token, kodeToken);
      daftar.push(d[i]);
    }
    indeks = new IndeksCuaca(DaftarSaham.USDC, d);
    assertEq(indeks.jumlahSaham(), 10);
  }

  function _token(uint256 i) internal view returns (TokenB20Tiruan) {
    return TokenB20Tiruan(daftar[i].token);
  }

  /// Hanya waktu yang dimajukan. Nomor blok sengaja tidak diubah: kedua kontrak tidak lagi
  /// bergantung pada nomor blok, dan memajukan nomor blok di fork memicu unduhan tambahan.
  function _maju(uint256 detik) internal {
    vm.warp(block.timestamp + detik);
  }

  /// Menyalakan sirene di IndeksCuaca asli lewat jalur yang sesungguhnya: 5 token dijeda
  /// (TRANSFER), lalu 4 update berjarak 30 menit.
  function _nyalakanSirene() internal {
    for (uint256 i; i < 5; i++) _token(i).aturJeda(0, true);
    for (uint256 u; u < 4; u++) {
      if (indeks.nomorUpdate() != 0) _maju(30 minutes);
      indeks.update();
      assertTrue(indeks.pasarBuka(), "pasar harus terdeteksi buka");
      assertEq(indeks.jumlahBermasalah(), 5);
    }
    assertTrue(indeks.siagaAktif(), "sirene harus menyala");
  }

  /// Memadamkan sirene: jeda dicabut, lalu 4 update normal.
  function _padamkanSirene() internal {
    for (uint256 i; i < 5; i++) _token(i).aturJeda(0, false);
    for (uint256 u; u < 4; u++) {
      _maju(30 minutes);
      indeks.update();
    }
    assertFalse(indeks.siagaAktif(), "sirene harus padam");
  }
}
