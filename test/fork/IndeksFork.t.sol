// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {console2} from "forge-std/Test.sol";
import {IndeksCuaca} from "src/IndeksCuaca.sol";
import {DaftarSaham} from "script/DaftarSaham.sol";
import {ForkDasar} from "./ForkDasar.sol";

interface IPoolAsli {
  function slot0() external view returns (uint160, int24, uint16, uint16, uint16, bool);
  function liquidity() external view returns (uint128);
  function tickSpacing() external view returns (int24);
  function mint(address recipient, int24 tickLower, int24 tickUpper, uint128 amount, bytes calldata data)
    external
    returns (uint256 amount0, uint256 amount1);
}

interface IERC20Asli {
  function transfer(address, uint256) external returns (bool);
  function balanceOf(address) external view returns (uint256);
}

interface ITokenSaldo {
  function balanceOf(address) external view returns (uint256);
  function aturSaldo(address, uint256) external;
}

/// IndeksCuaca ASLI terhadap feed Chainlink dan pool Aerodrome ASLI, di blok yang dipatok,
/// dengan pemeriksaan otomatis (bukan hasil yang dibaca manusia).
contract IndeksForkTest is ForkDasar {
  uint256 constant NVDA = 6;

  function setUp() public {
    if (!_mulaiFork()) return;
    _pasangIndeksAsli();
  }

  function test_Fork_DataAsli_Cerah_DenganPemeriksaanOtomatis() public {
    uint256 gasAwal = gasleft();
    indeks.update();
    uint256 gasPertama = gasAwal - gasleft();

    assertTrue(indeks.pasarBuka(), "Selasa pagi: pasar buka menurut feed");
    assertFalse(indeks.bursaTutup(block.timestamp));
    assertEq(indeks.jumlahSegar(), 9, "9 saham segar (feed AAPLc berumur 14,5 jam: basi)");
    assertEq(indeks.jumlahBermasalah(), 0);
    assertEq(indeks.skor(), 0);
    assertEq(uint8(indeks.status()), uint8(IndeksCuaca.Status.Cerah));
    assertFalse(indeks.siagaAktif());

    uint256 kuat;
    uint256 lemahDihitung;
    for (uint256 i; i < 10; i++) {
      IndeksCuaca.Rincian memory r = indeks.rincian(i);
      (bool hargaOk,, uint256 kedalaman, bool poolKuat) = indeks.dataPool(i);
      assertTrue(hargaOk, "harga pool asli harus terbaca");
      assertGt(kedalaman, 0, "kedalaman pool asli harus terukur");
      assertEq(r.kedalamanPool, kedalaman);
      if (poolKuat) kuat++;
      if (r.poolLemah) lemahDihitung++;
      assertEq(r.poolLemah, r.segar && !poolKuat, "pool lemah = dihitung tetapi pool tidak kuat");
      assertFalse(r.dijeda);
      assertFalse(r.murah);
      // Harga pool dan harga resmi harus berdekatan (salah pasang feed/pool akan langsung terlihat).
      assertApproxEqRel(r.hargaTwap, uint256(r.hargaChainlink), 0.025e18, DaftarSaham.simbol(i));
      console2.log(DaftarSaham.simbol(i));
      console2.log("   harga resmi / harga pool (8 desimal):", uint256(r.hargaChainlink), r.hargaTwap);
      console2.log("   umur feed (menit) / kedalaman (USDC):", (block.timestamp - r.waktuChainlink) / 60, kedalaman / 1e6);
      console2.log("   dihitung / data pool lemah:", r.segar, r.poolLemah);
    }
    assertGe(kuat, 9, "paling banyak 1 pool yang sedang dangkal di blok ini");
    assertEq(indeks.jumlahPoolLemah(), lemahDihitung);

    _maju(30 minutes);
    gasAwal = gasleft();
    indeks.update();
    uint256 gasKedua = gasAwal - gasleft();
    console2.log("gas update() pertama / berikutnya:", gasPertama, gasKedua);
    assertLt(gasPertama, 15_000_000, "update harus jauh di bawah batas blok (40 juta)");
    assertLt(gasKedua, 15_000_000);
    assertEq(indeks.nomorUpdate(), 2);
  }

  /// Update kedua sebelum 30 menit ditolak dengan pesan yang tepat.
  function test_Fork_UpdateTerlaluCepat_Ditolak() public {
    indeks.update();
    _maju(29 minutes);
    vm.expectRevert(abi.encodeWithSelector(IndeksCuaca.TerlaluCepat.selector, WAKTU_BLOK_FORK + 30 minutes));
    indeks.update();
  }

  /// Perbaikan 3 dengan feed asli: kalau waktu dimajukan tanpa ada pembaruan feed (seperti hari
  /// libur), pasar terdeteksi tutup setelah feed diam lebih dari 4 jam.
  function test_Fork_FeedAsliDiam_PasarTerdeteksiTutup() public {
    indeks.update();
    assertTrue(indeks.pasarBuka());
    _maju(3 hours + 50 minutes); // feed termuda saat itu berumur ±3 menit -> sekarang ±3 jam 53 menit
    indeks.update();
    assertTrue(indeks.pasarBuka(), "belum 4 jam: masih buka");
    _maju(30 minutes);
    indeks.update();
    assertFalse(indeks.pasarBuka(), "lebih dari 4 jam tanpa pembaruan feed: tutup");
    assertEq(uint8(indeks.status()), uint8(IndeksCuaca.Status.TidakDiketahui));
  }

  /// Perbaikan 6 + 4 lewat jalur sesungguhnya: 5 token dijeda -> Siaga setelah 4 update, termasuk
  /// AAPLc yang feed-nya basi. Lalu padam setelah 4 update normal.
  function test_Fork_SireneMenyalaDanPadam_DiIndeksAsli() public {
    _nyalakanSirene();
    assertTrue(indeks.rincian(0).segar, "AAPLc: feed basi tetapi dijeda -> dihitung");
    assertTrue(indeks.rincian(0).bermasalah);
    assertEq(indeks.jumlahSegar(), 10);
    assertEq(indeks.skor(), 50);
    assertEq(uint8(indeks.status()), uint8(IndeksCuaca.Status.Siaga));
    _padamkanSirene();
  }

  /// Dengan 4 token dijeda saja (kurang dari 5), sirene tidak menyala.
  function test_Fork_EmpatTokenDijeda_TidakSiaga() public {
    for (uint256 i; i < 4; i++) _token(i).aturJeda(0, true);
    for (uint256 u; u < 5; u++) {
      indeks.update();
      assertEq(indeks.jumlahBermasalah(), 4);
      _maju(30 minutes);
    }
    assertFalse(indeks.siagaAktif());
  }

  // -------------------------------------------------------------------
  // Perbaikan 2 terhadap POOL AERODROME ASLI: likuiditas raksasa yang ditambahkan dalam transaksi
  // yang sama dengan pembacaan tidak mengubah kedalaman (rata-rata waktu).
  // -------------------------------------------------------------------

  function uniswapV3MintCallback(uint256 amount0, uint256 amount1, bytes calldata) external {
    // Dipanggil pool saat likuiditas ditambahkan: bayar kedua token.
    address pool = daftar[NVDA].pool;
    require(msg.sender == pool, "bukan pool");
    if (amount0 > 0) IERC20Asli(DaftarSaham.USDC).transfer(pool, amount0); // USDC = token0 (asli)
    if (amount1 > 0) {
      ITokenSaldo t = ITokenSaldo(daftar[NVDA].token); // token saham (tiruan di fork)
      t.aturSaldo(pool, t.balanceOf(pool) + amount1);
    }
  }

  function test_Fork_SuntikanLikuiditasSatuTransaksi_TidakMengubahKedalaman_PoolAsli() public {
    IPoolAsli pool = IPoolAsli(daftar[NVDA].pool);
    (, int24 tick,,,,) = pool.slot0();
    int24 jarak = pool.tickSpacing();
    int24 bawah = (tick / jarak) * jarak - 10 * jarak; // tick negatif: dibulatkan ke arah nol, lalu diturunkan
    int24 atas = bawah + 22 * jarak;
    assertTrue(bawah < tick && tick < atas, "rentang harus mencakup harga sekarang");

    (, , uint256 sebelum,) = indeks.dataPool(NVDA);
    uint128 likuiditasLama = pool.liquidity();

    // "Pinjaman kilat": tambah likuiditas 1.000 kali lipat di sekitar harga sekarang.
    deal(DaftarSaham.USDC, address(this), 100_000_000e6);
    uint128 suntikan = likuiditasLama * 1000;
    pool.mint(address(this), bawah, atas, suntikan, "");
    assertEq(pool.liquidity(), likuiditasLama + suntikan, "likuiditas sesaat memang naik 1.001 kali");

    (, , uint256 sesudah,) = indeks.dataPool(NVDA);
    assertEq(sesudah, sebelum, "kedalaman rata-rata waktu TIDAK berubah di transaksi yang sama");

    // Rata-rata waktu baru bergerak seiring waktu berjalan: setelah 60 detik masih jauh dari 2 kali lipat.
    _maju(60);
    (, , uint256 semenit,) = indeks.dataPool(NVDA);
    assertLt(semenit, sebelum * 2, "60 detik likuiditas raksasa belum menggandakan kedalaman 30 menit");
    // Catatan jujur: kalau likuiditas itu benar-benar ditahan 30 menit penuh, kedalaman memang naik.
    _maju(30 minutes);
    (, , uint256 setengahJam,) = indeks.dataPool(NVDA);
    assertGt(setengahJam, sebelum * 100);
    console2.log("kedalaman NVDAc (USDC): sebelum / transaksi yang sama / +60 detik / +30 menit");
    console2.log(sebelum / 1e6, sesudah / 1e6, semenit / 1e6, setengahJam / 1e6);
  }
}
