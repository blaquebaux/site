"""Make correlation inputs without publishing price bars or unscaled returns."""
import json
import math
from pathlib import Path
from statistics import fmean

ROOT = Path(__file__).resolve().parents[1]
SCALE = 1_000_000
LIMIT = 63


def history(prices, sessions, names, source):
    days = sessions[-(LIMIT + 1):]
    if len(days) < 21 or days != sorted(set(days)):
        raise ValueError("Expected ordered, distinct market sessions")
    series, flagged = {}, []
    for ticker in sorted(names):
        closes = [prices.get(ticker, {}).get(d) for d in days]
        returns = [b/a - 1 if all(x is not None and math.isfinite(x) and x > 0 for x in (a, b)) else None
                   for a, b in zip(closes, closes[1:])]
        usable = [r for r in returns if r is not None]
        # Separate snapshots can straddle a split. Do not clip away a large loss
        # or let an unconfirmed adjustment dominate a short correlation window.
        if any(abs(x) >= .5 - 1e-13 for x in usable):
            flagged.append(ticker)
            continue
        if len(usable) < 20 or max(usable) == min(usable):
            continue
        center = fmean(usable)
        length = math.sqrt(math.fsum((r-center)**2 for r in usable))
        series[ticker] = [None if r is None else round(SCALE*(r-center)/length) for r in returns]
    if "SPY" not in series:
        raise ValueError("Missing market anchor")
    return dict(version="bb-correlation/1", asof=days[-1], source=source,
                sessions=days, series=series, flagged=flagged)


def save(payload):
    path = ROOT / "labs/history.json"
    path.write_text(json.dumps(payload, allow_nan=False, separators=(",", ":"), sort_keys=True) + "\n")


def bootstrap(folder):
    """Replay archived public Analysis snapshots listed by revision. No network access."""
    provenance = json.loads((ROOT / "docs/labs-snapshots.json").read_text())
    prices = {}
    for day, sha in sorted(provenance["revisions"].items()):
        snap = json.loads((folder / (sha + ".json")).read_text())
        if day != snap["asof"] or snap["stats"]["SPY"]["asof"] != day:
            raise ValueError("Incorrect snapshot " + sha)
        for name, item in snap["stats"].items():
            if item.get("asof") == day:
                prices.setdefault(name, {})[day] = item["px"]
    # An archived close can include securities withdrawn in a later review.
    current = json.loads((ROOT / "analysis/data.json").read_bytes())
    if current["asof"] != provenance["sessions"][-1]:
        raise ValueError("Bootstrap calendar does not cover the reviewed Analysis date")
    save(history(prices, provenance["sessions"], current["stats"], "published-closes"))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=bootstrap.__doc__)
    parser.add_argument("folder", type=Path)
    bootstrap(parser.parse_args().folder)
