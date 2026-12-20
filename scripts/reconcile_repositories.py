#!/usr/bin/env python3
"""Compare a private GitHub inventory and reviewed support list to the public registry."""
import argparse
import json
from collections import Counter
from pathlib import Path


def index(rows, key):
    result = {}
    for row in rows:
        name = row[key].strip().casefold()
        if not name or name in result:
            raise ValueError(f"Blank or duplicate {key}: {name}")
        result[name] = row
    return result


def reconcile(registry, inventory, support):
    projects = index(registry["entries"], "slug")
    supporting = index(support, "name")
    observed = index(inventory, "name")
    overlap = projects.keys() & supporting.keys()
    if overlap:
        raise ValueError(f"Classified twice: {sorted(overlap)}")
    expected = {name: row["repository_visibility"] for name, row in projects.items()}
    for name, row in supporting.items():
        if not row["purpose"].strip() or not row["group"].strip():
            raise ValueError(f"Missing review rationale: {name}")
        expected[name] = row["visibility"]
    missing = sorted(expected.keys() - observed.keys())
    unknown = sorted(observed.keys() - expected.keys())
    if missing or unknown:
        raise ValueError(f"Missing repositories: {missing}. Unclassified repositories: {unknown}")
    visibility = Counter()
    for name, row in observed.items():
        if row.get("isArchived", row.get("archived")) is not False:
            raise ValueError(f"Archived or unknown archive state: {name}")
        actual = row["visibility"].casefold()
        if actual not in {"private", "public"} or actual != expected[name]:
            raise ValueError(f"Review visibility: {name}")
        visibility[actual] += 1
    counts = dict(repositories=len(observed), research_projects=len(projects),
                  supporting_repositories=len(supporting), public=visibility["public"],
                  private=visibility["private"])
    for key, value in counts.items():
        if registry["inventory"][key] != value:
            raise ValueError(f"Published count differs for {key}: {value}")
    return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inventory", type=Path)
    parser.add_argument("support", type=Path)
    args = parser.parse_args()
    registry = Path(__file__).resolve().parents[1] / "research-registry.json"
    try:
        counts = reconcile(*(json.loads(p.read_text()) for p in (registry, args.inventory, args.support)))
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        parser.error(str(error))
    print(json.dumps(counts, indent=2))
