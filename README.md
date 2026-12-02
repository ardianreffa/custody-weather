# Custody Weather

**An onchain warning light for the custody risk of tokenized stocks on Base, plus a gate that makes depositors confirm they understand the risk while the light is on.**

- Site: **https://custody-weather.pages.dev** (Base mainnet, static site, no backend)
- Track: **Base Stocks Maxxing — Programmable Stock Markets**
- Network: **Base mainnet** (chain 8453). Both contracts are deployed and source-verified.
- Indonesian version of the earlier repo notes: [`README.id.md`](README.id.md). The code and most project documents are written in Indonesian; a [glossary](#4-glossary-indonesian--english) is below.

> Not financial advice. Not audited by a third party. Not affiliated with Coinbase, Base, Aave, Chainlink, Aerodrome, or any token issuer.

### Before you try it

- **Use a small amount.** The contracts have not been audited by a third party.
- **The project's contracts never hold funds.** A deposit goes to Aave v4's Mag-7 market (USDC reserve of the Mag-7 Spoke), so the risk to your funds is that market's risk. Withdrawals go directly to Aave and never pass through the gate, but a withdrawal can still fail or have to wait: for example when most of the market's USDC is lent out, when Aave pauses the market, or when the hub halts this Spoke. The site shows how much USDC is free to withdraw right now.
- **Check your wallet screen.** For a deposit the site asks for exactly three calls, as one atomic package: `PintuCuaca.cek()`, a USDC `approve` for exactly the deposit amount to the Aave Mag-7 Spoke, and `supply`. Some wallets add a call of their own for the network fee. For example, Coinbase Wallet (Base Account) can add a USDC permission so the fee can be paid in USDC; the wallet screen may then say "Unlimited USDC". That permission is for the wallet's fee payment and does not come from this site. If your wallet lets you pay the fee in ETH, you can choose that.
- **MetaMask:** if your wallet reports that it must upgrade your account (EIP-7702) before it can run the package, it will ask you to approve that upgrade first. In the owner's mainnet test, MetaMask upgraded the account to its own smart account before the deposit. The upgrade is offered and run by your wallet, not by this site, and it changes how your account works onchain. Read your wallet's explanation before you decide.
- **If your wallet shows a security warning, stop** and report it in [GitHub Issues](https://github.com/ardianreffa/custody-weather/issues).
- Custody Weather does not offer trading of tokenized stocks; the site only deposits USDC into Aave. According to The Block, the seven Coinbase tokenized stocks used as collateral in this market are available only to eligible non-U.S. users in permitted jurisdictions. Check the rules where you live. Source: [The Block, 25 Sep 2026](https://theblock.co/news/defi/2026-09-25-aave-v4-on-base-adds-coinbase-tokenized-stocks-as-collateral-for-usdc-loans-416372).

---

## 1. The problem

A tokenized stock (for example `NVDAc`) is a receipt onchain for a real share held by a custodian. If people start to doubt that the receipt can be redeemed, two signs usually appear first:

1. **The token trades below the real stock price** in onchain pools — holders accept a loss just to get out.
2. **The token is paused** by its issuer (transfer, mint, or burn stopped).

We did not find a public onchain signal that watches these signs across all stocks at once. And for a user, depositing into a lending market looks the same on a calm day and on a bad day: nothing at the deposit step shows these signs. Custody Weather is a public "weather station" for these two signs, and a "door guard" that apps can put in front of a deposit.

The people with the most at stake are the USDC suppliers in Aave v4's Mag-7 market, whose loans are backed by 7 of the 10 tokenized stocks watched here; Custody Weather is meant to warn them before they add more.

## 2. How it works

Two small contracts. Neither holds, receives, or moves funds. Neither has an owner or admin. Neither can be upgraded or have its rules changed.

```mermaid
flowchart LR
    subgraph Data["Read-only data (10 stocks)"]
      CL["Chainlink feed<br/>(reference price)"]
      AE["Aerodrome pool<br/>(onchain market price)"]
      TK["B20 token<br/>(paused?)"]
    end
    K["Anyone / keeper bot<br/>update() every ≥30 min"] --> IDX
    Data --> IDX["IndeksCuaca<br/>(Weather Index)<br/>score 0–100 + siren switch"]
    IDX -- "siagaAktif()" --> GATE["PintuCuaca<br/>(Weather Gate)<br/>cek()"]
    W["User's smart wallet<br/>one atomic batch"] --> GATE
    W --> AAVE["Aave v4 Mag-7 Spoke<br/>USDC supply"]
```

### IndeksCuaca (Weather Index) — `src/IndeksCuaca.sol`

Anyone may call `update()`. Each update reads all 10 stocks (AAPLc, AMZNc, GOOGLc, METAc, MSFTc, MSTRc, NVDAc, SNDKc, SPCXc, TSLAc; list fixed at deployment in `script/DaftarSaham.sol`).

A stock **shows a warning sign** (`bermasalah`) if either:
- its pool price is **3% or more below** the Chainlink price (`DISKON_BPS = 300`). The pool price is the **median of 30 one-minute averages over the last 30 minutes** (`JENDELA_TWAP`, `POTONG_JENDELA`), and only counts if the pool's time-averaged depth is at least **$2,500** (`MIN_KEDALAMAN_POOL_USD`); otherwise it is a "weak pool reading" (counted, but as *not* discounted); or
- the token's TRANSFER, MINT, or BURN is **paused**.

A Chainlink price older than **12 hours** (`BATAS_UMUR_FEED`) is stale; that stock is not counted unless it is paused.

**Score** = stocks with a warning sign ÷ stocks counted × 100 (rounded down).

| Rule | Value in code |
|---|---|
| Minimum time between updates | 30 minutes (`JEDA_UPDATE`) |
| Weekend: `update()` reverts | Saturday 00:00 UTC – Monday 01:30 UTC (`bursaTutup`) |
| "Market open" (catches holidays) | at least 2 feeds updated in the last 4 hours (`MIN_FEED_BARU`, `JENDELA_FEED_BARU`) |
| Index is stale (status Unknown) after | 2 hours without an update (`BATAS_UMUR_INDEKS`) |
| Minimum stocks counted, else Unknown | 6 (`MIN_SAHAM_SEGAR`) |
| Caution | score ≥ 25 (`SKOR_WASPADA`) |
| "Danger" update | score ≥ 50 (`SKOR_SIAGA`) **and** ≥ 5 stocks with a warning sign (`MIN_BERMASALAH_SIAGA`) |
| Siren (Alert) switches ON | 4 danger updates in a row (`UPDATE_SIAGA`): about 2 to 4 hours, depending on how often update() is called (every 30 to 60 minutes) |
| Siren switches OFF | only after 4 *clearly normal* updates in a row (`UPDATE_PULIH`); never by time, weekend, or missing data |
| Streak frozen at most | 2 hours since the last update that could be judged |

Status (`status()`): **Unknown** (stale, weekend, market closed, or fewer than 6 counted) → else **Alert** if the siren is on → else **Caution** if score ≥ 25 → else **Clear**.

All outside calls are `STATICCALL` with gas and return-size limits, so one broken data source cannot block an update.

### PintuCuaca (Weather Gate) — `src/PintuCuaca.sol`

The gate reads only one thing: the siren switch `siagaAktif()`.

- **Siren off** → `cek()` passes (Clear, Caution, or Unknown).
- **Siren on** → `cek()` reverts unless the caller has an **active, valid risk statement**, made with `nyatakanPahamRisiko()`:
  - can only be made **while the siren is on**;
  - becomes active **60 seconds** after it is recorded (`JEDA_AKTIF`), so statement + deposit cannot be one click;
  - valid for **24 hours** (`MASA_BERLAKU`).
- `bolehSetor(address)` tells a front end whether `cek()` would pass right now.

The site deposits as **one atomic batch** from the user's own smart wallet: `[PintuCuaca.cek(), USDC.approve(exact amount), Spoke.supply(...)]` via `wallet_sendCalls` with `atomicRequired: true`. If `cek()` fails, the whole batch fails. Wallets without atomic batches are refused for deposits. **Withdrawals go directly to Aave and never pass through the gate.**

The site does not offer buying or selling of tokenized stocks. It only reads data about those tokens and passes the user's USDC deposit on to Aave.

Requirement for apps: `cek()` and `nyatakanPahamRisiko()` must be called **directly by the user's wallet**, not through a shared multicall/router — the gate identifies people by `msg.sender`. Details: [`rancangan-pintu.md`](rancangan-pintu.md) (Indonesian).

## 3. Screenshots

| Deposit desk, siren ON (local fork simulation, not mainnet) | Proof section (mainnet build) |
|---|---|
| ![Deposit desk while Alert is on, local fork](web/tangkapan/sesi-8b/8-siaga-panel-risiko-en-terang-1440.png) | ![Proof on Base mainnet](web/tangkapan/sesi-8e/bukti-en-terang-1440.png) |

Deposit desk, ready to deposit (local fork): [`web/tangkapan/sesi-8b/3-setor-siap-en-terang-1440.png`](web/tangkapan/sesi-8b/3-setor-siap-en-terang-1440.png)

## 4. Glossary (Indonesian → English)

Names taken from the contracts and the site's English text (`web/src/teks/en.ts`).

| In code | English | Meaning |
|---|---|---|
| `IndeksCuaca` | Weather Index | the index contract |
| `PintuCuaca` | Weather Gate | the deposit gate contract |
| `Status.Cerah` / `Waspada` / `Siaga` / `TidakDiketahui` | Clear / Caution / Alert / Unknown | index status |
| sirene, `siagaAktif` | siren, alert switch | ON after 4 danger updates, OFF after 4 clearly normal updates |
| `update()` | update | read all stocks and record the result (anyone, ≥30 min apart) |
| `skor` | score | 0–100 |
| `bermasalah`, `jumlahBermasalah` | warning sign, stocks with a warning sign | discounted ≥3% or paused |
| `segar`, `jumlahSegar` | counted, stocks counted | included in the denominator |
| `murah` | discounted | pool price ≤ 97% of Chainlink |
| `dijeda` | paused | TRANSFER, MINT, or BURN paused |
| `poolLemah`, `jumlahPoolLemah` | weak pool reading | fresh price, but pool too thin or invalid |
| `pasarBuka` | market open (by feeds) | ≥2 feeds updated in 4 h |
| `bursaTutup(t)`, `bukaLagi(t)` | exchange closed (weekend), reopens at | weekend calendar |
| `updateSkorTinggiBeruntun` / `updateSkorRendahBeruntun` | danger streak / clearly-normal streak | counters toward siren on / off |
| `nomorUpdate`, `waktuUpdateTerakhir`, `waktuNilaiTerakhir` | update number, last update time, last judged update time | |
| `ringkasan()`, `semuaRincian()`, `rincian(i)` | summary, all details, details of stock i | read functions |
| `hargaChainlink`, `hargaTwap`, `kedalamanPool`, `totalPasokan` | reference price, pool median price, pool depth, total supply (info only) | per-stock details |
| `cek()` | check | gate check, first call of the deposit batch |
| `nyatakanPahamRisiko()` | state "I understand the risk" | risk statement |
| `bolehSetor(address)` | may deposit? | returns `(boleh, siaga, pernyataanBerlaku)` = (allowed, siren on, statement valid) |
| `pernyataan`, `berlakuSampai` | statement, valid until | |
| events `IndeksDiperbarui`, `SiagaBerubah`, `SahamDiperiksa`, `PahamRisikoDinyatakan` | IndexUpdated, SirenChanged, StockChecked, RiskStatementMade | |
| errors `TerlaluCepat`, `BursaTutup`, `GasKurang`, `SiagaBelumPahamRisiko`, `SiagaTidakMenyala` | TooSoon, ExchangeClosed, NotEnoughGas, AlertWithoutRiskStatement, SirenNotOn | |
| setor / tarik | deposit / withdraw | |
| penjaga | keeper (bot) | calls `update()` |
| rancangan, tangkapan, dokumen, uji | design doc, screenshots, documents, test | folder/file names |

## 5. Contracts on Base mainnet

Source of all values: [`web/src/data/bukti.ts`](web/src/data/bukti.ts) (checked read-only against Base mainnet on 28 Nov 2026).

| Contract | Address | Verified source |
|---|---|---|
| IndeksCuaca | `0x36DbBf8e5D376A537d69Da99b076ABffb51A9151` | [Basescan](https://basescan.org/address/0x36DbBf8e5D376A537d69Da99b076ABffb51A9151#code) · [Sourcify](https://repo.sourcify.dev/8453/0x36DbBf8e5D376A537d69Da99b076ABffb51A9151) |
| PintuCuaca | `0x2cfa3a1202677aCf555F03a51A52fB2978D08c57` | [Basescan](https://basescan.org/address/0x2cfa3a1202677aCf555F03a51A52fB2978D08c57#code) · [Sourcify](https://repo.sourcify.dev/8453/0x2cfa3a1202677aCf555F03a51A52fB2978D08c57) |

- Basescan: "Source Code Verified — Exact Match". Sourcify: exact match.
- **No owner, no admin, no upgrade.** `owner()` does not exist on either contract (the call fails).
- **Never holds funds.** No payable function and no token transfer in either contract. (As with any contract, ETH could be forced in from outside, e.g. via `selfdestruct`; it would be stuck and would not change behavior.)
- The deployed code is the git tag `v1-dikunci` ("v1-locked", 24 Nov 2026). `src/` has not changed since: `git diff v1-dikunci -- src/` is empty.

## For builders: add the gate

Any app that sends deposits from a user's own smart wallet can put the gate in front of them. It costs nothing to use (only gas); the project charges no fee. The contracts have **not been audited by a third party**.

| Contract (Base mainnet, chain 8453) | Address |
|---|---|
| IndeksCuaca (index) | `0x36DbBf8e5D376A537d69Da99b076ABffb51A9151` |
| PintuCuaca (gate) | `0x2cfa3a1202677aCf555F03a51A52fB2978D08c57` |

**Read functions** (exact names in `src/`):

- `IndeksCuaca.siagaAktif() returns (bool)`: is the siren (alert switch) on?
- `PintuCuaca.bolehSetor(address pengguna) returns (bool boleh, bool siaga, bool pernyataanBerlaku)`: would `cek()` pass for this address right now (`boleh`), is the siren on, and does the address have an active, valid risk statement?
- `PintuCuaca.berlakuSampai(address pengguna) returns (uint64)` and `PintuCuaca.pernyataan(address pengguna) returns (uint64 waktu, uint64 aktifMulai)`: when the last risk statement expires, and when it was made / becomes active.

**Atomic package** (EIP-5792 `wallet_sendCalls`): `PintuCuaca.cek()` first, then your app's own deposit calls. This is a summary of the site's own code (`web/src/lib/setor.ts` `kirimPaketSetor`, calls built in `web/src/lib/dompet.ts` `susunPaketSetor`), not a separately tested library:

```ts
import { sendCalls } from '@wagmi/core'
import { encodeFunctionData, erc20Abi, parseAbi } from 'viem'

const PINTU = '0x2cfa3a1202677aCf555F03a51A52fB2978D08c57'
const pintuAbi = parseAbi(['function cek() view'])
// USDC, SPOKE, spokeAbi, amount, user, config: your app's own values.

const calls = [
  { to: PINTU, data: encodeFunctionData({ abi: pintuAbi, functionName: 'cek' }) }, // 1. the gate, always first
  // 2. then your app's own deposit calls; the site uses an exact-amount approve + Aave Mag-7 Spoke supply:
  { to: USDC, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [SPOKE, amount] }) },
  { to: SPOKE, data: encodeFunctionData({ abi: spokeAbi, functionName: 'supply', args: [7n, amount, user] }) },
]

// wagmi's `forceAtomic: true` is sent to the wallet as `atomicRequired: true` in wallet_sendCalls.
const { id } = await sendCalls(config, { calls, chainId: 8453, forceAtomic: true })
```

Before sending, the site asks the wallet for its EIP-5792 capabilities and only continues if `atomic` is `"supported"` or `"ready"` (`web/src/lib/atomik.ts`); otherwise it sends nothing.

**Warnings:**

- `cek()` checks **`msg.sender`**. It must be called **directly from the user's own account** inside the user's batch, not through your app's contract, a router, or a shared multicall. Otherwise the gate checks that middleman, and one risk statement by anyone through it would count for everyone who uses it.
- The package **must be atomic**. If the calls are sent one by one, a failing `cek()` does not stop the deposit step.
- **Risk statement:** while the siren is on, the user calls `PintuCuaca.nyatakanPahamRisiko()` as a **separate transaction** (it fails when the siren is off). A new statement becomes active after **60 seconds** (`JEDA_AKTIF`) and is valid for **24 hours** from when it was made (`MASA_BERLAKU`). Renewing an unexpired statement keeps its original activation time.
- Passing the gate is not a guarantee of safety. The gate only checks the siren.

## 6. Proof

Shown live on the site: **https://custody-weather.pages.dev/#bukti** (About → "Proof on Base mainnet").

| What | Transaction | Block / time (UTC) |
|---|---|---|
| Deploy IndeksCuaca | [`0xba3c6bd2…3848be8`](https://basescan.org/tx/0xba3c6bd2b0b768bd0ad37feba7f3f072084cc4ff5ad490167a55663803848be8) | 63,311,800 · 2026-11-28 07:58:55 |
| Deploy PintuCuaca | [`0x73749983…4c76e3`](https://basescan.org/tx/0x7374998313a701108e85ae400bdd30e1ed9ca499c266b398f36949628e4c76e3) | 63,312,064 · 2026-11-28 07:59:48 |
| Deposit 1 USDC through the gate | [`0xd5f8e718…cc4124ee`](https://basescan.org/tx/0xd5f8e71843949b9c130dd67d1a699d233251b1ba6854296570882088cc4124ee) · UserOp `0x55671617…f5a5362a` | 63,330,443 · 2026-11-28 09:01:04 |
| Withdraw everything (direct to Aave) | [`0x1c65fef9…3cc76`](https://basescan.org/tx/0x1c65fef9bc2d25b1df90309540e798cd5a540e4ea70a657694a14e24efc3cc76) · UserOp `0xd956beec…3676a998` | 63,331,939 · 2026-11-28 09:06:03 |
| MetaMask deposit 1 USDC (EIP-7702 transaction) | [`0xe57ac05e…195cced8`](https://basescan.org/tx/0xe57ac05e242d648cd98172a2a62b100a157ad6ba7967e5f0a2d54d67195cced8) | 63,609,489 · 2026-11-29 00:31:13 |
| MetaMask withdraw everything (0.999999 USDC) | [`0xd5a4bfb5…a07572aa`](https://basescan.org/tx/0xd5a4bfb5f0a16d43124f2a9d9d99d351dbbc58fa9adbb18d95f45f30a07572aa) | 63,609,911 · 2026-11-29 00:32:37 |
| First `update()` by the keeper bot | [`0x0415059e…6a017cfb`](https://basescan.org/tx/0x0415059eee516135815d91da0d084f5a97bb6244b28c46ee9c4b7e5a6a017cfb) | 64,059,150 · 2026-11-30 01:30:05 |

- Deployer wallet: `0x2F8aE8B3ed3A93D63b070815BFC7b37233F56cf4`.
- **All deposits and withdrawals above are tests by the project owner, not by users.**
- Coinbase Wallet (Base Account) `0x79aC7eF6cae94f9816D4A6D2031f5a00fec49Eb5`, through the live site. The wallet itself added a 5 USDC approval for its own fee paymaster to the deposit batch (paying the network fee in USDC); that did not come from the site.
- MetaMask `0xbb33c7a9aFc3BBe085b86E590Fc2d0a738125963`, through the live site. Before the deposit, MetaMask upgraded the account to its own smart account (EIP-7702; the authorization names contract `0x63c0c19a282a1b52b07dd5a65b58948a07dae32b`) and then ran the 3 steps (check, approve exactly 1 USDC, supply) as one package.
- **Keeper bot wallet:** `0x508fd4583337a27b91C85568C8D714108aAFDDCD` — calls `update()`. Its first transaction (nonce 0, 28 Nov 2026) was a plain ETH transfer made while setting up the wallet, not an update. Its **first `update()`** is in the table above (Monday 30 Nov 2026, 01:30:05 UTC, fee about 0.000057 ETH). The site shows the live `nomorUpdate` and last update time.
- **Update rhythm:** the project's bot calls `update()` regularly, every 30 to 60 minutes depending on the gas budget. The contract allows at most one update per 30 minutes. If the gap ever grows beyond about 2 hours, the index shows Unknown and the siren counters restart.

### Wallet tests on mainnet (by the owner)

| Wallet | Result | Builder code |
|---|---|---|
| Coinbase Wallet (Base Account) | Works: deposit and withdraw | **Attached** (end of the UserOp `callData`) |
| MetaMask | Works, through MetaMask's own smart account upgrade (EIP-7702) | **Not attached**: MetaMask ignored the optional `dataSuffix` request |
| Rabby | Connects; **deposit blocked by design** (Rabby does not report atomic batch support). No transaction was sent | — |

### "Malicious site" warning (28–29 Nov 2026)

On 28–29 Nov 2026, MetaMask showed a "Malicious site" warning for this site's domain. The warning came from Blockaid's scanning, which MetaMask uses. The owner reported it. Blockaid replied that the flag came from the reputation of the `pages.dev` hosting domain, not from a finding that this app drains wallets, and updated its classification on 29 Nov 2026. MetaMask's scan now returns `recommendedAction: NONE` for the site. This is not an audit, and the project is not marked as verified.

## 7. Builder codes (ERC-8021)

Builder code: **`bc_mbd243sv`** (`web/src/konfigurasi.ts`).

- The site **asks** for the ERC-8021 suffix on every transaction it sends to a wallet: deposit, withdraw, risk statement, and manual `update()`. Whether the suffix ends up onchain depends on the wallet: Coinbase Wallet (Base Account) attached it; MetaMask did not (it ignores the optional `dataSuffix` capability).
- The site sends them with **`wallet_sendCalls`** and the **`dataSuffix`** capability (`optional: true`). The deposit is a 3-call atomic batch; withdraw, risk statement, and update are a batch with one call, so a smart wallet appends the suffix at the end of the UserOp `callData`. Wallets without batch support fall back to `writeContract` with `dataSuffix`. Code: `web/src/lib/setor.ts`; tests: `web/test/builder-code.test.tsx`.
- Suffix (last 29 bytes): `62635f6d626432343373760b0080218021802180218021802180218021` = ASCII `bc_mbd243sv`, length `0x0b`, schema `0x00`, marker `8021`×8.
- **Proven on mainnet** for the owner's deposit and withdrawal above: the UserOp `callData` ends with this suffix and `Attribution.fromData` (`ox/erc8021`) reads `{ codes: ['bc_mbd243sv'], id: 0 }`. The outer `handleOps` transaction from the bundler does not carry it — expected for ERC-4337. You can check with the Builder Code Validation tool linked from the Base docs (https://builder-code-checker.vercel.app/, third-party tool; docs: https://docs.base.org/apps/builder-codes/app-developers).
- **The keeper bot's `update()` transactions do NOT carry the builder code** (`penjaga/penjaga.mjs`), because they are the project's own activity, not user activity.

## 8. What was built during the contest (5 Nov – 12 Dec 2026)

From `git log`. The repository's first commit is **24 Nov 2026**; every commit falls inside the contest period.

| Date | Work |
|---|---|
| 24 Nov 2026 | Contracts locked as v1 after an internal audit round (`v1-dikunci`); 131 local + 19 fork tests; first web interface with English documents |
| 24–25 Nov | Visual design passes (barometer, siren lamps, per-stock bars, score history, map) |
| 25 Nov | Builder code `bc_mbd243sv` added and tested on a local fork |
| 28 Nov | Deployment scripts and dry runs; **mainnet deployment and verification**; mainnet mode of the site; keeper bot; owner's mainnet deposit/withdraw test; deposit-desk UI; SDK analytics turned off; Proof section |
| 29–30 Nov | Owner's MetaMask and Rabby tests on mainnet; keeper's first `update()`; site asks the wallet to switch to Base before an action, clearer wallet error messages, honest update-rhythm texts |

Honest notes on timing:
- **According to the project owner**, the idea and the code of this project were started after the contest opened on 5 Nov 2026. The work between 5 and 24 Nov (research, design drafts, early contract versions) is **not recorded in git**, so this repository cannot prove when it started; this is the owner's statement, not something git proves.
- The parameters were chosen from **historical onchain data from 3 Aug – 24 Nov 2026** (24,119 Chainlink feed updates; `rancangan-indeks.md` section 3). That is data from before the contest, analyzed for this project — not earlier code.
- `lib/uniswap-v4-math/` contains `TickMath` and `FullMath` (with their small helpers) copied from Uniswap v4-core (MIT; commit in `lib/uniswap-v4-math/COMMIT`). `lib/forge-std/` is the standard Foundry library.
- **About this public history:** the history in this public repository has the same content and the same dates as the owner's local history; only the author/committer email was replaced with a GitHub noreply address. Because of that, commit hashes mentioned in older Indonesian notes can differ from the commit hashes shown on GitHub.

## 9. Security and honesty

- **Not audited by a third party.** The audit in this repo was done by the same AI-assisted process that wrote the contracts (with a separate "blank" reviewer agent and attack tests). It is not independent.
  - Known weaknesses (English): [`web/src/dokumen/known-weaknesses.md`](web/src/dokumen/known-weaknesses.md) — also on the site: https://custody-weather.pages.dev/#/docs/known-weaknesses
  - Audit summary (English): [`web/src/dokumen/audit-summary.md`](web/src/dokumen/audit-summary.md) — https://custody-weather.pages.dev/#/docs/audit-summary
  - Full Indonesian sources: [`audit-independen.md`](audit-independen.md), [`rancangan-indeks.md`](rancangan-indeks.md) section 6, [`cek-teknis.md`](cek-teknis.md).
- **The siren can be wrong in both directions.** A false Alert is possible by pushing prices in thin pools (more expensive after fixes, not impossible); and a real crisis can fail to switch it on (e.g. stopping it costs only one normal update in four, and drained pools count as "not discounted"). The score and the number of stocks with a warning sign are always recorded and shown, even when the siren is held off.
- **Passing the gate is not a guarantee of safety.** The gate only checks the siren.
- **Analytics of the Coinbase SDK are turned off**: the site passes `preference.telemetry: false` to `@base-org/account` (`web/src/lib/wagmi.ts`); a browser test showed no requests to the SDK's analytics host. What the Coinbase wallet window itself sends after a user chooses that wallet is outside the site's control.
- The site is static: no backend of its own, no keys. It reads the chain through public RPCs (`mainnet.base.org`, PublicNode).
- **Not financial advice.** The site does not tell anyone to deposit or withdraw.
- **Not affiliated** with Coinbase, Base, Aave, Chainlink, Aerodrome, or any token issuer or company whose stock is referenced.

## 10. Tech stack, folders, and how to run

**Contracts:** Solidity 0.8.28, Foundry (optimizer 200 runs, no via-IR, EVM `prague`). **Site:** React, TypeScript, Vite, wagmi/viem, `@base-org/account`, Vitest, Playwright (screenshots only). **Keeper:** Node.js script with viem.

| Path | Contents |
|---|---|
| `src/` | `IndeksCuaca.sol`, `PintuCuaca.sol` (locked) |
| `test/` | unit, fuzz, attack (`audit/`), and fork (`fork/`) tests |
| `script/` | stock list (`DaftarSaham.sol`), deploy (`pasang-cuaca.sh`), verify (`verifikasi-cuaca.sh`), fork test runner (`uji-fork.sh`), read-only research lenses |
| `web/` | the site; `web/src/teks/en.ts` = all English text; `web/src/dokumen/` = English documents; `web/tangkapan/` = screenshots |
| `penjaga/` | keeper bot that calls `update()` |
| `*.md` at root | design and audit documents (Indonesian) |

Contract tests:

```bash
forge test                      # 131 local tests (mock data); 3 fork suites are skipped
FORK_BASE=true forge test       # + 19 fork tests against real Base data (needs internet)
./script/uji-fork.sh            # anvil fork with the real B20 tokens, pinned block
```

Site tests and builds:

```bash
cd web
npm install
npm test                        # unit/UI tests; fork tests are skipped if no local fork is running
npm run periksa                 # TypeScript type check
npm run dev:mainnet             # site against Base mainnet (real wallets, real transactions)
npm run build:mainnet           # static mainnet build in web/dist/
```

Local fork (simulation, with a "SIMULATION / LOCAL FORK" banner and simulation controls):

```bash
./web/scripts/fork-lokal.sh     # terminal 1: local copy of Base
cd web && npm run dev           # terminal 2
```

Last run for this README (2 Dec 2026, no local fork running): `forge test` 131 passed, 0 failed (3 fork suites skipped); `npm test` 319 passed, 33 skipped (fork tests), 0 failed.

### Local fork simulation (demo video only)

The siren scene in the demo video was recorded on a **local copy of Base (anvil fork) on the owner's computer, not on mainnet**. In fork mode the site shows a large banner, **"SIMULATION · local fork of Base, not mainnet"**; the mainnet build does not contain it.

- **Real:** the locked contracts (`IndeksCuaca`, `PintuCuaca`), the stock tokens, the Chainlink feeds, and the Aerodrome pools as they were at the fork block. Pool prices drop because of **real sales into the copied pools** (the pool's own swap function), not because numbers were edited. Chainlink prices are not touched.
- **Not realistic:**
  - The tokens that are sold are borrowed from the balance of the Aave Hub (a large holder) without its key. This is only possible on a local fork and **impossible on mainnet**.
  - There are no other traders in the fork, so nobody buys back the 4% gap. On a real market such a gap is usually closed quickly by arbitrage. The video shows **how the siren works**, not that this is likely to happen.
  - Fork time is skipped forward between steps (about 2 hours of fork time in a few commands).

Commands (from `web/`, with the fork and the site running):

```bash
./web/scripts/fork-lokal.sh     # terminal 1 (from the repo root): local copy of Base, wait for "SIAP."
cd web && npm run dev           # terminal 2: site at http://localhost:5173
npm run sim:status              # read only: the 10 stocks, score, lamps, siren, safe time left
npm run sim:dorong              # sell 6 stocks into their pools to 4% below Chainlink, +30 min, update #1
npm run sim:update              # +30 min, next update (run 3 times: the 4th update switches the siren on)
npm run sim:maju60              # +60 seconds of fork time (the risk-statement wait)
npm run sim:reset               # back to the fork's starting state
```

The scripts only talk to `127.0.0.1` and stop if the server is not an anvil fork of Base. Full step-by-step guide (Indonesian): `video/cara-rekam-simulasi.md`; script: `web/scripts/simulasi-sirene.mjs`.

## 11. Known limitations right now

- **Very little real-user traction.** So far the only mainnet deposits/withdrawals are the project owner's own tests (Coinbase Wallet and MetaMask).
- **Update rhythm varies.** The keeper's first `update()` was on 30 Nov 2026 01:30:05 UTC. Since then the bot runs every 30 to 60 minutes depending on the gas budget, not on a fixed 30-minute schedule.
- **Depends on one keeper.** Anyone may call `update()`, but in practice the project's bot does. If it stops, the index becomes Unknown after 2 hours, and the gate keeps following the last siren state (the switch is not reset by time).
- **Score history is read through a public RPC** (PublicNode), because `mainnet.base.org` rejects `eth_getLogs`. If that service fails, history does not load; status, score, deposit, and withdraw are unaffected.
- **Thin pools** ($10k–$800k depth at the time of design) make the signal manipulable; see Known weaknesses.
- A crisis that starts on a weekend is only judged from Monday 01:30 UTC.
- Only Aave v4's Mag-7 Spoke USDC reserve is wired into the site.
- Only three wallets were tried on mainnet: Coinbase Wallet (Base Account) and MetaMask work; Rabby is blocked from depositing by design. Other wallets were not tested.
- **The builder code is not attached for every wallet** (MetaMask ignores it), so builder-code attribution undercounts activity from such wallets.
- Contracts are locked: fixes would need a new deployment (plan: [`rencana-pindah.md`](rencana-pindah.md), Indonesian).

## License

The project's own code is released under the MIT License: see [`LICENSE`](LICENSE). Third-party code in `lib/` keeps its original license (for example [`lib/uniswap-v4-math/`](lib/uniswap-v4-math/) from Uniswap v4-core, MIT; [`lib/forge-std/`](lib/forge-std/), see its own license files). Map data follows [`web/LISENSI-PETA.md`](web/LISENSI-PETA.md).
