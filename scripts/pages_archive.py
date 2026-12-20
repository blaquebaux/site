"""Verify a GitHub Pages directory archive against the exact tested public files."""
import argparse
import hashlib
from pathlib import Path
import tarfile


def inventory(root):
    names = (Path(__file__).parent / 'public-files.txt').read_text().splitlines() + ['release-manifest.json']
    files = set(names)
    folders = {str(parent) for name in names for parent in Path(name).parents}
    if (len(files) != len(names) or root.is_symlink() or not root.is_dir()
            or any(not p.is_file() and not p.is_dir() or p.is_symlink() for p in root.rglob('*'))
            or {str(p.relative_to(root)) for p in root.rglob('*')} != (files | folders) - {'.'}):
        raise ValueError('Unapproved public inventory')
    return files, folders


def verify(root, dest):
    files, folders = inventory(root)
    with tarfile.open(dest, 'r:') as archive:
        for entry in archive:
            name = entry.name.removeprefix('./')
            if entry.isdir() and name in folders:
                folders.remove(name)
            elif entry.isfile() and name in files:
                path = root / name
                if entry.size != path.stat().st_size or archive.extractfile(entry).read() != path.read_bytes():
                    raise ValueError('Changed file in archive')
                files.remove(name)
            else:
                raise ValueError('Unexpected path, duplicate entry or link in archive')
    if files or folders:
        raise ValueError('Incomplete archive')
    print(f'Pages directory tree and file contents verified. SHA-256 {hashlib.sha256(dest.read_bytes()).hexdigest()}')


def pack(root, dest):
    inventory(root)
    with tarfile.open(dest, 'x:', format=tarfile.GNU_FORMAT, dereference=True) as archive:
        archive.add(root, arcname='.')
    verify(root, dest)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--verify', action='store_true', help='Inspect the existing Pages archive without writing')
    args = parser.parse_args()
    (verify if args.verify else pack)(args.root, args.archive)
