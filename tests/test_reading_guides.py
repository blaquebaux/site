"""Keep the local reading guides synchronized with the research catalog."""
from pathlib import Path
import json
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ReadingGuides(unittest.TestCase):
    def test_reference_catalog_guidance_is_complete(self):
        catalog = (ROOT / "block/reference.mjs").read_text()
        ids = set(re.findall(r"[AS]\('([^']*)'", catalog)) | {"eqd_long_call"}
        script = (ROOT / "block/reading.js").read_text()
        rows = re.findall(r"^  (\w+): (\[.*\]),?$", catalog, re.MULTILINE)
        self.assertEqual(len(rows), len(ids))
        self.assertEqual({key for key, _ in rows}, ids)
        shapes = script.split("const shapes={")[1].split("};")[0]
        for key, row in rows:
            when, risk, reading, diagram = json.loads(row)
            self.assertTrue(all(len(t) > 24 for t in (when, risk, reading)), key)
            if "/" in diagram:
                self.assertEqual(len(diagram.split("/")), 3, key)
            elif key != "eqd_long_call":
                self.assertRegex(shapes, rf"\b{diagram}:", key)

    def test_each_research_surface_provides_local_guidance(self):
        for app, expected in (
            ("tracker", 7), ("analysis", 2), ("capstone", 2), ("corpus", 1),
            ("bumble", 1), ("labs", 25), ("toolkit", 1), ("block", 2),
        ):
            page = (ROOT / app / "index.html").read_text()
            self.assertIn('/assets/reading.css', page, app)
            self.assertEqual(page.count('class="bb-reading'), expected, app)
            if app == "toolkit":
                self.assertEqual(page.count('class="bb-layer"'), 16)
            if app == "labs":
                self.assertEqual(page.count('class="labpanel '), expected)
