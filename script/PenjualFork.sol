// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// ALAT SIMULASI — HANYA UNTUK FORK LOKAL (video demo, sesi 9G). TIDAK PERNAH dipasang di mainnet.
// Dipasang oleh web/scripts/simulasi-sirene.mjs ke anvil di komputer ini saja.
//
// Gunanya: menjual token saham ke pool Aerodrome Slipstream ASLI (salinan di fork) lewat fungsi
// `swap` pool itu sendiri, sampai harga pool turun ke batas yang diminta. Pool Slipstream meminta
// pembayaran lewat panggilan balik (`uniswapV3SwapCallback`), jadi penjual butuh kontrak kecil
// seperti ini (di mainnet, peran ini dijalankan router Aerodrome).
//
// Kontrak ini tidak menyimpan dana: token ditarik langsung dari penjual ke pool (penjual harus
// memberi izin `approve` dulu), dan USDC hasil penjualan dikirim pool langsung ke penjual.

interface ITokenJual {
  function transferFrom(address dari, address ke, uint256 jumlah) external returns (bool);
}

interface IPoolJual {
  function token0() external view returns (address);
  function token1() external view returns (address);
  function swap(address penerima, bool zeroForOne, int256 jumlah, uint160 batasSqrtHargaX96, bytes calldata data)
    external
    returns (int256 jumlah0, int256 jumlah1);
}

contract PenjualFork {
  address private _poolAktif;
  address private _penjualAktif;

  event Terjual(address indexed pool, address indexed penjual, uint256 tokenMasuk, uint256 usdcKeluar);

  /// @notice Jual token saham (token1 pool) paling banyak `maksToken`, berhenti saat harga pool
  ///         mencapai `batasSqrtHargaX96`. USDC (token0) dikirim ke pemanggil.
  /// @dev Hanya untuk pool dengan USDC = token0 dan saham = token1 (kesepuluh pool di daftar).
  function jual(address pool, uint256 maksToken, uint160 batasSqrtHargaX96)
    external
    returns (uint256 tokenMasuk, uint256 usdcKeluar)
  {
    require(_poolAktif == address(0), "sedang berjalan");
    require(maksToken > 0 && maksToken <= uint256(type(int256).max), "jumlah tidak sah");
    _poolAktif = pool;
    _penjualAktif = msg.sender;
    // zeroForOne = false: token1 (saham) masuk, token0 (USDC) keluar; harga saham dalam USDC turun.
    (int256 j0, int256 j1) = IPoolJual(pool).swap(msg.sender, false, int256(maksToken), batasSqrtHargaX96, "");
    _poolAktif = address(0);
    _penjualAktif = address(0);
    tokenMasuk = j1 > 0 ? uint256(j1) : 0;
    usdcKeluar = j0 < 0 ? uint256(-j0) : 0;
    emit Terjual(pool, msg.sender, tokenMasuk, usdcKeluar);
  }

  /// @dev Dipanggil pool di tengah `swap`: bayar token saham yang dijual, langsung dari penjual.
  function uniswapV3SwapCallback(int256, int256 jumlah1, bytes calldata) external {
    require(msg.sender == _poolAktif && _poolAktif != address(0), "bukan pool yang sedang dipakai");
    if (jumlah1 > 0) {
      require(ITokenJual(IPoolJual(msg.sender).token1()).transferFrom(_penjualAktif, msg.sender, uint256(jumlah1)), "bayar gagal");
    }
  }
}
