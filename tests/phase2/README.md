# Phase II and III research verification

Run from the site checkout with Python 3.11+, Node 22 and Playwright for Node. The browser script uses /usr/bin/google-chrome by default. Set CHROME_BIN to select another local Chrome installation. The page requests are fulfilled from disk. Keep trace files outside the site.

```sh
node tests/phase2/checks.test.mjs
node tests/phase2/governance.test.mjs
node tests/phase2/transfer.cjs
python3 -B tests/phase2/verify.py
BLOCK_RESEARCH=1 node tests/block_validation/observe.cjs /tmp/research-ui.json
python3 -B tests/phase2/verify.py --browser /tmp/research-ui.json --report /tmp/research-results.json --archive /tmp/research-inputs.json.gz
python3 -B tests/phase2/faults.py /tmp/research-ui.json
```

Repeat the capture with an offline directory as the second argument after the output filename. Compare the two captures. Repeat transfer.cjs with the offline directory as its first argument. Run the original 120-strategy suite without BLOCK_RESEARCH. Its instructions are in tests/block_validation/README.md.

The JavaScript collector supplies actual inputs and results. oracle.py calculates answers in Python using signed payoffs, discounted forward option values with erfc, grouped runs, compounded log returns, a distinct six-close panel, independently indexed test windows and an analytic threshold crossing. The input histories, economic assumptions and projected chart conventions are shared. The Python checks compare the full path, every table row, schedule and statistic for each Toolkit case. BLOCK checks cover selected inputs, boundaries, term changes, three examples, component totals and Wheel cash plus inventory. A repeated input can occur in multiple cases.

The calculation tolerance is the larger of 0.00001 dollars for BLOCK or 0.0000001 units for Replay and 1e-11 times the larger absolute value. Browser text allows half a hundredth of a displayed unit plus numerical tolerance. Geometry uses a 0.015 CSS pixel tolerance for projected points, sampled mesh faces, traces and markers. Scenario maps use the prior cell placement and RGB checks. Chrome checks the two BLOCK views and the edited 2D curve, the initial Toolkit chart and its three presets, table values on the first displayed page, key risk and chart concepts, and selected narrative branches. Faults are injected into copies in memory. Counts are comparisons, not statistical trials.

This is an internal cross-check by the implementation author. Model review by a second professional remains open. Tests do not verify licensing, represent actual fills, establish performance or certify suitability. The historical illustrations are fictional. The daily studies accept CSV, Audit 1.1 and aligned Tracker simulation rows. The fixed Phase II additions use illustrative/1. Phase III uses institutional/1.

## Phase II baseline

The 39 research strategies and 24 Replay studies have three user examples each. The 17 additional Replay studies and 29 new BLOCK studies use extended.py. The Python equations use independent option values, continuous normal probabilities, cash-account hedges, a separate regression routine, time-zone conversion, cumulative order deficits, modular seed reconstruction and daily inventory roll-forwards. The fixed input observations in panel.json are a pinned copy of the fictional assumptions. The Python calculations do not consume JS answers. Shared modeling assumptions remain a source of common error.

The browser test traverses the initial state and all three examples. It compares displayed totals with independent values and checks selected commentary claims about thresholds, ordering, losses, missing observations and signs. The chart harness checks every eleventh quadrilateral against its expected projection, including the exact count for smaller stepped grids. The narrative tests do not certify every sentence. The Phase II baseline injected 24 errors into copied values, commentary, clocks and traces. transfer.cjs separately exercises both handoffs from Analysis, the Tracker return identity, incompatible data, edited histories and opt-in browser storage through deletion. The offline test blocks external requests.

The new cases include reported positions, modeled costs, market exposure, delivery, timing and funding assumptions. Production use would require dated records under appropriate licenses, approved conventions and an independent reviewer. Example fills are fictional. A separate Python implementation can catch programming errors but cannot establish a return history.

## Phase III verification

The same commands now cover 66 research strategies and 31 Replay studies. The original 120 entries have their own benchmark. The 22 extra options have separate browser and template tests.

The 27 new BLOCK previews use institutional.py for an independent net result and a separate breakdown of each signed component. For example, the net value of a repo is checked through repayment and collateral economics. The ledger then checks the asset move, initial interest, renewal interest and fees individually. A swapped pair of offsetting legs fails even if the net agrees. Checks cover all 67,300 new component values across 17,955 cases. The first four Phase III Replay studies add 53 configurations and 3,680 numeric fields. Their Python models use available sale proceeds, grouped exposures, independently discounted cash flows and whole release replays. They use the same declared financial assumptions.

Across the original 31 Phase III additions there are 32,132 chart comparisons and 124 commentary states. The reverse convertible checks the boundary, the stepped chart and the map. The others use projected surfaces and line charts. Commentary checks compare selected claims, including the identity of the cheaper delivery, the largest counterparty share, the first cash deficit, the review threshold and the three release contributions. These checks do not assess every sentence. The initial Phase III fault suite caught 34 errors, ten specific to Phase III.

The local controls have separate role, timing, recovery and deletion tests in governance.test.mjs. The browser transfer test checks three predetermined approval and denial sequences, an input change, a mismatched file, a reload and four widths. The control room stores no user accounts. Settings duplication detects mismatched copies only. The exercises prove no security property of a deployed system. Recovery and notice delivery are simulations.

## Additional Phase III verification

For the three extensions, operations.py uses a decimal cash inventory and counts whole bond lots, constructs an amortization schedule from discounted payment weights with cohort survival, and derives conditional default probabilities from a two-by-two table with binomial loss tails. The site separately uses direct arrears, payment recurrence and a mixture over the full default count. All cases use the same invented assumptions. These checks cover 330 configurations and 41,578 numeric fields. The credit chart uses actual distances between the probability labels. The browser also checks pointer selection when an extra probability is inserted.

For all seven Phase III Replay studies there are 383 configurations and 45,258 numeric fields. Across all 34 Phase III studies there are 32,354 chart comparisons and 136 commentary states. Across Phases II and III there are 97 studies, 43,812 BLOCK cases, 676 Replay configurations, 92,695 Replay numeric fields, 72,165 chart comparisons and 388 commentary states. The cumulative suite injects 40 deliberate faults. These include six new errors in settlements, prepayments, hedge sensitivity or the corresponding explanations.

Run `node --test tests/review/store.test.mjs` for the separate service and `node tests/review/browser.cjs` for role switching and HTTP checks. Add the offline directory to the browser command to exercise both import paths. The tests use temporary files. The desk runs Python checks on submissions, approvals, downloads, historical retrievals and backup verification. The same developer wrote both implementations. Independent professional review, market calibration, independent-host recovery and production security assessment are outside this evidence.
