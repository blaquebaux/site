"""Restrict automated briefing releases to one new immutable source file."""
from datetime import datetime, timezone
from pathlib import Path
import json
import os
import re
import runpy
import subprocess

publisher = runpy.run_path(str(Path(__file__).with_name('publish-briefings.py')))


def check(changes, branch, root):
    match = re.fullmatch(r'A\tbumble/briefings/(\d{4}-\d{2}-\d{2}-(?:morning|afternoon|weekly))\.json\n', changes)
    if not match or (branch and branch != 'bumble/' + match[1]):
        raise ValueError('Automatic publication requires exactly one matching new edition')
    path = root / 'bumble' / 'briefings' / (match[1]+'.json')
    if path.is_symlink() or not path.is_file() or path.resolve() != path.absolute():
        raise ValueError('Expected an ordinary file')
    article = publisher['validate'](json.loads(path.read_text()), datetime.now(timezone.utc))
    publisher['check_edition'](match[1], article)
    if article['status'] != 'archived-unverified':
        raise ValueError('Verified claims require a separate editorial review')
    return match[1]


if __name__ == '__main__':
    revisions = [os.environ[k] for k in ('BASE_SHA','HEAD_SHA')]
    if not all(re.fullmatch(r'[a-f0-9]{40}', r) for r in revisions):
        raise ValueError('Missing commit identity')
    changes = subprocess.check_output(['git','diff','--no-renames','--name-status',*revisions,'--'],text=True)
    print('Checked edition',check(changes,os.environ.get('EDITION_BRANCH',''),Path.cwd()))
