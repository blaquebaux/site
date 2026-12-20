# BLOCK calculation and presentation review

This harness checks all 120 named reference entries. The 22 additional positions are covered by the existing position tests and browser smoke tests. They are outside the separate Python benchmark.

## Repeat the checks

From the project root with Python 3.10 or later and Node 22, run the following. Browser capture also requires the Playwright package available to Node and a local Chrome executable. Set CHROME_BIN if Chrome is installed outside /usr/bin/google-chrome. Browser capture blocks requests to external services and fulfills the local pages from the checkout.

```sh
python3 -B tests/block_validation/validate.py
node tests/block_validation/observe.cjs /tmp/block-observed.json
python3 -B tests/block_validation/validate.py --browser /tmp/block-observed.json --output /tmp/block-results.json --ledger /tmp/block-comparisons.csv.gz
python3 -B tests/block_validation/negative_controls.py /tmp/block-observed.json
```

Pass the path to the extracted offline review folder as the second argument of observe.cjs to test that build instead. Keep browser traces outside the public site. A discrepancy fails the run. Regenerate traces after changing the UI.

The compressed comparison ledger lists the strategy, both input coordinates, ordered terms, expected and observed values, absolute difference and match status for every case. In the ten option books, the coordinates are the share price and days left, and terms are volatility and the annual rate in percentage points. For contract scenarios, use the axis labels and term order in the respective Builder form. Categorical choices are zero-based. The final three rows per strategy are the three example buttons. The negative controls deliberately corrupt copies in memory to confirm the checks fail.

## Independence and scope

- benchmark.py contains separate standard-library Python equations. It never imports the JavaScript implementation. It uses signed positions specified separately, manual expiry limits, discounted forwards and the complementary error function for European marks. It uses defined observation rules for conditional payoffs, an independent expansion of compounding and separate unit conversions.
- collect.mjs supplies actual inputs, results, components and the catalog. Contract scenarios share the stated assumptions and input schema with the Builder. The harness changes every editable term, combines the categorical choices and samples grids, equality boundaries, adjacent ticks, expiry prices, dates and volatility. Counts include repeated coordinates for distinct checks. They are not counts of independent trials.
- validate.py reconciles every net amount and the sum of components, as well as individual option legs, cash boundaries and roots. The tolerance is the larger of 0.00001 output units or 1e-11 times the larger absolute amount. The browser uses half a cent or half a hundredth of a displayed unit plus floating-point allowance. Rounded line items can differ from totals calculated before rounding.
- observe.cjs observes Chrome Canvas commands while the page runs normally. check_browser.py compares both views to separately calculated results, testing samples of the surface mesh, the two complete surface traces, map cell color and location, both states of the 2D chart, markers and the zero line. Coordinates use 0.015 CSS pixel tolerance and colors allow a single RGB code step. The compact-width pass checks text extents. This is not a full pixel comparison at every rotation, font or device.
- The reference page includes 21 diagrams and 99 ordered sequences. The checks compare slopes with separately specified directions, verify the worked call’s three markers and break-even, and check sequence order against the three labels in the catalog. reference_values.py supplies separate benchmarks for numeric amounts in the legacy trades. The 39 linked examples use the same inputs as their Builder cases.
- commentary.py pairs every strategy with a review note and a required chart concept. It tests the selected outcome, branch or numerical claim, baseline direction, output unit, displayed amounts, alternate sides, risk and purpose text. These checks cannot establish that every sentence is suitable for every possible user or trade.

## Limits and further review

The author of the code changes also authored these separate tests. This is internal technical verification. There is no external reviewer attestation, independent model governance approval, compliance approval or test of actual financial performance. The same stated assumptions may be incomplete in both implementations. An independent qualified reviewer should compare intended trade confirmations, event and calendar conventions, curve inputs, financing, costs, exercise and settlement against the intended product before external reliance. No subsequent phase or publication is authorized by a passing test.

The reference points and convention links are in the contract scenarios section of the requirements document and the local validation report. Example parameters are illustrative. They do not represent actual contracts or official vendor prices.
