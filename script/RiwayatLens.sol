// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// ALAT RISET SEMENTARA — tidak pernah dipasang. Dijalankan sebagai simulasi `eth_call` pada blok
// lampau untuk membaca, dalam satu panggilan, keadaan pool (likuiditas rata-rata waktu) dan
// status jeda token pada saat itu.
interface IPoolR {
  function slot0() external view returns (uint160, int24, uint16, uint16, uint16, bool);
  function liquidity() external view returns (uint128);
  function observe(uint32[] calldata) external view returns (int56[] memory, uint160[] memory);
}

interface ITokenR {
  function isPaused(uint8) external view returns (bool);
  function totalSupply() external view returns (uint256);
}

contract RiwayatLens {
  constructor(address[] memory token, address[] memory pool) {
    uint256 n = token.length;
    // per saham: [sqrtP, likuiditas, selisih secondsPerLiquidity 30 menit, selisih tickCumulative 30 menit (int), bit jeda, totalSupply]
    uint256[] memory out = new uint256[](n * 6 + 1);
    out[0] = block.timestamp;
    uint32[] memory lalu = new uint32[](2);
    lalu[0] = 1800;
    for (uint256 i; i < n; i++) {
      uint256 o = 1 + i * 6;
      try IPoolR(pool[i]).slot0() returns (uint160 sp, int24, uint16, uint16, uint16, bool) { out[o] = sp; } catch {}
      try IPoolR(pool[i]).liquidity() returns (uint128 l) { out[o + 1] = l; } catch {}
      try IPoolR(pool[i]).observe(lalu) returns (int56[] memory tc, uint160[] memory spl) {
        unchecked {
          out[o + 2] = uint256(uint160(spl[1] - spl[0]));
          out[o + 3] = uint256(int256(tc[1] - tc[0]));
        }
      } catch {}
      uint256 bit;
      for (uint8 f; f < 4; f++) {
        try ITokenR(token[i]).isPaused(f) returns (bool p) { if (p) bit |= (1 << f); } catch { bit |= (1 << (4 + f)); }
      }
      out[o + 4] = bit;
      try ITokenR(token[i]).totalSupply() returns (uint256 s) { out[o + 5] = s; } catch {}
    }
    bytes memory data = abi.encode(out);
    assembly { return(add(data, 32), mload(data)) }
  }
}
