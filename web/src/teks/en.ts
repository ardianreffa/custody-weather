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
    // Session 9G: large banner label, fork mode only. In a mainnet build (`vite --mode mainnet`) the sentence is
    // replaced by an empty string at build time, so it is not even present in the built files
    // (checked by scripts/cek-build-mainnet.mjs). The banner itself is never rendered on mainnet.
    label: import.meta.env.MODE === 'mainnet' ? '' : 'SIMULATION · local fork of Base, not mainnet',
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
    // Short form for the compact header (narrow screens). Screen readers still get the full `hubungkan`.
    hubungkanPendek: 'Connect',
    judul: 'Choose a wallet',
    tutup: 'Close',
    putuskan: 'Disconnect',
    // Compact header: the short address is a link to "Your position"; this is its label for screen readers.
    alamatTersambung: (alamat: string) => `Wallet connected: ${alamat}. Go to Your position.`,
    // Heading of the wallet block inside "Your position" (narrow screens).
    tersambung: 'Connected wallet',
    simulasi: 'Simulated smart wallet',
    simulasiCatatan: 'Local fork only. Runs all deposit steps as one package. No real funds.',
    simulasiNonAtomik: 'Simulated wallet WITHOUT atomic batches',
    simulasiNonAtomikCatatan: 'Local fork only. Used to check that such wallets are refused for deposits.',
    catatanFork:
      'This page is connected to a local fork. Real wallets are not offered here, because they would send real transactions to Base.',
    // Sesi 8B: nama wallet mengikuti jendela resmi keys.coinbase.com ("Base Account is now Coinbase Wallet").
    // Tombol resmi "Sign in with Base" dari SDK TIDAK diubah.
    baseAccountCatatan: 'Recommended. Coinbase Wallet (Base Account) can run all deposit steps as one package.',
    lain: 'Other wallet',
    lainCatatan:
      'Must support atomic batches (EIP-5792, “supported” or “ready”). If it does not, deposits are disabled for it.',
    memeriksaAtomik: 'Checking whether this wallet supports atomic batches…',
    atomikYa: 'Atomic batches: supported',
    atomikTidak: 'This wallet cannot run the deposit steps as one package. Deposits are disabled for this wallet.',
    // Sesi 9E: shown while the wallet is on another network. The wallet is asked to switch only when an action button is pressed.
    jaringanSalah: (jaringan: string) => `Wrong network: ${jaringan}. This site only works on Base.`,
    // Sesi 9E: shown only when the wallet reports atomic status "ready" (EIP-5792).
    perluUpgrade:
      'Your wallet reports that it must upgrade your account (EIP-7702) before it can run the steps as one package. Your wallet will ask you to approve that upgrade first. The upgrade is offered and run by your wallet, not by this site, and it changes how your account works onchain. Read your wallet’s explanation before you decide.',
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
      Siaga: 'Half or more of the counted stocks (at least 5) showed warning signs for about 2 to 4 hours, depending on how often update() is called (every 30 to 60 minutes).',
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
    // Sesi 8B: sebelum update pertama, satu pesan kosong menggantikan 10 baris arsiran.
    kosongJudul: 'No measurements yet',
    kosong:
      'The index has not been updated since the contract was deployed, so no stock has been measured. Updates are sent by a keeper bot (anyone may also send one, see “Advanced” below). The numbers appear here after the first update. The contract refuses updates while it treats the US stock market as closed (weekends).',
    kosongTutup: 'According to the contract, the market is closed right now, so no update is possible yet.',
    // Penanda status di kolom saham: bentuk dan warna sama dengan peta stasiun.
    penanda: {
      bertanda: 'flagged by the contract',
      biasa: 'counted, no flag',
      tanpa: 'not counted or weak pool reading',
    },
  },

  pembuka: {
    lihatSaham: 'See the 10 stocks',
    caraKerja: 'How it works',
  },

  saring: {
    label: 'Filter the stocks',
    semua: 'All',
    bertanda: 'Flagged',
    lemah: 'Weak pool',
    tidakDihitung: 'Not counted',
    kosong: 'No stock matches this filter right now.',
  },

  peta: {
    aria: 'Station map of the United States: one station per stock token, at the city of each company’s headquarters. The full data is in the table below.',
    daftar: 'Stations',
    pin: 'Pins mark company headquarters, for orientation only. Location is not part of the index.',
    angin: 'Wind lines redraw the same flags as a picture; they are not market data.',
    legendaBertanda: 'Triangle: flagged by the contract',
    legendaBiasa: 'Circle: counted, no flag',
    legendaTanpa: 'Dashed circle: not counted or weak pool reading',
    keadaanBertanda: 'Flagged by the contract',
    keadaanBiasa: 'Counted, no warning sign',
    keadaanTanpa: 'Not counted or weak pool reading',
    stasiunAria: (simbol: string, kota: string) => `Station ${simbol}, ${kota}`,
    ringkasan: 'Summary',
    sebelumnya: 'Previous station',
    berikutnya: 'Next station',
    nomor: (k: number, n: number) => `Station ${k} of ${n}`,
    kota: 'Headquarters (orientation only)',
    kotaBelum: 'not confirmed',
    tanpaTanda: 'no flag',
  },

  lanjutan: {
    judul: 'Advanced: update the index yourself',
    teks: 'Anyone may refresh the index, at most once every 30 minutes and not on weekends. A bot normally does this. It costs gas and does not change any rule.',
    tombol: 'Update now',
    biaya: (gas: string, gwei: string, usd: string) => `Estimated cost now: about ${gas} gas × ${gwei} gwei ≈ ${usd}`,
    biayaFork: (gas: string, gwei: string, usd: string) =>
      `Local fork estimate: about ${gas} gas × ${gwei} gwei ≈ ${usd}. The fork’s gas price does NOT represent Base: it is a default of the local simulator, far above what Base usually charges.`,
    // Sesi 9E: honest range instead of a fixed "every 30 minutes" schedule.
    biayaTerukur: (perUpdate: string) =>
      `On Base mainnet, the bot’s updates have cost about 0.000052–0.000057 ETH each. The project’s bot calls update() regularly, every 30 to 60 minutes depending on the gas budget, so roughly 23–46 updates per trading day. The contract allows at most one update per 30 minutes. These are observed figures, not a promise: gas prices change. Before deployment, the fork measurement was about ${perUpdate} per update.`,
    biayaSumber:
      'Source of the fork figure: rancangan-indeks.md, section 5 “Cost” (measured on a fork with the real tokens; gas price 0.006 gwei, ETH $1,681.67, 24 November 2026). The same figure is in the',
    biayaSumberTautan: 'audit summary',
    biayaTidakDiketahui: 'Estimated cost: unknown',
    belum30Menit: (menit: number) =>
      menit === 1 ? 'Not yet allowed: wait about 1 more minute.' : `Not yet allowed: wait about ${menit} more minutes.`,
    akhirPekan: 'Not allowed on weekends (Saturday 00:00 – Monday 01:30 UTC).',
    perluWallet: 'Connect a wallet to send this transaction.',
    terkirim: 'Update sent.',
  },

  dompet: {
    judul: 'Your position',
    sambungkan: 'Connect a wallet to see your USDC position in the Aave Mag-7 Spoke next to the market weather.',
    memuat: 'Reading your position…',
    gagal: 'Could not read your position.',
    penghubungA: 'The index currently shows',
    penghubungB: 'You hold',
    penghubungC: 'in this market.',
    posisi: 'USDC supplied in Aave Mag-7 Spoke',
    saldo: 'USDC in your wallet',
    ruang: 'Deposit room left in the Spoke',
    tanpaBatas: 'no limit',
    pernyataan: 'Risk statement',
    pernyataanBelum: 'none',
    pernyataanMenunggu: (detik: number) => `recorded; active in ${detik} s (blockchain time)`,
    pernyataanBerlaku: (sampai: string) => `valid until ${sampai}`,
    pernyataanKedaluwarsa: (sampai: string) => `expired (${sampai})`,
    boleh: 'Deposit allowed by the gate now?',
    bolehYaPadam: 'yes (alert switch is off)',
    bolehYaPernyataan: 'yes (your risk statement is valid)',
    bolehTidak: 'no (alert switch is ON; a valid risk statement is needed)',
    catatanAlamat: 'Read from the blockchain for wallet',
  },

  // Sesi 8B: "meja kasir" — satu panel untuk setor dan tarik, satu-satunya tempat uang pengguna bergerak.
  meja: {
    judul: 'Deposit and withdraw',
    diWallet: 'USDC in your wallet',
    diAave: 'USDC in Aave (Mag-7 Spoke)',
    cuacaKini: 'Weather now:',
    gerbangTerbuka: 'gate open',
    gerbangTertutup: 'gate closed',
    gerbangPadam: 'the alert switch is off',
    gerbangPernyataan: 'your risk statement is valid',
    gerbangPerluPernyataan: 'the alert switch is ON; a valid risk statement is needed',
    gerbangTanpaWallet: 'the alert switch is ON; each wallet needs a valid risk statement',
    belumTersambung:
      'Connect a wallet to see your USDC here and to deposit or withdraw. Connecting does not move any funds.',
    tombolSambung: 'Connect wallet',
    tabLabel: 'Deposit or withdraw',
    tabSetor: 'Deposit',
    tabTarik: 'Withdraw',
    rincian: 'See details',
    langkahJudul: 'What happens when you press the button',
    langkah: {
      simulasi: 'Simulate',
      wallet: 'Approve in your wallet',
      rantai: 'Recorded on the blockchain',
    },
    keadaanLangkah: {
      menunggu: 'not started',
      berjalan: 'in progress',
      selesai: 'done',
      gagal: 'stopped here',
    },
    hasilSetor: 'Deposit recorded',
    hasilTarik: 'Withdrawal recorded',
    hasilJumlah: 'Amount',
    hasilSemua: 'Everything (position + interest)',
    hasilPosisi: 'Your USDC in Aave now',
    lihatBasescan: 'View on Basescan',
    semuaTransaksi: 'View all transactions of this wallet on Basescan',
    catatanBasescan: 'Basescan is a separate website (a public blockchain explorer), not part of this site. It opens in a new tab.',
  },

  setor: {
    judul: 'Deposit through the gate',
    intro:
      'A deposit is one package of three steps that your wallet runs together: (1) check the gate, (2) allow Aave to take exactly this amount of USDC, (3) supply it to Aave Mag-7 Spoke. If any step fails, the whole package is cancelled and no USDC moves.',
    ringkasStatus: 'Status',
    ringkasSkor: 'Score',
    ringkasBermasalah: 'Stocks with a warning sign',
    ringkasLemah: 'Weak pool readings',
    tidakJaminanA: 'Passing the gate is not a guarantee of safety.',
    tidakJaminanB: 'The gate only checks the alert switch.',
    perluWallet: 'Connect a wallet to deposit.',
    ditolakAtomik:
      'This wallet cannot run the deposit steps as one package. To protect you, deposits are disabled for this wallet. Please use a wallet that supports atomic batches, such as Coinbase Wallet (Base Account) or MetaMask (after its smart account upgrade). There is no step-by-step alternative.',
    memeriksaAtomik: 'Checking whether this wallet can run the steps as one package…',
    jumlah: 'Amount (USDC)',
    maks: 'Max',
    tombol: 'Deposit',
    alasanJudul: 'The deposit button is off because:',
    alasanJudulTarik: 'The withdraw button is off because:',
    alasan: {
      kosong: 'Enter an amount.',
      'tidak-sah': 'Use digits with a dot for decimals (for example 250.5), no thousands separators, at most 6 decimals.',
      nol: 'The amount must be more than 0.',
      'melebihi-saldo': 'The amount is more than the USDC in your wallet.',
      'melebihi-ruang': 'The amount is more than the deposit room left in the Spoke.',
      'melebihi-posisi': 'The amount is more than your position.',
      'spoke-berhenti': 'Aave has halted or deactivated this Spoke.',
      'gerbang-tertutup': 'The alert switch is ON and this wallet has no valid risk statement yet (see above).',
      sibuk: 'A request is in progress.',
    },
    periksaAlamat: (pintu: string, usdc: string, spoke: string) =>
      `This site sends three calls. Check their destinations in your wallet: gate (PintuCuaca) ${pintu}, USDC ${usdc}, Aave Mag-7 Spoke ${spoke}. The same addresses are listed under “Contract addresses”. Some wallets add a call of their own for the network fee (see the note above).`,
    // Sesi 8A: dari uji mainnet sungguhan (web/TODO-akhir.md bagian 1c).
    izinWalletJudul: 'If your wallet says “Unlimited USDC”',
    izinWallet:
      'Some wallets, for example Coinbase Wallet (Base Account), can add a USDC permission of their own, so the network fee can be paid in USDC. The wallet screen may then say “Unlimited USDC” or “This app can withdraw all your USDC”. That permission is for the wallet’s fee payment. It does not come from this site: this site only asks permission for exactly the amount you deposit.',
    izinWalletEth:
      'If your wallet lets you choose how to pay the network fee, you can choose ETH. In our own test (28 November 2026), the wallet added a 5 USDC permission for its fee service when the fee was paid in USDC (5 USDC onchain, not unlimited); a later transaction paid in ETH had no extra permission.',
    tahap: {
      'cek-gerbang': 'Reading the gate again (bolehSetor)…',
      simulasi: 'Simulating the whole package from your wallet address (nothing is sent)…',
      wallet: 'Confirm the package in your wallet…',
      hasil: 'Package sent. Waiting for the result…',
    },
    simulasiTidakTersedia: 'Note: this network did not allow a full simulation. Your wallet will still check the package.',
    berhasil: (posisi: string) => `Deposit done. Your position is now ${posisi}.`,
    gagalSimulasi: 'Nothing was sent. A simulation shows the package would fail:',
    gagalTerkirim: 'The package failed. No USDC moved: the whole package was cancelled.',
    catatanR4: 'With some smart wallets, for example Coinbase Wallet (Base Account), a failed package may still cost a small gas fee.',
    gerbangBerubah: 'The gate changed its answer: the alert switch is ON now. Nothing was sent.',
    transaksi: 'Transaction',
  },

  risiko: {
    judul: 'The alert switch is ON',
    artiSiaga:
      'Alert means: half or more of the counted stocks (at least 5) showed a warning sign for 4 updates in a row: about 2 to 4 hours, depending on how often update() is called (every 30 to 60 minutes).',
    angka: (skor: number, b: number, d: number, lemah: number) =>
      `Right now: score ${skor}, ${b} of ${d} counted stocks with a warning sign, ${lemah} weak pool reading${lemah === 1 ? '' : 's'}.`,
    duaArah:
      'The siren can be wrong in both directions: it can be switched on by pushing prices in thin pools, and a real crisis can fail to switch it on.',
    publik:
      'Your statement is recorded publicly on the blockchain, linked to your wallet address. It is valid for 24 hours. A new statement becomes active only 60 seconds after it is recorded.',
    bukanNasihat: 'This website is not financial advice. It does not tell you to deposit or to withdraw.',
    centang: 'I have read this',
    tombol: 'Record that I understand the risk',
    catatanTombol: 'This is a separate transaction from your wallet. It costs gas and moves no funds.',
    kedaluwarsa: (sampai: string) => `Your previous statement expired (${sampai}). A new one is needed.`,
    mengirim: 'Confirm the statement in your wallet…',
    menunggu: (detik: number) => `Your statement is recorded. It becomes active in ${detik} s (blockchain time).`,
    catatanWaktu:
      'The countdown uses the time of the latest blockchain block, not your computer clock. On Base a new block comes about every 2 seconds.',
    catatanWaktuFork:
      'On the local fork, blockchain time only moves when a block is made. Use “Simulation controls → Advance 60 seconds”.',
    berlaku: (sampai: string) => `Your risk statement is active and valid until ${sampai}. The gate lets this wallet through.`,
    gagal: 'The statement was not recorded.',
  },

  tarik: {
    judul: 'Withdraw from Aave (directly, not through the gate)',
    intro:
      'Withdrawals go straight to the Aave Mag-7 Spoke with Aave’s own withdraw function. The gate is not involved: it cannot block a withdrawal and cannot help one.',
    jujur: (likuiditas: string) =>
      `A withdrawal can fail. For example: most of Aave’s USDC may be lent out (free to withdraw right now: ${likuiditas}), Aave may pause the market, or the hub may halt this Spoke. This page cannot force a withdrawal.`,
    // Sesi 8B: sama dengan `jujur`, untuk saat wallet belum tersambung (angka likuiditas baru dibaca sesudah tersambung).
    jujurUmum:
      'A withdrawal can fail. For example: most of Aave’s USDC may be lent out, Aave may pause the market, or the hub may halt this Spoke. This page cannot force a withdrawal.',
    posisi: 'Your position',
    jumlah: 'Amount (USDC)',
    semua: 'Withdraw everything (including interest earned until the transaction runs)',
    // Sesi 8A: angka "1" ditolak karena posisi sebenarnya 0.999999.
    saranSemua:
      'This is your whole position, or slightly more. Interest keeps adding up, so a fixed amount can leave a small rest or be refused. To withdraw everything, use “Withdraw everything”.',
    pakaiSemua: 'Tick “Withdraw everything”',
    semuaKotak: 'Everything + interest',
    semuaPenjelasan: (posisi: string) =>
      `You are withdrawing your whole position: ${posisi} now, plus the interest added until the transaction runs. Aave sets the exact amount when the transaction runs.`,
    tombol: 'Withdraw',
    likuiditasKurang: (likuiditas: string) => `Aave has only ${likuiditas} free right now. A withdrawal of this size would fail.`,
    tidakAdaPosisi: 'You have no USDC position in this Spoke.',
    mengirim: 'Simulating, then confirm the withdrawal in your wallet…',
    berhasil: (posisi: string) => `Withdrawal done. Your position is now ${posisi}.`,
    gagal: 'The withdrawal failed. Nothing moved.',
    perluWallet: 'Connect a wallet to withdraw.',
  },

  galat: {
    'ditolak-pengguna': 'You cancelled the request in your wallet. Nothing was sent.',
    'siaga-belum-paham': 'The gate refused: the alert switch is ON and this wallet has no active, valid risk statement.',
    'siaga-tidak-menyala': 'A risk statement can only be recorded while the alert switch is ON. The switch is off now, so none is needed.',
    'batas-setoran': 'Aave’s deposit limit for this Spoke would be exceeded. Try a smaller amount.',
    likuiditas: 'Aave does not have enough free USDC right now: most of it is lent out. Try a smaller amount or try later.',
    'reserve-dijeda': 'Aave has paused this market. Deposits and withdrawals are blocked until Aave unpauses it.',
    'reserve-dibekukan': 'Aave has frozen this market: new deposits are blocked.',
    'spoke-berhenti': 'Aave has halted this Spoke. Deposits and withdrawals are blocked.',
    'spoke-tidak-aktif': 'This Spoke is not active in Aave.',
    'jumlah-tidak-sah': 'The amount is not valid.',
    'saldo-kurang': 'Your wallet does not hold enough USDC for this amount.',
    'izin-kurang': 'The USDC allowance for Aave was too small.',
    'atomik-tidak-didukung':
      'Your wallet refused to run the steps as one package. Nothing was sent. Deposits need a wallet that supports atomic batches.',
    'jaringan-ditolak': 'The switch to Base was not approved. Switch your wallet to Base and try again.',
    'wallet-tidak-menerima':
      'Your wallet did not accept the request. Check that your wallet is on Base, then try again. The wallet’s own message is below.',
    'tidak-diketahui': 'The request failed for a reason this page could not identify.',
  },

  panel: {
    judul: 'Simulation controls (local fork only)',
    intro:
      'For practice and demo videos. These buttons only talk to the local simulator on this computer. They are not part of the real application and do not exist on mainnet.',
    rpc: (rpc: string) => `Sends only to ${rpc}.`,
    maju30: 'Advance 30 minutes',
    maju60: 'Advance 60 seconds',
    update: 'Call update()',
    siaga: 'Create Alert state',
    reset: 'Reset to initial state',
    palsuJudul: 'What is faked to create the Alert state',
    palsu: [
      'Faked: WHO pauses the tokens. The stock tokens (B20) can only be paused by an account with their PAUSE role. On the fork, the account that holds the admin role of these tokens (0x3846…72b1, found in the public token-creation logs) is borrowed without its key, which only a local simulator allows. It gives the PAUSE role to a fork-only address, and that address pauses TRANSFER on 5 tokens: AAPLc, AMZNc, GOOGLc, METAc, MSFTc, using the tokens’ own pause function.',
      'Then blockchain time is advanced by 30 minutes and update() is called, 4 times. The locked index contract judges this by its own unchanged rules and switches the siren on.',
      'Real: the locked IndeksCuaca and PintuCuaca contracts, the stock tokens and their rules, the Chainlink price feeds and the Aerodrome pools as they were at the pinned block. Prices do not move on the fork, so after many hours of advanced time the reference prices look frozen and the index may answer Unknown.',
      'Nothing like this is possible on mainnet: nobody can borrow the token admin’s account there. On mainnet only a real pause or real discounts can switch the siren on.',
    ],
    berjalan: 'Working…',
    selesai: 'Done.',
    siagaNyala: 'Done: the alert switch is ON.',
    siagaGagal:
      'The alert switch did not turn on. If time was advanced a lot, the reference prices may look frozen; reset to the initial state and try again.',
    resetSelesai: 'Reset done. The page reloads; connect the simulated wallet again.',
    tidakAdaFoto: 'No saved initial state on this fork. Restart ./web/scripts/fork-lokal.sh to get a clean fork.',
    gagal: 'Failed:',
  },

  dokumen: {
    kembali: 'Back to the main page',
    catatanBahasa: '',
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
      'Pools are thin. A well-funded actor can create a false Alert, at a cost. Preventing a real Alert is CHEAPER than creating a false one: disturbing 1 of every 4 updates is enough (audit finding S-1, accepted). Even then, the score and the number of stocks with a warning sign stay visible.',
      'If pools are drained before the alert turns on, the worst-hit stocks count as “not discounted” and the alert may never turn on. Always look at the weak-pool count.',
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

  // Bagian "Proof" (sesi 8E): di About, sesudah daftar alamat. Data: src/data/bukti.ts.
  bukti: {
    judul: 'Proof on Base mainnet',
    pengantar:
      'Everything below is a real contract or transaction on Base mainnet. Each link opens Basescan or Sourcify, so you can check it yourself. Basescan and Sourcify are third-party sites, not part of this site.',
    hanyaMainnet:
      'Proof exists only on Base mainnet. This local fork is a simulation, so no Basescan links are shown here.',
    blok: (blok: string, waktu: string) => `Block ${blok} · ${waktu}`,

    kontrakJudul: '1. Deployed contracts',
    kontrakTeks:
      'Both contracts were deployed on 28 Nov 2026 (UTC). Neither contract has an owner or admin: no one can change, pause or upgrade them, and they never hold funds.',
    alamat: 'Address',
    transaksiPasang: 'Deployment transaction',
    kodeLabel: 'Verified source code',
    kodeBasescan: 'Basescan (Exact Match)',
    kodeSourcify: 'Sourcify (exact match)',
    dipasangDari: 'Deployed from (project wallet)',

    builderJudul: '2. Builder code in real transactions',
    builderLabel: 'Test by the project owner, not by a user.',
    builderTeks:
      'The project owner deposited 1 USDC and then withdrew everything through this site, with Coinbase Wallet (Base Account). Both transactions carry the project’s builder code bc_mbd243sv (ERC-8021).',
    wallet: 'Coinbase Wallet (Base Account)',
    setor: 'Deposit 1 USDC',
    tarik: 'Withdraw everything',
    userOp: 'UserOperation hash',
    caraJudul: 'How to check it yourself',
    cara: [
      'Coinbase Wallet (Base Account) is a smart wallet. On Basescan, the transaction is sent by a bundler to the EntryPoint contract, so the code is not at the end of the outer transaction data. It is at the end of the UserOperation’s callData inside it.',
      'Open the transaction on Basescan and decode its input data (handleOps). Find the operation whose sender is the wallet above.',
    ],
    caraAkhiran: (akhiran: string) =>
      `Its callData ends with …${akhiran}: “bc_mbd243sv” written in hex, its length (0b), the schema (00), and the marker 8021 repeated 8 times.`,
    caraAlat: 'Or paste the UserOperation hash into the Builder Code Validation tool linked from Base’s documentation (a third-party tool):',
    alatPemeriksa: 'Builder Code Validation tool',
    dokumenBase: 'Base documentation: Verify Attribution',

    // Sesi 9E: MetaMask test by the owner.
    metaMaskJudul: '3. MetaMask test',
    metaMaskTeks:
      'The project owner deposited 1 USDC and then withdrew everything through this site with MetaMask. Before the deposit, MetaMask upgraded the account to its own smart account (EIP-7702, the wallet’s own feature) and then ran the three steps (check, approve exactly 1 USDC, supply) as one package. The withdrawal returned 0.999999 USDC.',
    metaMaskBuilder:
      'The builder code is NOT attached to either MetaMask transaction: MetaMask ignored the optional dataSuffix request. The site does not attach it any other way.',
    metaMaskWallet: 'MetaMask wallet (owner’s)',
    metaMaskDelegasi: 'Smart account contract named in the EIP-7702 authorization',
    metaMaskSetor: 'Deposit 1 USDC (EIP-7702 transaction)',
    metaMaskTarik: 'Withdraw everything',

    botJudul: '4. Who calls update()',
    botTeks:
      'A small bot run by the project calls update() on IndeksCuaca. Every update it sends appears in this wallet’s history on Basescan. These are the project’s own transactions, not user activity, and they do NOT carry the builder code.',
    botWallet: 'Bot wallet',
    botCatatan:
      'Its first transaction (28 Nov 2026) is a plain ETH transfer made while setting up the wallet, not an update.',
    botUpdatePertama: 'First update() by the bot',
    botJadwal:
      'The project’s bot calls update() regularly, every 30 to 60 minutes depending on the gas budget. The contract allows at most one update per 30 minutes.',

    hidupJudul: '5. Read live from the contract',
    jumlahUpdate: 'Updates so far',
    updateTerakhir: 'Last update',
    belumAda: 'none yet',
    sumberHidup: 'Read directly from IndeksCuaca (nomorUpdate and waktuUpdateTerakhir), about once a minute.',
    gagalHidup: 'Could not be read right now.',

    diperiksa: (tanggal: string, blok: string) =>
      `Every hash and address in this section was checked against Base mainnet on ${tanggal} (up to block ${blok}).`,
  },

  navigasi: {
    label: 'Page sections',
    cuaca: 'Weather',
    posisi: 'Your position',
    tentang: 'About',
  },

  barometer: {
    judul: 'Score gauge',
    aria: (skor: number) => `Score ${skor} out of 100. Caution starts at 25. The alert line is at 50.`,
    ariaTidakMenilai: (skor: number) =>
      `The index is not judging right now. The last score, ${skor}, is not a current reading.`,
    waspada: 'Caution',
    siaga: 'Alert line',
    skorKini: 'score now',
    tidakMenilai: 'Not judging now',
    skorLama: (skor: number) => `Last score ${skor} is not a current reading.`,
    catatan:
      'A score of 50 alone does not switch the siren on. It needs 4 updates in a row at 50 or more, with at least 5 stocks showing a warning sign.',
    statusBerubah: (dari: string, ke: string) => `Status changed: ${dari} → ${ke}`,
  },

  lampu: {
    penjelasanSiaga:
      'One lamp per update in a row with a score of 50 or more and at least 5 stocks with a warning sign. 4 lamps switch the siren ON.',
    penjelasanPadam: 'One lamp per clearly normal update in a row. 4 lamps switch the siren off.',
    beku: 'Frozen, up to 2 hours',
    bekuRinci: (sampai: string) =>
      `The last update could not be judged (market closed, too few stocks counted, or the result depends on weak pool readings). The count is held, not reset, until ${sampai} at the latest.`,
    tidakDinilai: 'The last update could not be judged. No lamp was added.',
    diulangPadam: 'The last update could not be judged, so the all-clear count restarted from zero.',
    akanDiulang: 'More than 2 hours since the last judged update: the count restarts from zero at the next update.',
  },

  batang: {
    judul: 'Pool price vs reference price',
    intro:
      'Each bar shows how far the pool price is from the reference price. The dashed line is −3%, the contract’s threshold. A red bar means the contract itself flagged the stock as discounted.',
    garis: '−3%',
    murahKontrak: 'discounted (contract flag)',
    tidakMurah: 'not discounted',
    tanpaBatang: 'no bar: not counted, or weak pool reading',
    tidakDihitung: 'Not counted by the contract (reference price too old, or pause status unreadable).',
    // Sesi 8A: sebelum update pertama semua rincian di kontrak masih kosong (belum pernah diukur).
    belumUpdate: 'Not measured yet: there has been no update since the contract was deployed.',
    poolLemah: 'Weak pool reading (pool price invalid or pool too thin). Counted as “not discounted”.',
    tanpaHarga: 'No difference: one of the two prices is missing.',
    terpotong: 'beyond scale',
    skala: 'Scale: −6% to +6%. The number always shows the full value.',
  },

  riwayat: {
    judul: 'Score history',
    intro: (n: number) =>
      `The last ${n === 1 ? 'update' : `${n} updates`}, read from the contract’s own events (IndeksDiperbarui and SiagaBerubah).`,
    memuat: 'Reading the history from the blockchain…',
    gagal: 'Could not read the history from this network.',
    tidakTersedia: 'History is not available: the contract’s start block is not configured for this network.',
    kosong: 'No updates recorded yet.',
    satu: 'Only one update so far. The line appears from the second update.',
    akhirPekan: 'weekend',
    tanpaUpdate: 'no update for over 2 hours',
    tidakDiketahui: 'Unknown (not judging)',
    siagaNyala: 'Alert ON',
    siagaPadam: 'Alert off',
    legendaCelah:
      'Hatched = no current reading (weekend, missing updates, or status Unknown). The line is broken there on purpose.',
    legendaPenanda: 'Vertical marker = the alert switch changed at that update.',
    aria: (n: number) =>
      `Line chart of the score over the last ${n} updates, with bands at 25 and 50. The full data is in the table below.`,
    tabel: 'Show as a table',
    kolomNomor: 'Update #',
    kolomWaktu: 'Time (UTC)',
    kolomSkor: 'Score',
    kolomStatus: 'Status',
    kolomSakelar: 'Alert switch',
    celahBaris: (jam: string) => `gap of ${jam} h`,
  },

  caraKerja: {
    judul: 'How it works',
    langkah1Judul: 'Weather station: 10 instruments',
    langkah1Teks:
      'One instrument per stock token. At each update (at most every 30 minutes) it compares the pool price with the reference price (3% cheaper or more = warning sign) and checks whether the token is paused. Score = stocks with a warning sign ÷ stocks counted.',
    langkah2Judul: 'Siren: 4 updates in a row',
    langkah2Teks:
      'The siren switches ON after 4 updates in a row with a score of 50 or more and at least 5 stocks with a warning sign: about 2 to 4 hours, depending on how often update() is called (every 30 to 60 minutes). It switches off only after 4 clearly normal updates in a row.',
    langkah3Judul: 'Gatekeeper: “I understand the risk”',
    langkah3Teks:
      'While the siren is ON, the deposit gate only lets through wallets that recorded “I understand the risk” (active after 60 seconds, valid for 24 hours). The gate never holds funds. Passing it is not a guarantee of safety.',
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

/**
 * Pendaftaran bahasa. SETIAP berkas di folder ini mengekspor `bahasa` seperti di bawah, dan otomatis muncul di menu
 * bahasa (lihat src/lib/bahasa.tsx): `kode` = kode bahasa (dipakai juga sebagai atribut lang), `nama` = nama bahasa
 * DALAM BAHASANYA SENDIRI. Bahasa yang kuncinya tidak lengkap tidak ditampilkan. Jangan menambah terjemahan mesin.
 */
export type InfoBahasa = { kode: string; nama: string; teks: Teks }
export const bahasa: InfoBahasa = { kode: 'en', nama: 'English', teks: en }
