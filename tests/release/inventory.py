"""Compare a new public directory byte for byte with its reviewed input set."""
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import struct

root = Path(__file__).resolve().parents[2]
dest = Path(sys.argv[1]).resolve()
names = (root/'scripts/public-files.txt').read_text().splitlines()
assert len(names) == len(set(names))
actual = {p.relative_to(dest).as_posix() for p in dest.rglob('*') if p.is_file()}
assert actual == set(names) | {'release-manifest.json'}, actual.symmetric_difference(set(names))
for n in names:
    file = dest/n
    assert file.resolve() == file and file.read_bytes() == (root/n).read_bytes(), n
    assert not re.search(r'(^|/)(api|scripts|docs|\.git|review|roles|tests)(/|$)|\.(db|sqlite|key|pem)|-(risk|operations|analyst|admin)\.txt$', n) or n in {
        'toolkit/tests/index.html','toolkit/tests/engine.mjs','toolkit/tests/app.mjs',
        'toolkit/tests/validation.css','toolkit/tests/validation.mjs'}, n
    if file.suffix in {'.html','.mjs','.js'}:
        assert not re.search(r'api/local-desk|api/review|Local role file|scripts/review|id="signIn"',file.read_text()), n
meta=json.loads((dest/'release-manifest.json').read_text())
head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
assert meta['site_commit']==head==os.environ.get('GITHUB_SHA',head)
assert abs((datetime.now(timezone.utc)-datetime.fromisoformat(meta['generated_at'])).total_seconds())<1800
assert meta['registry']['entries']==len(json.loads((dest/'research-registry.json').read_text())['entries'])
assert all((dest/n).is_file() and v['timestamp'] for n,v in meta['data_artifacts'].items())
site='https://'+(dest/'CNAME').read_text().strip()
for route in ['/analysis/', '/corpus/', '/start/', '/toolkit/', '/toolkit/tests/', '/toolkit/audit/', '/toolkit/replay/', '/block/',
              '/block/builder/', '/block/derivatives-honesty.html', '/capstone/', '/labs/']:
    url=site+route
    page=dest/route[1:]
    html=(page/'index.html' if page.is_dir() else page).read_text()
    for token in [f'rel="canonical" href="{url}"',f'property="og:url" content="{url}"','property="og:title"','property="og:description"','property="og:image"']:
        assert token in html,(route,token)
    image=re.search('property="og:image" content="([^"]+)"',html)[1]
    assert image.startswith(site+'/') and (dest/image[len(site)+1:]).is_file()
    for key in ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:image:alt',
                'twitter:title', 'twitter:description', 'twitter:image:alt']:
        assert len(re.findall(f'<meta (?:name|property)="{key}" content="[^"]+"', html)) == 1, (route, key)
    assert 'name="twitter:card" content="summary_large_image"' in html
    assert f'name="twitter:image" content="{image}"' in html
    raw=(dest/image[len(site)+1:]).read_bytes()
    assert raw[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',raw[16:24])==(1200,630)
    assert 'property="og:image:width" content="1200"' in html
    assert 'property="og:image:height" content="630"' in html
    assert url in (dest/'llms.txt').read_text() and url in (dest/'sitemap.xml').read_text()
print(f"{len(actual)} files matched, public discovery and manifest verified at {head}")
