import unittest

from scripts.reconcile_repositories import reconcile


class InventoryTest(unittest.TestCase):
    def setUp(self):
        self.registry = {
            "entries": [{"slug": "study", "repository_visibility": "private"}],
            "inventory": dict(repositories=2, private=1, public=1,
                              research_projects=1, supporting_repositories=1),
        }
        self.inventory = [
            dict(name="Study", visibility="PRIVATE", isArchived=False),
            dict(name="tools", visibility="public", archived=False),
        ]
        self.support = [dict(name="tools", group="Methods", purpose="Shared tests", visibility="public")]

    def test_exact_match(self):
        self.assertEqual(self.registry["inventory"], reconcile(self.registry, self.inventory, self.support))

    def test_replacement_and_duplicate_with_same_total(self):
        for replacement in ("study-new", "TOOLS"):
            self.inventory[0]["name"] = replacement
            with self.assertRaises(ValueError):
                reconcile(self.registry, self.inventory, self.support)

    def test_stale_counts_visibility_or_archival(self):
        for mutation in (dict(visibility="public"), dict(isArchived=True), dict(isArchived=None)):
            changed = [dict(self.inventory[0], **mutation), self.inventory[1]]
            with self.assertRaises(ValueError):
                reconcile(self.registry, changed, self.support)
        self.registry["inventory"]["private"] = 0
        with self.assertRaises(ValueError):
            reconcile(self.registry, self.inventory, self.support)

    def test_missing_unclassified_or_ambiguous_work(self):
        for inventory, support in (
            (self.inventory[:1], self.support), (self.inventory, []),
            (self.inventory, self.support + [dict(self.support[0], name="study")]),
            (self.inventory, [dict(self.support[0], purpose=" ")]),
        ):
            with self.assertRaises(ValueError):
                reconcile(self.registry, inventory, support)
