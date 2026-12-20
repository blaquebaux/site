# Labs correlation estimates

Labs fetches one static file after a portfolio is opened. The request does not contain holdings. The risk review export contains all holdings and supplied amounts. The separate transfer file carries scenario weights and the original Analysis estimates. Reopening it reruns the model against the matching snapshot if available.

## Sample

The initial sample comes from published Analysis closes. [The snapshot index](labs-snapshots.json) pins the revisions and lists the Tracker trading dates used as a calendar. For each revision, save its public `analysis/data.json` as `<sha>.json` in an external folder. Run `python3 analysis/labs_history.py FOLDER` on the initial revision to reproduce the file. Do not stage that archive. Never use future closes or substitute another session for a stale symbol.

The first new trading date in the Analysis refresh uses up to 64 consecutive benchmark session closes already loaded by the builder. Stocks and ETFs use adjusted prices. Crypto is sampled on the same dates and can have different closing times. Refresh review stages Analysis and Labs together. The collector rejects inconsistent dates and changes to a reviewed same-date history. The published artifact contains centered unit vectors rounded to millionths and missing markers. Their scale and level are removed. It does not contain raw bars.

Each return uses two adjacent valid closes. Flag any series with an absolute daily move of at least 50% for separate corporate-action or price review. This conservative check also catches genuine moves and cannot detect all price discontinuities. Exclude series with fewer than 20 returns or no variation. Published snapshots are rounded and are not a unified, retrospectively adjusted total-return history.

## Model

Start with SPY dates, then consider holdings in order of decreasing coverage with a ticker tie-break. Keep a holding only when the intersection retains at least 20 observations and every retained series varies. This can exclude some usable pairs but keeps a single coherent sample. Compute Pearson correlations after centering and rescaling on this intersection. Missing observations never count as flat returns.

For a holding without usable observations use an illustrative SPY loading of half the imported beta, bounded to ±0.80. For an observed holding use its sample correlation to SPY. Pairs involving a proxy use the product of the two loadings. This is equivalent to combining a market direction with a separate independent residual for each proxy. The model preserves the empirical block and positive semidefiniteness. Without matching history every pair is illustrative. The model retains 90% of each off-diagonal coefficient and sets the diagonal to one. These are fixed choices for exploration, without empirical calibration or performance claims.

Multiply each coefficient by both annual volatility estimates from Analysis. Risk is the square root of the weighted covariance quadratic form. The separate independence comparison keeps the same weights and individual volatilities. Minimum variance trades between pairs until feasible marginal risks agree within numerical tolerance. The floor of 0.05 divided by the holding count preserves every position in the transfer. The other weighting rules use only their named inputs. Blend and shock settings never alter the correlation sample.

## Independent checks

Run `python3 tests/release/verify_correlation.py` for a separate Pearson calculation and exhaustive enumeration of active bounds on small portfolios. Run `node tests/release/correlation.test.mjs` for missing dates, direction, invalid data, ordering and a 500-name optimality check. The full release checks also exercise the data builder and browser workflow. These tests verify arithmetic and behavior. They do not establish future investment outcomes or data redistribution rights.
