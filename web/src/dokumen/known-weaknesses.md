# Known weaknesses — Custody Weather (IndeksCuaca and PintuCuaca)

Faithful English translation of the Indonesian source documents:
`rancangan-indeks.md` section 6 (the index) and `rancangan-pintu.md` section 5 (the deposit gate).
Contracts: locked version **v1-locked** (git tag `v1-dikunci`), 24 November 2026.
Status: tested locally only. Not deployed to mainnet. **Not audited by a third party.**

Where a sentence says "proven by test `…`", that test is in the repository and passes today.
Tests named `…_MASIH_BERHASIL_…` ("still succeeds") prove that an attack **still works**. They are kept on purpose,
so that nobody mistakes an accepted weakness for a fixed one.

Glossary: *Alert* (Indonesian *Siaga*) is the highest status and the "siren". *Caution* (*Waspada*) is the middle
status. A "weak pool reading" (*data pool lemah*) is a market whose official price is fresh but whose pool data is too
thin or invalid; it is counted as "not discounted".

---

## Part A — The index (IndeksCuaca)

### A.1 Thin pools: a false Alert is more expensive, but still possible

This is still the largest weakness. Pool depth is only about $10 thousand to about $800 thousand.

- With enough capital, someone can push the price down by 3% in 5 pools and hold it there for more than half of the time, for about 2 hours.
- **The "slice boundary" trick still works.** One 2-second price push placed exactly at a minute boundary spoils two slices at once. So the honest lower bound is **8 separate pushes (16 seconds) per pool per update**, in 5 pools, over 4 updates: 160 pushes in 2 hours. Before the fix, 40 pushes (60 seconds) were enough. More expensive and riskier, **not impossible**. Proven by test `test_B1_LEBIH_MAHAL_…`.
- The exact cost depends on how liquidity is spread in each pool, which was not measured.

The consequence is limited: the index holds no funds, and a false Alert only makes users record that they understand the risk.

### A.2 Preventing the siren from turning on is still cheap (not fixed)

Entering Alert needs 4 danger updates **in a row**. Someone who wants the siren to stay silent only has to bring prices back to normal in **one out of every four updates**. This is audit finding S-1 and it **was not on the list of fixes** for this round. Only the cost changed: "bringing prices back to normal" now means holding normal prices for 15 of the 30 minutes in enough pools. Proven by test `test_A1_MASIH_BERHASIL_…`.

**Accepted as a weakness (owner's decision, 24 November 2026).** What stays visible: while the siren is being prevented from turning on, **the score and the number of stocks with a warning sign are still recorded as they are** on every update (`skor`, `jumlahBermasalah`, `ringkasan()`, and events). The attack only holds the switch; it cannot hide the numbers. The web interface must always show the score and the number of stocks with a warning sign, not only the state of the siren. Analogy: the siren can be muted, but the thermometer needle is still visible behind the glass.

### A.3 Drained pools can stop the siren from ever turning on

This is a direct consequence of the rule "weak pool reading = not discounted".

- In a real crisis, buyers in a pool can disappear within minutes. That pool becomes "weak", and the worst-hit stock is counted as "not discounted".
- If this happens **before** the siren has had time to turn on (fewer than 4 updates), the siren will not turn on. The status can even look Clear. Proven by test `test_B3b_MASIH_BERHASIL_…`.
- If it happens **after** the siren is on, the siren stays on (this was fixed).
- A party that controls almost all of a pool's liquidity can create this situation on purpose: withdrawing its funds for 60 seconds every 30 minutes is already enough to make that pool "weak". Proven by test `test_C1_MASIH_BERHASIL_…`.

That is why the application **must** show the number of weak pool readings next to the status. "Clear with 4 weak pools" is not a real clear.

### A.4 Pool depth can still be faked with patience

Depth can no longer be inflated inside a single transaction. But what is measured is the liquidity **around the current price**. Someone can place a small amount of capital in a very narrow price range and hold it for a full 30 minutes, so that a dead pool looks "deep". The difference from before: it needs real capital that is held and exposed to trading, not a free instant loan.

### A.5 The first hours of a holiday are still vulnerable, but the window is narrower

- After the session closes before a holiday, the market is still considered open for about 2.9 hours on average (at most 4 hours). Before the fix: about 8.6 hours (at most 11.6 hours).
- If 5 pools are pushed down within that window and held for 4 updates, an Alert can still turn on. On a Friday holiday, that siren stays locked until Monday (about 70 hours). Proven by test `test_B4b_MASIH_BERHASIL_…`.
- The version of the attack described in the audit (3 pools, starting 3.5 hours after the feeds froze) now fails.

### A.6 An Alert stays on through the weekend

A deliberate decision. Its price: a 1.5-hour disturbance on Friday night makes the gate ask for a risk statement for 51.5 hours (finding S-5, test `test_A2_MASIH_BERHASIL_…`).

### A.7 The index often "does not know"

- **Weekends:** about 49.5 hours every week.
- **Holidays:** almost the whole day.
- **Weekdays:** about 1.1% of the time (about 16 minutes per day), mostly in quiet hours.
- A crisis that happens on a weekend or holiday is **not visible** until the market opens. This also applies to token pauses: while the market is closed, pauses are recorded but not assessed.

### A.8 It needs a diligent keeper to press the button

- If nobody calls `update()` for 2 hours, the status becomes Unknown and the counters restart.
- If only an attacker calls it, the attacker chooses the moment that suits them (finding S-6, test `test_A5_MASIH_BERHASIL_…`). An honest bot narrows this gap. The project's bot calls `update()` regularly, every 30 to 60 minutes depending on the gas budget; the contract allows at most one update per 30 minutes. A bot that updates less often than every 30 minutes leaves the attacker more room, and the contract cannot force any bot to run and pays no reward. If the gap between updates grows beyond about 2 hours, the status becomes Unknown and the counters restart.

### A.9 Everything is locked forever

No admin means nobody can abuse it, but also nobody can fix it. If 5 of the 10 data sources die permanently, the switch stays locked in its last state forever (finding S-7, test `test_A6_MASIH_BERHASIL_…`). The same happens if 5 pools become weak permanently while the siren is on: the siren can never turn off again. The only way out is to deploy a new contract. **A contract migration plan must be ready before deployment** (`rencana-pindah.md`).

### A.10 It only sees two signs

The index only sees price discounts and pause status. It does not see the custodian's reserves, audit reports, or news. "Clear" means "no warning sign is visible onchain", not "certainly safe".

### A.11 Token pause history is only 13 weeks long

These tokens have only existed on Base since 25 August 2026. Out of 52,670 pause-status readings (every 30 minutes, including 1,584 weekend points and Labor Day) there was **not a single pause** of TRANSFER, MINT, or BURN. That is why all three are still counted. But pauses shorter than 30 minutes could have been missed, and the issuer can change its habits. If MINT/BURN were someday paused routinely on 5 tokens for 2 hours, the siren would turn on.

### A.12 Dependence on others, and the gas limit

The contract trusts the Chainlink feeds, the B20 tokens, and the Aerodrome pools. If many sources break at once by burning their whole gas allowance, `update()` might not fit in one block (finding R-5, not fixed).

### A.13 Not audited by a third party

The existing audit was done by the author of the contracts with the help of a second reviewer. The fixes in this round were also written by the same author. That is not a substitute for a third-party audit.

---

## Part B — The deposit gate (PintuCuaca)

### B.1 The gate is voluntary

This is the most important point. The gate **cannot prevent** anyone from depositing to Aave. Anyone can call Aave directly without going through the gate. The gate is a seat belt, not a fence.

### B.2 The gate does not know what the rest of the package contains

`cek()` only answers pass or fail. The Spoke address, the reserve number (7), and the approve amount are assembled by the **web application**. Users still have to check what their wallet shows.

### B.3 Only useful with wallets that support atomic packages

With an ordinary wallet that sends transactions one by one, a standalone `cek()` blocks nothing. The application must reject such wallets.

### B.4 A shared intermediary destroys the meaning of the statement

`cek()` and `nyatakanPahamRisiko()` must be called **directly by the user's wallet**, not through a shared intermediary such as Multicall or a router. Otherwise the gate sees the intermediary, and one statement made by anyone through that intermediary counts for all of its users. The contract cannot prevent this; it is a requirement for applications.

### B.5 Through an EntryPoint, a reverted package still pays gas

The operation is recorded as failed, but the wallet still pays gas (far below one cent) and its operation nonce is used. Bundlers usually simulate first and reject operations that would fail. Wallets with passkeys and paymasters have not been tested.

### B.6 The gate inherits every weakness of the index

- **False Alert:** users are asked to sign even though nothing is wrong. The effect is only friction, but it can last a long time (for example over a whole weekend).
- **Undetected crisis:** the siren does not turn on and the gate lets everyone through. **Passing the gate is not a guarantee of safety.**
- **Index not updated:** the switch stays in its last state. If the index is never updated, the gate always lets everyone through.

### B.7 A statement can be older than the situation

A statement is valid for 24 hours. If the siren turns off and then on again within that time, the old statement still counts. Users can also keep extending their statement before it expires, as long as the siren is on.

### B.8 "I understand the risk" is only a record

The contract cannot make sure that someone actually read and understood anything. The risk explanation must be shown well in the web application.

### B.9 Statements are visible to everyone

The statement event is public.

### B.10 It cannot be fixed

There is no admin. If the index is replaced by a new contract, the gate must be redeployed too, because the index address is locked inside it.

### B.11 Not audited by a third party
