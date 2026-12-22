"""Stage only reviewed static assets in a new directory, never a source tree."""
import argparse
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "scripts/public-files.txt"

def stage(dest):
    dest=dest.resolve()
    if dest.exists():
        raise ValueError("Use a new directory for each release")
    subprocess.run([sys.executable,ROOT/'scripts/illustrations.py'],check=True)
    subprocess.run([sys.executable,ROOT/'scripts/publish-briefings.py'],cwd=ROOT,check=True)
    names=PUBLIC.read_text().splitlines()
    files=[]
    for name in names:
        path=ROOT/name
        if (not path.is_file() or path.resolve()!=path or ROOT not in path.parents
            or name.startswith("/") or path.relative_to(ROOT).parts[0] in {"scripts","tests","docs",".git",".github"}
            or (name not in {"CNAME",".nojekyll"} and path.suffix not in {".html",".mjs",".js",".css",".svg",".webp",".png",".jpg",".woff2",".mp4",".json",".xml",".txt"})):
            raise ValueError("Unexpected public file "+name)
        files.append(path)
    dest.mkdir(parents=True)
    for path in files:
        target=dest/path.relative_to(ROOT)
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(path.read_bytes())
    subprocess.run([sys.executable,ROOT/"scripts/build_release_manifest.py","--output",dest/"release-manifest.json"],check=True)
    print(f"Staged {len(files)+1} files in {dest}")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory',type=Path)
    stage(parser.parse_args().directory)
