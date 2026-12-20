"""Stage public data only. Collect reviewed main runs into a clean local topic branch."""
import argparse
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile

if __package__ in (None, ''):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from analysis.market_pair import validate_pair

ROOT = Path(__file__).resolve().parents[1]
REPO = 'blaquebaux/site'
GROUPS = {
    'analysis-data': {'analysis/data.json': ('asof', 'stats', dict),
                      'labs/history.json': ('asof', 'series', dict)},
    'analysis-network': {'analysis/public-source-network.json': ('refreshed_at', 'entities', dict)},
    'briefings': {'bumble/briefings.json': (None, 'articles', list)},
    'bumble-feed': {'bumble/feed.json': ('generated_at', 'events', list)},
    'tracker': {'tracker/performance.json': ('asof', 'series', dict)},
    'update-tracker-data': {'tracker/macro.json': ('updatedAt', 'observations', list),
                            'tracker/options.json': ('updatedAt', 'chains', list)},
}


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()


def check(condition, message):
    if not condition:
        raise ValueError(message)


def timestamp(s):
    t = datetime.fromisoformat(s.replace('Z', '+00:00'))
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)


def inspect(raw, schema):
    def reject(value):
        raise ValueError(f'Invalid number {value}')
    data = json.loads(raw, parse_constant=reject)
    date, content, kind = schema
    check(isinstance(data[content], kind), f'Invalid {content}')
    if content == 'events':
        check(data['count'] == len(data['events']), 'Inconsistent event count')
    else:
        check(data[content], f'Empty {content}')
    return timestamp(data[date]) if date else max(timestamp(x['published_at']) for x in data[content])


def stage(group, dest, head):
    files = {}
    payloads = {}
    for name, schema in GROUPS[group].items():
        path = ROOT / name
        check(path.resolve() == path, 'Linked file')
        raw = path.read_bytes()
        inspect(raw, schema)
        payloads[name] = raw
    if group == 'analysis-data':
        validate_pair(json.loads(payloads['analysis/data.json']), json.loads(payloads['labs/history.json']))
    dest.mkdir(parents=True)
    for name, raw in payloads.items():
        target = dest / name
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(raw)
        files[name] = sha256(raw).hexdigest()
    manifest = dict(group=group, commit=head, files=files)
    (dest / 'refresh.json').write_text(json.dumps(manifest, indent=2) + '\n')


def checked_run(group, run, head, now):
    workflows = {group}
    if group == 'bumble-feed':
        workflows.add('update-tracker-data')
    check(run['head_branch'] == 'main' and run['head_sha'] == head
          and run['head_repository']['full_name'] == REPO
          and run['path'] in {f'.github/workflows/{w}.yml' for w in workflows}
          and run['event'] in {'workflow_dispatch', 'schedule', 'push'}
          and run['status'] == 'completed' and run['conclusion'] == 'success'
          and timedelta(0) <= now - timestamp(run['created_at']) < timedelta(days=7),
          'Run must be a recent successful main snapshot for this group and revision')


def read_snapshot(group, binary, head):
    schemas = GROUPS[group]
    with ZipFile(BytesIO(binary)) as z:
        names = z.namelist()
        check(len(names) == len(set(names)) and set(names) == set(schemas) | {'refresh.json'},
              'Unexpected or duplicate archive entries')
        check(sum(info.file_size for info in z.infolist()) <= 64 * 1024 * 1024, 'Oversized snapshot')
        manifest = json.loads(z.read('refresh.json'))
        check(manifest['group'] == group and manifest['commit'] == head
              and set(manifest['files']) == set(schemas), 'Incorrect snapshot manifest')
        pending = {}
        for name, schema in schemas.items():
            raw = z.read(name)
            path = ROOT / name
            check(path.resolve() == path and path.is_file(), 'Invalid target')
            check(sha256(raw).hexdigest() == manifest['files'][name], 'Incorrect snapshot digest')
            check(inspect(raw, schema) >= inspect(path.read_bytes(), schema), 'Older data refused')
            if group == 'analysis-data':
                old, new = json.loads(path.read_bytes()), json.loads(raw)
                if (old.get('method') or name == 'labs/history.json') and old['asof'] == new['asof']:
                    old.pop('generated', None)
                    new.pop('generated', None)
                    check(old == new, 'Same-session Analysis revision requires separate review')
                    raw = path.read_bytes()
            pending[name] = raw
        if group == 'analysis-data':
            analysis, history = (json.loads(pending[name]) for name in ('analysis/data.json', 'labs/history.json'))
            validate_pair(analysis, history)
        return pending


def fetch(suffix):
    return subprocess.check_output(['gh', 'api', '--method', 'GET', f'repos/{REPO}/{suffix}'])


def collect(pairs):
    branch = git('branch', '--show-current')
    head = git('rev-parse', 'HEAD')
    check(branch and branch != 'main' and not git('status', '--porcelain'), 'Use a clean topic branch')
    check(json.loads(fetch('commits/main'))['sha'] == head, 'Start at current main')
    pending = {}
    for pair in pairs:
        group, _, run_id = pair.partition('=')
        check(group in GROUPS and run_id.isdecimal(), 'Use GROUP=RUN_ID')
        route = f'actions/runs/{int(run_id)}'
        run = json.loads(fetch(route))
        checked_run(group, run, head, datetime.now(timezone.utc))
        hits = [a for a in json.loads(fetch(route + '/artifacts'))['artifacts']
                if a['name'] == 'refresh-' + group and not a['expired']]
        check(len(hits) == 1 and not pending.keys() & GROUPS[group].keys(), 'Missing or duplicate group')
        binary = fetch(f"actions/artifacts/{int(hits[0]['id'])}/zip")
        check(hits[0].get('digest') == 'sha256:' + sha256(binary).hexdigest(), 'Unverified archive digest')
        pending.update(read_snapshot(group, binary, head))
    check(not git('status', '--porcelain') and git('rev-parse', 'HEAD') == head
          and git('branch', '--show-current') == branch, 'Working tree changed')
    for name, raw in pending.items():
        (ROOT / name).write_bytes(raw)
        print('Review', name)
    print('Inspect the diff, check freshness and run the quality gate before opening a reviewed PR.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    export = commands.add_parser('stage')
    export.add_argument('group', choices=GROUPS)
    export.add_argument('directory', type=Path)
    commands.add_parser('collect').add_argument('pairs', metavar='GROUP=RUN_ID', nargs='+')
    args = parser.parse_args()
    if args.command == 'stage':
        stage(args.group, args.directory, git('rev-parse', 'HEAD'))
    else:
        collect(args.pairs)
