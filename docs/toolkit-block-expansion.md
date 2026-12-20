# Toolkit and BLOCK expansion register

**BLAQUE BAUX · Product review · 19 December 2026**

Start with a question that a researcher can settle with the inputs at hand. A daily return file can reveal dependence on a few winning days. It cannot show whether an order would have filled. An option payoff can show a loss at expiration. A path through several expirations also needs rules for what happens after assignment.

The first release connects a return audit with an editable options position. The register below keeps the original candidates and expands the set of questions the platform can answer. The Phase II and III rows have local illustrative previews. The institutional examples use simplified terms. A separate local service enforces the demonstration policies. The other rows retain their original planning status unless the requirements record says otherwise. A row can represent a new calculation, a new interface for existing research or an extension of a published check.

## Toolkit · 40 research questions

I, II and III identify the earliest proposed product phase. The first 16 rows preserve the original shortlist. The next 24 extend it. The [requirements](toolkit-block-requirements.md) define the first implementation and release conditions.

| ID | Phase | Tool | Required comparison or deliverable |
|---|---|---|---|
| T01 | I | Execution Reality | Compare declared fills with the next executable quote, delays, partial fills and spread shocks. Report unfilled notional separately. |
| T02 | II | Survivorship audit | Reconcile today's members against historical membership and delistings. Show excluded names and return differences. |
| T03 | II | Data vintage | Replay releases as first available and as revised. List signal changes with release timestamps. |
| T04 | I | Ruin probability | Estimate breaches of explicit wealth floors under stated resampling, withdrawal and funding assumptions. Include uncertainty. |
| T05 | II | Walk-forward explorer | Plot training, purge, embargo and test windows. Report only unseen predictions in the combined score. |
| T06 | I | Drawdown recovery | Locate peak, trough and recovery. Report unresolved spells separately. |
| T07 | II | Regime dependency | Attribute gains and time at risk to regimes known at the time. Flag small samples. |
| T08 | II | Crowding | Stress correlated exits with ownership or short-interest data and lag disclosures. |
| T09 | II | Strategy DNA | Explain returns using a stated factor set. Compare out-of-sample replication cost and residual risk. |
| T10 | II | Liquidity stress | Show liquidation time and price impact versus participation caps and stressed volume. |
| T11 | I | Benchmark challenge | Compare compounding on matched dates. Add risk-matched comparisons only when the scaling rule is explicit. |
| T12 | II | Performance drift | Freeze a baseline and evaluate later research windows with alert history and false-positive checks. |
| T13 | I | Sequence risk | Reorder blocks of returns and compare drawdowns and withdrawal survival. |
| T14 | II | Capital efficiency | Compare P&L per unit of cash, margin and stressed collateral, naming the denominator. |
| T15 | II | Strategy interaction | Recompute portfolio exposures, tail loss and turnover with and without an allocation. |
| T16 | II | Reverse stress | Search a declared shock set for a specified loss. Return an infeasible flag if the search finds none. |
| T17 | I | Data integrity | Reject duplicate dates, ambiguous units and non-finite values. Expose missing coverage and suspicious gaps. |
| T18 | I | Best-day dependence | Replace the strongest observations with cash at a stated rate. Show how much compounded return remains. |
| T19 | I | Cost sensitivity | Apply a one-way cost to submitted traded notional and show the change in terminal wealth. |
| T20 | I | Drawdown budget | Track observed loss against a user-set tolerance. Report first breach and time outside tolerance. |
| T21 | I | Tail loss | Show empirical average loss in the worst 5% of periods, tail count and worst date. |
| T22 | I | Split stability | Contrast chronological halves or a fixed cutoff. Label this descriptive unless the cutoff was frozen in advance. |
| T23 | I | Cost break-even | Solve for one-way fees that consume compounded gains. Handle zero turnover and already negative runs. |
| T24 | I | Loss streaks | Compare the longest losing run with total underwater time. Treat zero returns consistently. |
| T25 | II | Dividend and split audit | Reconcile raw and adjusted histories with dividends and split records. Catch double-counted distributions. |
| T26 | II | Calendar alignment | Check time zones, holidays, daylight saving and market-close ordering before joining multiple venues. |
| T27 | II | Stale prices | Identify repeated marks and excess zero-return runs. Recompute risk at lower sampling frequencies. |
| T28 | II | Borrow availability | Re-run short positions with locate failures, fee spikes and recalls. Report blocked exposure. |
| T29 | II | Rebalance timing | Shift the execution calendar through allowed dates. Compare dispersion after costs. |
| T30 | II | Event dependence | Remove or isolate earnings, macro announcements and index changes using point-in-time event clocks. |
| T31 | II | Exposure-matched placebo | Randomize eligible names while holding sector, beta and turnover bands fixed. Report unmatched periods. |
| T32 | II | Threshold sensitivity | Vary entry and exit thresholds together and expose discontinuities in trade count and net P&L. |
| T33 | II | Stop-order ambiguity | Bound intrabar fills when a stop and target are touched in the same bar. Require finer data to resolve ordering. |
| T34 | II | Model disagreement | Compare a challenger against a frozen baseline using identical data, split and cost versions. |
| T35 | II | FX attribution | Decompose local, currency, interaction and hedge effects and reconcile to base-currency return. |
| T36 | II | Forecast calibration | Compare forecast probabilities with observed frequencies and a base-rate control, including bin counts. |
| T37 | III | Margin cascade | Reprice collateral over a path of shocks. Report first funding deficit and the forced-sale sequence. |
| T38 | III | Counterparty concentration | Aggregate exposures by legal group and enforceable netting set. Separate disputed and missing agreements. |
| T39 | III | Independent valuation | Compare two governed valuations at a common timestamp. Explain input, model and residual differences. |
| T40 | III | Research change audit | Replay two releases with a frozen dataset and attribute differences to data, code and assumptions. |

T17 through T24 are particularly useful for an individual analyst. T25, T26 and T33 address errors that ordinary return statistics cannot detect. T37 through T40 use fictional examples in the local review. Production use requires operational records and institutional permissions.

## BLOCK · the strategy queue

The reference catalog lists **120 entries in seven classes**. The builder has a separate template inventory. A template is a starting position, a variant changes a parent structure, and a lifecycle rule changes the position over time. Keep those counts separate. A new public catalog record requires a stable ID, parent or related strategy, contract terms, example, cash flows, material failure path, evidence status and review. Search names such as “iron fly” as aliases. Treat zero days to expiry as a time setting.

### Phase I · single-expiry templates and lifecycle education

| Family | Initial template or follow-up | Test that should distinguish it |
|---|---|---|
| Single legs and stock | Long and short calls and puts, cash-secured put, covered call, protective put, protective collar | Expose stock units, collateral, expiration outcome and upside or downside limits. |
| Vertical spreads | Bull call, bear put, bull put, bear call | Compare credit and debit alternatives at matched strikes and size. |
| Two-sided volatility | Long and short equity straddles and strangles | Plot both tails and explicitly mark unlimited upside liability. |
| Wings | Long call butterfly, iron butterfly, iron condor, broken-wing butterfly, Jade Lizard | Show asymmetric worst cases and every break-even, including zero-P&L intervals. |
| Ratios and synthetics | Call and put ratio backspreads, synthetic long and short stock, long box | Verify tail slopes, cancellation and fixed settlement after premiums. |
| Portfolio overlays | Put spread collar, covered strangle, call spread risk reversal, put spread protection | Compare against the unhedged holding and explain which downside risk returns. |
| Lifecycle | Wheel, diagonal, long-dated call with a short near-term call, conversion and reversal | Model ownership, financing, early assignment and the remaining option. Separate date-dependent positions from the initial templates. |

### Phases II and III · cross-asset research retained from the shortlist

| Phase | Family | Scope and evidence to collect |
|---|---|---|
| II | Volatility | Dispersion, gamma scalping, volatility arbitrage, skew, term structure, VIX calendars, earnings volatility, tail hedges and delta-hedged books. Require synchronized surfaces and hedge timestamps. |
| II | Rates | Curve steepeners, flatteners, DV01-neutral butterflies, swaption calendars and futures hedges. Show residual exposure to parallel shifts. |
| II | FX and commodity | Carry baskets, triangular cross rates, currency-hedged equity, spark, clean spark, clean dark and intercommodity spreads. Align currencies, locations, units and delivery dates. |
| II | Digital assets | Perpetual funding, cash-and-carry and volatility structures. Record venue, funding clock, collateral currency and outage assumptions. |
| III | Volatility contracts | Correlation, corridor variance and forward variance swaps. Specify observation conventions, disruption events and replication limits. |
| III | Credit and convertibles | Bond-CDS basis, capital structure arbitrage, credit curves, convertible arbitrage and hedging. Resolve issuer priority, default and borrow. |
| III | Treasury and funding | Treasury basis, cheapest-to-deliver, repo, reverse repo, securities lending and box financing. Include delivery options, haircut, funding roll and settlement. |
| III | Municipal and structured | Muni-Treasury relative value, tender option bonds, muni curves, reverse convertibles, buffered notes, principal protection and worst-of baskets. Specify issuer, call schedule, waterfall and recovery. |

### Further additions · 24 cases beyond the original shortlist

Use these as acceptance scenarios for the shared engine. Each pair has a different source of risk.

| IDs | Phase | Candidate pair | Critical contrast |
|---|---|---|---|
| B01 / B02 | I | Covered strangle · call spread risk reversal | Additional stock acquisition versus capped participation above a short call. |
| B03 / B04 | I | Put spread hedge on stock · stock repair spread | Partial protection versus extra upside calls financed by a ratio. |
| B05 / B06 | II | Double calendar · double diagonal | Hold maturity structure fixed and vary strikes. Mark the surviving expiry. |
| B07 / B08 | II | Call ladder · put ladder | Identify where the excess short option adds loss and distinguish the two tails. |
| B09 / B10 | II | Capped put-write · laddered buy-write | Compare downside protection cost with staggered roll timing. |
| B11 / B12 | II | Earnings calendar · forward-start straddle | Isolate announcement variance from a future strike reset. |
| B13 / B14 | II | Beta-weighted index hedge · sector-matched basket hedge | Compare hedge slippage under sector divergence and correlation shocks. |
| B15 / B16 | II | Equity futures roll · dividend futures strip | Separate financing and implied distributions through time. |
| B17 / B18 | II | Grain calendar butterfly · power peak/off-peak spread | Compare delivery curvature with hour-weighted load risk. |
| B19 / B20 | III | Inflation breakeven · inflation curve spread | Separate real yield, index lag, seasonality and tenor exposure. |
| B21 / B22 | III | Mortgage dollar roll · swaption hedge of mortgage convexity | Expose delivery differences and conditional prepayment. |
| B23 / B24 | III | CDS index versus constituents · tranche delta hedge | Reconcile basis, correlation and losses after a constituent defaults. |

## Investment order and review

1. Make the first audit and templates useful without accounts, live feeds or external computation. Measure whether a reviewer can reproduce an export and explain a changed result.
2. Add lifecycle views, supported input schemas and stress tests. Do not allow a static expiration chart to stand in for multiple expiries or a path through assignments.
3. Fund data-dependent studies once coverage, permitted use and historical timestamps are confirmed. Release educational examples separately from any historical result.
4. Review completion, repeat use and paid conversion separately from forecast accuracy or investment performance. A strategy earns no evidentiary status from popularity.

## Additional Phase III comparisons

Follow the timing of collateral sales and FX receipts in [Cross-currency settlement](/toolkit/replay/#settlement). Extend the mortgage roll with the monthly [Mortgage cash flows](/toolkit/replay/#prepayment) ledger. Compare a fixed tranche hedge with [Credit hedge sensitivity](/toolkit/replay/#dependence) at several default probabilities. These extend the questions already registered. The BLOCK library stays at 120 reference entries. The seven institutional Replay examples and 27 institutional BLOCK studies can also be submitted to the optional local review desk.

## Reference points

- [Toolkit](https://www.blaquebaux.com/toolkit/), [BLOCK](https://www.blaquebaux.com/block/), [Capstone variations](https://www.blaquebaux.com/capstone/#variations) and the [research record](https://www.blaquebaux.com/corpus/) establish the public baseline.
- [ALFRED](https://alfred.stlouisfed.org/) describes dated vintages. [OIC](https://www.optionseducation.org/news/june-key-takeaways-the-wheel-strategy-and-credit-spreads) covers the Wheel and credit spreads.
- [Cboe dispersion](https://www.cboe.com/us/indices/dispersion/), [CME Treasury spreads](https://www.cmegroup.com/education/courses/understanding-futures-spreads/trading-the-treasury-yield-curve) and [Cboe box spreads](https://www.cboe.com/insights/posts/spx-box-spreads-what-every-advisor-should-know) provide method references. Data access and reuse rights require separate confirmation.
