// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// ALAT RISET SEMENTARA — tidak pernah dipasang.
// Dijalankan lewat `cast call --create` (simulasi eth_call) untuk mencari
// pool Aerodrome X/USDC dan mengukur isinya. Konstruktor mengembalikan data
// lewat assembly, jadi seluruh pencarian = satu eth_call.

interface IERC20Min { function balanceOf(address) external view returns (uint256); }
interface IV2Factory { function getPool(address, address, bool) external view returns (address); }
interface IV2Pool { function observationLength() external view returns (uint256);
  function quote(address, uint256, uint256) external view returns (uint256); }
interface ICLFactory { function tickSpacings() external view returns (int24[] memory);
  function getPool(address, address, int24) external view returns (address); }
interface ICLPool {
  function slot0() external view returns (uint160, int24, uint16, uint16, uint16, bool);
  function liquidity() external view returns (uint128);
  function observe(uint32[] calldata) external view returns (int56[] memory, uint160[] memory);
}

contract PoolLens {
  struct Found {
    address token;
    address pool;
    uint8 kind; // 0 = v2 volatile, 1 = v2 stable, 2 = CL
    int24 tickSpacing;
    uint256 usdcBal;
    uint256 tokenBal;
    uint16 cardinality;
    bool twapOk;
    int24 avgTick30;
    uint256 v2Quote; // USDC mentah untuk 1 token (1e8), v2 saja
  }

  constructor(address usdc, address v2f, address[] memory clfs, address[] memory tokens) {
    Found[] memory out = new Found[](tokens.length * 30);
    uint256 n;
    for (uint256 i; i < tokens.length; i++) {
      address t = tokens[i];
      for (uint256 s; s < 2; s++) {
        address p = IV2Factory(v2f).getPool(t, usdc, s == 1);
        if (p == address(0)) continue;
        Found memory f;
        f.token = t; f.pool = p; f.kind = uint8(s);
        f.usdcBal = IERC20Min(usdc).balanceOf(p); f.tokenBal = IERC20Min(t).balanceOf(p);
        try IV2Pool(p).observationLength() returns (uint256 l) { f.cardinality = uint16(l > 65535 ? 65535 : l); } catch {}
        try IV2Pool(p).quote(t, 1e8, 1) returns (uint256 q) { f.v2Quote = q; f.twapOk = true; } catch {}
        out[n++] = f;
      }
      for (uint256 c; c < clfs.length; c++) {
        int24[] memory ts = ICLFactory(clfs[c]).tickSpacings();
        for (uint256 k; k < ts.length; k++) {
          address p = ICLFactory(clfs[c]).getPool(t, usdc, ts[k]);
          if (p == address(0)) continue;
          Found memory f;
          f.token = t; f.pool = p; f.kind = 2; f.tickSpacing = ts[k];
          f.usdcBal = IERC20Min(usdc).balanceOf(p); f.tokenBal = IERC20Min(t).balanceOf(p);
          (, , , f.cardinality, , ) = ICLPool(p).slot0();
          uint32[] memory ago = new uint32[](2);
          ago[0] = 1800;
          try ICLPool(p).observe(ago) returns (int56[] memory tc, uint160[] memory) {
            f.twapOk = true;
            f.avgTick30 = int24((tc[1] - tc[0]) / 1800);
          } catch {}
          out[n++] = f;
        }
      }
    }
    assembly { mstore(out, n) }
    bytes memory data = abi.encode(out);
    assembly { return(add(data, 32), mload(data)) }
  }
}
