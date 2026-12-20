# Backtest Audit and BLOCK Strategy Builder

**BLAQUE BAUX · Quantitative Intelligence for Finance**

**Implementation requirements · 19 December 2026 · Review branch**

A researcher should be able to test a return history, explain what changes the result and construct an options position whose gains and losses they can verify. Start with local calculations. Add historical replay after securing usable point-in-time data. Introduce institutional controls before handling shared client work.

[Expansion register](toolkit-block-expansion.md) · [Public evidence policy](../evidence/index.html) · [Release conditions](../evidence-readiness.json)

## Scope and status

| Release | Primary user and outcome | Entry and exit conditions |
|---|---|---|
| I · Individual research | An analyst imports returns and challenges the result. An options user builds a position and inspects its payoff. | Start with illustrative data. Deliver the initial review scope below, then complete execution, risk and lifecycle requirements before calling Phase I complete. |
| II · Professional research | A portfolio researcher compares alternatives on aligned, reproducible historical data. | Require frozen inputs, permitted use, model review and repeatable Phase I exports. Exit after out-of-sample, cross-asset, replay and monitoring tests pass. |
| III · Institutional operations | A risk team reproduces a result, reviews exceptions and controls access across organizations. | Require legal, security, data and operational approvals for the affected service. Exit after isolation, recovery, independent reproduction and incident exercises. |

The initial review scope is A01–A07, B01–B06, B10–B12, S01–S05 and S07. The Phase II and III sections record the additional local previews. Other work remains planned. Technical acceptance is separate from public launch, commercial approval, fund use and validation of an investment thesis.

## Shared requirements

| ID | Requirement | Acceptance evidence |
|---|---|---|
| S01 | Retain the site's generated navigation, research identity and evidence policy. Provide links on both parent pages and between applications. | Both routes resolve from their parent. Existing research and catalog remain available. Tests verify generated markup. |
| S02 | Run locally by default. No network transfer of positions, returns or derived research. No telemetry or automatic persistence. The fictional alert review supports an explicit device checkpoint and deletion. | Import and edit with the network blocked after page load. Refresh starts with an example. Reject oversized files before reading. |
| S03 | Distinguish fictional, user-supplied, calculated, modeled and untested results. | Labels remain visible in the interface and exports. No trade buttons, suitability assertions, live track record, market quote or general approval score. |
| S04 | Support small screens, keyboard navigation, focus visibility, non-color signals and a numerical alternative to graphics. | Test phone and desktop widths, invalid inputs, resize and the full keyboard workflow. Charts must not require WebGL. |
| S05 | Make every saved result traceable. | Explicit local export includes model version, input units, assumptions, limitations and sufficient data to replay. No automatic uploads. Warn when the file includes user rows. |
| S06 | Keep evidence boundaries across applications. | Only time-indexed returns may enter an audit. A grid of terminal prices cannot be submitted as a time series. Proposed integrations must preserve timestamps and source labels. |
| S07 | Explain the purpose of each result, its interpretation and its limits at the point of use. | Include matched-period context in Tracker, factor and goal interpretation in Analysis, stage and evidence labels in Corpus and Bumble, and reading guidance for each Labs experiment, Toolkit check and Capstone view. Preserve compact reading and the original calculations. |

## Phase I · Backtest Audit

**Route**  `/toolkit/audit/`

**User story**  A researcher with daily returns wants to know how drawdowns, a few strong days and estimated trading costs shape the outcome.

| ID | Acceptance requirement | Verification |
|---|---|---|
| A01 | Supply a reproducible fictional series, downloadable CSV and local file import. Accept UTF-8 CSV up to 2 MiB with 2 to 20,000 sorted daily observations. Require date and return, allow benchmark and turnover. | Valid quoted fields and CRLF work. Reject duplicate or descending dates, unknown or duplicate headers, mixed units, blanks, invalid dates, losses beyond 100%, non-finite values and negative turnover. Name the offending field or line. |
| A02 | Compound from initial wealth 1. Display cumulative return, annualized volatility, zero-rate Sharpe, peak-to-trough loss and recovery. | A gain of 10% followed by a loss of 10% gives a cumulative loss of 1% and a drawdown of 10%. Include losses on day one. Flat samples have no Sharpe. |
| A03 | Compare an optional aligned benchmark. Apply user-selected basis points once per unit of one-way turnover. | No turnover means no cost estimate. A 0.5 turnover fraction at 10 bp costs 0.0005 of wealth. Solve for the total fee that reduces compounded return to zero. Refuse a scenario below a total loss. Label gross versus adjusted results. |
| A04 | Show date coverage, path, peak, trough, first recovery if any, time underwater, loss budget, best-day dependence, tail average, loss streaks and split sensitivity. | Include the starting point. Replace the best days with 0% without reordering. Give the tail sample size. Non-recovery remains open. Distinguish a chronological comparison from out-of-sample testing. |
| A05 | Provide data-specific findings and untested states. | A return-only file cannot certify execution, signal timing, overfitting, historical membership or trial counts. Flag short series, gaps and zero variation. |
| A06 | Export a replayable review and provide print support. | Source rows, assumptions and numeric results match the current calculation. Invalid or pending files cannot export the previous result under a new name. |
| A07 | Explain the formulas and limitations near the results. | Users can identify the trading calendar assumption, observation count, missing dates, zero-rate assumption and sample treatment without leaving the page. Each finding explains why it matters by default. Compact mode hides explanations on screen and retains them in print and exports. |
| A08 | Extend ingestion to trades, positions and dated signals through distinct mapping steps. | Require price, side, time zone, currency and quantity where applicable. Reconcile cash and inventory. Keep unsupported tests disabled. |
| A09 | Deliver execution replay and extend the initial turnover-based cost break-even to individual fills. | Use executable quotes or label a scenario. Vary delays, spread, impact and partial fills. Verify trade-by-trade reconciliation and a no-solution case. Reproduce T01, T23 and T33 fixtures. |
| A10 | Add drawdown and wealth-floor simulations with block resampling. | Display seed, horizon, block length, trial count, withdrawal policy, floor definition and uncertainty. Compare with the observed path. Preserve open recovery spells. Repeated seeds reproduce results. |
| A11 | Support graduated evidence from existing statistical methods. | Only run lookahead checks with signal logic, multiplicity corrections with a trial history, and overfitting comparisons with appropriate candidate panels. Compare each port against frozen reference tests before release. |

### Interpretation contract

The nine findings must reflect the current data, dates and assumptions. Explain fee effects in dollars per $100 invested, distinguish a gain from a relative lead, and describe a smaller loss as a loss. If a benchmark is present, group matching dates by its positive, negative and zero returns. Within each group show both arithmetic mean daily returns and the number of dates. Apply extra trading costs only to the portfolio. Skip empty groups and explain one-sided histories. These groupings cannot verify a bull or bear market. The test period, portfolio goal and risk match all matter.

For the fictional sample at 5 bp, the portfolio gains 5.32% and the benchmark loses 7.57%. At 20 bp both lose money, with the portfolio losing less. Check both cases and a missing benchmark. See [FINRA on benchmark selection](https://syndication.finra.org/content/key-concepts-return-and-rate-return) and [Investor.gov on investment fees](https://www.investor.gov/sites/default/files/ib_fees_expenses.pdf).

### Daily return contract

Use an ISO calendar date and a simple daily return, expressed as a decimal or with an explicit percent sign consistently within each column. Turnover is the sum of absolute traded value divided by starting wealth for that observation. A half-turn is 0.5. No interpolation or silent sorting. A gap notice identifies dates for investigation without assuming an exchange calendar. Zero cost preserves the original series. Apply additional costs only when appropriate for the supplied data.

Use 252 observations per year and sample standard deviation. Annualize volatility by the square root of 252. Sharpe is mean daily return divided by daily sample deviation times that factor, with zero risk-free return. Annualization assumes compatible sampling and omits serial dependence. Compute drawdown against the running high including starting wealth. At zero wealth, the series stays at zero and a subsequent return needs a new capital base. Count the worst ceiling of 5% of observations, at least one. See [Sharpe's discussion of time dependence](https://web.stanford.edu/~wfsharpe/art/sr/sr.htm).

## Phase I · BLOCK Strategy Builder

**Route**  `/block/builder/`

**User story**  A researcher wants to change one option leg and see which loss, break-even or exposure changes, both today and at expiration.

| ID | Acceptance requirement | Verification |
|---|---|---|
| B01 | Provide at least 20 named, editable single-expiry starting positions. Support 1 to 8 signed call, put or stock legs on one underlying. | Add, remove, reset, change side, instrument, strike, quantity and premium or cost basis. Distinguish contracts from shares. Reject empty, non-finite or invalid inputs. |
| B02 | Calculate entry cash flow, expiration P&L, all break-evens and extrema for nonnegative terminal prices. | Include all strikes and zero. Derive unbounded tails analytically. Show intervals where a hedge cancels exactly. Report bounded loss and profit from the whole domain, independently of chart zoom. |
| B03 | Provide a leg-by-leg scenario and aggregate P&L. | Contributions sum to the total before rounding. Cover a long call, a vertical, a collar, a short call, a box and cancelling legs. Account for stock shares separately. |
| B04 | Provide a rotatable surface over underlying price and remaining days with a linked two-dimensional slice. | Changing spot scenario, days, volatility or legs updates the view. Indicate the selected point, axes and zero boundary. Use the same model for tables, charts and exports. Include keyboard rotation and a reset. |
| B05 | Model only the supported European approximation before expiry. | Positive time uses Black-Scholes with a disclosed flat volatility, interest rate and dividend assumption. Zero time uses intrinsic value. Compare to reference values and verify put-call parity. Flag exercise and liquidity limits. |
| B06 | Export and reopen a scenario locally. | Preserve terms, assumptions, signed units and numeric results. Recalculate imported files, reject malformed data and ignore supplied output values. No real quotes or brokerage integration. |
| B07 | Add position Greeks and benchmark hedges. | Label units per share, per contract and per book. Cross-check analytic sensitivities against finite differences and handle expiration discontinuities. |
| B08 | Add multi-expiry and assignment paths. | Track cash, collateral, inventory, dividends and residual options through the Wheel, diagonal and conversion examples. Show two identical ending prices with different interim outcomes. |
| B09 | Publish reviewed strategy entries and comparisons. | Provide payoff examples, contract style, maximum loss or uncertainty, practical risks and links to parent entries. Deduplicate aliases. Catalog counts change only after review. |
| B10 | Explain every Builder template and BLOCK reference entry in plain language. | Show structure, likely use, risk and chart reading. Verify three clickable expiry outcomes per template against calculated totals. Keep dollar risk visible in compact mode. Recompute explanations after edits and imports. |
| B11 | Link every reference entry to one interactive Builder model, keep the existing options and support search by name, asset or family. | Reconcile all 120 library IDs. Ten use the leg editor and 110 use term-driven scenarios. Retain the 22 additional positions and existing position file format. |
| B12 | Identify the unit, viewpoint, scenario assumptions and exact time period for each calculation. | Check two independent inputs, three clickable cases, risk commentary, a chart, a 2D comparison and a cash or quantity breakdown for each model. Test caps, trigger equality, recovery, currency conversion, delayed exercise and invalid imports. |

### Reading a position

Each of the 32 editable option templates has three sample expiry prices. Explain the selected day and the same price at expiry, identify the main contributing legs, and keep a numeric alternative to both charts. Prices and volatility are assumptions. The plotted surface represents profit or loss, with no probability attached to its height. Use a custom description after any structural edit. Reopening a file must ignore supplied commentary and derived results.

The Builder and library share one catalog. All 120 entries open their matching calculation. The reference page retains the shape or settlement diagram as a quick introduction. The 39 entries that previously had generic examples use the same starting terms and calculations as the Builder. The remaining 81 entries keep separate illustrations with labeled terms. Only the starting strategy transfers between pages. The worked long call uses a $6 example premium per share. The linked Builder uses its own editable sample prices.

The educational examples draw on the Options Industry Council’s [profit and loss diagrams](https://www.optionseducation.org/getcontentasset/69e25d84-d06d-4073-82dc-37c87e3d8aeb/dfc3d011-8f63-43f6-9ed8-4b444333a1d0/understanding-profit-loss-graphs.pdf), [cash-secured puts](https://www.optionseducation.org/strategies/all-strategies/cash-secured-put), [stock repair](https://www.optionseducation.org/strategies/all-strategies/stock-repair) and [covered strangles](https://www.optionseducation.org/strategies/all-strategies/covered-strangle-covered-combination). Reference mechanics include the [OCC description of total return payments](https://www.occ.gov/news-issuances/bulletins/1996/bulletin-1996-43.html), [BIS definitions of forwards and swaps](https://data.bis.org/help/glossary?item=Forwards+and+swaps) and [CME commodity spreads](https://www.cmegroup.com/education/courses/introduction-to-grains-and-oilseeds/overview-of-grain-intercommodity-spreads).

### Contract scenarios and limits

| Asset | Reference entries | Interactive calculation |
|---|---:|---|
| Equity | 28 | Ten editable positions, plus 18 scenarios including autocall dates, barriers, volatility, averaging and the value of an option left at the first expiry. |
| Rates | 30 | Interest, fixing and exercise scenarios, including a discount adjustment for an advance settlement, curve differences and inflation growth. |
| FX | 26 | Quoted currency costs, optional and binding exchanges, monitored triggers and cash settlement in USD or local currency. |
| Credit | 15 | Covered loss, financing, spread exercise, event counts, recovery and layer exhaustion. |
| Commodity | 14 | Contract payments, processor margins, flexible quantities, delivery spreads and weather triggers. |
| Municipal | 4 | Total return less financing, issuer sensitivity and fee arithmetic. |
| Funding | 3 | Deposit interest, affiliate borrowing expense and margin after funding. |

The 110 contract calculators show one explicitly chosen cash flow, comparison or quantity. They provide 87 rotatable surfaces and 23 scenario maps. Maps keep discrete choices and jumps separate. A second view holds one input fixed and changes the other. The table compares the selected case with the original slider settings under the same edited terms. The other 32 positions retain the price and time surface, 2D payoff, leg table and analytical expiry limits.

Only the stated observations are monitored. A two-date barrier can miss an intraday breach. Manual exercise dates omit optimal stopping, curve estimates use the stated sensitivity or annuity, and assumed credit losses have no assigned probability. All cases are illustrative. The bounds of a displayed range are not maximum gains or losses. A contract scenario does not support arbitrary leg combinations, full path simulation, production valuation, assignment or collateral management.

Save contract inputs with the strategy ID and schema version. Recompute terms, guidance, chart, selected case and components when opening a file. Reject missing, extra, nonfinite or invalid terms, impossible strike order, invalid dates and out-of-domain axes. Existing position files retain their original schema.

Reference mechanics include [CME on calendar spreads](https://www.cmegroup.com/education/courses/option-strategies/option-calendar-spreads), [the New York Fed’s SOFR conventions](https://www.newyorkfed.org/markets/opolicy/operating_policy_200212), [BIS on non-deliverable forwards](https://data.bis.org/help/glossary?item=Non-deliverable+forwards), [CME on the soybean crush](https://www.cmegroup.com/education/courses/introduction-to-agriculture/grains-oilseeds/understanding-soybean-crush) and [the 3-2-1 crack spread](https://www.cmegroup.com/education/articles-and-reports/introduction-to-crack-spreads). Individual term choices are examples for review.

### Position contract

Options use USD per share, 100 shares per contract and a common maturity. Stock quantities are shares. At expiry each long call pays the positive excess of spot over strike and each long put pays the reverse. Subtract entry premium, multiply by units and reverse the sign for a sale. Stock contributes signed shares times price change. Before expiry substitute a theoretical option mark. The displayed P&L excludes financing of entry cash, transaction costs, early exercise, taxes and brokerage margin. Preset premiums are fictional. A loss limit on an intact spread does not guarantee a maximum interim funding need. [OIC pricing inputs](https://www.optionseducation.org/advancedconcepts/black-scholes-formula) and [spread mechanics](https://www.optionseducation.org/strategies/all-strategies/bull-call-spread-debit-call-spread) are reference material.

## Phase II · Professional research

### Local implementation with illustrative records

Open [Research Replay](/toolkit/replay/) or the [Builder previews](/block/builder/?strategy=wheel_cycle). At the end of Phase II, the 24 Replay choices included 22 registered Toolkit studies plus chain replay and alert review. T35 is in BLOCK. The 39 Phase II BLOCK studies are distinct from 120 reference records and 22 additional positions. At that point the 181 Builder choices had 543 clickable examples.

| Workstream | Available for local review | Production evidence still needed |
|---|---|---|
| P21 | T02, T03 and T25 through T27. Inspect vintage cutoffs, delisting, distribution, splits, stale marks, venue closures and London versus New York readiness around clock changes. | Licensed source history, calendar overrides, corrections policy, delisting and corporate-action coverage. |
| P22 | T05, T07, T09, T29 through T32 and T34 through T36. Compare unseen returns, regime time, a market factor copy, execution dates, event clocks, randomized peers, threshold changes, a frozen challenger, currency attribution and probability errors. | Freeze an actual eligible universe and model specification before scoring. Confirm label horizons, inference, selection bias and sufficient holdout observations. |
| P23 | T08, T10, T14 through T16, T28 and T33. Test common exits, constrained volume, collateral, marginal portfolio losses, bounded shocks, borrow and uncertain intraday order sequences. | Validate costs, congestion, observed recalls, margin and order priority with permitted source records. |
| P24 | All listed Phase II BLOCK families and pairs B05 through B18. Compare volatility, hedging, option ladders, term structure, energy, grains, currency and digital exposures. In Replay, follow a fictional seven-session call ledger through a missing strike, stale quote, split, partial close, financing and settlement. | Obtain synchronized chains, volatility surfaces, legal contract terms, executable size, adjustments, early exercise, broker inventory and margin. Verify fills and financing independently. |
| P25 | T12 and alert review. Freeze the first five prints, apply dated revisions through a chosen cutoff, combine consecutive breaches, score two-day confirmations, keep incomplete outcomes pending and optionally save or erase one local checkpoint. | Calibrate false-positive rules against approved outcomes. Confirm access, retention, deletion and approved delivery channels before shared monitoring. No messages are sent. |
| P26 | Export from Analysis into BLOCK or Reverse stress and from Tracker into Replay. Audit 1.1 and local exports recalculate on open. Reject incompatible price grids, broken chronology and mismatched copies of a transferred history. | Source authentication, entitlements and independent provider reconciliation. File labels and timestamps are declarations. |

**File exchange.** Under bb-transfer/1, Analysis exports each recognized ticker and its SPY beta from the dated snapshot. An incomplete or duplicate basket cannot export. The receiving application recalculates the equal-weight mean and refuses unsupported values outside 0 to 3. BLOCK sets only the starting beta. Replay rounds the initial beta to 0.05. The remaining hedge terms are assumptions. An onward file preserves the original estimates separately from modified inputs. Tracker exports consecutive simulated changes against SPY, beginning after the first close. Without turnover data the initial extra cost is zero. The simulated history remains separate from the fictional panels. No research file authenticates a sender. Store files privately.

**Illustration conventions.** The illustrative/1 panel uses invented March 2025 sessions. Stress readings and scores precede positions. Release times, revisions and exchange closures are explicit fixtures. Basis-point totals use fixed capital unless the method states compounding. Time series, probability bins, execution offsets and shock grids use distinct horizontal units. A model value is never counted as a fill. A missing peer is omitted on both sides. The two-day alert outcome rule is a teaching assumption. Default studies intentionally use small samples and cannot support a performance claim.

Daily histories in Research Replay use the Backtest Audit format. Its built-in fictional example includes seven deliberately flat rows. Walk-forward compares the supplied portfolio after turnover costs against a benchmark, with a benchmark tie break. Training excludes the purge interval. Only non-overlapping full or partial test windows enter growth. Omitted dates are excluded from both series. Short windows can exaggerate changes. Selected rules do not establish future performance.

Research files identify the model, assumptions, input units and generation time. The fixed panel and shock grid have separate version identifiers. Replay files include sensitive daily rows if used. The program ignores supplied commentary and output numbers. The cost setting from Audit 1.1 is preserved as a user assumption. There is no persistent server state. Reopen exports in the matching application.

Method references include [ALFRED archival releases](https://alfred.stlouisfed.org/), [CRSP return conventions](https://www.crsp.org/wp-content/uploads/2023/09/programmers-guide.pdf#page=171), [chronological splitting with a gap](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html), [OIC on the Wheel](https://www.optionseducation.org/news/june-key-takeaways-the-wheel-strategy-and-credit-spreads), [OIC on different expiries](https://www.optionseducation.org/news/september-webinar-key-takeaways-what-are-calendar-diagonal-spreads), [CME on curve spreads](https://www.cmegroup.com/education/courses/understanding-futures-spreads/trading-the-treasury-yield-curve), [MSCI on currency hedging](https://www.msci.com/indexes/index/123756/msci-eafe-50-hedged-to-usd-index) and [EIA on fuel conversion](https://www.eia.gov/todayinenergy/includes/sparkspread_explain.php). These sources describe conventions. The examples are simplified and do not reproduce a vendor index or a live market.

Additional method checks use [OIC on gamma](https://www.optionseducation.org/advancedconcepts/gamma), [Cboe on dispersion](https://www.cboe.com/insights/posts/the-impact-of-dispersion-on-market-expectations-and-volatility/), [Cboe on volatility futures](https://www.cboe.com/tradable-products/vix/vix-futures), [CME on dollar duration](https://www.cmegroup.com/trading/interest-rates/files/Calculating_the_Dollar_Value_of_a_Basis_Point.pdf), [CME on index carry](https://www.cmegroup.com/trading/equity-index/fairvalue.html), [Coinbase on perpetual funding](https://help.coinbase.com/en/international-exchange/funding/what-is-the-funding-rate), [SEC on stop orders](https://www.sec.gov/answers/stopord.htm) and [the calibration guide](https://scikit-learn.org/stable/modules/calibration.html). Funding clocks, impact functions, scenarios, coefficients and prices are illustrative assumptions. These references supply no underlying market observations.

### Full phase acceptance criteria

| ID | Deliverable and dependencies | Acceptance test |
|---|---|---|
| P21 | Point-in-time data audit. Obtain vintage, membership, corporate action and exchange calendar histories. | Reconstruct a revised release and delisted member. Reconcile returns with and without each correction and verify the cutoff clock. T02–03, T25–27. |
| P22 | Walk-forward and factor replication. Pin factor definitions, candidate set and eligible window rules. | Verify no label overlaps training and evaluation windows. Replay a known factor clone, a placebo and an incomplete period. T05, T07, T09, T29–32, T34–36. |
| P23 | Liquidity, crowding, hedge comparisons and reverse stress. Require point-in-time positions, borrow, volume and shock sets. | Reconcile incremental exposure, blocked trades, funding and cost with an independent fixture. Return an explicit no-solution state. T08, T10, T14–16, T28. |
| P24 | Historical derivatives replay, dispersion and volatility studies. Obtain licensed bid/ask chains, expiries, settlement, contract adjustments and rates. | Replay stale quotes, missing strikes and corporate actions. Separate observed fills, assumed fills and model marks. Reconcile daily P&L with cash and remaining inventory. |
| P25 | Strategy monitoring and reporting. Require consented storage, access controls and approved notification channels. | Freeze the original model, replay data restatements, deduplicate alerts, support deletion and make every report reproducible. T12. |
| P26 | Connect Analysis, Tracker, BLOCK and Toolkit through versioned research files. | Preserve provenance and timestamps. Reject incompatible price snapshots. Any generated explanation must reproduce numeric results or explicitly abstain. |

## Phase III · Institutional operations

### First Phase III preview

The first preview added four [institutional studies](/toolkit/replay/#cascade), a [control room](/toolkit/replay/#controls) and 27 [BLOCK examples](/block/builder/?strategy=repo). That version included 28 Replay tools, 208 Builder choices and 624 Builder examples. The reference library remains at 120. The new studies use invented USD terms and March 2025 records. The original browser exercises used the four Replay illustrations. The next section records the expanded local scope.

| Workstream | Try in the local preview | Open production requirements |
|---|---|---|
| P31 | In [Margin cascade](/toolkit/replay/#cascade), delay a receipt until Thursday, then cancel it. Compare cash, arrears and the two sale discounts. In [Counterparty concentration](/toolkit/replay/#netting), dispute North A. The payable and collateral then give no relief in that set. | Operations and counsel must verify agreements, hierarchy, eligibility, haircuts, settlement rules, liquidity and termination triggers. This model uses one currency and immediate fractional asset sales. |
| P32 | [Independent valuation](/toolkit/replay/#valuation) prices six fixed cash flows at the same close. Separate yield changes, compounding and a residual adjustment. [Research change audit](/toolkit/replay/#release) replays two entry rules on six dates. Attribute the difference to revised data, rule and cost, in that order. | A named independent reviewer must reconcile governed models on licensed records, store immutable releases and reproduce an approved report on another host. |
| P33 | Freeze a study as the analyst. Try self-approval and an outside workspace. Approve as risk, then change an input. The exercise denies the changed version. Run three reads and try a fourth. | Engineering and security must verify independent identities, tenant isolation, metering, centralized audit retention, deployment controls and delivery in an approved environment. |
| P34 | Attempt portfolio use or model training. Ask risk for a one-use exception to share redacted status, then repeat it. Revocation closes the exception. | Counsel and compliance must approve licenses, conflict rules and escalation. No real affiliate, client file or model is connected. |
| P35 | Back up an approved version, pause service and test notice clearance. Restore, check freshness and retry. Test rollback, expiry and deletion separately. The event log shows the reason for each decision. | Operations must set contractual targets, identify responders, prove backup integrity and deletion, test recovery on separate infrastructure and verify incident communications. |

**Unsigned file contract.** Each institutional/1 file includes the exact example records, data version and a copy of the selected inputs. Reopening checks that the records match the bundled example, checks the input copy and recalculates the output. This detects inconsistent edits. Anyone editing both input copies can produce a consistent file. The standalone file has no signature or immutable audit trail. The control room holds only a temporary review key, a simulated backup and a decision log. Changes to that exercise never govern ordinary downloads. Reset or reload clears its state.

**Exercise clock.** The illustrative clock advances ten minutes per step. Staleness starts after 15 minutes. Rights end at minute 60. Retention ends at minute 120. The recovery limits are 30 minutes of downtime and 10 minutes of backup age at failure, both inclusive. A rollback clears approvals and incompatible backups. After a missed target the exercise stays closed and calls for escalation. None of these thresholds is an agreed service level.

**Contract coverage.** The new BLOCK cases cover three volatility contracts, five credit and convertible trades, six funding and delivery trades, seven municipal and structured exposures and the six additions B19 through B24. Each has three presets, two chart views, signed cash flows, a risk explanation and a statement of assumptions. The reverse convertible uses a stepped view at its final-only barrier. Mortgage paydown and clustered defaults are stress inputs. The tranche example uses a fixed hedge fraction and conditional defaults among survivors. The linked Replay studies below extend these stresses. Market calibration, loan-level models, executable prices and dealer terms remain open.

The conventions draw on [CME on delivery choice](https://www.cmegroup.com/education/courses/introduction-to-treasuries/get-to-know-treasuries-ctd), [CME on conversion factors](https://www.cmegroup.com/articles/2024/calculating-us-treasury-futures-conversion-factors.html), [CME on box financing](https://www.cmegroup.com/articles/2024/index-options-box-spreads-as-financing-tool.html) and [ICMA on repo collateral](https://www.icmagroup.org/assets/documents/Regulatory/Repo/Repo-FAQs-January-2019.pdf#page=22). Further reading includes [Cboe on variance](https://www.cboe.com/insights/posts/making-sense-of-variance-futures-a-quick-guide-for-traders/), [FRED on inflation](https://fred.stlouisfed.org/blog/2025/03/breakeven-inflation/), [the New York Fed on dollar rolls](https://www.newyorkfed.org/medialibrary/microsites/tmpg/files/tmpg_04292011.pdf#page=19) and [BIS on tranche risk](https://www.bis.org/publications/securitisations-tranching-concentrates-uncertainty). These sources describe financial mechanics. All numerical scenarios are invented for this review.

### Local operations and additional studies

The current branch has **31 Replay choices and 208 Builder choices**. Seven Replay and 27 BLOCK studies are eligible for the optional local review desk. The original 120 reference strategies are unchanged. The calculators work without the service. The browser control room is still a teaching exercise and does not gate ordinary exports.

| Requirement | Implemented and tested locally | Boundary to verify before institutional use |
|---|---|---|
| P31 | [Cross-currency settlement](/toolkit/replay/#settlement) applies FX costs, collateral changes and whole-lot sales. Follow the $4,900 still in transit when the example closes on Wednesday. Compare same-day settlement. | The calendar, grace period, netting terms and FX rate are fictional. Confirm local cutoffs, legal closeout terms, recovery and actual availability of cash. |
| P32 | Node recalculates a bounded set of inputs. A separate Python implementation checks each ledger or payoff before risk approval. Signed versions persist in a local archive. Risk can reproduce a past version. The receipt verifier needs the retained public key and matching source. | Both implementations share assumptions and an author. Obtain external review, separate signing custody, retention controls and reproduction on an independent host. |
| P33 | Two workspaces have four role credentials each. A loopback API binds the role and workspace to the credential. Tests cover cross-workspace refusals, revoked access, stale inputs and a three-download analyst limit across revisions. | File possession stands in for identity. Demonstrate individual authentication, credential rotation, secure deployment, audit export and independent access administration. |
| P34 | Risk may grant a single redacted status for up to ten minutes after the request. Revocation, rollback or a new submission cancels permission. The affiliate cannot obtain study content, invest with it or train on it through this interface. | A local operator can hold several role files. Counsel and compliance must review permissions, conflicts, contractual separation and monitoring outside the application. |
| P35 | Operations signs a separate local backup, opens an outage and posts a risk-cleared internal notice. Restore checks the workspace, model, age, signatures and arithmetic. Rollback keeps the usage count. Erasure clears signed versions and backup while retaining decision metadata. | The outage is a drill on one host. Exercise disaster recovery, deletion across systems, an approved communication channel and agreed service objectives with designated responders. |

**Mortgage and credit extensions.** [Mortgage cash flows](/toolkit/replay/#prepayment) compares 12 months with the scheduled-only pool. Early principal reduces later interest and creates reinvestment risk. [Credit hedge sensitivity](/toolkit/replay/#dependence) estimates pairwise default correlation from invented counts, mixes shared and independent shocks, accounts for prior losses and compares the slopes of expected losses and hedge payouts. The size that matches a small change can leave a large residual elsewhere. Neither model is fitted to observed quotes or borrower behavior.

**Using the desk.** From the repository root run `node scripts/review/server.mjs` in a local terminal. The service prints a loopback URL and the private role directory. Start with Elm-analyst.txt. The source check lasts 15 minutes, data rights last 60 minutes from workspace creation, and records reach retention at 120 minutes. Sweeps run on startup, on access and every 15 seconds while running. Restarting does not reset the clock. Copies downloaded earlier cannot be recalled. See the README in scripts/review for setup and verification.

The study design draws on [BIS on FX settlement](https://www.bis.org/publications/qr-202212/fx-settlement-risk-unsettled-issue), a [mortgage servicing illustration filed with the SEC](https://www.sec.gov/Archives/edgar/data/1368906/000113699906001202/msm610sl_200609ex991.pdf#page=14) and [BIS on credit hedging](https://www.bis.org/publications/200503-guidelines-credit-risk-transfer.pdf#page=93). These sources explain financial concepts. The cash flows, default counts, models and exercise thresholds are invented.

### Production acceptance criteria

| ID | Deliverable and dependencies | Acceptance test |
|---|---|---|
| P31 | Cross-asset funding, netting and collateral. Require verified terms, legal-entity mapping and haircut schedules. | Simulate a margin call, failed settlement and disputed agreement. Show cash shortfall and prohibit unsupported netting. T37–38. |
| P32 | Independent valuation and research lineage. Require immutable versions, approval roles and evidence retention policy. | Reproduce a historical report on a clean host. Explain a valuation break and detect altered inputs. T39–40. |
| P33 | Private workspaces, controlled API and permitted deployments. Require contracts, entitlement checks, authentication and service ownership. | Test cross-tenant denial, revoked credentials, expired data rights, usage limits, access logs, backup restore and incident communications. |
| P34 | Technology and investment-management separation. Require counsel-reviewed licenses, information barriers and conflicts policy. | No client research enters an affiliated portfolio or model training by default. Test denied access, independent exception review and revocation. |
| P35 | Operational readiness and model governance. Define owners, thresholds, escalation and rollback. | Complete independent calculation review, stale-source exercise, release rollback, retention/deletion check and recovery drill against agreed objectives. |

## Product decisions and release record

| Decision | Proposed starting position | Evidence or owner needed |
|---|---|---|
| Access and price | Public examples and basic construction. Evaluate PAYG for discrete reports and subscriptions for saved work and recurring checks. No billing in this branch. | Product and finance review unit cost, repeat use, charge failures and refunds. No revenue assumption. |
| Privacy | Local sessions. One optional browser checkpoint stores only fictional monitoring settings until replacement or deletion. The optional desk stores only its fictional reviews locally. Shared storage requires consent, access controls and a retention policy. | Security and privacy review before server storage. |
| Market data | Explicit illustrations and user inputs only. | Data owner confirms history, timestamps, redistribution and use rights per provider. |
| Numerical sign-off | Separate Python cash-flow and option calculations, browser traces, example fixtures and disclosed model limits. | Quantitative reviewer compares edge cases with the governed engine before making equivalence claims. |
| Publication | Review branch only. Keep actual-performance and real-time gates closed. | Site owner reviews evidence, accessibility and browser results before merge. No investment or fund offering. |

For review, record branch, commit, data version, tests, browser widths, known gaps and rollback route. Run the repository's navigation, accessibility, registry, Python and quantitative tests. Restore the preceding reviewed commit if a release fails. Adoption measures include successful imports, repeat audits and scenario reuse. Evidence of investment efficacy requires a separate study.
