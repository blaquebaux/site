"""Package the exact tested static directory in the GitHub Pages tar format."""
import hashlib
from pathlib import Path
import sys
import tarfile


def pack(root, dest):
    names = (Path(__file__).parent / 'public-files.txt').read_text().splitlines() + ['release-manifest.json']
    if (len(set(names)) != len(names) or root.is_symlink()
            or any(f.is_symlink() for f in root.rglob('*'))
            or {str(f.relative_to(root)) for f in root.rglob('*') if f.is_file()} != set(names)):
        raise ValueError('Unapproved public inventory')
    with tarfile.open(dest, 'x:', dereference=True) as out:
        for name in names:
            out.add(root / name, arcname=name, recursive=False)
    with tarfile.open(dest, 'r:') as archive:
        if archive.getnames() != names:
            raise ValueError('Unexpected archive paths')
        for entry in archive:
            if not entry.isfile() or archive.extractfile(entry).read() != (root / entry.name).read_bytes():
                raise ValueError('Changed bytes or non-regular file in archive')
    print(f'{len(names)} public files verified in Pages tar. SHA-256 {hashlib.sha256(dest.read_bytes()).hexdigest()}')


if __name__ == '__main__':
    pack(Path(sys.argv[1]), Path(sys.argv[2]))
