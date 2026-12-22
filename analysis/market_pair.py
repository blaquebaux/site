"""Security identity and joint release checks for Analysis and Labs."""
from datetime import date, timedelta
import json
import math
from pathlib import Path
from urllib.parse import urlencode

# Sources and review scope in docs/labs-correlation.md. Never map a unit to a share.
UNIT_START = '2025-11-07'
SYMBOL_CHANGE = '2026-12-08'
LAST_UNVERIFIED_UNIT = '2026-12-18'
UNIT_CIK = '0002070887'
OMSW_CIK = '0001944902'


def eligible(ticker, day):
    if ticker == 'OMH':
        return day < SYMBOL_CHANGE
    if ticker == 'CRACU':
        return day > LAST_UNVERIFIED_UNIT
    return True


def unit_closes(fetch, start, end):
    """Isolate the unit from bulk symbol mapping and exclude pre-listing bars."""
    first = max(start, UNIT_START)
    if first > end:
        return {}
    params = dict(symbols='CRACU', timeframe='1Day', start=first, end=end+'T23:59:59Z',
                  asof='-', adjustment='all', feed='sip', limit=10000)
    result = {}
    for _ in range(2):
        response = fetch('https://data.alpaca.markets/v2/stocks/bars?' + urlencode(params))
        # One symbol, at most 760 calendar days. No partial or aliased series.
        bars = response.get('bars') or {}
        if response.get('next_page_token') or set(bars) - {'CRACU'}:
            raise ValueError('Unexpected or incomplete unit history')
        result = {}
        for row in bars.get('CRACU', []):
            day = row['t'][:10]
            if not first <= day <= end or day in result:
                raise ValueError('Invalid unit trading dates')
            result[day] = row['c']
        if end in result:
            break
    return result


def validate_pair(analysis, history):
    day = analysis['asof']
    days = history['sessions']
    stats, meta, series, flagged = analysis['stats'], analysis['meta'], history['series'], history['flagged']
    if (not 21 <= len(days) <= 64 or days != sorted(set(days)) or days[-1] != day
            or history['asof'] != day or history['version'] != 'bb-correlation/1'
            or history['source'] not in ('published-closes', 'adjusted-closes', 'illustrative-v1')
            or any(date.fromisoformat(d).isoformat() != d for d in days)):
        raise ValueError('Analysis and Labs require the same ordered session window')
    if (analysis.get('source') == 'illustrative-v1') != (history['source'] == 'illustrative-v1'):
        raise ValueError('Analysis and Labs cannot mix illustrative and observed inputs')
    if (not isinstance(stats, dict) or not isinstance(meta, dict) or analysis['n'] != len(stats)
            or stats.keys() != meta.keys() or stats.keys() & analysis['excluded'].keys()
            or any(row['asof'] != day for row in stats.values())):
        raise ValueError('Inconsistent Analysis coverage or observation dates')
    if (not isinstance(series, dict) or 'SPY' not in series or not isinstance(flagged, list)
            or len(set(flagged)) != len(flagged) or set(flagged) & series.keys()
            or not (series.keys() | set(flagged)) <= stats.keys()):
        raise ValueError('Measured and flagged Labs symbols must belong to Analysis and be distinct')
    for ticker in ('OMH', 'CRACU', 'OMSW'):
        if ticker not in stats:
            continue
        if not eligible(ticker, day):
            raise ValueError('Unverified or retired symbol: '+ticker)
        if ticker in ('CRACU', 'OMSW'):
            cik = UNIT_CIK if ticker == 'CRACU' else OMSW_CIK
            if meta[ticker].get('cik') != cik or meta[ticker].get('provider_symbol') != ticker:
                raise ValueError('Unexpected security identity: '+ticker)
    if 'CRACU' in stats:
        # Even without a holiday calendar the number of weekdays is an upper bound.
        first = date.fromisoformat(UNIT_START)
        span = (date.fromisoformat(day) - first).days
        weekdays = sum((first + timedelta(days=i)).weekday() < 5 for i in range(1, span + 1))
        if stats['CRACU']['pairs'] > weekdays:
            raise ValueError('Unit sample predates its listing')
    for ticker, row in series.items():
        if not isinstance(row, list) or len(row) != len(days)-1:
            raise ValueError('Wrong Labs interval count for '+ticker)
        finite = [v for v in row if v is not None]
        if (len(finite) < 20 or any(type(v) is not int or abs(v) > 1_000_000 for v in finite)
                or abs(sum(finite)) > len(finite)/2 or abs(math.hypot(*finite)-1_000_000) > 4):
            raise ValueError('Invalid normalized Labs returns for '+ticker)


def reuse_reviewed(root, end):
    """A scheduled retry is not permission to revise an already reviewed close."""
    a = json.loads((Path(root)/'analysis/data.json').read_bytes())
    h = json.loads((Path(root)/'labs/history.json').read_bytes())
    validate_pair(a, h)
    if end < a['asof']:
        raise ValueError('Benchmark is older than the reviewed pair')
    return end == a['asof']
