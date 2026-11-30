# Audit summary — Custody Weather (IndeksCuaca and PintuCuaca)

Faithful English translation of the Indonesian source `audit-independen.md` (section 0, section 1, and section 9 in full).
Contracts: locked version **v1-locked** (git tag `v1-dikunci`), 24 November 2026.

---

## How "independent" this audit is

**This is not a truly independent audit.** Both contracts were written by the same session that wrote the report. A person who checks their own work tends to miss the same mistakes twice.

To reduce that problem, the review used two tracks:

1. **A "blank" second reviewer:** a separate agent that did not see the conversation, did not read the design documents, and only read the code. It found several things the author had missed. All of its important claims were then proven with tests.
2. **A re-check by the author with an attacker's mindset:** attack tests, EntryPoint-path tests, mutation tests, and matching of addresses against official sources.

Analogy: like a book author asking a new reader to look for mistakes, then re-checking alongside. Better than re-reading alone, but still no substitute for an outside editor. **Before use with real funds, these contracts still need a third-party audit.**

Everything was done on a local computer and a local fork. No mainnet deployment, no real transactions, no real wallet keys or money.

## Original findings (before fixes)

| Severity | Count | Gist |
|---|---|---|
| Critical | 0 | No way was found for the contracts to touch, hold, or lose user funds |
| High | 2 | A false Alert was cheaper than the documents claimed; a false Alert on a Friday holiday could stay locked for about 3 days |
| Medium | 7 | A real Alert could be prevented, switched off, or never turn on; the $5,000 pool requirement could be gamed; the switch could get stuck forever |
| Low | 6 | The gate's statement rules were weaker than claimed; weaknesses in the tests |
| Info | 6 | Mismatches between documents and code, and other notes |

**The good news:** user funds are out of reach of both contracts. Every finding is about **a siren that can be wrong**: sounding without cause, or staying silent when it should sound.

**The bad news:** the siren could be made wrong more easily than the design documents said, in both directions.

---

## Response to the audit (fix round, 24 November 2026)

One round of fixes was done, based on a list from the owner (16 items). No features outside that list were added, except two decisions that were asked and approved by the owner during the fixes: (1) weak pool readings cannot switch the siren off, and (2) a frozen counter only lasts 2 hours.

Everything stayed local: no mainnet deployment, no real transactions, no real wallet keys or money. The contracts remain without an admin, without upgrades, and with no way to receive, move, or use funds.

**Warning about independence.** These fixes were written by the same author as the contracts and the audit above, without a second reviewer. The audit findings above reviewed the **old** code. The current code contains new logic (market-open detection, time-averaged depth, three update classes) that **had not been reviewed by anyone else** at the time of the fixes (see "Second reviewer on the final code" below). A third-party audit is now more necessary, not less.

### Summary

| Mark | Number of findings | Findings |
|---|---|---|
| **FIXED** | 10 | T-1, T-2, S-2, S-3, S-4, R-1, R-3, R-6, I-2, I-3 |
| **ACCEPTED AS A WEAKNESS** | 11 | S-1, S-5, S-6, S-7, R-2, R-4, R-5, I-1, I-4, I-5, I-6 |

"Fixed" does not always mean "fully closed". What remains of each fix is written in the last column of the tables below.

### Response per finding

#### High

| Finding | Mark | Short reason | Honest remainder |
|---|---|---|---|
| **T-1** A median of 5 slices was beaten by 3 seconds of disturbance | **FIXED** | Now 30 slices of 1 minute; of the two middle values, the less-discounted one is used. The audit attack (2 pushes, 3 seconds) no longer has any effect. The "3 spikes" claim in the documents and contract comments was corrected. | The slice-boundary trick still works: 8 two-second pushes per pool per update can still fake it. 4 times more pushes than before, not impossible. |
| **T-2** A false Alert on a Friday holiday locked for about 3 days with 3 pools | **FIXED** | Three layers: (1) Alert needs at least 5 stocks; (2) the market is considered closed if fewer than 2 feeds updated in 4 hours; (3) weak pools do not shrink the denominator. The audit scenario now fails. | The vulnerable window narrowed from about 8.6 hours to about 2.9 hours (at most 4 hours); it did not disappear. With 5 pools pushed down in the first 4 hours, a false Alert can still turn on and stay locked until Monday. |

#### Medium

| Finding | Mark | Short reason | Honest remainder |
|---|---|---|---|
| **S-1** Preventing Alert from turning on is cheap | **ACCEPTED AS A WEAKNESS** | Not on the list of fixes, so not touched. | Disturbing 1 of every 4 updates is still enough. The cost rose slightly: "bringing prices back to normal" now means holding normal prices for 15 of the 30 minutes. Later formally accepted by the owner (see below). |
| **S-2** A real crisis is invisible, or the real Alert switches itself off | **FIXED** (3 of 4 points) | (a) The worst pools no longer drop out of the count, and weak pools cannot switch the siren off. (b) Pauses are read separately from the official price while the market is open. (c) Missing data freezes the counter toward Alert instead of restarting it. | (a) If pools are drained **before** the siren turns on, the siren does not turn on. (b) While the market is closed, pauses are still not assessed. (d) A crisis that starts on a weekend is still only visible on Monday: accepted. |
| **S-3** The $5,000 requirement could be gamed within one transaction | **FIXED** | The instantaneous balance was replaced by a 30-minute time-averaged depth from `observe()`. Proven against a real Aerodrome pool: injecting 1,000 times the liquidity in one transaction did not change the depth. | A small amount of capital in a narrow price range held for a full 30 minutes can still make a dead pool look deep. No longer free and instant. |
| **S-4** 3–4 pools were enough when few stocks were fresh | **FIXED** | Alert needs at least 5 stocks with a warning sign (absolute count), and weak pools stay in the denominator. | None. |
| **S-5** A false Alert on Friday night is locked all weekend | **ACCEPTED AS A WEAKNESS** | Direct consequence of the decision "Alert stays on through the weekend". | It now needs 5 pools and more than half the time; the effect (51.5 hours locked) is the same. |
| **S-6** Without a keeper, an attacker chooses when the index looks | **ACCEPTED AS A WEAKNESS** | Cannot be forced by the contract; needs a reliable bot. | A disturbance "just before the update" must now cover 16 of 30 minutes (before: a few seconds). |
| **S-7** The switch can get stuck forever | **ACCEPTED AS A WEAKNESS** | Consequence of "no admin". | A contract migration plan must be prepared before deployment. |

#### Low

| Finding | Mark | Short reason | Honest remainder |
|---|---|---|---|
| **R-1** "Next block" was only 200 milliseconds | **FIXED** | Replaced by a 60-second delay. | 60 seconds is still short; it separates two actions, it does not guarantee that the person reads anything. |
| **R-2** Shared intermediary | **ACCEPTED AS A WEAKNESS** | Cannot be prevented by the contract. Written as a requirement for applications in the design document and in the contract comments. | An application that breaks this requirement makes the statement meaningless. |
| **R-3** Renewing a statement locked the user out | **FIXED** | The activation time of a still-valid statement is kept. | Renewing also extends the validity (the author's interpretation, later approved by the owner). |
| **R-4** Through an EntryPoint, a reverted package still pays gas | **ACCEPTED AS A WEAKNESS** | A property of the EntryPoint; the cost is far below one cent. | — |
| **R-5** The worst-case gas limit exceeds one block | **ACCEPTED AS A WEAKNESS** | Needs many sources to break at once. Not on the list of fixes. | The sum of gas allowances is still about 38 million for 10 stocks. A normal `update()` is now about 9.5 million gas (24% of a block). |
| **R-6** Weaknesses in the tests | **FIXED** | All six surviving mutations are now caught. Every revert test names its expected error. There is a fuzz test for the switch logic. Fork tests are pinned to one block, use the real IndeksCuaca, and check results automatically. Skipped fork tests show as [SKIP]. `DaftarSaham.semua()` is now used by Solidity code. | A deployment script has not been written (not on the list). In many mock tests, the normal official price is still taken from the contract's own calculation; the independent comparisons are two price-formula tests and the fork tests against real feeds. |

#### Info

| Finding | Mark | Short reason |
|---|---|---|
| **I-1** The gate lets everyone through if the index is never updated | **ACCEPTED AS A WEAKNESS** | By design. "Passing the gate" is not proof of safety; written in the documents. |
| **I-2** ETH can be forced in | **FIXED** | What was fixed is the claim: it now says "has no way to receive, move, or use funds" in the documents and contract comments. |
| **I-3** Mismatches between documents and code | **FIXED** | All ten rows of the I-3 table were corrected in the design and technical documents. |
| **I-4** Things the contract does not check | **ACCEPTED AS A WEAKNESS** | Pool factory, feed pairing, and sequencer are still not checked in the contract. Feed and pool pairing is now checked automatically in the fork tests (prices must be close). |
| **I-5** Suspicions that could not be confirmed | **ACCEPTED AS A WEAKNESS** | Routine MINT/BURN pauses: checked over 13 weeks of history (52,670 readings, including weekends and Labor Day) and **not a single pause was found**, so all three pause types are still counted. But pauses under 30 minutes could be missed and the history is short. The suspicion about multipliers or reverse splits still cannot be confirmed. |
| **I-6** The gate remains voluntary | **ACCEPTED AS A WEAKNESS** | Consequence of "the gate never touches funds". |

### Attack tests: before and after

Before the fixes, a passing test meant the attack succeeded. Now every test names its result: **GAGAL** (the attack no longer works), **LEBIH_MAHAL** (more expensive), or **MASIH_BERHASIL / MASIH_BERLAKU** (still works / still applies — accepted as a weakness, and kept as a test so nobody thinks it is closed).

| Attack | Before | Now |
|---|---|---|
| A1 prevent Alert by disturbing 1 of 4 updates | succeeded | **still succeeds** |
| A2 false Alert on Friday night locked 51.5 hours | succeeded | **still succeeds** (needs 5 pools) |
| A3 4 stale feeds, 3 pools enough | succeeded | **fails**; needs exactly 5 pools |
| A4 withdraw liquidity from 4 pools, 3 pools enough | succeeded | **fails** |
| A5 updates 2 hours apart without a keeper | succeeded | **still succeeds**, but a 15-minute disturbance is no longer enough |
| A6 permanently missing data, switch stuck | succeeded | **still succeeds** |
| A7 index not updated, gate always passes | applied | **still applies** (by design) |
| A8 statement, then check one block later | passed | **fails** (rejected for 60 seconds) |
| A9 ETH forced in | applied | **still applies**; claim corrected |
| B1 median beaten by 3 seconds of disturbance | succeeded | **fails**; the 8-pushes-per-pool version still succeeds |
| B2 dead pool inflated for an instant | succeeded | **fails** (also proven on a real pool) |
| B3 real Alert switches off when the worst pools are abandoned | succeeded | **fails**; but if pools are drained before Alert turns on, the siren does not turn on |
| B4 Friday holiday, false Alert with 3 pools locked 69 hours | succeeded | **fails**; the version with 5 pools in the first 4 hours still succeeds (locked 70 hours) |
| B5 paused token with a stale feed not counted | succeeded | **fails** while the market is open; still applies while it is closed |
| B6 shared intermediary | succeeded | **still succeeds** (requirement for applications) |
| B7 renewing a statement locks the user out | succeeded | **fails** |
| EntryPoint: deposit one block after the statement | passed | **fails** (rejected for 60 seconds) |

Count: of 16 attacks (A1–A9, B1–B7), **8 now fail** (A3, A4, A8, B1, B2, B3, B4, B7), **1 fails while the market is open** (B5), and **7 still succeed or still apply** (A1, A2, A5, A6, A7, A9, B6). Of those that fail, three have a more expensive version that still succeeds (B1, B3, B4).

### New weaknesses created by the fixes

The fixes closed some gaps and opened others. They are written here so there are no surprises.

| New weakness | Origin | Evidence |
|---|---|---|
| **C1.** A party that controls almost all active liquidity of a pool can "blind" that stock by withdrawing its funds for 60 seconds every 30 minutes. Blinding 2 of 6 falling stocks is already enough to stop the siren from turning on. | Fixes 2 + 5 (harmonic average + "weak = not discounted") | test `test_C1_MASIH_BERHASIL_…` |
| A pool drained by panic selling becomes "weak" and counts as "not discounted". If that happens before 4 updates, the siren does not turn on and the status can look Clear. | Fix 5 | test `test_B3b_MASIH_BERHASIL_…` |
| Depth measures liquidity around the current price, so it can be raised with a small amount of capital in a narrow range held for 30 minutes. | Fix 2 | fork test (+30 minutes) |
| The index "does not know" more often on weekdays: 1.11% of the time (before: 0.65–0.75%). | Fix 3 | 16 weeks of data |
| `update()` is about 2.5 times more expensive: about 9.5 million gas, about $4.6 per trading day (before: about $1.8). | Fix 1 | `script/uji-fork.sh` |
| A frozen counter can join 3 danger updates with 1 danger update up to 2 hours later. | Fix 7 | test `test_P7_BekuTepat2Jam_MasihLanjut` |

Weak pools **cannot** be used to turn the siren on (test `test_C2_GAGAL_…`).

### Mutation testing after the fixes

The contracts were deliberately broken in a temporary copy, one line at a time, and then all local tests were run. There were 65 breakages: 52 in the index and 13 in the gate, covering all old rules and all new fixes.

**Result: 65 caught, 0 survived.** (In the audit, R-6: 31 of 37 caught.)

Honest notes:
- In the first pass of this mutation run, **one new breakage survived**: the exact depth-threshold boundary inside `update()` (only the read function was tested). It was closed by merging the logic into one function and adding one test, and then all 65 breakages were run again.
- Mutation testing only proves that the tests are sensitive to these 65 breakages. It does not prove that the contracts are free of mistakes.

### What still holds

- Thin pools: the siren can still be played by a well-funded party, in both directions.
- This index is a warning light. Do not use it for automatic decisions that harm people.
- User funds are still never within reach of either contract.
- A third-party audit is still needed, now of the changed code.

### Second reviewer on the final code

After the fixes were finished, one "blank" second reviewer (who did not see the conversation and only read the code and design documents) was asked to look for mistakes in both final contracts. It changed nothing.

**Result: no high, medium, or low severity mistakes found.** It checked numeric boundaries, decoding of the pool response, the median for both pool orientations, the depth calculation (including cumulative values that wrap around zero), the Alert switch logic, the gate's statement rules, and the absence of any path to funds. Four info-level notes, all **accepted without code changes**:

| Note | Explanation |
|---|---|
| The `GasKurang` guard could be bypassed if a pool is a "clone" contract and its history read needs about 1.6 million gas or more | Real reads cost 0.5–0.8 million gas. In every trial the update still reverted completely. Worst case: the last stock in the list is recorded as a weak pool reading for one update. |
| A token whose pause status can only be partly read drops out of the count | Matches the written rule ("pause status readable"). |
| The gate constructor can fail without the `IndeksTidakSah` message if the index address replies with too-short data | Only at deployment; no effect afterwards. |
| The "stock = token0" branch is not used by the real list (USDC is always token0) | That branch is only tested with mock pools; according to the review, it is correct. |

The same limit applies as above: this reviewer helps, but it is not a substitute for a third-party audit.

### Owner's final decision: contracts LOCKED (24 November 2026)

The owner decided the eight remaining open items. With that, both contracts are **locked** at the version tagged in git as **`v1-dikunci`** (v1-locked). From now on only proven bug fixes are allowed; no design changes.

| No | Item | Decision | Related finding |
|---|---|---|---|
| 1 | 2 feeds within 4 hours | Approved | T-2 |
| 2 | Depth threshold $2,500 | Approved | S-3 |
| 3 | MINT and BURN still counted | Approved | I-5 |
| 4 | Renewing a statement extends validity by 24 hours | Approved | R-3 |
| 5 | Preventing the siren from turning on is still cheap | **Accepted as a weakness.** The documents state that the score and the number of stocks with a warning sign stay visible while the siren is prevented | S-1 |
| 6 | Pools drained before the siren turns on | **Accepted as a weakness**, on condition that the web interface must show the number of weak pool readings next to the status | S-2, new weakness above |
| 7 | Cost of `update()` (fork estimate before deployment: about $4.6 per trading day at 48 updates) | The project's bot calls `update()` regularly during the competition, every 30 to 60 minutes depending on the gas budget (on mainnet about 0.000052–0.000057 ETH per update, roughly 23–46 updates per trading day). The contract allows at most one update per 30 minutes. Evaluated afterwards | S-6 |
| 8 | Keeper bot and contract migration plan | Next phase; plan written in `rencana-pindah.md` | S-6, S-7 |

**S-1 is now formally accepted** by the owner. What limits its effect: the attack only holds the switch. The score and the number of stocks with a warning sign are still recorded as they are on every update (proven by test `test_A1_MASIH_BERHASIL_…`: a score of 60 and 6 stocks with a warning sign are still recorded on 18 of 24 updates).

**Still open after locking** (not matters for the contracts):
- a third-party audit of the locked code;
- the keeper bot (decisions 7 and 8);
- a web interface that meets the obligations of decisions 5 and 6;
- a deployment script;
- the decision to deploy to mainnet itself.
