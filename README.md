# BLAQUE BAUX Site

**Quantitative Intelligence for Finance**

**Build. Validate. Integrate.**

**A Carter Warrens Company**

> **PRODUCTION · PUBLIC RESEARCH INTERFACE** &nbsp;|&nbsp; HTML / CSS / JavaScript &nbsp;|&nbsp; [Live site](https://www.blaquebaux.com)

Production static site for **www.blaquebaux.com**.

## Structure
- `/` — main landing page
- `/start/` — guided BASE research tour
- `/analysis/` — interactive portfolio and sleeve classifier
- `/labs/` — interactive operational / validation research
- `/corpus/` — research corpus index
- `/block/` — derivatives reference and structural variation studies
- `/capstone/` — interactive meta-sleeve and allocation research
- `/tracker/` — simulated sleeve-performance tracker
- `/toolkit/` — validation methods and audit record
- `/bumble/` — dated market events and briefings with per-item verification labels
- `/about/` — company, methodology, status definitions, and disclaimers
- `/engage/` — institutional services, intake, and consultation qualification
- `CNAME` — GitHub Pages custom domain
- `.nojekyll` — serve static files directly

## Deployment
See the [release and data refresh procedure](docs/research-release-checks.md) before any change. Existing production DNS should be preserved.
1. Build a new static directory with `python3 scripts/build_public.py /tmp/bb-preview`. Verify it with the quality workflow. Publish **only** the reviewed output using a GitHub Pages artifact deployment. Disable branch-root publishing before merging. Never publish the checkout, review desk, tests, role files or runtime state. Normal runs create a preview. A manual release or a single new Bumble edition on main stages a checked artifact for owner approval. The public portfolio tools use synthetic data. See [public data controls](docs/public-data-controls.md).
2. Set the Pages custom domain to `www.blaquebaux.com`.
3. Verify `blaquebaux.com` at the GitHub organization level before DNS cutover.
4. In Namecheap, point `www` to `blaquebaux.github.io` with a CNAME.
5. Configure the apex domain for GitHub Pages redirect support.
6. Enable HTTPS after GitHub provisions the certificate.

See [`docs/v2-requirements-review.md`](docs/v2-requirements-review.md) for the source-grounded v2.0 inventory, acceptance criteria, dependencies, and roadmap.

The public [Data and Evidence policy](evidence/index.html) and [`evidence-readiness.json`](evidence-readiness.json) keep actual-performance and real-time-data publication gates closed until their evidence and approvals exist.

## Validation

- Run `python3 scripts/build_research_registry.py --check` to verify the registry and Corpus anchors.
- Run `python3 scripts/build_navigation.py --check` to verify the canonical static navigation.
- Run `python3 scripts/audit_accessibility.py` for dependency-free accessibility contracts.
- Run `bash tests/release/quality.sh /tmp/bb-candidate` with a new output directory. Only its `public` subdirectory may be served. Each build stamps a fresh manifest. See [release checks](docs/research-release-checks.md).
- Run `python3 -m unittest discover -s tests -v` for content, navigation, count, and provenance contracts.
- Keep the local Review Desk separate. Start it only with its dedicated loopback server and a private data directory.

## Local quantitative research tools

- [Backtest Audit](toolkit/audit/index.html) compares a local daily CSV with optional turnover and benchmark data. Its sample is fictional.
- [BLOCK Strategy Builder](block/builder/index.html) includes 120 catalog entries, 22 additional editable positions and 66 research studies.
- [Validation tests](toolkit/tests/index.html) provides 16 editable teaching exercises. [Research Replay](toolkit/replay/index.html) includes 31 studies.
- [Acceptance requirements](docs/toolkit-block-requirements.md) and [expansion register](docs/toolkit-block-expansion.md) separate this first implementation from later releases.

Serve a prepared preview with `python3 -m http.server 8000 --bind 127.0.0.1 --directory /tmp/bb-candidate/public`. Open `/toolkit/` or `/block/` on that origin.

## Updating the research catalog

The 20 December 2026 inventory reconciles 142 repositories to 133 research projects and nine supporting repositories. Three cross-study notes summarize shared findings outside the project count. Study IDs remain stable when a finding changes. The October research snapshot, individual summary review dates and repository inventory date describe separate events.

The version 3 registry uses nullable `repository` URLs, `repository_visibility`, exact study links, category totals and a separate `research_notes` collection. Use `corpus_url` for public study links. Keep private source material and the list of support repositories outside the checkout and the public build.

For a refresh, export the complete organization list to a private working directory with an account that can see private repositories. Keep a separate, reviewed JSON array with `name`, lowercase `visibility`, `group` and `purpose` for each supporting repository. Run from the site root, setting `PRIVATE_DIR` to that directory.

```sh
gh repo list blaquebaux --limit 1000 --json name,visibility,isArchived > "${PRIVATE_DIR:?}/inventory.json"
python3 scripts/reconcile_repositories.py "$PRIVATE_DIR/inventory.json" "$PRIVATE_DIR/support.json"
```

The offline check fails on unmatched names, duplicates, overlap, visibility changes, archives and count drift. Its failure output can identify private projects. Review new work for distinct questions, findings and publication clearance before updating the classification. Edit the Corpus and Toolkit notes, update the dated inventory and public totals, regenerate with `python3 scripts/build_research_registry.py`, then run the comparison and release tests again. Public builds use only the reviewed snapshot.

The registry build also synchronizes descriptions and statuses for Bumble’s 131 exposure records. BASE is the core framework and BLOCK is a derivatives library. Neither has one market exposure. Keep the curated asset, role, styles and routing priority separate from research status. Event details resolve exact study IDs against the catalog and omit study links if the status lookup fails.
