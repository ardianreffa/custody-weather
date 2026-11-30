// =====================================================================================
// SATU-SATUNYA TEMPAT DATA BAGIAN "PROOF" / "BUKTI" (sesi 8E, 28 Nov 2026).
// Semua hash dan alamat di bawah diambil dari catatan proyek (catatan-deploy-mainnet.txt, persiapan-deploy.md
// bagian 11, web/TODO-akhir.md bagian 1b/1c, penjaga/contoh-pengaturan.txt), lalu DIPERIKSA dengan membaca
// Base mainnet (hanya membaca, base-rpc.publicnode.com, sampai blok 63.428.064):
//  - transaksi pasang: status sukses, dikirim dari wallet pemasang, alamat kontrak yang tercipta = alamat di bawah;
//  - setor/tarik: status sukses, ke EntryPoint 0x5FF1…2789 (v0.6), UserOperationEvent dengan hash UserOp di bawah,
//    sender = Base Account di bawah, success = true; `callData` UserOp berakhir dengan AKHIRAN_BUILDER_CODE dan
//    `Attribution.fromData` (ox/erc8021) membaca { codes: ['bc_mbd243sv'], id: 0 };
//  - IndeksCuaca dan PintuCuaca: `owner()` tidak ada (panggilan gagal), sesuai kode (tanpa admin);
//  - Basescan "Source Code Verified" + "Exact Match", Sourcify "exact_match" (creation dan runtime) untuk keduanya;
//  - wallet bot: tanpa kode (akun biasa), nonce 1. Transaksi satu-satunya (blok 63.298.871, 07:15:49 UTC,
//    tx 0x9f5b8bb2…3980b7) adalah kiriman ETH biasa saat menyiapkan wallet, BUKAN update(). nomorUpdate() = 0.
// Data ini hanya untuk Base mainnet. Di fork lokal bagian Proof tidak menampilkan tautan apa pun.
// =====================================================================================
import type { Address, Hex } from 'viem'

export type TxBukti = {
  hash: Hex
  blok: number
  /** Waktu blok, UTC, dari blok di rantai. */
  waktuUtc: string
}

export const BUKTI_MAINNET = {
  /** Kapan dan sampai blok berapa semua isi berkas ini diperiksa di mainnet. */
  // Sesi 9E: isi baru (uji MetaMask, update pertama) diperiksa 30 Nov 2026 sampai blok 64.270.172.
  diperiksa: { tanggal: '2026-11-30', blok: 64_270_172 },

  /** Wallet yang menandatangani kedua transaksi pasang (Rabby milik pemilik). */
  pemasang: '0x2F8aE8B3ed3A93D63b070815BFC7b37233F56cf4' as Address,

  kontrak: [
    {
      nama: 'IndeksCuaca',
      alamat: '0x36DbBf8e5D376A537d69Da99b076ABffb51A9151' as Address,
      pasang: {
        hash: '0xba3c6bd2b0b768bd0ad37feba7f3f072084cc4ff5ad490167a55663803848be8',
        blok: 63_311_800,
        waktuUtc: '2026-11-28 07:58:55 UTC',
      } satisfies TxBukti,
    },
    {
      nama: 'PintuCuaca',
      alamat: '0x2cfa3a1202677aCf555F03a51A52fB2978D08c57' as Address,
      pasang: {
        hash: '0x7374998313a701108e85ae400bdd30e1ed9ca499c266b398f36949628e4c76e3',
        blok: 63_312_064,
        waktuUtc: '2026-11-28 07:59:48 UTC',
      } satisfies TxBukti,
    },
  ],

  /** Halaman kode terverifikasi di Sourcify (repo publik Sourcify, Base = chain 8453). */
  sourcify: (alamat: Address) => `https://repo.sourcify.dev/8453/${alamat}`,

  /** Uji setor 1 USDC lalu tarik semuanya OLEH PEMILIK PROYEK lewat situs mode mainnet (sesi 7F). */
  ujiPemilik: {
    wallet: '0x79aC7eF6cae94f9816D4A6D2031f5a00fec49Eb5' as Address,
    setor: {
      hash: '0xd5f8e71843949b9c130dd67d1a699d233251b1ba6854296570882088cc4124ee',
      blok: 63_330_443,
      waktuUtc: '2026-11-28 09:01:04 UTC',
      userOp: '0x556716176d83503fd06346c9fefe6ba2d390b8634daaa8604ff0f193f6a5362a' as Hex,
    },
    tarik: {
      hash: '0x1c65fef9bc2d25b1df90309540e798cd5a540e4ea70a657694a14e24efc3cc76',
      blok: 63_331_939,
      waktuUtc: '2026-11-28 09:06:03 UTC',
      userOp: '0xd956beecef2aa1c6cb4791765776e9e02650de5fe79355a159389c973676a998' as Hex,
    },
  },

  builderCode: 'bc_mbd243sv',
  /** 29 byte terakhir callData UserOp: "bc_mbd243sv" (ASCII), panjang 0x0b, skema 0x00, penanda 8021 ×8. */
  akhiran: '62635f6d626432343373760b0080218021802180218021802180218021',
  /** Alat "Builder Code Validation" yang ditautkan dokumentasi resmi Base (bagian "Verify Attribution" di
   *  docs.base.org/apps/builder-codes/app-developers, dibaca 28 Nov 2026). Alat buatan pihak lain, bukan proyek ini. */
  alatPemeriksa: 'https://builder-code-checker.vercel.app/',
  dokumenBase: 'https://docs.base.org/apps/builder-codes/app-developers',

  /**
   * Sesi 9E: uji MetaMask OLEH PEMILIK PROYEK (wallet 0xbb33…, juga dipakai untuk uji Rabby). Diperiksa di mainnet
   * 30 Nov 2026 (hanya membaca): keduanya sukses; setor bertipe EIP-7702 (daftar otorisasi menunjuk kontrak
   * 0x63c0c19a…dae32b yang dipilih MetaMask), dikirim dari wallet ke dirinya sendiri; tarik transaksi biasa ke
   * Mag-7 Spoke. Data input KEDUA transaksi tidak memuat akhiran ERC-8021 (tidak ada 8021 berulang, tidak ada
   * "bc_mbd243sv"): MetaMask mengabaikan kemampuan dataSuffix yang opsional.
   */
  ujiMetaMask: {
    wallet: '0xbb33c7a9aFc3BBe085b86E590Fc2d0a738125963' as Address,
    delegasi: '0x63c0c19a282a1b52b07dd5a65b58948a07dae32b' as Address,
    setor: {
      hash: '0xe57ac05e242d648cd98172a2a62b100a157ad6ba7967e5f0a2d54d67195cced8',
      blok: 63_609_489,
      waktuUtc: '2026-11-29 00:31:13 UTC',
    } satisfies TxBukti,
    tarik: {
      hash: '0xd5a4bfb5f0a16d43124f2a9d9d99d351dbbc58fa9adbb18d95f45f30a07572aa',
      blok: 63_609_911,
      waktuUtc: '2026-11-29 00:32:37 UTC',
    } satisfies TxBukti,
  },

  /** Wallet bot penjaga yang memanggil update() (penjaga/contoh-pengaturan.txt, PENJAGA_ALAMAT). */
  bot: '0x508fd4583337a27b91C85568C8D714108aAFDDCD' as Address,

  /** Sesi 9E: update() pertama oleh bot (diperiksa 30 Nov 2026: sukses, dari wallet bot ke IndeksCuaca,
   *  biaya ±0,0000573 ETH termasuk biaya L1, tanpa builder code). Waktu = waktu blok. */
  updatePertama: {
    hash: '0x0415059eee516135815d91da0d084f5a97bb6244b28c46ee9c4b7e5a6a017cfb',
    blok: 64_059_150,
    waktuUtc: '2026-11-30 01:30:05 UTC',
  } satisfies TxBukti,
} as const

/** Hash panjang dipendekkan untuk layar: 10 karakter depan + … + 8 belakang. Hash lengkap tetap di tautan. */
export function pendekkan(h: string): string {
  return h.length > 22 ? `${h.slice(0, 10)}…${h.slice(-8)}` : h
}
