# Research release checks

The workflow creates a preview on a pull request or a manual run. Publishing is off by default. A manual release requires an explicit main revision. A merged single new Bumble edition can also stage a release. Both paths require owner approval. Both the upload and deployment require the same successful quality run. The deployment refuses an outdated main commit. Keep actual-performance and real-time publication gates closed.

## Local check

Use Python 3.12, Node 22 with SQLite support, Chrome, Playwright 1.62.1 and axe-core 4.10.3. Run from the checkout. Use a fresh output directory outside the checkout.

```sh
sandbox=$(mktemp -d)
npm install --prefix "$sandbox/browser" --ignore-scripts --no-save --no-audit --no-fund playwright@1.62.1 axe-core@4.10.3
export NODE_PATH="$sandbox/browser/node_modules"
export CHROME_BIN=$(command -v google-chrome)
bash tests/release/quality.sh "$sandbox/release"
python3 -m http.server 8000 --bind 127.0.0.1 --directory "$sandbox/release/public"
```

The gate checks site contracts, all Node suites, Python reference calculations, deliberate errors, real browser drawings, transfers, local Desk controls, route history, widths, accessibility and the packaged inventory. The method and position oracles calculate expected outputs separately from the application. They do not replicate private engines or independently certify research performance. All example records and prices are illustrative.

## Test scope

| Phase | User action | Acceptance |
| --- | --- | --- |
| 4. Toolkit | Open each of the 16 method cards, including BLIND. Change the observations and assumption. Export and restore. | Explain inputs, question, risk, formula, chart and result. Compare each output with a separate calculation. Block invalid inputs and ignore cached answers. Keep private validation code outside the published examples. |
| 5. Capstone | Check all 14 designs against five benchmarks, reserve later dates, lock and reopen a plan, then inspect the 39 reported alternatives and stress the 54 variants in 18 BLOCK studies. | Keyboard controls announce the choice. Table labels, risks and Corpus anchors agree. Nine comparable snapshot rows are dated separately from individual study results. |
| 6. Labs | Sweep all 30 sliders across 25 panels. Reset BASE. | Labels change, chart descriptions remain readable, outputs stay finite and links resolve. Check BASE contributions, tax equivalence, hedge beta, regime thresholds and selected chart scales by formula. Historical findings remain attributed to their sources. |

The source date on an Analysis or Tracker transfer is the UTC day of its observations. The export instant must follow that day’s start and may lead the local clock by at most five minutes. Tracker’s final observation must match the source date. Projections require separate scenarios.

## Before publication

1. Recheck the candidate against the latest main. Run the gate on a clean commit. The release manifest is generated inside the staged directory and its commit must match the checkout. Deploy only the tested public artifact. Never serve the repository root, test outputs, local Review Desk or runtime directory.
2. Before merging, change Pages from branch-root publishing to GitHub Actions. Require the quality-gate check on main. Restrict the github-pages environment to main and require human approval. Verify settings and branch automation with the repository owner. The existing feed updates will need a newly reviewed build to reach the public site. A change to branch-root hosting could expose source files. Keep the prior tested public artifact available for rollback.
3. Review zoom, keyboard and screen-reader behavior on physical phones and other supported browsers. Check public URLs and social cards on a private staging host. A local automated pass cannot establish these conditions.
4. Obtain owner approval for the research-only release. Refreshes to source data require a fresh build. A simulation, a historical study or a control demonstration does not establish live results or operational readiness.

The [local Review Desk](../scripts/review/README.md) runs separately. Keep its credentials and databases outside any publish directory. Recheck its local roles independently.

See the GitHub guides to [Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).

## Independent sources and limitations

The BLOCK short straddle and short strangle definitions link to the Options Industry Council. The adjusted audit return is separately checked by recomputing in time order after omitting the chosen days. Walk-forward comparisons use a scaled floating-point tolerance and an exact decimal tie fixture. Delivery prices use a rounding tolerance on the scale of the inputs. A tie favors bond A.

The public BLIND exercise rotates a one-period signal. It does not estimate the number of independent multi-day trades. The Ledger exercise uses the Benjamini–Hochberg step-up rule for a supplied family. Forecast error, Sharpe sensitivity and rank-reversal exercises explain the statistical procedures they omit. The public examples do not establish investment performance.

## Administrator transition

Before merging, arrange a maintenance window with the feed owner. Keep a rollback artifact. Inspect outstanding runs and avoid a race with the old direct writers. Keep the domain intact. Select GitHub Actions under Pages. Require the exact GitHub Actions check `quality-gate` on main, up-to-date branches and a reviewed PR. The proposed [repository ruleset](main-ruleset.json) is a REST request body. Review it before creating it. It has no bypass actors. The default two-person policy requires a separate reviewer in the main-only github-pages environment, blocked self-review and disabled administrator bypass. The [environment settings](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) are independent of branch protection.

Run `python3 -B scripts/verify_release_settings.py` with an authenticated administrator session. It only reads settings. A nonzero exit means a missing, unreadable or mismatched control. This checker verifies the supplied named ruleset and its effective checks. It does not decide who is eligible to review, approve a deployment or test hosted behavior. Check the actual PR run, source application and review log. Verify TLS and domain redirects separately.

For a single-owner release, require the same pull request, resolved conversations, current branch, strict GitHub Actions check, deletion and force-push protections, and no bypasses. Set the required PR approval count to zero. Require the named owner in the main-only deployment environment and permit the owner to approve their own dispatch. This is one human decision. It does not provide independent human review. Use `python3 -B scripts/verify_release_settings.py --owner-review LOGIN` to check that specific policy. The default check continues to require two people. Switch to the two-person policy when a second reviewer is available.

Use the preview-only dispatch after merge. Review its exact SHA, manifest, public inventory, phone and assistive technology evidence, social previews and data timestamps. With owner authorization, a separate dispatch on main requires the full reviewed SHA and an explicit publish selection. Only the verified `artifact.tar` goes into the Pages artifact. The designated reviewer must check the SHA and approve the deployment. A newer main invalidates the old request. Recheck the deployed manifest. For rollback, restore the last approved source in a new reviewed PR, then repeat the tests and approval. Never restore branch-root publishing.

## Reviewed data refreshes

The six refresh workflows keep existing schedules and triggers on main. They save selected public JSON for seven days. They cannot write to main or publish a site. This changes how quickly new data reaches readers. Agree on review coverage and expected lag before enabling this model. A scheduled computation alone does not update the public site. Keep timestamps visible and withhold stale or unlicensed data. Use manual runs on main when a snapshot needs a new base.

From a fresh local topic branch at the current main, identify successful trusted run IDs in Actions. Use one or more pairs in a single command, replacing the sample numbers.

```sh
python3 -B scripts/review_refresh.py collect bumble-feed=123 tracker=456
git diff --stat
```

The six group names match the workflow filenames without the extension. The Tracker market refresh may also supply a separate fallback bumble-feed artifact. Select that group only once. The collector calls GET endpoints, verifies provenance, expiry, archive digest, revision, paths, payload checksums and date regressions, then writes only selected files locally. Inspect the diff, provider rights and source dates. Run the full gate, submit one reviewed PR and follow the same approved publication path. No new write token or privileged bot exception is needed. If unchanged, skip the PR.

### Analysis and Tracker dates

The last completed SPY session anchors the 760-calendar-day Analysis window. The build checks paired returns independently. A repeat for the same session must agree apart from generation time. Review any vendor revision or method change separately and document the reason for the change before accepting it.

After collecting a new Analysis snapshot, run `node scripts/update-market-data.mjs --model-only` before the local quality checks. This offline command updates the three examples from the reviewed closing prices and volatilities. It retains previously verified quotes only while their source timestamps and contracts pass the same checks. The full market workflow also tries the providers and refreshes macro data. Check the per-fund warnings. A successful computation can contain zero market quotes.

The options file records its build time in `updatedAt`. Its `asof` field gives the Analysis input date. Each optional quote has a separate source timestamp. A download, underlying price or last trade does not establish when bid and ask prices were quoted. If the provider omits an unambiguous timestamp or expiration, use the model. Only future calendar dates and paired, uncrossed bids and asks from the last 36 hours qualify. Review data rights before enabling additional sources.

### Phase IV · Toolkit blind comparisons

Open the Toolkit and choose **Start a blind test**. Confirm that the original single-sample exploration and all 16 method links still work. The new view should explain each score, the direction that meets the target, how to read the chart, a possible confounder and what to check next. Examples and initial targets are illustrative.

1. For each method, set a criterion and lock the data, setting and target. The second value and chart must remain hidden until reveal. A score exactly at the minimum or maximum qualifies. Check the verdict, signed change, distance to the target and the per-sample metrics. Export and reopen the plan and comparison. Altering saved answers must have no effect on recalculated results.
2. For independent samples, enter the first set, lock and then import a second headerless CSV in the displayed column order. Reject an exact copy, a mismatched family size or a changed checkpoint schedule. Keep hypothesis families, policy logs and parameter grids intact. For a stronger test, ask another person to hold the second set until the plan is saved.
3. For chronological BLIND, choose the reserve and gap before loading the file. Use a header of `date,entry,return_pct` and unique ascending ISO dates. Entry flags must precede the associated one-period returns. Enter 1 for 1%. Reserve the last 10 to 50 percent of rows, rounded up, and exclude 0 to 100 intervening rows. Defaults are 30 percent and one row. The browser checks the same file by its SHA-256 digest when resuming a plan. Changing the split clears the prior display. In this tab, previously shown dates with the same numeric entry and return must stay out of any new reserve, even after reformatting or renaming. Check that each period contains both entry states before allowing a lock. Reopen a completed comparison and check both dated samples against the original file. An exact match is a consistency check only. No tab can establish what a person has already seen elsewhere.
4. BLIND compares the original alignment with all circular shifts including itself and ties. The delayed-entry check uses only entries with a next row on both sides and never wraps. Subtract the fee once per entry. The doubled-fee scenario subtracts twice the fee from the gross average.
5. For ten methods, remove one first-sample observation at a time and count target reversals among usable runs. Validation removes the same position in each of four blocks. Exclude unusable runs explicitly. Ledger, Breakthrough, Parameter budget, Plateau score, Sharpe haircut and Monotone bar require intact sets. Check those against a second complete sample.

A local lock controls the interface. It cannot authenticate the recorded time, prove the sample was unseen, identify partial overlap between separate CSVs or prevent edits outside the app. A plan contains the first sample and settings. A comparison contains both samples. Treat the files accordingly. Inspecting the same data again is exploratory.

The gate runs `validation.test.mjs`, `verify_validation.py` and `blind.cjs`. The Python calculations independently check scoring, direction, margins, omissions, timing, chart points and six intentional errors. The browser suite checks the rendered charts, disclosure sequence, saved files, input errors, responsiveness and automated accessibility. With Playwright browser binaries available, set `TEST_ENGINE=firefox` or `TEST_ENGINE=webkit` for additional runs of the browser suite. The automated accessibility scan runs in Chrome.

### Portfolio connections

Start in Analysis. Plain ticker lists use equal weights. A CSV may use a single `ticker` column, `ticker,weight_pct` totaling 100 or `ticker,value_usd` containing market values. Use up to 500 positive positions. Combine duplicate rows. Unsupported symbols must be visible and block all transfers and exports. For a partial analysis, scale the covered portion to one and disclose its original share.

- Confirm that the summary beta, goal alignment, factor averages, curated skew and effective bets use the same weights. Effective bets use the reciprocal of the weighted pairwise similarity sum with a unit diagonal and negative similarities floored at zero. A weighted average of correlations describes the holdings and does not estimate a portfolio return series.
- Read both public Bumble feeds locally. Check 14 UTC calendar days including today. Respect the generated time for signal feeds and the publication time for briefings. Signal dates can include synthetic end-of-day sort keys. Keep exact ticker signals, briefing mentions and index references distinct. Check labels, direct links, incomplete coverage, stale signals, feed failure and late responses after edits. Capstone receives a public study link only.
- In Labs, compare equal weights, inverse volatility, inverse variance and constrained minimum variance. Only the fourth uses correlations to select weights. Compare each risk estimate against the zero-correlation baseline with the same weights. Check the 5% of equal weight floor on the minimum-variance target and the cap on each full target. Partial moves can remain above the cap. Missing or nonpositive volatility disables volatility-based targets and hides the volatility estimate.
- Check the pair selector, measured and illustrative counts, overlap dates, model adjustment, and private risk review export. Test partial, unavailable, mismatched and malformed histories. A missing price removes both affected intervals. Never fill missing returns with zero. A single holding has no pair. Review the methodology in [Labs correlation estimates](labs-correlation.md).
- Round-trip a scenario to Analysis, then compare current and adjusted exposures in BLOCK and Research Replay. BLOCK uses actual supplied values from $100 to $10 million and labels the fallback $10,000 example. Both tools require a beta from 0 through 3. Replay rounds beta to its 0.05 input step. BLOCK uses the unrounded weighted beta. All other hedge assumptions remain editable illustrations. Check that scenario provenance, original convention, date and edit flag survive a recheck. BLOCK measures coverage against beta exposure. Replay sizes its index short against starting wealth. Match beta changes only the short and stops at 200%. Verify the cost of an Audit history after saving and reopening a different diagnostic. A missing cost with turnover needs explicit input before Walk-forward can run.
- Only a user click opens a same-origin tab. Verify the sending window, receiving window, route and origin before applying the record. Private values stay out of URLs, server requests and persistent storage. Clearing or changing inputs invalidates pending transfers. Check cancellation, timeout, partial coverage, failure and a local replacement while history loads. Never confirm a superseded request. A pending or failed import in BLOCK or Replay needs an explicit choice before an example can be exported. Each tab retains its independent copy. Full JSON files contain holdings, estimates, goal and supplied amounts. A redacted hedge export can still contain the model notional. Legacy equal-weight beta files remain usable in BLOCK and Replay.

The local gate runs the portfolio parsing and matching tests, a separate Python bisection calculation for capped allocations, deliberate error checks and connected browser journeys. The latter also accepts `TEST_ENGINE=firefox` and `TEST_ENGINE=webkit` with local Playwright binaries.


## Capstone test protocol

- Use the same dates and criterion on both sides of a chronological split. Exclude the gap from both periods. Restart both paths at 100 before each sample. A version 2 plan includes the settings, early rows, remaining dates and a SHA-256 fingerprint over the settings and both complete dated series. Test changed dates, gap rows, benchmark and design returns at both restore and reveal. Reject older plans. A completed Tracker review that differs from the current snapshot requires an explicit, unverified archived recalculation with no current comparison. Later returns are excluded. A browser lock cannot guarantee blinding. For a CSV the user must provide the matching series again. A saved review contains all rows and must be kept private. Recompute every result on import.
- For Tracker use the 100,000 starting level before session one and preserve all dated changes. The design path bears the extra annual cost in basis points divided by 10,000 and 252, applied multiplicatively per session. The benchmark path is unchanged. Compare the worst decline on each path separately. The two troughs need not coincide. Check the cost increase and remove the same best relative day from both series. The table of all designs appears only after reveal.
- Keep historical summaries independent of the Tracker curves. The rules in `tracker/compute.py` include a same-close trend signal for some paths. BALSAMIC also scales trend from the last 60 observations. BELIEVER is a fixed-weight proxy. BACKSTOP has no liability series in Tracker. These comparisons are retrospective illustrations. Do not interpret the split as a fresh forecast or a replication of the original study.
- Use the illustrative stress identities in the BLOCK section only for the specified assumptions. They omit full repricing, path histories and dealer marks. Check labels, the signs and relative widths of all bars, resets and keyboard focus. Confirm that the nine-design snapshot stays dated and that missing annual growth displays as unavailable.
- Run `python3 tests/release/verify_capstone.py` to compare the implementation against independently computed wealth, peak decline, Sharpe, volatility, five-session losses, benchmark differences, sensitivity and all stress settings. The automated release suite runs this check and `tests/release/capstone.cjs` against the staged site. The latter can also run with `TEST_ENGINE=firefox` or `TEST_ENGINE=webkit`.

## Labs study test protocol

The 25 independent teaching examples live beside the original studies. Each uses a pair of fictional conditions, one adjustable assumption and an inclusive minimum or maximum. The tested settings form a finite grid. A passing range covers only the settings checked. The portfolio comparison continues to use its own data and separate inputs.

1. Open a study, change the assumption and limit, and lock the plan. The first export must omit the second scenario and its results. Reopening a plan must retain its inputs. Reopening a review must recalculate from them, ignoring stored outcomes. A corrupt file must leave the current exercise intact.
2. Use the keyboard to reveal the second case. Check both favorable and adverse examples, ties, inactivity, caps and settings near a reversal. Compare the plot with the accessible results table. Check both directions between the study and the test and visit the matching evidence record.
3. Run the release suite. The Labs journey captures visible values for all original controls and every row and plotted point for the 25 default comparisons. A separate Python implementation reconstructs the calculations from the assumptions, checks the displayed values and chart geometry, then introduces errors in each study to confirm the checks detect them. The original research comparisons use reference values from the page. This checks presentation consistency only.
4. Test at narrow and wide widths. Include a physical phone and a screen reader for human review. Check focus after errors and reset, narration of choices and chart descriptions. Check the same comparison with reduced motion.

The second scenario is hidden in the interface until reveal. The examples are fixed and readable in the source. This is practice with setting a rule in advance. It cannot establish out-of-sample performance, authenticate a plan, or reproduce private strategy runs. No licensed feed or account is needed.
