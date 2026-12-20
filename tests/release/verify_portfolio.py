"""Reprice the browser allocations using a bisection solution for the weight cap."""
import json
import math
from pathlib import Path
import random
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
rng = random.Random(71102)


def target(vol, method, cap):
    powers = {"equal": 0, "inverse": 1, "variance": 2}
    scale = [s ** powers[method] for s in vol]
    lo, hi = 0, max(scale)
    for _ in range(85):
        middle = (lo + hi) / 2
        if math.fsum(min(middle / s, cap) for s in scale) < 1:
            lo = middle
        else:
            hi = middle
    return [min(hi / s, cap) for s in scale]


def close(a, b):
    assert math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-10), (a, b)


def check(inp, out):
    p, method, cap, fraction, move = inp
    records = p["records"]
    vols = [r["volatility"] for r in records]
    original = [r["weight"] for r in records]
    weights = target(vols, method, cap)
    scenario = [w + fraction * (v-w) for w, v in zip(original, weights)]
    close(sum(scenario), 1)
    assert max(weights) <= cap + 1e-12
    assert len(out["target"]) == len(records) == len(out["scenario"]["records"])
    for i, r in enumerate(out["scenario"]["records"]):
        assert all(r[k] == records[i][k] for k in ("ticker", "beta", "volatility"))
        close(r["weight"], scenario[i])
        close(out["target"][i], weights[i])
    for k, w in [("before", original), ("after", scenario)]:
        beta = math.fsum(q * r["beta"] for q, r in zip(w, records))
        facts = dict(beta=beta, shock=move*beta, largest=max(w),
                     count=1/math.fsum(q*q for q in w),
                     independent=math.hypot(*(q*v for q,v in zip(w,vols))))
        # Without a history file, the fallback is a single market factor plus
        # independent residuals. Verify it without constructing a matrix.
        factors = [q*v*max(-.8,min(.8,.5*r["beta"])) for q,v,r in zip(w,vols,records)]
        facts["volatility"] = math.sqrt(facts["independent"]**2 + .9*(math.fsum(factors)**2-math.fsum(f*f for f in factors)))
        for field, value in facts.items():
            close(out[k][field], value)
    close(out["turnover"], math.fsum(max(0, x-y) for x,y in zip(original, scenario)))
    assert out["scenario"]["amount"] == p["amount"]


def main():
    inputs = []
    for n in [1, 2, 3, 5, 9, 40, 100, 500]:
        for _ in range(4):
            raw = [rng.uniform(.001, 10) for i in range(n)]
            positions = [dict(ticker=f"TEST{i}", weight=v/sum(raw), beta=rng.uniform(-1,4),
                              volatility=rng.uniform(.013, 1.5)) for i,v in enumerate(raw)]
            portfolio = dict(version="bb-transfer/1", units="portfolio weights and SPY beta",
                             label="Recognized holdings", goal="income", basis="value", amount=91000,
                             asOf="2025-10-02",generatedUTC="2025-10-03T12:00:00.000Z",records=positions)
            portfolio["from"] = "Analysis"
            for method in ["equal", "inverse", "variance"]:
                for cap in [1/n, rng.uniform(1/n,min(1,2.5/n)), 1]:
                    for blend in [0., .35, 1.]:
                        inputs.append([portfolio, method, cap, blend, rng.uniform(-.4, .4)])
    received = json.loads(subprocess.check_output(["node","--input-type=module","-e","""
    import fs from 'node:fs';
    import {allocation} from './assets/quant/portfolio.mjs';
    const cases=JSON.parse(fs.readFileSync(0,'utf8'));
    process.stdout.write(JSON.stringify(cases.map(c=>allocation(...c))));
    """],cwd=ROOT,input=json.dumps(inputs).encode()))
    assert len(received) == len(inputs)
    for i,o in zip(inputs,received):
        check(i,o)
    detected = 0
    for path in [("before","beta"),("after","volatility"),("target",0),("after","shock"),("scenario","amount"),("scenario","records",0,"weight"),("turnover",)]:
        bad = json.loads(json.dumps(received[0]))
        ref = bad
        for part in path[:-1]:
            ref = ref[part]
        ref[path[-1]] += .12
        try:
            check(inputs[0],bad)
        except AssertionError:
            detected += 1
    assert detected==7
    results=dict(allocations=len(inputs),position_comparisons=sum(len(x[0]['records']) for x in inputs),
                 methods=3,largest_portfolio=500,negative_controls=detected)
    print("Independent portfolio checks",results)
    if len(sys.argv)>1:
        Path(sys.argv[1]).write_text(json.dumps(results,indent=2)+'\n')


if __name__ == "__main__":
    main()
