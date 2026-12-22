#!/usr/bin/env python3
"""Build and verify the public research registry from the rendered Corpus."""

from __future__ import annotations

import argparse
import html
import json
import re
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CORPUS = ROOT / "corpus/index.html"
REGISTRY = ROOT / "research-registry.json"
EVIDENCE_DATE = "2026-10-09"
# This dated inventory contains totals only. Keep the private name-to-purpose
# review outside the public repository, including its patch and static output.
REVIEW_DATE = "2026-12-20"
INVENTORY = {
    "checked_at": REVIEW_DATE,
    "repositories": 142,
    "public": 1,
    "private": 141,
    "research_projects": 133,
    "supporting_repositories": 9,
}
STUDIES = json.loads((ROOT / "scripts/study_evidence.json").read_text())
GROUPS = ("active", "capstone", "research", "concept", "null")
REVIEWED = {
    "bear", "bastion", "buffett", "block", "burdensome", "boulder", "bifurcate",
    "bigbrother", "ballast", "apac",
}
NOTE_RE = re.compile(
    r'<article id="([a-z-]+)" data-note="([0-9-]+)">.*?<h3>(.*?)</h3>\s*<p>(.*?)</p>(.*?)</article>',
    re.S,
)
SECTION_RE = re.compile(r'<section [^>]*data-category="([a-z]+)"[^>]*>(.*?)</section>', re.S)


ENTRY_RE = re.compile(
    r'<a class="repo repo-explained"(?P<attrs>[^>]*)>'
    r'<span class="num">(?P<number>[^<]+)</span>'
    r'<span class="name">(?P<name>[^<]+)</span>'
    r'<span class="repo-copy"><span class="desc">(?P<description>.*?)</span>'
    r'<span class="why [^"]+"><strong>(?P<label>[^<]+)</strong>\s*(?P<finding>.*?)</span></span>'
    r'<span class="status [^"]+" data-status="(?P<status>[^"]+)">(?P<status_label>[^<]+)</span></a>'
)


def clean(value: str) -> str:
    return " ".join(html.unescape(re.sub(r"<[^>]+>", "", value)).split())


def application_links(slugs: set[str], categories: dict[str, str]) -> tuple[dict, list]:
    """Index full study IDs, including routes generated at run time."""
    links = {slug: [] for slug in slugs}

    def add(slug, product, label, href):
        if slug not in links:
            raise ValueError(f"Unknown {product} study: {slug}")
        item = {"product": product, "label": label, "href": href}
        if item not in links[slug]:
            links[slug].append(item)

    def page(name):
        return (ROOT / name / "index.html").read_text()

    labs = page("labs")
    capstone = page("capstone")
    for group, markup in (("active", labs), ("capstone", capstone)):
        ids = re.findall(r'\bslug:"([a-z0-9-]+)"', markup)
        expected = {key for key, value in categories.items() if value == group}
        if len(ids) != len(expected) or set(ids) != expected:
            raise ValueError(f"Research and {group} selections do not agree: {set(ids) ^ expected}")
    for slug, category in categories.items():
        if category == "active":
            if f'id="{slug}-explorer"' not in labs:
                raise ValueError(f"Missing Labs study: {slug}")
            add(slug, "labs", "Try this study in Labs", f"/labs/#{slug}-explorer")
        elif category == "capstone":
            add(slug, "capstone", "Compare portfolio choices", f"/capstone/?study={slug}#capName")

    tracker = page("tracker")
    portfolio_ids = re.findall(r"'([a-z0-9-]+)'", re.search(r"const capstoneOrder=\[(.*?)\]", tracker)[1])
    series = json.loads((ROOT / "tracker/performance.json").read_text())["series"]
    if set(portfolio_ids) != {s for s in slugs if categories[s] == "capstone"}:
        raise ValueError("Tracker and Capstone must offer the same portfolio designs")
    for slug in portfolio_ids:
        if slug not in series:
            raise ValueError(f"Tracker series unavailable: {slug}")
        add(slug, "tracker", "View the simulated portfolio", f"/tracker/?study={slug}#tab-chart")

    meta = json.loads((ROOT / "analysis/data.json").read_text())["meta"]
    holdings = {slug for item in meta.values() for _, slug in item.get("sleeve", [])}
    goals = set(re.findall(r'\bcap:"([a-z0-9-]+)"', page("analysis")))
    for slug in holdings | goals:
        add(slug, "analysis", "Explore portfolio exposures", "/analysis/#holdings")

    toolkit = page("toolkit")
    notes = []
    for match in NOTE_RE.finditer(toolkit):
        key, date, title, intro, body = match.groups()
        url = f"/toolkit/#{key}"
        subjects = re.findall(r'href="/corpus/#research-([a-z0-9-]+)"', match[0])
        for slug in subjects:
            add(slug, "toolkit", "Compare studies in Toolkit", url)
        notes.append({
            "slug": key, "name": clean(title), "category": "methodology",
            "description": clean(intro), "finding": clean(body), "evidence_date": date,
            "status": "NOTE", "status_label": "Cross-study note",
            "related_products": ["toolkit"], "related_studies": subjects, "corpus_url": url,
        })
    if not notes or len({note["slug"] for note in notes}) != len(notes):
        raise ValueError("Missing or duplicated cross-study notes")
    if 'href="/corpus/#research-base"' in toolkit:
        add("base", "toolkit", "Explore the testing methods", "/toolkit/#validation-toolkit")
    add("block", "block", "Explore the 120 strategies", "/block/")
    add("block", "block", "Build a position", "/block/builder/")
    add("block", "block", "Read Where the Fee Lives", "/block/derivatives-honesty.html")
    add("block", "capstone", "Compare contract variations", "/capstone/#variations")
    add("base", "start", "Follow the BASE example", "/start/#base")
    add("bastion", "corpus", "Read the standalone BEAR test", "/corpus/#research-bear")
    add("bear", "corpus", "See how BASTION used this hedge", "/corpus/#research-bastion")
    add("bloated", "corpus", "Read the concentration study", "/corpus/#bloated-model-risk")
    return links, notes


def build() -> dict:
    source = CORPUS.read_text()
    sections = SECTION_RE.findall(source)
    if tuple(key for key, _ in sections) != GROUPS:
        raise ValueError("Missing, duplicated or reordered Corpus group")
    entries = []
    for category, section in sections:
        for match in ENTRY_RE.finditer(section):
            anchor = re.fullmatch(r' id="research-([a-z0-9_-]+)" href="#research-\1"', match["attrs"])
            if not anchor:
                raise ValueError(f"Invalid or conflicting Corpus anchor for {match['name']}")
            slug = anchor[1]
            status = match["status"]
            allowed = {
                "active": {"LIVE", "LIVE PATH", "LIVE DRIVER", "VALIDATION"},
                "capstone": {"GOVERNED", "VALIDATION", "RESEARCH"},
                "research": {"RESEARCH"}, "concept": {"CONCEPT"}, "null": {"NULL"},
            }
            if status not in allowed[category]:
                raise ValueError(f"{slug}: {status} does not belong in {category}")
            entries.append({
                "id": f"{int(clean(match['number'])):03d}",
                "slug": slug,
                "name": clean(match["name"]),
                "repository": None,
                "repository_visibility": "private",
                "category": category,
                "status": status,
                "status_label": clean(match["status_label"]),
                "description": clean(match["description"]),
                "finding": clean(match["finding"]),
                "evidence_date": EVIDENCE_DATE,
                "summary_reviewed_at": REVIEW_DATE if slug in REVIEWED else None,
                "methods": f"/corpus/#research-{slug}",
                "provenance": {
                    "data_window": "Not documented in the public research record.",
                    "benchmark": "Not documented in the public research record.",
                    "costs": "Not documented in the public research record.",
                    "validation_stage": status,
                    "code_commit": None,
                    "limitations": "The public summary reports the original study. Its assumptions and results have not been independently reproduced here.",
                },
                "corpus_url": f"/corpus/#research-{slug}",
            })
    expected = INVENTORY["research_projects"]
    if len(entries) != expected or source.count('class="repo repo-explained"') != expected:
        raise ValueError(f"Expected {expected} catalog entries, found {len(entries)}")
    for field in ("id", "slug", "name"):
        if len({entry[field] for entry in entries}) != expected:
            raise ValueError(f"Duplicate research {field}")
    entries.sort(key=lambda entry: entry["id"])
    categories = {entry["slug"]: entry["category"] for entry in entries}
    links, notes = application_links(set(categories), categories)
    if not set(STUDIES) <= {e["slug"] for e in entries if e["category"]=="null"}:
        raise ValueError("Evidence must refer to a matching null study")
    for entry in entries:
        if entry["slug"] in STUDIES:
            detail = STUDIES[entry["slug"]]
            if set(detail) != {"question","design","data_window","benchmark","costs","result","failure"} or not all(detail.values()):
                raise ValueError("Incomplete study record")
            entry["provenance"].update(detail)
            entry["summary_reviewed_at"] = "2026-12-21"
        entry["links"] = links[entry["slug"]]
        entry["related_products"] = sorted({item["product"] for item in entry["links"] if item["product"] != "corpus"})
    return {
        "schema_version": 3,
        "generated_at": REVIEW_DATE,
        "source": "/corpus/",
        "evidence_date": EVIDENCE_DATE,
        "inventory": INVENTORY,
        "category_counts": dict(Counter(categories.values())),
        "status_counts": dict(Counter(entry["status"] for entry in entries)),
        "status_note": "LIVE codes identify models and strategy components used in research. They do not establish actual investment returns.",
        "research_notes": notes,
        "entries": entries,
    }


def bumble_exposures(registry):
    """Sync study metadata without changing the event router's inputs or ranking."""
    path = ROOT / "bumble/sleeve_exposure.json"
    exposures = json.loads(path.read_text())
    # The core framework and derivatives library have no single exposure.
    studies = {e["slug"]: e for e in registry["entries"] if e["slug"] not in {"base", "block"}}
    if exposures.keys() != studies.keys():
        raise ValueError(f"Review Bumble coverage: {exposures.keys() ^ studies.keys()}")
    for slug, row in exposures.items():
        if row["routing_priority"] not in (0, 2):
            raise ValueError(f"Invalid Bumble priority: {slug}")
        study = studies[slug]
        row.update(desc=study["description"], status=study["status"].lower(),
                   status_label=study["status_label"])
    return path, json.dumps(exposures, indent=1, sort_keys=True) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail if generated files differ")
    args = parser.parse_args()
    registry = build()
    registry_text = json.dumps(registry, indent=2, ensure_ascii=False) + "\n"
    outputs = [(REGISTRY, registry_text), bumble_exposures(registry)]
    for path, content in outputs:
        if args.check:
            if not path.exists() or path.read_text() != content:
                raise SystemExit(f"{path.name} is out of date")
        else:
            path.write_text(content)


if __name__ == "__main__":
    main()
