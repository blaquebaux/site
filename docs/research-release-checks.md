# Research release checks

The workflow creates a preview on a pull request or a manual run. Publishing is off by default. Only a manual run from main with the publish option enabled can request publication. Both the upload and deployment require the same successful quality run. The deployment refuses an outdated main commit. Keep actual-performance and real-time publication gates closed.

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
| 5. Capstone | Select all 14 allocators, 39 alternatives, 18 BLOCK studies and 54 prompts. | Keyboard controls announce the choice. Table labels, risks and Corpus anchors agree. Nine comparable snapshot rows are dated separately from individual study results. |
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
