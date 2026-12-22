import re
import json
import subprocess
import tempfile
import unittest
import xml.etree.ElementTree as ET
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from unittest.mock import patch

from analysis.universe import canonical_ticker, discover_sec_alpaca_universe


ROOT = Path(__file__).resolve().parents[1]
PRIMARY_PAGES = [
    "index.html",
    "start/index.html",
    "corpus/index.html",
    "analysis/index.html",
    "labs/index.html",
    "capstone/index.html",
    "block/index.html",
    "tracker/index.html",
    "toolkit/index.html",
    "bumble/index.html",
    "about/index.html",
    "evidence/index.html",
    "engage/index.html",
]
NAV_DESTINATIONS = {
    "/",
    "/start/",
    "/#system",
    "/corpus/",
    "/analysis/",
    "/labs/",
    "/capstone/",
    "/block/",
    "/tracker/",
    "/toolkit/",
    "/bumble/",
    "/about/",
    "/evidence/",
    "/engage/",
    "https://github.com/blaquebaux",
}


class CorpusStatusParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_status = False
        self.current = ""
        self.statuses = []

    def handle_starttag(self, tag, attrs):
        classes = dict(attrs).get("class", "").split()
        if tag == "span" and "status" in classes:
            self.in_status = True
            self.code = dict(attrs)["data-status"]
            self.current = ""

    def handle_data(self, data):
        if self.in_status:
            self.current += data

    def handle_endtag(self, tag):
        if tag == "span" and self.in_status:
            if not self.current.strip() or self.current.strip() == self.code:
                raise ValueError(f"Missing visitor label for {self.code}")
            self.statuses.append(self.code)
            self.in_status = False


class SiteContractTests(unittest.TestCase):
    def test_visitor_copy_excludes_internal_milestones(self):
        files = (ROOT / "scripts/public-files.txt").read_text().splitlines()
        terms = re.compile(r"\b(?:phase[ -]+(?:[ivx]+|\d+)|AN-\d{3}|MODULE_\d+|internal validation library|"
                           r"release candidate|live spine|research graveyard|market_regime\.txt|paper / dry-run|v\d+\.\d+)\b", re.I)
        for name in files:
            if name.endswith((".html", ".mjs", ".js")) or name in {"llms.txt", "research-registry.json"}:
                content = (ROOT / name).read_text()
                self.assertNotRegex(content, terms, name)
                self.assertNotIn('href="/docs/', content, name)

    def test_start_guide_covers_research_and_preserves_bookmarks(self):
        start = (ROOT / "start/index.html").read_text()
        main = start.split("<main>", 1)[1].split("</main>", 1)[0]
        links = set(re.findall(r'href="([^"]+)"', main))
        required = {"/" + p.removesuffix("index.html") for p in PRIMARY_PAGES}
        required -= {"/", "/start/", "/engage/"}
        required.update({"/toolkit/audit/", "/toolkit/tests/", "/toolkit/replay/",
                         "/block/builder/", "/block/derivatives-honesty.html",
                         "/about/#field-report", "/about/#failure-postmortems",
                         "/analysis/#intelligence-heading", "/tracker/#tab-chart",
                         "/labs/#base-explorer", "/corpus/#research-base"})
        self.assertFalse(required - links, required - links)
        for slug in ("question", "rejected", "survived", "spine", "now", "catalog", "explore", "base"):
            self.assertIn(f'id="{slug}"', main)
        for url in links:
            route, _, fragment = url.partition("#")
            target = ROOT / route.lstrip("/") if route else ROOT / "start"
            if target.is_dir():
                target /= "index.html"
            self.assertTrue(target.is_file(), url)
            if fragment:
                self.assertIn(f'id="{fragment}"', target.read_text(), url)
        entries = json.loads((ROOT / "research-registry.json").read_text())["entries"]
        self.assertIn(f"Browse all {len(entries)} entries", main)
        self.assertIn(f"{sum(e['status'] == 'NULL' for e in entries)} ideas", main)

    def test_public_research_links_resolve_to_corpus_records(self):
        corpus = (ROOT / "corpus/index.html").read_text()
        for page in ROOT.rglob("*.html"):
            source = page.read_text()
            self.assertNotRegex(source, r'href="https://github\.com/blaquebaux/(?!site(?:[/"]|$))', str(page))
            for slug in re.findall(r'href="/corpus/#research-([a-z0-9_-]+)"', source):
                self.assertIn(f'id="research-{slug}"', corpus, str(page))
        analysis = (ROOT / "analysis/index.html").read_text()
        for slug in set(re.findall(r'cap:"([a-z0-9_-]+)"', analysis)):
            self.assertIn(f'id="research-{slug}"', corpus)

    def test_broad_sec_universe_discovery_is_identity_only(self):
        sec = {
            "0": {"ticker": "CRWV", "title": "CoreWeave, Inc.", "cik_str": 1769628},
            "1": {"ticker": "BRK-B", "title": "Berkshire Hathaway Inc.", "cik_str": 1067983},
        }
        assets = [
            {"symbol": "CRWV", "status": "active", "tradable": True, "exchange": "NASDAQ"},
            {"symbol": "BRK.B", "status": "active", "tradable": True, "exchange": "NYSE"},
            {"symbol": "NOSEC", "status": "active", "tradable": True, "exchange": "NYSE"},
        ]
        with patch("analysis.universe.request_json", side_effect=[sec, assets]):
            universe = discover_sec_alpaca_universe({"APCA-API-KEY-ID": "test"})
        self.assertEqual("BRK.B", canonical_ticker("brk-b"))
        self.assertEqual({"CRWV", "BRK.B"}, set(universe))
        self.assertEqual("0001769628", universe["CRWV"]["cik"])
        self.assertNotIn("sector", universe["CRWV"])

    def test_primary_pages_share_navigation_destinations(self):
        for page in PRIMARY_PAGES:
            text = (ROOT / page).read_text()
            match = re.search(r'<nav class="bb-site-nav".*?</nav>', text, re.S)
            self.assertIsNotNone(match, page)
            destinations = set(re.findall(r'href="([^"]+)"', match.group(0)))
            self.assertEqual(NAV_DESTINATIONS, destinations, page)

    def test_positioning_contract(self):
        home = (ROOT / "index.html").read_text()
        self.assertIn("QUANTITATIVE INTELLIGENCE FOR FINANCE", home)
        self.assertIn("BUILD. VALIDATE. INTEGRATE.", home)
        self.assertIn("A CARTER WARRENS COMPANY", home)
        self.assertNotIn("Proprietary capital deployment is underway", home)

    def test_engage_page_preserves_commercial_boundaries(self):
        engage = (ROOT / "engage/index.html").read_text()
        config = (ROOT / "assets/engage-config.js").read_text()
        self.assertIn("Independent by design.", engage)
        self.assertIn("ceo@blaquebaux.com", engage)
        self.assertIn("This page prepares an email inquiry", engage)
        self.assertNotIn("sample deliverable", engage.lower())
        self.assertNotRegex(engage, r"\$[0-9]")
        self.assertRegex(config, r'googleFormUrl: "https://docs\.google\.com/forms/d/e/[A-Za-z0-9_-]+/viewform"')
        self.assertRegex(config, r'appointmentScheduleUrl: "https://calendar\.google\.com/calendar/appointments/schedules/[A-Za-z0-9_-]+"')

    def test_corpus_counts_reconcile(self):
        corpus = (ROOT / "corpus/index.html").read_text()
        parser = CorpusStatusParser()
        parser.feed(corpus)
        counts = Counter(parser.statuses)
        self.assertEqual(133, len(parser.statuses))
        self.assertEqual(9, counts["LIVE"] + counts["LIVE PATH"] + counts["LIVE DRIVER"])
        self.assertEqual(7, counts["GOVERNED"])
        self.assertEqual(19, counts["VALIDATION"])
        self.assertEqual(32, counts["RESEARCH"])
        self.assertEqual(14, counts["CONCEPT"])
        self.assertEqual(52, counts["NULL"])
        records = json.loads((ROOT / "research-registry.json").read_text())["entries"]
        labels = {}
        for record in records:
            code = record["status"]
            self.assertEqual(labels.setdefault(code, record["status_label"]), record["status_label"])
            self.assertEqual(code, record["provenance"]["validation_stage"])
        self.assertEqual(len(labels), len(set(labels.values())))
        for label in ("Active research / 25", "Portfolio designs / 14", "Research / 28", "Concept / 14", "Null results / 52"):
            self.assertIn(label, corpus)

    def test_research_registry_is_current_and_complete(self):
        subprocess.run(["python3", "scripts/build_research_registry.py", "--check"], cwd=ROOT, check=True)
        registry = json.loads((ROOT / "research-registry.json").read_text())
        entries = registry["entries"]
        self.assertEqual(133, len(entries))
        self.assertEqual(133, len({entry["id"] for entry in entries}))
        self.assertEqual(133, len({entry["slug"] for entry in entries}))
        required = {"id", "slug", "name", "repository", "category", "status", "status_label", "finding", "evidence_date", "methods", "provenance", "related_products", "corpus_url"}
        provenance_required = {"data_window", "benchmark", "costs", "validation_stage", "code_commit", "limitations"}
        corpus = (ROOT / "corpus/index.html").read_text()
        for entry in entries:
            self.assertTrue(required.issubset(entry), entry["slug"])
            self.assertTrue(provenance_required.issubset(entry["provenance"]), entry["slug"])
            self.assertIn(f'id="research-{entry["slug"]}"', corpus)

    def test_inventory_reconciles_and_keeps_private_code_private(self):
        registry = json.loads((ROOT / "research-registry.json").read_text())
        inv, entries = registry["inventory"], registry["entries"]
        self.assertEqual(142, inv["repositories"])
        self.assertEqual((1, 141), (inv["public"], inv["private"]))
        self.assertEqual(inv["repositories"], inv["public"] + inv["private"])
        self.assertEqual(len(entries), inv["research_projects"])
        self.assertEqual(inv["repositories"], len(entries) + inv["supporting_repositories"])
        self.assertEqual(Counter(e["category"] for e in entries), registry["category_counts"])
        self.assertEqual(Counter(e["status"] for e in entries), registry["status_counts"])
        self.assertTrue(all(e["repository"] is None and e["repository_visibility"] == "private" for e in entries))
        self.assertEqual([f"{k:03d}" for k in range(1,134)], [e["id"] for e in entries])
        for name in ("index.html","about/index.html","start/index.html","corpus/index.html","evidence/index.html","llms.txt"):
            source = (ROOT / name).read_text()
            self.assertIn(str(inv["repositories"]), source, name)
            self.assertIn(str(len(entries)), source, name)
        for name in ("labs/index.html","capstone/index.html","research-registry.json"):
            self.assertNotIn("github.com/blaquebaux/", (ROOT / name).read_text())
        notes = registry["research_notes"]
        self.assertEqual(3, len(notes))
        self.assertFalse({r["slug"] for r in notes} & {e["slug"] for e in entries})
        self.assertTrue(all(r["related_studies"] for r in notes))
        corpus = (ROOT / "corpus/index.html").read_text()
        for category, count in registry["category_counts"].items():
            self.assertRegex(corpus, rf'href="#group-{category}">[^<]+<span>{count}</span>')
        home = (ROOT / "index.html").read_text()
        self.assertIn(f'Including {registry["category_counts"]["null"]} null results',home)
        discovery = (ROOT / "llms.txt").read_text()
        for label, codes in (("Original claim unsupported", {"NULL"}), ("Research in progress", {"RESEARCH"})):
            names = [e["name"] for e in entries if e["status"] in codes]
            self.assertIn(f"{label} ({len(names)}). " + ", ".join(names) + ".", discovery)

    def test_study_routes_are_exact_and_complete(self):
        from urllib.parse import urlsplit
        data = json.loads((ROOT / "research-registry.json").read_text())
        entries = {e["slug"]:e for e in data["entries"]}
        self.assertEqual(("040","null","NULL"), tuple(entries["bear"][key] for key in ("id","category","status")))
        self.assertNotIn("labs", entries["bridge"]["related_products"])
        self.assertNotIn("capstone", entries["bulk"]["related_products"])
        projects = lambda product: {slug for slug,e in entries.items() if product in e["related_products"]}
        self.assertEqual({s for s,e in entries.items() if e["category"]=="active"},projects("labs"))
        portfolios = {s for s,e in entries.items() if e["category"]=="capstone"}
        self.assertEqual(portfolios,projects("tracker"))
        self.assertEqual(portfolios | {"block"},projects("capstone"))
        meta = json.loads((ROOT / "analysis/data.json").read_text())["meta"]
        observed = {slug for row in meta.values() for _,slug in row.get("sleeve", [])}
        goals = set(re.findall(r'cap:"([a-z0-9_-]+)"',(ROOT/"analysis/index.html").read_text()))
        self.assertEqual(observed | goals, projects("analysis"))
        for entry in entries.values():
            for link in entry["links"]:
                u = urlsplit(link["href"])
                self.assertFalse(u.scheme or u.netloc)
                self.assertTrue(u.path.startswith("/"))
                target = ROOT / u.path.lstrip("/")
                if target.is_dir():
                    target /= "index.html"
                self.assertTrue(target.is_file(), link)
                if u.fragment:
                    self.assertIn(f'id="{u.fragment}"', target.read_text(), link)
                if u.query:
                    self.assertEqual(u.query, "study=" + entry["slug"])

    def test_generated_navigation_and_accessibility_contracts(self):
        subprocess.run(["python3", "scripts/build_navigation.py", "--check"], cwd=ROOT, check=True)
        subprocess.run(["python3", "scripts/audit_accessibility.py"], cwd=ROOT, check=True)

    def test_release_manifest_contract(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "release-manifest.json"
            subprocess.run(["python3", "scripts/build_release_manifest.py", "--output", str(output)], cwd=ROOT, check=True)
            manifest = json.loads(output.read_text())
        self.assertRegex(manifest["site_commit"], r"^[0-9a-f]{40}$")
        self.assertEqual(133, manifest["registry"]["entries"])
        expected = {"research-registry.json", "evidence-readiness.json", "analysis/data.json", "labs/history.json", "analysis/public-source-network.json", "bumble/feed.json", "bumble/briefings.json", "tracker/performance.json", "tracker/macro.json", "tracker/options.json"}
        self.assertEqual(expected, set(manifest["data_artifacts"]))
        self.assertTrue(all(item["timestamp"] for item in manifest["data_artifacts"].values()))
        self.assertIn("not verified actual performance", manifest["performance_note"])

    def test_phase_three_release_gates_remain_closed(self):
        readiness = json.loads((ROOT / "evidence-readiness.json").read_text())
        self.assertEqual("RESEARCH_ONLY", readiness["release_state"])
        for family in ("actual_performance_gates", "real_time_data_gates"):
            gates = readiness[family]
            self.assertFalse(gates["approved_for_publication"])
        evidence_page = (ROOT / "evidence/index.html").read_text()
        self.assertIn("RESEARCH ONLY", evidence_page)
        self.assertIn("What does “LIVE” mean in a study?", evidence_page)

    def test_homepage_counts_match_registry_taxonomy(self):
        entries = json.loads((ROOT / "research-registry.json").read_text())["entries"]
        operational = sum(entry["status"] in {"LIVE", "LIVE PATH", "LIVE DRIVER"} for entry in entries)
        categories = Counter(entry["category"] for entry in entries)
        home = (ROOT / "index.html").read_text()
        expected = [operational, categories["capstone"], 16, categories["research"] + categories["concept"], categories["null"]]
        for value in expected:
            self.assertRegex(home, rf'<div class="metric"><b>{value}</b>')

    def test_sitemap_covers_primary_pages(self):
        root = ET.parse(ROOT / "sitemap.xml").getroot()
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        urls = {node.text for node in root.findall("sm:url/sm:loc", ns)}
        expected = {
            "https://www.blaquebaux.com/" + ("" if page == "index.html" else page.removesuffix("index.html"))
            for page in PRIMARY_PAGES
        }
        self.assertTrue(expected.issubset(urls))

    def test_bumble_uses_catalog_studies_and_statuses(self):
        entries = json.loads((ROOT / "research-registry.json").read_text())["entries"]
        exposures = json.loads((ROOT / "bumble/sleeve_exposure.json").read_text())
        self.assertEqual({e["slug"] for e in entries} - {"base", "block"}, set(exposures))
        for study in entries:
            if study["slug"] in exposures:
                record = exposures[study["slug"]]
                self.assertEqual(record["desc"], study["description"])
                self.assertEqual(record["status_label"], study["status_label"])
                self.assertEqual(record["status"], study["status"].lower())
                self.assertIn(record["routing_priority"], (0, 2))
        events = json.loads((ROOT / "bumble/feed.json").read_text())["events"]
        for event in events:
            for direction in ("with", "against", "na"):
                for slug in event.get("fit", {}).get(direction, []):
                    self.assertIn(slug, exposures)

    def test_bumble_editorial_files_have_no_em_dash(self):
        paths = [ROOT / "bumble/index.html", *sorted((ROOT / "bumble").glob("*.json")), *sorted((ROOT / "bumble/briefings").glob("*.json"))]
        for path in paths:
            self.assertNotIn("—", path.read_text(), str(path.relative_to(ROOT)))

    def test_claim_language_does_not_overstate_performance(self):
        about = (ROOT / "about/index.html").read_text()
        analysis = (ROOT / "analysis/index.html").read_text()
        self.assertNotIn("currently deploying proprietary capital", about)
        self.assertNotIn("attributable live track record now being established", about)
        self.assertIn("not a verified live track record", about)
        self.assertIn("Illustrative data only", analysis)
        self.assertNotIn("Prices are closing values", analysis)
        self.assertNotIn("crypto spot is live", analysis)

    def test_analysis_intelligence_contract_and_fixture(self):
        spec = (ROOT / "docs/analysis-intelligence-requirements.md").read_text()
        analysis = (ROOT / "analysis/index.html").read_text()
        fixture = json.loads((ROOT / "analysis/network-fixtures.json").read_text())
        for phrase in (
            "AN-211 economic relationship and consequence map",
            "customer, supplier, lender, borrower, competitor, counterparty",
            "point-in-time",
            "positive, negative, mixed, or indeterminate",
            "second-order",
            "third-order",
            "eligible_sleeves",
            "assigned_sleeve",
            "Inline XBRL",
            "MDRM is used only when an applicable bank regulatory filing",
            "licensed supply-chain datasets",
            "Legal/compliance review",
        ):
            self.assertIn(phrase, spec)
        self.assertNotIn("OPEN AN-211 PREVIEW", analysis)
        self.assertNotIn("Fictional Manufacturer A", analysis)
        self.assertIn("Check AAPL filing coverage", analysis)
        self.assertNotIn("Run verified AAPL network", analysis)
        self.assertIn("Verified anonymous", analysis)
        self.assertIn("Coverage gap", analysis)
        for destination in ("/bumble/", "/corpus/", "/capstone/"):
            self.assertIn(f'href="{destination}"', analysis)
        self.assertEqual("ILLUSTRATIVE_NON_LIVE", fixture["dataset_state"])
        self.assertIn("Not observed market data", fixture["provenance"]["limitations"])
        scenario = fixture["scenarios"][0]
        self.assertIsNone(scenario["sleeve_decision"]["assigned_sleeve"])
        self.assertGreater(len(scenario["sleeve_decision"]["eligible_sleeves"]), 1)
        self.assertIn(2, {item["depth"] for item in scenario["consequences"]})
        self.assertIn(3, {item["depth"] for item in scenario["consequences"]})
        edge_required = {
            "from", "to", "direction", "type", "source", "source_url",
            "valid_from", "valid_to", "confidence", "confidence_rationale",
            "materiality", "materiality_basis", "substitutability",
            "substitutability_rationale",
        }
        for edge in scenario["relationships"]:
            self.assertTrue(edge_required.issubset(edge), edge["id"])
            self.assertEqual("illustrative", edge["evidence_state"])

    def test_public_source_network_contract(self):
        subprocess.run(["python3", "scripts/update_analysis_network.py", "--check"], cwd=ROOT, check=True)
        feed = json.loads((ROOT / "analysis/public-source-network.json").read_text())
        market = json.loads((ROOT / "analysis/data.json").read_text())
        self.assertIn("SPCX", market["meta"])
        self.assertIn("SPCX", market["stats"])
        self.assertIsNone(market["stats"]["SPCX"]["r1y"])
        self.assertTrue({"AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "TSLA", "SPCX"}.issubset(feed["entities"]))
        apple = feed["entities"]["AAPL"]
        self.assertEqual("0000320193", apple["cik"])
        self.assertTrue(apple["source_url"].startswith("https://www.sec.gov/"))
        self.assertEqual("issuer-reported fact", apple["observations"][0]["classification"])
        self.assertTrue(any(edge["identity_state"] == "not disclosed" for edge in apple["relationships"]))
        self.assertTrue(all(edge["source_locator"] for edge in apple["relationships"]))
        self.assertTrue(all("confidence" in edge and "limitations" in edge for edge in apple["relationships"]))
        self.assertTrue(all("hypothesis" in item["confidence"] or "scenario" in item["confidence"] or "independently sourced" in item["confidence"] for item in apple["hypotheses"]))
        for ticker in ("MSFT", "NVDA", "GOOGL", "AMZN", "TSLA", "SPCX"):
            entity = feed["entities"][ticker]
            self.assertEqual("structured_only", entity["review_state"])
            self.assertTrue(entity["observations"])
            self.assertEqual([], entity["relationships"])
            self.assertEqual([], entity["hypotheses"])
            self.assertIsNone(entity["assigned_sleeve"])
            self.assertTrue(all("SEC XBRL structured fact" in item["classification"] for item in entity["observations"]))
        analysis = (ROOT / "analysis/index.html").read_text()
        self.assertIn('fetch("data.json"+location.search)', analysis)
        self.assertIn("UNCLASSIFIED / REVIEW PENDING", analysis)
        self.assertIn("None of these symbols are in the illustrative set", analysis)
        self.assertIn("SEC mapped &middot;", analysis)
        self.assertIn("mapped / filing pending", analysis)
        self.assertIn("classification_state", (ROOT / "analysis/build_data.py").read_text())
        self.assertTrue((ROOT / "analysis/universe.py").exists())
        self.assertIn("PUBLIC SEC FILINGS", analysis)
        self.assertIn("open EDGAR source", analysis)
        self.assertIn('fetch("public-source-network.json"+location.search,{signal:AbortSignal.timeout(10000)})', analysis)
        self.assertIn("FILING DATA ONLY / WRITTEN DISCLOSURES AWAIT REVIEW", analysis)
        self.assertIn("relationships not reviewed", analysis)
        self.assertIn("No relationship conclusion", analysis)


if __name__ == "__main__":
    unittest.main()
