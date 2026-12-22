"""Independent fixtures for release controls. No network or live credentials."""
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import io
import json
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

from scripts import review_refresh as snap, verify_release_settings as gh, pages_archive

ROOT = Path(__file__).resolve().parents[1]
NOW = datetime(2026, 12, 20, 9, tzinfo=timezone.utc)


def protected():
    ruleset = json.loads((ROOT / 'docs/main-ruleset.json').read_text())
    ruleset['id'] = 41
    return {
        'pages': dict(build_type='workflow', cname='www.blaquebaux.com'),
        'branches/main': dict(protected=True, commit={'sha': 'c' * 40}),
        'environments/github-pages': dict(can_admins_bypass=False,
            deployment_branch_policy=dict(custom_branch_policies=True, protected_branches=False),
            protection_rules=[dict(type='required_reviewers', prevent_self_review=True,
                                   reviewers=[{'reviewer': {'login': 'fixture-reviewer'}}])]),
        'environments/github-pages/deployment-branch-policies?per_page=100':
            dict(total_count=1, branch_policies=[dict(name='main', type='branch')]),
        'rulesets?per_page=100': [ruleset], 'rulesets/41': ruleset,
        'rules/branches/main': [dict(r, ruleset_id=41) for r in ruleset['rules']]}


class Settings(unittest.TestCase):
    def test_accept_target_and_reject_control_failures(self):
        model = protected()
        self.assertTrue(gh.audit(model.__getitem__)['verified'])
        for key in model:
            missing = deepcopy(model)
            del missing[key]
            self.assertFalse(gh.audit(missing.__getitem__)['verified'], key)
        rules = 'rules/branches/main'
        env = 'environments/github-pages'
        for path, bad in [
            (['pages', 'build_type'], 'legacy'), (['pages', 'cname'], 'invalid'),
            (['branches/main', 'protected'], False), (['rulesets/41', 'bypass_actors'], [{}]),
            ([rules, 2, 'parameters', 'required_approving_review_count'], 0),
            ([rules, 3, 'parameters', 'required_status_checks', 0, 'integration_id'], 77),
            ([rules, 3, 'parameters', 'required_status_checks', 0, 'context'], 'unrelated'),
            ([rules, 3, 'parameters', 'strict_required_status_checks_policy'], False),
            ([env, 'can_admins_bypass'], True),
            ([env, 'protection_rules', 0, 'reviewers'], []),
            ([env, 'protection_rules', 0, 'prevent_self_review'], False),
            ([env + '/deployment-branch-policies?per_page=100', 'branch_policies', 0, 'name'], '*'),
            ([env + '/deployment-branch-policies?per_page=100', 'branch_policies', 0, 'type'], 'tag')]:
            modified = deepcopy(model)
            ref = modified
            for key in path[:-1]:
                ref = ref[key]
            ref[path[-1]] = bad
            self.assertFalse(gh.audit(modified.__getitem__)['verified'], path)

    def test_owner_review_is_distinct_and_fails_closed(self):
        model = protected()
        model['pages'].update(https_enforced=True, protected_domain_state='verified')
        env = model['environments/github-pages']
        guard = env['protection_rules'][0]
        guard['prevent_self_review'] = False
        guard['reviewers'][0]['type'] = 'User'
        model['rules/branches/main'][2]['parameters']['required_approving_review_count'] = 0
        def valid():
            return gh.audit(model.__getitem__, owner_review='fixture-reviewer')['verified']
        self.assertTrue(valid())
        self.assertFalse(gh.audit(model.__getitem__)['verified'])
        self.assertFalse(gh.audit(model.__getitem__, owner_review='another')['verified'])
        for item, key, bad in [(env, 'can_admins_bypass', True), (guard, 'reviewers', []),
                               (guard['reviewers'][0], 'type', 'Team'), (model['pages'], 'https_enforced', False),
                               (model['rules/branches/main'][2]['parameters'], 'required_review_thread_resolution', False),
                               (model['rules/branches/main'][0], 'type', 'missing')]:
            old = item[key]
            item[key] = bad
            self.assertFalse(valid(), key)
            item[key] = old

    def test_only_reviewed_publication(self):
        workflows = ROOT / '.github/workflows'
        for file in workflows.glob('*.yml'):
            content = file.read_text()
            for forbidden in ('git push', 'pages/builds', 'contents: write', 'pull_request_target'):
                self.assertNotIn(forbidden, content)
            if file.stem != 'site-quality':
                self.assertNotIn('pages: write', content)
                self.assertIn('stage ' + file.stem + ' ', content)
                self.assertIn("github.ref == 'refs/heads/main'", content)
        text = (workflows / 'site-quality.yml').read_text()
        self.assertEqual(text.count("github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main' && inputs.publish"), 2)
        self.assertEqual(text.count("github.event_name == 'push' && github.ref == 'refs/heads/main'"), 2)
        self.assertIn("paths: ['bumble/briefings/*.json']",text)
        self.assertIn("run: python3 scripts/check_edition.py",text)
        self.assertIn("python3 scripts/publish-briefings.py",text)
        for literal in ('default: false', 'needs: quality-gate', 'name: github-pages', 'actions/upload-pages-artifact@',
                        'pages_archive.py --verify', '"$RUNNER_TEMP/artifact.tar"',
                        'test "$APPROVED" = "$GITHUB_SHA"', '/commits/main', 'actions/deploy-pages@'):
            self.assertIn(literal, text)

    def test_official_pages_layout_and_tampering(self):
        with TemporaryDirectory() as d:
            root = Path(d) / 'public'
            root.mkdir()
            names = (ROOT / 'scripts/public-files.txt').read_text().splitlines() + ['release-manifest.json']
            for name in names:
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(name)
            dest = Path(d) / 'artifact.tar'
            pages_archive.pack(root, dest)
            with tarfile.open(dest) as archive:
                self.assertTrue(archive.getmember('.').isdir())
                self.assertTrue(archive.getmember('./toolkit').isdir())
                self.assertIn('./.nojekyll', archive.getnames())
            (root / 'index.html').write_text('wrong.html')
            with self.assertRaisesRegex(ValueError, 'Changed file'):
                pages_archive.verify(root, dest)
            (root / 'index.html').write_text('index.html')
            for suffix in ('duplicate', 'escape', 'link', 'missing'):
                damaged = Path(d) / (suffix + '.tar')
                with tarfile.open(damaged, 'w:') as z:
                    if suffix == 'missing':
                        z.add(root / 'index.html', arcname='./index.html')
                    else:
                        z.add(root, arcname='.')
                        if suffix == 'link':
                            item = tarfile.TarInfo('./alias')
                            item.type, item.linkname = tarfile.SYMTYPE, './index.html'
                            z.addfile(item)
                        else:
                            z.add(root / 'index.html', arcname='../index.html' if suffix == 'escape' else 'index.html')
                with self.assertRaises(ValueError):
                    pages_archive.verify(root, damaged)

    def test_fail_on_unknown_files_or_links(self):
        with TemporaryDirectory() as d:
            root = Path(d) / 'public'
            root.mkdir()
            (root / 'private.txt').write_text('fixture')
            with self.assertRaises(ValueError):
                pages_archive.pack(root, Path(d) / 'artifact.tar')
            (root / 'alias').symlink_to(root / 'private.txt')
            with self.assertRaises(ValueError):
                pages_archive.pack(root, Path(d) / 'artifact.tar')


def bundle(files):
    stream = io.BytesIO()
    with ZipFile(stream, 'w') as z:
        for name, raw in files.items():
            z.writestr(name, raw)
    return stream.getvalue()


def sample(group, directory):
    snap.stage(group, directory, 'abc')
    return {str(p.relative_to(directory)): p.read_bytes() for p in directory.rglob('*') if p.is_file()}


class Refresh(unittest.TestCase):
    def test_stage_and_collect_all_six_public_snapshots(self):
        groups = ['analysis-data', 'analysis-network', 'briefings', 'bumble-feed', 'tracker', 'update-tracker-data']
        with TemporaryDirectory() as d:
            for group in groups:
                raw = sample(group, Path(d) / group)
                valid = snap.read_snapshot(group, bundle(raw), 'abc')
                self.assertEqual(set(valid), set(snap.GROUPS[group]))
                for path, binary in valid.items():
                    self.assertEqual(binary, (ROOT / path).read_bytes())
                for invalid in (dict(raw, **{'../other': b'no'}), dict(raw, **{next(iter(valid)): b'{}'})):
                    with self.assertRaises(ValueError):
                        snap.read_snapshot(group, bundle(invalid), 'abc')
                with self.assertRaises(ValueError):
                    snap.read_snapshot(group, bundle(raw), 'wrong')

    def test_same_session_revision_requires_review(self):
        with TemporaryDirectory() as d:
            group, name = 'analysis-data', 'analysis/data.json'
            files = sample(group, Path(d) / 'data')
            original = files[name]
            data = json.loads(original)
            data['generated'] = '2026-12-20T16:00:00Z'
            for change in [False, True]:
                if change:
                    data['stats']['SPY']['betaSPY'] = 1.01
                files[name] = json.dumps(data).encode()
                manifest = json.loads(files['refresh.json'])
                manifest['files'][name] = hashlib.sha256(files[name]).hexdigest()
                files['refresh.json'] = json.dumps(manifest).encode()
                if change:
                    with self.assertRaisesRegex(ValueError, 'Same-session'):
                        snap.read_snapshot(group, bundle(files), 'abc')
                else:
                    self.assertEqual(snap.read_snapshot(group, bundle(files), 'abc')[name], original)

    def test_reject_invalid_run_or_older_snapshot(self):
        run = dict(head_branch='main', head_sha='abc', head_repository=dict(full_name='blaquebaux/site'),
                   event='schedule', path='.github/workflows/bumble-feed.yml',
                   status='completed', conclusion='success', created_at='2026-12-20T08:00:00Z')
        snap.checked_run('bumble-feed', run, 'abc', NOW)
        for bad in [dict(event='pull_request'), dict(head_branch='feature'), dict(head_sha='wrong'),
                    dict(path='other'), dict(conclusion='failure'), dict(created_at='2026-01-01'),
                    dict(head_repository=dict(full_name='untrusted/fork'))]:
            with self.assertRaises(ValueError):
                snap.checked_run('bumble-feed', dict(run, **bad), 'abc', NOW)
        with TemporaryDirectory() as d:
            files = sample('bumble-feed', Path(d) / 'data')
            name = 'bumble/feed.json'
            for content in (b'{', b'{"events":[],"count":0,"generated_at":"2001-01-01"}',
                            b'{"events":[],"count":1,"generated_at":"2026-12-20"}'):
                files[name] = content
                meta = json.loads(files['refresh.json'])
                meta['files'][name] = hashlib.sha256(content).hexdigest()
                files['refresh.json'] = json.dumps(meta).encode()
                with self.assertRaises(ValueError):
                    snap.read_snapshot('bumble-feed', bundle(files), 'abc')

    def test_collect_refuses_dirty_or_main_branch(self):
        for branch, status in [('main', ''), ('', ''), ('topic', ' M file')]:
            with patch.object(snap, 'git', side_effect=[branch, 'abc', status]), patch.object(snap, 'fetch') as fetch:
                with self.assertRaises(ValueError):
                    snap.collect(['bumble-feed=1'])
                fetch.assert_not_called()
