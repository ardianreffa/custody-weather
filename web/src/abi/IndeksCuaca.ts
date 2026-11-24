// DIBUAT OTOMATIS oleh scripts/buat-abi.mjs dari src/IndeksCuaca.sol (tanda git v1-dikunci). Jangan diubah tangan.
export const indeksAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "usdc",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "daftar",
        "type": "tuple[]",
        "internalType": "struct IndeksCuaca.Saham[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "feed",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "pool",
            "type": "address",
            "internalType": "address"
          }
        ]
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "BATAS_UMUR_FEED",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "BATAS_UMUR_INDEKS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "DISKON_BPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "JEDA_UPDATE",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "JENDELA_FEED_BARU",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "JENDELA_TWAP",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAKS_SAHAM",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MIN_BERMASALAH_SIAGA",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MIN_FEED_BARU",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MIN_KEDALAMAN_POOL_USD",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MIN_SAHAM_SEGAR",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "POTONG_JENDELA",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "SKOR_SIAGA",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "SKOR_WASPADA",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "UPDATE_PULIH",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "UPDATE_SIAGA",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "USDC",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "bukaLagi",
    "inputs": [
      {
        "name": "t",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "bursaTutup",
    "inputs": [
      {
        "name": "t",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "dataPool",
    "inputs": [
      {
        "name": "i",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "hargaOk",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "harga",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "kedalaman",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "kuat",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "hargaTwap",
    "inputs": [
      {
        "name": "i",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "ok",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "harga",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "jumlahBermasalah",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "jumlahPoolLemah",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "jumlahSaham",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "jumlahSegar",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nomorUpdate",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pasarBuka",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "rincian",
    "inputs": [
      {
        "name": "i",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct IndeksCuaca.Rincian",
        "components": [
          {
            "name": "hargaChainlink",
            "type": "int256",
            "internalType": "int256"
          },
          {
            "name": "waktuChainlink",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "hargaTwap",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "kedalamanPool",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "totalPasokan",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "segar",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "murah",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "dijeda",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "bermasalah",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "poolLemah",
            "type": "bool",
            "internalType": "bool"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "ringkasan",
    "inputs": [],
    "outputs": [
      {
        "name": "skor_",
        "type": "uint8",
        "internalType": "uint8"
      },
      {
        "name": "status_",
        "type": "uint8",
        "internalType": "enum IndeksCuaca.Status"
      },
      {
        "name": "waktuUpdateTerakhir_",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "jumlahBermasalah_",
        "type": "uint8",
        "internalType": "uint8"
      },
      {
        "name": "jumlahSegar_",
        "type": "uint8",
        "internalType": "uint8"
      },
      {
        "name": "updateSkorTinggiBeruntun_",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "updateSkorRendahBeruntun_",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "siagaAktif_",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "jumlahPoolLemah_",
        "type": "uint8",
        "internalType": "uint8"
      },
      {
        "name": "pasarBuka_",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "saham",
    "inputs": [
      {
        "name": "i",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct IndeksCuaca.Saham",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "feed",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "pool",
            "type": "address",
            "internalType": "address"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "semuaRincian",
    "inputs": [],
    "outputs": [
      {
        "name": "daftar",
        "type": "tuple[]",
        "internalType": "struct IndeksCuaca.Saham[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "feed",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "pool",
            "type": "address",
            "internalType": "address"
          }
        ]
      },
      {
        "name": "hasil",
        "type": "tuple[]",
        "internalType": "struct IndeksCuaca.Rincian[]",
        "components": [
          {
            "name": "hargaChainlink",
            "type": "int256",
            "internalType": "int256"
          },
          {
            "name": "waktuChainlink",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "hargaTwap",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "kedalamanPool",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "totalPasokan",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "segar",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "murah",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "dijeda",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "bermasalah",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "poolLemah",
            "type": "bool",
            "internalType": "bool"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "siagaAktif",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "skor",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "status",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "enum IndeksCuaca.Status"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "update",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "updateSkorRendahBeruntun",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "updateSkorTinggiBeruntun",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "waktuNilaiTerakhir",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "waktuUpdateTerakhir",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "IndeksDiperbarui",
    "inputs": [
      {
        "name": "nomorUpdate",
        "type": "uint32",
        "indexed": true,
        "internalType": "uint32"
      },
      {
        "name": "waktu",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "skor",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "status",
        "type": "uint8",
        "indexed": false,
        "internalType": "enum IndeksCuaca.Status"
      },
      {
        "name": "jumlahBermasalah",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "jumlahSegar",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "updateSkorTinggiBeruntun",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "updateSkorRendahBeruntun",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "jumlahPoolLemah",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "pasarBuka",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SahamDiperiksa",
    "inputs": [
      {
        "name": "nomorUpdate",
        "type": "uint32",
        "indexed": true,
        "internalType": "uint32"
      },
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "hargaChainlink",
        "type": "int256",
        "indexed": false,
        "internalType": "int256"
      },
      {
        "name": "waktuChainlink",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "hargaTwap",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "kedalamanPool",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "totalPasokan",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "segar",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      },
      {
        "name": "murah",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      },
      {
        "name": "dijeda",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      },
      {
        "name": "poolLemah",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SiagaBerubah",
    "inputs": [
      {
        "name": "nomorUpdate",
        "type": "uint32",
        "indexed": true,
        "internalType": "uint32"
      },
      {
        "name": "aktif",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "BursaTutup",
    "inputs": [
      {
        "name": "bukaLagi",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "DaftarTidakSah",
    "inputs": []
  },
  {
    "type": "error",
    "name": "GasKurang",
    "inputs": []
  },
  {
    "type": "error",
    "name": "SahamTidakSah",
    "inputs": [
      {
        "name": "indeks",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "TerlaluCepat",
    "inputs": [
      {
        "name": "bolehMulai",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  }
] as const
