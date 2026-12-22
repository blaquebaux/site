# BUMBLE editorial publishing

The handset layout is preserved. Signal collection and editorial publication use separate feeds. An hourly signal refresh never removes the briefing archive.

Add one complete edition under `bumble/briefings/<id>.json` through a protected pull request. The release build validates the sources and compiles the archive. Pages requires owner approval.

Required format:

```json
{
  "id": "2026-10-09-afternoon",
  "kind": "afternoon",
  "status": "mock",
  "title": "Market Pulse: example structure",
  "summary": "Illustrative editorial format; contains no live market data.",
  "published_at": "2026-10-09T15:47:00-04:00",
  "observed_at": "2026-10-09T15:45:00-04:00",
  "reviewed_by": "Named editor",
  "dash_replacement": ";",
  "sections": [
    {"heading": "What changed: observed", "paragraphs": ["Reviewed observations with attributable sources."]},
    {"heading": "What mattered: interpretation", "paragraphs": ["Editorial interpretation."]},
    {"heading": "What we are watching", "list": ["Upcoming event."]},
    {"heading": "Where we see things going", "paragraphs": ["Conditional outlook."]}
  ],
  "signal": "BLAQUE BAUX Signal: conditional synthesis.",
  "sources": [{"label": "Actual supporting source title", "url": "https://example.com/"}]
}
```

This is a schema example, not a publishable report. Replace example sources and copy. Kinds are `morning`, `afternoon` (Monday through Friday in America/New_York), and `weekly` (Saturday). Timestamps require an explicit UTC offset; the reader always displays ET, including daylight saving. `observed_at` describes the market snapshot, not the time a feed was fetched. Weekly titles and sections should state the reviewed date range.

`verified` means an editor checked all factual claims against the actual linked sources. It does not mean streaming quotes. `mock` means illustrative, unverified copy. `archived-unverified` covers dated automated or recovered editions awaiting factual and citation review; it is distinct from a mock. Original edition dates and archival upload timestamps are displayed separately. All statuses are displayed on cards and articles. Do not promote cached ChatGPT summaries with unresolved citation markers to verified articles. Source retrieval and factual review are human editorial obligations, not inferred from a JSON flag.

Em dashes in editorial text are replaced with the chosen semicolon or colon during compilation; URLs are preserved. Prefer editing punctuation manually for sentence meaning. No raw HTML is accepted. Article links use `/bumble/#brief/<id>` and survive reload; the detail view includes the archive navigation and source links.

See the [cloud publication instructions](CLOUD-PUBLISHING.md) for the protected PR and release process.

Legacy EDGAR/TAPE items remain visible and are labeled as source events with unverified analysis. The publisher does not retroactively verify those items. Failure of either feed is visibly reported while the other remains usable.
