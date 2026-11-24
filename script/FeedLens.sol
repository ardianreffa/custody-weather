// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// ALAT RISET SEMENTARA — tidak pernah dipasang. Dijalankan lewat eth_call (simulasi) untuk
// membaca riwayat ronde sebuah feed Chainlink dalam satu panggilan.
interface IFeedRiwayat {
  function getRoundData(uint80) external view returns (uint80, int256, uint256, uint256, uint80);
}

contract FeedLens {
  constructor(address feed, uint80 mulai, uint256 jumlah) {
    uint256[] memory waktu = new uint256[](jumlah);
    int256[] memory harga = new int256[](jumlah);
    for (uint256 k; k < jumlah; k++) {
      try IFeedRiwayat(feed).getRoundData(mulai + uint80(k)) returns (uint80, int256 a, uint256, uint256 u, uint80) {
        waktu[k] = u;
        harga[k] = a;
      } catch {}
    }
    bytes memory data = abi.encode(waktu, harga);
    assembly { return(add(data, 32), mload(data)) }
  }
}
