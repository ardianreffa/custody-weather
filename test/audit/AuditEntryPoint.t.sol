// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Vm, console2} from "forge-std/Test.sol";
import {PintuCuaca} from "src/PintuCuaca.sol";
import {ForkDasar} from "../fork/ForkDasar.sol";

// AUDIT — jalur EntryPoint (ERC-4337), di fork Base yang DIPATOK ke satu blok, dengan
// IndeksCuaca ASLI (sirene dinyalakan lewat jalur sesungguhnya: 5 token dijeda, 4 update).
// Hanya di fork lokal. Pemilik wallet = akun uji bawaan anvil nomor 0 (kuncinya publik,
// khusus pengujian, diturunkan dari mnemonic uji "test test ... junk").
// Jalankan: FORK_BASE=true forge test --match-contract AuditEntryPointTest -vv

/// github.com/eth-infinitism/account-abstraction (v0.6) — dipakai Coinbase Smart Wallet
struct UserOperation {
  address sender;
  uint256 nonce;
  bytes initCode;
  bytes callData;
  uint256 callGasLimit;
  uint256 verificationGasLimit;
  uint256 preVerificationGas;
  uint256 maxFeePerGas;
  uint256 maxPriorityFeePerGas;
  bytes paymasterAndData;
  bytes signature;
}

interface IEntryPoint06 {
  function handleOps(UserOperation[] calldata ops, address payable beneficiary) external;
  function getUserOpHash(UserOperation calldata userOp) external view returns (bytes32);
  function getNonce(address sender, uint192 key) external view returns (uint256);
}

interface IPabrikSW {
  function createAccount(bytes[] calldata owners, uint256 nonce) external payable returns (address);
}

interface ISW {
  struct Call {
    address target;
    uint256 value;
    bytes data;
  }

  struct SignatureWrapper {
    uint256 ownerIndex;
    bytes signatureData;
  }

  function execute(address target, uint256 value, bytes calldata data) external payable;
  function executeBatch(Call[] calldata calls) external payable;
  function entryPoint() external view returns (address);
}

interface ISpokeA {
  function supply(uint256 reserveId, uint256 amount, address onBehalfOf) external returns (uint256, uint256);
  function getUserSuppliedAssets(uint256 reserveId, address user) external view returns (uint256);
}

interface IERC20A {
  function balanceOf(address) external view returns (uint256);
  function allowance(address, address) external view returns (uint256);
  function approve(address, uint256) external returns (bool);
}

contract AuditEntryPointTest is ForkDasar {
  address constant PABRIK = 0xBA5ED110eFDBa3D005bfC882d75358ACBbB85842;
  address constant MAG7_SPOKE = 0x17905Db0e4A3514467539956c084180616AE7B8D;
  address constant EQUITIES_HUB = 0xa4d5947Eb727A052bae69C593FfC84247EC9864E;
  address constant USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
  address constant AKUN_UJI_ANVIL_0 = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;
  uint256 constant JUMLAH = 1_000e6;
  bytes32 constant TOPIK_USEROP =
    keccak256("UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)");

  PintuCuaca pintu;
  ISW wallet;
  IEntryPoint06 ep;
  uint256 kunciUji;
  address bundler = address(0xB0BB1E);

  function setUp() public {
    if (!_mulaiFork()) return;
    kunciUji = vm.deriveKey("test test test test test test test test test test test junk", 0);
    assertEq(vm.addr(kunciUji), AKUN_UJI_ANVIL_0, "harus akun uji anvil nomor 0");

    _pasangIndeksAsli();
    pintu = new PintuCuaca(address(indeks));

    bytes[] memory pemilik = new bytes[](1);
    pemilik[0] = abi.encode(AKUN_UJI_ANVIL_0);
    wallet = ISW(IPabrikSW(PABRIK).createAccount(pemilik, 7));
    ep = IEntryPoint06(wallet.entryPoint());
    assertEq(address(ep), 0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789);
    assertGt(address(ep).code.length, 0, "EntryPoint v0.6 harus ada di Base");

    deal(USDC, address(wallet), JUMLAH);
    vm.deal(address(wallet), 0.01 ether); // ETH uji untuk membayar gas ke EntryPoint
    vm.deal(bundler, 1 ether);
  }

  // ---------------- alat bantu ----------------

  function _paketSetor() internal view returns (ISW.Call[] memory paket) {
    paket = new ISW.Call[](3);
    paket[0] = ISW.Call(address(pintu), 0, abi.encodeCall(PintuCuaca.cek, ()));
    paket[1] = ISW.Call(USDC, 0, abi.encodeCall(IERC20A.approve, (MAG7_SPOKE, JUMLAH)));
    paket[2] = ISW.Call(MAG7_SPOKE, 0, abi.encodeCall(ISpokeA.supply, (7, JUMLAH, address(wallet))));
  }

  function _nyatakan() internal view returns (bytes memory) {
    return abi.encodeCall(ISW.execute, (address(pintu), 0, abi.encodeCall(PintuCuaca.nyatakanPahamRisiko, ())));
  }

  function _buatOp(bytes memory callData, uint256 nonce) internal view returns (UserOperation memory op) {
    op.sender = address(wallet);
    op.nonce = nonce;
    op.callData = callData;
    op.callGasLimit = 1_500_000;
    op.verificationGasLimit = 500_000;
    op.preVerificationGas = 100_000;
    op.maxFeePerGas = 0.01 gwei;
    op.maxPriorityFeePerGas = 0.001 gwei;
    bytes32 h = ep.getUserOpHash(op);
    (uint8 v, bytes32 r, bytes32 s) = vm.sign(kunciUji, h); // wallet memeriksa tanda tangan atas userOpHash
    op.signature = abi.encode(ISW.SignatureWrapper({ownerIndex: 0, signatureData: abi.encodePacked(r, s, v)}));
  }

  /// Kirim operasi lewat EntryPoint.handleOps seperti bundler. Mengembalikan `success` tiap operasi.
  function _kirim(UserOperation[] memory ops) internal returns (bool[] memory sukses) {
    vm.recordLogs();
    vm.prank(bundler, bundler);
    ep.handleOps(ops, payable(bundler));
    Vm.Log[] memory log = vm.getRecordedLogs();
    sukses = new bool[](ops.length);
    uint256 k;
    for (uint256 i; i < log.length; i++) {
      if (log[i].emitter == address(ep) && log[i].topics[0] == TOPIK_USEROP) {
        (, bool ok, uint256 biayaWei, uint256 gasDipakai) = abi.decode(log[i].data, (uint256, bool, uint256, uint256));
        console2.log("  UserOperationEvent sukses/gasDipakai/biayaWei:", ok, gasDipakai, biayaWei);
        sukses[k++] = ok;
      }
    }
    assertEq(k, ops.length, "tiap operasi harus punya UserOperationEvent");
  }

  function _satu(bytes memory callData) internal returns (bool) {
    UserOperation[] memory ops = new UserOperation[](1);
    ops[0] = _buatOp(callData, ep.getNonce(address(wallet), 0));
    return _kirim(ops)[0];
  }

  function _posisi() internal view returns (uint256) {
    return ISpokeA(MAG7_SPOKE).getUserSuppliedAssets(7, address(wallet));
  }

  function _usdc(address a) internal view returns (uint256) {
    return IERC20A(USDC).balanceOf(a);
  }

  // ---------------- uji ----------------

  function test_EP_Normal_SetoranBerhasil() public {
    indeks.update(); // indeks asli, data asli: sirene padam
    assertFalse(indeks.siagaAktif());
    uint256 hub = _usdc(EQUITIES_HUB);
    bool ok = _satu(abi.encodeCall(ISW.executeBatch, (_paketSetor())));
    assertTrue(ok, "operasi harus sukses");
    assertEq(_usdc(address(wallet)), 0);
    assertApproxEqAbs(_posisi(), JUMLAH, 2);
    assertEq(_usdc(EQUITIES_HUB), hub + JUMLAH);
    assertEq(_usdc(address(pintu)), 0);
    assertEq(IERC20A(USDC).allowance(address(wallet), MAG7_SPOKE), 0);
  }

  function test_EP_Siaga_TanpaPernyataan_SeluruhPaketBatal_GasTetapDibayar() public {
    _nyalakanSirene();
    uint256 hub = _usdc(EQUITIES_HUB);
    uint256 ethSebelum = address(wallet).balance;

    // handleOps sendiri TIDAK revert; operasi dicatat gagal.
    bool ok = _satu(abi.encodeCall(ISW.executeBatch, (_paketSetor())));
    assertFalse(ok, "operasi harus tercatat gagal");

    assertEq(_usdc(address(wallet)), JUMLAH, "tidak ada USDC yang berpindah");
    assertEq(_posisi(), 0);
    assertEq(_usdc(EQUITIES_HUB), hub);
    assertEq(IERC20A(USDC).allowance(address(wallet), MAG7_SPOKE), 0, "approve ikut batal");
    assertEq(_usdc(address(pintu)), 0);

    // Beda dengan panggilan langsung: lewat EntryPoint, operasi yang gagal tetap dikenai biaya gas
    // (kalau tidak ada paymaster) dan nonce-nya terpakai.
    assertGt(ethSebelum - address(wallet).balance, 0, "ada ETH yang keluar dari wallet untuk gas");
    assertEq(ep.getNonce(address(wallet), 0), 1, "nonce terpakai");
  }

  function test_EP_Siaga_PernyataanLebihDulu_SetoranBerhasilSetelah60Detik() public {
    _nyalakanSirene();
    assertTrue(_satu(_nyatakan()));
    (uint64 waktu, uint64 aktifMulai) = pintu.pernyataan(address(wallet));
    assertGt(waktu, 0, "pernyataan tercatat atas nama WALLET (bukan EntryPoint/bundler)");
    assertEq(aktifMulai, waktu + 60);
    (uint64 wEp,) = pintu.pernyataan(address(ep));
    (uint64 wB,) = pintu.pernyataan(bundler);
    assertEq(wEp, 0);
    assertEq(wB, 0);

    _maju(60);
    assertTrue(_satu(abi.encodeCall(ISW.executeBatch, (_paketSetor()))));
    assertApproxEqAbs(_posisi(), JUMLAH, 2);
    assertEq(_usdc(address(wallet)), 0);
  }

  /// Dua operasi (pernyataan + setoran) dalam SATU bundel: pernyataan belum aktif, setoran batal.
  function test_EP_Siaga_PernyataanDanSetoranDalamSatuBundel_SetoranBatal() public {
    _nyalakanSirene();
    UserOperation[] memory ops = new UserOperation[](2);
    ops[0] = _buatOp(_nyatakan(), 0);
    ops[1] = _buatOp(abi.encodeCall(ISW.executeBatch, (_paketSetor())), 1);
    bool[] memory ok = _kirim(ops);
    assertTrue(ok[0], "pernyataan tercatat");
    assertFalse(ok[1], "setoran batal karena pernyataan baru aktif 60 detik kemudian");
    assertEq(_usdc(address(wallet)), JUMLAH);
    assertEq(_posisi(), 0);
  }

  /// Temuan R-1 (dulu LOLOS, sekarang GAGAL): setoran dalam transaksi berikutnya di detik yang
  /// sama (dulu: "satu blok = 200 milidetik kemudian") ditolak; begitu juga 59 detik kemudian.
  /// Baru lolos tepat 60 detik setelah pernyataan.
  function test_EP_Siaga_SetoranLangsungSetelahPernyataan_Ditolak() public {
    _nyalakanSirene();
    assertTrue(_satu(_nyatakan()));
    // transaksi terpisah, langsung sesudahnya (detik yang sama)
    assertFalse(_satu(abi.encodeCall(ISW.executeBatch, (_paketSetor()))), "langsung sesudahnya: ditolak");
    assertEq(_usdc(address(wallet)), JUMLAH);

    _maju(59);
    assertFalse(_satu(abi.encodeCall(ISW.executeBatch, (_paketSetor()))), "59 detik kemudian: ditolak");
    assertEq(_usdc(address(wallet)), JUMLAH);

    _maju(1);
    assertTrue(_satu(abi.encodeCall(ISW.executeBatch, (_paketSetor()))), "60 detik kemudian: lolos");
    assertEq(_usdc(address(wallet)), 0);
  }
}
