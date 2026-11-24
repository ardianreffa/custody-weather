// DIBUAT OTOMATIS oleh scripts/buat-abi.mjs dari src/PintuCuaca.sol (tanda git v1-dikunci). Jangan diubah tangan.
export const pintuAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "indeks",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "INDEKS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract IIndeksCuacaMin"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "JEDA_AKTIF",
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
    "name": "MASA_BERLAKU",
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
    "name": "berlakuSampai",
    "inputs": [
      {
        "name": "pengguna",
        "type": "address",
        "internalType": "address"
      }
    ],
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
    "name": "bolehSetor",
    "inputs": [
      {
        "name": "pengguna",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "boleh",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "siaga",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "pernyataanBerlaku",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "cek",
    "inputs": [],
    "outputs": [],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nyatakanPahamRisiko",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "pernyataan",
    "inputs": [
      {
        "name": "pengguna",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "waktu",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "aktifMulai",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "PahamRisikoDinyatakan",
    "inputs": [
      {
        "name": "pengguna",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "waktu",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "aktifMulai",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "berlakuSampai",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "IndeksTidakSah",
    "inputs": []
  },
  {
    "type": "error",
    "name": "SiagaBelumPahamRisiko",
    "inputs": [
      {
        "name": "pengguna",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "aktifMulai",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "berlakuSampai",
        "type": "uint64",
        "internalType": "uint64"
      }
    ]
  },
  {
    "type": "error",
    "name": "SiagaTidakMenyala",
    "inputs": []
  }
] as const
