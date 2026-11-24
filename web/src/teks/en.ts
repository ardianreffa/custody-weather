// English (main language, for judges). Every key here MUST also exist in id.ts (checked by TypeScript
// and by test/teks.test.ts). Honesty rules: no "safe", "guaranteed", "official", "approved", "protected";
// no wording that implies endorsement by Coinbase, Base, Aave, Chainlink, Aerodrome, token issuers or
// any company whose stock is referenced.
export const en = {
  bahasa: 'Language',
  judul: 'Custody Weather',
  subjudul:
    'A warning light for tokenized-stock custody risk on Base. It reads two signals onchain: discounts against the reference price, and token pauses.',
  versi: 'Contracts: v1-locked',
  simulasi: {
    label: 'SIMULATION / LOCAL FORK',
    teks: 'Data comes from a local copy of Base running on this computer. No real transactions are possible here.',
  },
  belumDipasang: 'The index contract is not deployed on this network yet. Nothing to show.',
  gagalMembaca: 'Could not read the index. Is the local fork running?',
  memuat: 'Loading…',

  tema: {
    keGelap: 'Switch to dark mode',
    keTerang: 'Switch to light mode',
  },

  wallet: {
    hubungkan: 'Connect wallet',
    judul: 'Choose a wallet',
    tutup: 'Close',
    putuskan: 'Disconnect',
    simulasi: 'Simulated smart wallet',
    simulasiCatatan: 'Local fork only. Runs all deposit steps as one package. No real funds.',
    simulasiNonAtomik: 'Simulated wallet WITHOUT atomic batches',
    simulasiNonAtomikCatatan: 'Local fork only. Used to check that such wallets are refused for deposits.',
    catatanFork:
      'This page is connected to a local fork. Real wallets are not offered here, because they would send real transactions to Base.',
    baseAccountCatatan: 'Recommended. Base Account can run all deposit steps as one package.',
    lain: 'Other wallet',
    lainCatatan:
      'Must support atomic batches (EIP-5792, “supported” or “ready”). If it does not, deposits are disabled for it.',
    memeriksaAtomik: 'Checking whether this wallet supports atomic batches…',
    atomikYa: 'Atomic batches: supported',
    atomikTidak: 'This wallet cannot run the deposit steps as one package. Deposits are disabled for this wallet.',
  },

  status: {
    TidakDiketahui: 'Unknown',
    Cerah: 'Clear',
    Waspada: 'Caution',
    Siaga: 'Alert',
    penjelasan: {
      TidakDiketahui: 'The index cannot judge right now. This is not the same as “everything is fine”.',
      Cerah: 'No warning signs are visible onchain. This does not mean the market is safe.',
      Waspada: 'A quarter or more of the counted stocks show a warning sign.',
      Siaga: 'Half or more of the counted stocks (at least 5) showed warning signs for about 2 hours.',
    },
  },
  poolLemah: (n: number) => (n === 1 ? '1 weak pool reading' : `${n} weak pool readings`),
  denganPoolLemah: (n: number) => `with ${n === 1 ? '1 weak pool reading' : `${n} weak pool readings`}`,
  peringatanPoolLemah:
    'Some markets could not be read reliably (pool too thin or invalid). They are counted as “not discounted”. A clear status does not mean those markets are healthy.',

  papan: {
    judul: 'Market weather',
    skor: 'Score',
    bermasalah: 'Stocks with a warning sign',
    dariDihitung: (b: number, d: number) => `${b} of ${d} counted`,
    pasar: 'Market',
    pasarBuka: 'Open',
    pasarTutupAkhirPekan: 'Closed (weekend)',
    pasarTutupFeed: 'Closed (reference prices not moving — possibly a holiday)',
    updateTerakhir: 'Last update',
    menitLalu: (m: number) => (m < 1 ? 'just now' : m === 1 ? '1 minute ago' : `${m} minutes ago`),
    jamLalu: (j: number) => `${j} h ago`,
    basi: 'stale (over 2 hours)',
    belumPernah: 'never',
    sakelar: 'Alert switch',
    sakelarMenyala: 'ON',
    sakelarPadam: 'off',
    sakelarCatatan: 'The switch can stay ON while the status is Unknown (for example over a weekend).',
    hitunganSiaga: 'Toward alert',
    hitunganPadam: 'Toward all-clear',
    dariEmpat: (n: number) => `${n} of 4 updates`,
  },

  tabel: {
    judul: 'Per-stock details',
    saham: 'Stock token',
    hargaResmi: 'Reference price (Chainlink)',
    hargaPasar: 'Pool price (Aerodrome, 30-min median)',
    selisih: 'Difference',
    umur: 'Reference price age',
    kedalaman: 'Pool depth (30-min average)',
    tanda: 'Flags',
    pasokan: 'Total supply',
    dihitung: 'counted',
    tidakDihitung: 'not counted',
    murah: 'discounted ≥3%',
    dijeda: 'PAUSED',
    lemah: 'weak pool',
    basi: 'stale',
    catatanSelisih:
      'Difference is recomputed in the browser from the two prices. The contract’s own “discounted” flag is what counts.',
  },

  lanjutan: {
    judul: 'Advanced: update the index yourself',
    teks: 'Anyone may refresh the index, at most once every 30 minutes and not on weekends. A bot normally does this. It costs gas and does not change any rule.',
    tombol: 'Update now',
    biaya: (gas: string, usd: string) => `Estimated cost: about ${gas} gas (≈ ${usd})`,
    biayaTidakDiketahui: 'Estimated cost: unknown',
    belum30Menit: (menit: number) => `Not yet allowed: wait about ${menit} more minute(s).`,
    akhirPekan: 'Not allowed on weekends (Saturday 00:00 – Monday 01:30 UTC).',
    perluWallet: 'Connect a wallet to send this transaction.',
    terkirim: 'Update sent.',
  },

  kaki: {
    bukanNasihat: 'Not financial advice. This is an experimental project that has not been audited by a third party.',
    independen:
      'Independent project. Not affiliated with, endorsed by, or sponsored by Coinbase, Base, Aave, Chainlink, Aerodrome, the token issuers, or any company whose stock is referenced.',
    kelemahan: 'Known weaknesses',
    audit: 'Audit summary',
  },

  tentang: {
    judul: 'About and known weaknesses',
    caraKerja:
      'The index is like a weather station with 10 instruments, one per tokenized stock. Each instrument compares the onchain pool price with the reference price feed, and checks whether the token is paused. The deposit gate is like a guard at a door: when the alert switch is ON, it only lets through wallets that first recorded “I understand the risk”. The gate never holds or moves funds.',
    kelemahanJudul: 'Known weaknesses (summary)',
    kelemahan: [
      'Pools are thin. A well-funded actor can create a false alert, or prevent a real one, at a cost.',
      'If pools are drained before the alert turns on, the worst markets count as “not discounted” and the alert may never turn on. Always look at the weak-pool count.',
      'The index does not judge on weekends or holidays. A crisis then is not visible until markets reopen.',
      'An alert that starts on Friday stays on through the weekend.',
      'The index needs someone to call update() regularly. Without that, the status becomes Unknown.',
      'The contracts cannot be changed. If data sources die, the switch can stay stuck. A replacement contract would be needed.',
      'The gate is voluntary. Anyone can deposit to Aave directly. Passing the gate is not a guarantee of safety.',
      'The index only sees price discounts and pauses. It does not see reserves, audits or news.',
    ],
    dokumenJudul: 'Full documents (English translations of the Indonesian originals)',
    dokumenKelemahan: 'Full list of known weaknesses',
    dokumenAudit: 'Audit summary and response to every finding',
    alamat: 'Contract addresses',
    alamatFork: '(local fork)',
  },
} as const

type Lebarkan<T> = T extends string
  ? string
  : T extends (...a: infer A) => string
    ? (...a: A) => string
    : T extends readonly string[]
      ? readonly string[]
      : { [K in keyof T]: Lebarkan<T[K]> }

/** Bentuk teks untuk semua bahasa: kunci sama persis dengan bahasa Inggris. */
export type Teks = Lebarkan<typeof en>
