// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {console2} from "forge-std/Test.sol";
import {PintuCuaca} from "src/PintuCuaca.sol";
import {ForkDasar} from "./ForkDasar.sol";

// --- Antarmuka kontrak ASLI di Base mainnet (alamat & fungsi dari sumber resmi) ---

/// github.com/coinbase/smart-wallet — CoinbaseSmartWalletFactory.sol
interface IPabrikSmartWallet {
  function createAccount(bytes[] calldata owners, uint256 nonce) external payable returns (address);
}

/// github.com/coinbase/smart-wallet — CoinbaseSmartWallet.sol
interface ISmartWallet {
  struct Call {
    address target;
    uint256 value;
    bytes data;
  }

  function execute(address target, uint256 value, bytes calldata data) external payable;
  function executeBatch(Call[] calldata calls) external payable;
  function isOwnerAddress(address account) external view returns (bool);
}

/// github.com/aave/aave-v4 — ISpoke.sol
interface ISpokeMin {
  function supply(uint256 reserveId, uint256 amount, address onBehalfOf) external returns (uint256, uint256);
  function getUserSuppliedAssets(uint256 reserveId, address user) external view returns (uint256);
}

interface IERC20Min {
  function balanceOf(address) external view returns (uint256);
  function allowance(address, address) external view returns (uint256);
  function approve(address, uint256) external returns (bool);
}

/// Uji di fork Base mainnet (blok dipatok) dengan COINBASE SMART WALLET SUNGGUHAN, AAVE MAG-7 SPOKE
/// asli, dan IndeksCuaca ASLI (feed dan pool asli). Sirene dinyalakan lewat jalur sesungguhnya
/// (5 token dijeda, 4 update). Hanya lokal: tidak ada transaksi sungguhan, tidak ada private key.
/// Jalankan: FORK_BASE=true forge test --match-contract PintuForkTest -vv
contract PintuForkTest is ForkDasar {
  // README github.com/coinbase/smart-wallet (versi 1.1)
  address constant PABRIK = 0xBA5ED110eFDBa3D005bfC882d75358ACBbB85842;
  // aave-address-book, src/AaveV4Base.sol
  address constant MAG7_SPOKE = 0x17905Db0e4A3514467539956c084180616AE7B8D;
  address constant EQUITIES_HUB = 0xa4d5947Eb727A052bae69C593FfC84247EC9864E;
  address constant USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
  uint256 constant RESERVE_USDC = 7;
  uint256 constant JUMLAH = 1_000e6; // 1.000 USDC uji

  PintuCuaca pintu;
  ISmartWallet wallet;
  address pemilik = address(0x00000000000000000000000000000000000A11cE); // alamat uji, tanpa private key

  function setUp() public {
    if (!_mulaiFork()) return;
    _pasangIndeksAsli();
    pintu = new PintuCuaca(address(indeks));

    // Buat Coinbase Smart Wallet sungguhan lewat pabrik resminya.
    bytes[] memory pemilikWallet = new bytes[](1);
    pemilikWallet[0] = abi.encode(pemilik);
    wallet = ISmartWallet(IPabrikSmartWallet(PABRIK).createAccount(pemilikWallet, 0));
    assertTrue(wallet.isOwnerAddress(pemilik));
    assertGt(address(wallet).code.length, 0);

    deal(USDC, address(wallet), JUMLAH); // USDC uji (hanya di fork)
    assertEq(IERC20Min(USDC).balanceOf(address(wallet)), JUMLAH);
  }

  /// Paket atomik: [cek pintu, approve USDC ke Spoke sejumlah pas, Spoke.supply(7, jumlah, wallet)]
  function _paketSetor() internal view returns (ISmartWallet.Call[] memory paket) {
    paket = new ISmartWallet.Call[](3);
    paket[0] = ISmartWallet.Call(address(pintu), 0, abi.encodeCall(PintuCuaca.cek, ()));
    paket[1] = ISmartWallet.Call(USDC, 0, abi.encodeCall(IERC20Min.approve, (MAG7_SPOKE, JUMLAH)));
    paket[2] =
      ISmartWallet.Call(MAG7_SPOKE, 0, abi.encodeCall(ISpokeMin.supply, (RESERVE_USDC, JUMLAH, address(wallet))));
  }

  function _posisi() internal view returns (uint256) {
    return ISpokeMin(MAG7_SPOKE).getUserSuppliedAssets(RESERVE_USDC, address(wallet));
  }

  function _usdc(address siapa) internal view returns (uint256) {
    return IERC20Min(USDC).balanceOf(siapa);
  }

  function _ditolak(uint64 aktifMulai, uint64 berlakuSampai) internal view returns (bytes memory) {
    return abi.encodeWithSelector(PintuCuaca.SiagaBelumPahamRisiko.selector, address(wallet), aktifMulai, berlakuSampai);
  }

  // ---------------------------------------------------------------------

  function test_Fork_Normal_SetoranBerhasil_PintuTidakMemegangUsdc() public {
    indeks.update(); // indeks asli, data asli: Cerah
    assertFalse(indeks.siagaAktif());
    uint256 hubSebelum = _usdc(EQUITIES_HUB);
    vm.prank(pemilik);
    wallet.executeBatch(_paketSetor());

    assertEq(_usdc(address(wallet)), 0, "USDC wallet harus habis disetor");
    assertApproxEqAbs(_posisi(), JUMLAH, 2, "posisi Aave harus bertambah ~1.000 USDC");
    assertEq(_usdc(EQUITIES_HUB), hubSebelum + JUMLAH, "USDC pindah langsung ke Hub Aave");
    assertEq(_usdc(address(pintu)), 0, "pintu tidak memegang USDC");
    assertEq(IERC20Min(USDC).allowance(address(wallet), MAG7_SPOKE), 0, "tidak ada sisa izin USDC");
    assertEq(IERC20Min(USDC).allowance(address(wallet), address(pintu)), 0, "pintu tidak pernah diberi izin USDC");
    console2.log("Normal: posisi Aave wallet (USDC mentah):", _posisi());
  }

  function test_Fork_Siaga_TanpaPernyataan_SeluruhPaketBatal() public {
    _nyalakanSirene();
    uint256 hubSebelum = _usdc(EQUITIES_HUB);

    vm.prank(pemilik);
    vm.expectRevert(_ditolak(0, 0));
    wallet.executeBatch(_paketSetor());

    assertEq(_usdc(address(wallet)), JUMLAH, "tidak ada USDC yang berpindah");
    assertEq(_posisi(), 0, "posisi Aave tidak berubah");
    assertEq(_usdc(EQUITIES_HUB), hubSebelum, "Hub Aave tidak menerima apa pun");
    assertEq(IERC20Min(USDC).allowance(address(wallet), MAG7_SPOKE), 0, "approve ikut batal");
    assertEq(_usdc(address(pintu)), 0);
  }

  function test_Fork_Siaga_DenganPernyataan_SetoranBerhasilSetelah60Detik() public {
    _nyalakanSirene();
    uint64 t = uint64(block.timestamp);
    // Transaksi terpisah lebih dulu: wallet menyatakan paham risiko.
    vm.prank(pemilik);
    wallet.execute(address(pintu), 0, abi.encodeCall(PintuCuaca.nyatakanPahamRisiko, ()));

    // 59 detik kemudian: masih ditolak.
    _maju(59);
    vm.prank(pemilik);
    vm.expectRevert(_ditolak(t + 60, t + 24 hours));
    wallet.executeBatch(_paketSetor());
    assertEq(_usdc(address(wallet)), JUMLAH);

    // Tepat 60 detik: berhasil.
    _maju(1);
    vm.prank(pemilik);
    wallet.executeBatch(_paketSetor());
    assertApproxEqAbs(_posisi(), JUMLAH, 2);
    assertEq(_usdc(address(wallet)), 0);
    assertEq(_usdc(address(pintu)), 0);
  }

  /// Pernyataan tidak bisa "diselipkan" ke paket yang sama dengan setoran.
  function test_Fork_Siaga_PernyataanDalamPaketYangSama_TetapBatal() public {
    _nyalakanSirene();
    uint64 t = uint64(block.timestamp);
    ISmartWallet.Call[] memory setor = _paketSetor();
    ISmartWallet.Call[] memory paket = new ISmartWallet.Call[](4);
    paket[0] = ISmartWallet.Call(address(pintu), 0, abi.encodeCall(PintuCuaca.nyatakanPahamRisiko, ()));
    for (uint256 i; i < 3; i++) paket[i + 1] = setor[i];

    vm.prank(pemilik);
    vm.expectRevert(_ditolak(t + 60, t + 24 hours));
    wallet.executeBatch(paket);
    assertEq(_usdc(address(wallet)), JUMLAH);
    assertEq(_posisi(), 0);
    (uint64 waktu,) = pintu.pernyataan(address(wallet));
    assertEq(waktu, 0, "pernyataan ikut batal bersama paketnya");
  }

  /// Pernyataan harus dari wallet itu sendiri; pernyataan pemiliknya (alamat lain) tidak berlaku.
  function test_Fork_Siaga_PernyataanAlamatLain_TidakBerlakuUntukWallet() public {
    _nyalakanSirene();
    vm.prank(pemilik);
    pintu.nyatakanPahamRisiko(); // pemilik menyatakan dari alamatnya sendiri, bukan lewat wallet
    _maju(60);

    vm.prank(pemilik);
    vm.expectRevert(_ditolak(0, 0));
    wallet.executeBatch(_paketSetor());
    assertEq(_usdc(address(wallet)), JUMLAH);
  }

  /// Pernyataan kedaluwarsa setelah 24 jam: paket batal lagi.
  function test_Fork_Siaga_PernyataanKedaluwarsa_PaketBatal() public {
    _nyalakanSirene();
    uint64 t = uint64(block.timestamp);
    vm.prank(pemilik);
    wallet.execute(address(pintu), 0, abi.encodeCall(PintuCuaca.nyatakanPahamRisiko, ()));
    vm.warp(uint256(t) + 24 hours + 1);

    vm.prank(pemilik);
    vm.expectRevert(_ditolak(t + 60, t + 24 hours));
    wallet.executeBatch(_paketSetor());
    assertEq(_usdc(address(wallet)), JUMLAH);
    assertEq(_posisi(), 0);
  }

  /// Memperbarui pernyataan yang masih berlaku di paket yang sama dengan setoran: tetap lolos
  /// (waktu aktif lama dipertahankan).
  function test_Fork_Siaga_MemperbaruiDalamPaketYangSama_TetapLolos() public {
    _nyalakanSirene();
    vm.prank(pemilik);
    wallet.execute(address(pintu), 0, abi.encodeCall(PintuCuaca.nyatakanPahamRisiko, ()));
    _maju(2 hours);

    ISmartWallet.Call[] memory setor = _paketSetor();
    ISmartWallet.Call[] memory paket = new ISmartWallet.Call[](4);
    paket[0] = ISmartWallet.Call(address(pintu), 0, abi.encodeCall(PintuCuaca.nyatakanPahamRisiko, ()));
    for (uint256 i; i < 3; i++) paket[i + 1] = setor[i];
    vm.prank(pemilik);
    wallet.executeBatch(paket);
    assertEq(_usdc(address(wallet)), 0);
    assertApproxEqAbs(_posisi(), JUMLAH, 2);
  }

  /// Setelah sirene padam (4 update normal di indeks asli), setoran lolos tanpa pernyataan.
  function test_Fork_SirenePadamLagi_SetoranLolosTanpaPernyataan() public {
    _nyalakanSirene();
    _padamkanSirene();
    vm.prank(pemilik);
    wallet.executeBatch(_paketSetor());
    assertEq(_usdc(address(wallet)), 0);
  }
}
