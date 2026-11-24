// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IndeksCuaca} from "src/IndeksCuaca.sol";

/// @notice Daftar saham yang dikunci ke IndeksCuaca (dipilih 24 Nov 2026).
/// - token & feed: tabel "Chainlink data feeds on Base" di
///   docs.base.org/build-on-base/integrate-defi/list-tokenized-stocks (13 saham).
/// - pool: pool Aerodrome Slipstream X/USDC dengan nilai terbesar, ditemukan lewat
///   CLFactory.getPool (factory 0xf8f2eB4940CFE7d13603DDDD87f123820Fc061Ef, README repo
///   aerodrome-finance/slipstream). Semua terpilih: tickSpacing 10, riwayat 2.048–8.000 titik.
/// - ANTc, CRCLc, INTCc TIDAK dimasukkan: tidak ada pool USDC di Aerodrome saat dicek.
library DaftarSaham {
  address internal constant USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;

  function semua() internal pure returns (IndeksCuaca.Saham[] memory d) {
    d = new IndeksCuaca.Saham[](10);
    // AAPLc
    d[0] = IndeksCuaca.Saham(
      0xb200000000000000000000C2e324d24d7eEcd1fb,
      0x787f13dEa48Db0897CbCDD985de77809D837F988,
      0xA3b1E3f9747065e2073722Ff4c9027d3eA4994F0
    );
    // AMZNc
    d[1] = IndeksCuaca.Saham(
      0xb200000000000000000000d9192b6B456483C2E8,
      0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295,
      0xd03Bc8C7F2FAedCe2aac81bF0444AEA08Ea06E9b
    );
    // GOOGLc
    d[2] = IndeksCuaca.Saham(
      0xb2000000000000000000002D0BA3164cc74f58B7,
      0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2,
      0xB1987CAD1682841b4b641d50E520777eC5Ab5542
    );
    // METAc
    d[3] = IndeksCuaca.Saham(
      0xb2000000000000000000008bC8786B856E61707C,
      0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D,
      0xEAF57753BC382E0324a1D43F72E7027705a2273E
    );
    // MSFTc
    d[4] = IndeksCuaca.Saham(
      0xB200000000000000000000Ab99cFa739E253872B,
      0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c,
      0x7103eB3c9590d1281f7dc03b2A9EE27C39dF5D54
    );
    // MSTRc
    d[5] = IndeksCuaca.Saham(
      0xb2000000000000000000004884b426556b92883d,
      0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a,
      0x8b27f626ab668197000BC722A1012022CAeD10E2
    );
    // NVDAc
    d[6] = IndeksCuaca.Saham(
      0xb20000000000000000000078ee7ce2fE4908108C,
      0x04689a41629776563E6822F76f2e57D148d28513,
      0x853F5f1B92b16714Fe6CDA67CAad0856B83C7ab9
    );
    // SNDKc
    d[7] = IndeksCuaca.Saham(
      0xb200000000000000000000397293Cb8cda9a10c5,
      0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA,
      0x5A8236f575471e7BfCA2C8462a200c28f737246E
    );
    // SPCXc
    d[8] = IndeksCuaca.Saham(
      0xb2000000000000000000007b9fcbd005511aCBd5,
      0x6A634B235903C4ad6376892180d6fF8612e3Fa68,
      0x0bf58fe0FAc935Ac69595c19B12Ba0d75E3F8c0E
    );
    // TSLAc
    d[9] = IndeksCuaca.Saham(
      0xb2000000000000000000001e800a7f5189430cD0,
      0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4,
      0x469337fDcc5E8f38e2E4B670B04F57865D13a7BB
    );
  }

  function simbol(uint256 i) internal pure returns (string memory) {
    string[10] memory s = ["AAPLc", "AMZNc", "GOOGLc", "METAc", "MSFTc", "MSTRc", "NVDAc", "SNDKc", "SPCXc", "TSLAc"];
    return s[i];
  }
}
