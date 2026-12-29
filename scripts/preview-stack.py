"""Materialize a local integration test fixture in /tmp without changing any ref."""
from pathlib import Path
from subprocess import check_output, run
from tempfile import TemporaryDirectory, mkdtemp

BASE = '8c16a89b957d838259b2bf1a440e0d0bd94e0ab1'
QUOTA = '60ce6941c07dbd5c758deb5a089377808966e4bd'
ACCOUNTS = '7f555ad0f53584d7d46752a45d18d71ac3f03dca'  # 44
STACK = [
    (45, BASE, '49bb1e2bad66748651f946abe12b7a9edc361f24'),
    (32, BASE, '2b366ef9434cc02eee0aae15160ef24b608f9565'),
    (46, BASE, 'c8527f1875f162a0e9a1800a5e7a9b424b4919e0'),
    (27, BASE, 'f5b7a7cef7f449c41f869ec2124bc566241ce369'),
    (47, QUOTA, '25a89d8ed963f36e114d6c35128d64ecc3fa7a35'),
    (37, QUOTA, '230f0e6a39fb5872f52f38725cbf415aef2cd28b'),
]


def git(*args):
    return check_output(['git', *args])


def write(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_bytes(data)


def preview():
    dest = Path(mkdtemp(prefix='meting-preview-'))
    for path in git('ls-tree', '-r', '--name-only', ACCOUNTS).decode().splitlines():
        write(dest/path, git('show', ACCOUNTS+':'+path))
    with TemporaryDirectory() as scratch:
        ancestor, incoming = Path(scratch)/'base', Path(scratch)/'incoming'
        for number, base, head in STACK:
            for path in git('diff', '--name-only', base, head).decode().splitlines():
                if path.endswith('.md'):
                    continue
                target = dest/path
                data = git('show', head+':'+path)
                if not target.exists():
                    write(target, data)
                    continue
                write(ancestor, git('show', base+':'+path))
                write(incoming, data)
                status = run(['git', 'merge-file', '-L', 'current', '-L', 'base',
                              '-L', 'pr'+str(number), target, ancestor, incoming])
                if status.returncode and (number != 32 or status.returncode > 127):
                    raise RuntimeError(path)
    patch = Path(__file__).resolve().with_name('room-preview.patch')
    run(['git', 'apply', '--no-index', patch], cwd=dest, check=True)
    for path in dest.rglob('*'):
        if path.is_file() and b'<<<<<<< current' in path.read_bytes():
            raise RuntimeError(path)
    print(dest)


if __name__ == '__main__':
    preview()
