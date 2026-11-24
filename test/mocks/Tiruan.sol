// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// Kontrak TIRUAN untuk uji saja. Tidak pernah dipasang.

contract FeedTiruan {
  enum Mode {
    Normal,
    Menolak, // revert
    Pendek, // balasan hanya 32 byte (cacat)
    Kosong, // balasan 0 byte
    BakarGas, // berputar terus sampai gas habis
    Raksasa // balasan 100.000 byte (160 byte pertama sah)
  }

  uint8 public decimals = 8;
  int256 public jawaban;
  uint256 public waktu;
  Mode public mode;

  function atur(int256 j, uint256 w) external {
    jawaban = j;
    waktu = w;
  }

  function aturMode(Mode m) external {
    mode = m;
  }

  function aturDesimal(uint8 d) external {
    decimals = d;
  }

  function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
    Mode m = mode;
    if (m == Mode.Menolak) revert("feed rusak");
    if (m == Mode.Pendek) {
      assembly {
        mstore(0, 1)
        return(0, 32)
      }
    }
    if (m == Mode.Kosong) {
      assembly {
        return(0, 0)
      }
    }
    if (m == Mode.BakarGas) {
      uint256 x;
      while (true) {
        x++;
      }
    }
    if (m == Mode.Raksasa) {
      int256 j = jawaban;
      uint256 w = waktu;
      assembly {
        let p := mload(0x40)
        mstore(p, 1)
        mstore(add(p, 32), j)
        mstore(add(p, 64), w)
        mstore(add(p, 96), w)
        mstore(add(p, 128), 1)
        return(p, 100000)
      }
    }
    return (1, jawaban, waktu, waktu, 1);
  }
}

contract TokenTiruan {
  uint8 public decimals;
  uint256 public totalSupply;
  mapping(address => uint256) public balanceOf;
  mapping(uint8 => uint256) internal _jedaMentah;

  constructor(uint8 d) {
    decimals = d;
  }

  function aturPasokan(uint256 s) external {
    totalSupply = s;
  }

  function aturSaldo(address siapa, uint256 jumlah) external {
    balanceOf[siapa] = jumlah;
  }

  function aturJeda(uint8 fitur, bool p) external {
    _jedaMentah[fitur] = p ? 1 : 0;
  }

  /// Untuk menguji balasan aneh (mis. 2, yang bukan benar/salah).
  function aturJedaMentah(uint8 fitur, uint256 v) external {
    _jedaMentah[fitur] = v;
  }

  /// Sengaja mengembalikan uint256 (bentuk ABI-nya sama dengan bool) supaya bisa mengirim nilai aneh.
  function isPaused(uint8 fitur) external view returns (uint256) {
    return _jedaMentah[fitur];
  }
}

/// @dev Token B20 tiruan untuk UJI FORK. Token B20 asli adalah precompile khusus Base yang tidak
///      dikenali mesin `forge test`, jadi di uji fork kodenya diganti (vm.etch) dengan kontrak ini.
///      Desimal ditulis tetap (8) supaya tetap benar setelah kodenya ditempel ke alamat lain.
contract TokenB20Tiruan {
  mapping(uint8 => bool) public isPaused;
  mapping(address => uint256) public balanceOf;
  uint256 public totalSupply;

  function aturSaldo(address siapa, uint256 jumlah) external {
    balanceOf[siapa] = jumlah;
  }

  function decimals() external pure returns (uint8) {
    return 8;
  }

  function aturJeda(uint8 fitur, bool p) external {
    isPaused[fitur] = p;
  }
}

/// @dev Pool tiruan beresolusi DETIK.
///      - Harga: tick dasar + "lonjakan" pada rentang detik tertentu (dihitung mundur dari sekarang).
///      - Likuiditas: likuiditas dasar + rentang "dangkal" dengan likuiditas lain.
///      observe() mengembalikan kumulatif tick dan kumulatif detik-per-likuiditas yang konsisten,
///      seperti pool Aerodrome Slipstream / Uniswap v3.
///      Untuk kemudahan, `aturTickPotong(k, t)` mengubah satu potong 1 menit penuh
///      (k = 0 paling lama ... 29 paling baru).
contract PoolTiruan {
  enum Mode {
    Normal,
    Menolak,
    Cacat, // array panjangnya salah
    Kosong,
    BakarGas // berputar terus sampai gas habis
  }

  struct Lonjakan {
    uint32 dari; // mulai, dalam "detik yang lalu" (lebih besar = lebih lama)
    uint32 sampai; // selesai, dalam "detik yang lalu"
    int24 tick;
  }

  struct Dangkal {
    uint32 dari;
    uint32 sampai;
    uint128 likuiditas;
  }

  uint128 public constant LIKUIDITAS_AWAL = 40_000_000_000; // ±$51 ribu USDC virtual pada tick ±4898

  address public token0;
  address public token1;
  int24 public dasar;
  uint128 public likuiditas = LIKUIDITAS_AWAL;
  Lonjakan[] public lonjakan;
  Dangkal[] public dangkal;
  Mode public mode;

  constructor(address t0, address t1, int24 t) {
    token0 = t0;
    token1 = t1;
    dasar = t;
  }

  /// Harga rata selama 30 menit penuh (menghapus semua lonjakan).
  function aturTick(int24 t) external {
    dasar = t;
    delete lonjakan;
  }

  /// Ubah harga dasar tanpa menghapus lonjakan.
  function aturDasar(int24 t) external {
    dasar = t;
  }

  /// Satu potong 1 menit penuh (k = 0 paling lama ... 29 paling baru) diberi harga `t`.
  function aturTickPotong(uint256 k, int24 t) external {
    require(k < 30, "potong 0..29");
    lonjakan.push(Lonjakan(uint32(1800 - 60 * k), uint32(1800 - 60 * (k + 1)), t));
  }

  function tambahLonjakan(uint32 dari, uint32 sampai, int24 tick) external {
    lonjakan.push(Lonjakan(dari, sampai, tick));
  }

  function hapusLonjakan() external {
    delete lonjakan;
  }

  /// Likuiditas aktif rata selama 30 menit penuh (menghapus semua rentang dangkal).
  function aturLikuiditas(uint128 l) external {
    likuiditas = l;
    delete dangkal;
  }

  function tambahDangkal(uint32 dari, uint32 sampai, uint128 l) external {
    dangkal.push(Dangkal(dari, sampai, l));
  }

  function aturMode(Mode m) external {
    mode = m;
  }

  function _perLikuiditas(uint128 l) internal pure returns (int256) {
    return int256((uint256(1) << 128) / (l == 0 ? 1 : l)); // seperti pool asli: likuiditas 0 dihitung 1
  }

  function observe(uint32[] calldata lalu) external view returns (int56[] memory tc, uint160[] memory spl) {
    Mode m = mode;
    require(m != Mode.Menolak, "pool rusak");
    if (m == Mode.Kosong) {
      assembly {
        return(0, 0)
      }
    }
    if (m == Mode.BakarGas) {
      uint256 x;
      while (true) {
        x++;
      }
    }
    uint256 n = m == Mode.Cacat ? 3 : lalu.length;
    tc = new int56[](n);
    spl = new uint160[](n);
    int256 perL = _perLikuiditas(likuiditas);
    for (uint256 i; i < n; i++) {
      uint256 s = lalu[i];
      // kumulatif(sekarang - s) = dasar - jumlah(nilai x detik) selama s detik terakhir
      int256 integral = int256(dasar) * int256(s);
      for (uint256 k; k < lonjakan.length; k++) {
        Lonjakan memory L = lonjakan[k];
        uint256 atas = L.dari < s ? L.dari : s;
        if (atas > L.sampai) integral += (int256(L.tick) - int256(dasar)) * int256(atas - L.sampai);
      }
      tc[i] = int56(1_000_000_000_000 - integral);

      int256 integralL = perL * int256(s);
      for (uint256 k; k < dangkal.length; k++) {
        Dangkal memory D = dangkal[k];
        uint256 atas = D.dari < s ? D.dari : s;
        if (atas > D.sampai) integralL += (_perLikuiditas(D.likuiditas) - perL) * int256(atas - D.sampai);
      }
      spl[i] = uint160(uint256(int256(uint256(1) << 150) - integralL));
    }
  }
}

/// @dev Indeks tiruan: sakelar Siaga bisa diatur bebas. Hanya untuk uji unit pintu.
contract IndeksTiruan {
  bool public siagaAktif;

  function aturSiaga(bool s) external {
    siagaAktif = s;
  }
}

/// @dev Kontrak yang tidak punya fungsi siagaAktif (untuk uji konstruktor pintu).
contract BukanIndeks {
  function halo() external pure returns (uint256) {
    return 1;
  }
}
