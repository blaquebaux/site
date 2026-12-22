import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from scripts.check_edition import check, publisher
from scripts.illustrations import verify, ROOT


class Publication(unittest.TestCase):
    def test_only_new_matching_unverified_article_can_stage(self):
        key = '2026-12-21-afternoon'
        name = 'bumble/briefings/'+key+'.json'
        branch = 'bumble/'+key
        change = 'A\t'+name+'\n'
        for b in (branch,''):
            self.assertEqual(check(change,b,ROOT),key)
        for bad in ('',change.replace('A','M',1),change.replace('A','D',1),
                    change+'M\tindex.html\n',change+change,change.replace('afternoon','friday')):
            with self.assertRaises(ValueError):
                check(bad,branch,ROOT)
        with self.assertRaises(ValueError):
            check(change,branch+'x',ROOT)
        with TemporaryDirectory() as tmp:
            p = Path(tmp)/name
            p.parent.mkdir(parents=True)
            source = json.loads((ROOT/name).read_bytes())
            for patch in (dict(status='verified'),dict(id='other'),dict(kind='morning')):
                p.write_text(json.dumps(dict(source,**patch)))
                with self.assertRaises(ValueError):
                    check(change,branch,Path(tmp))
            p.write_text(json.dumps(source))
            cached = p.parent.parent/'briefings.json'
            cached.write_text('{"articles":[]}')
            publisher['build'](p.parent.parent)
            self.assertEqual(json.loads(cached.read_bytes())['articles'],[source])

    def test_illustrations_are_reproducible_and_reject_relabelled_prices(self):
        verify()
        with TemporaryDirectory() as tmp:
            p=Path(tmp)/'analysis/data.json'
            p.parent.mkdir()
            wrong=json.loads((ROOT/'analysis/data.json').read_bytes())
            wrong['stats']['SPY']['px']+=.01
            p.write_text(json.dumps(wrong))
            with self.assertRaisesRegex(ValueError,'illustrative'):
                verify(Path(tmp))
        self.assertNotIn('ALPACA_', (ROOT/'.github/workflows/analysis-data.yml').read_text())
