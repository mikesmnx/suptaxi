#!/usr/bin/python3 -I
"""Forced SSH command for the SUP Taxi site. Accept only a static Vite build."""

import fcntl
import hashlib
import io
import os
from pathlib import Path
import re
import shutil
import sys
import tarfile
import tempfile


RELEASES = Path("/var/www/suptaxi.summonsense.com/releases")
LIMIT = 64 * 1024 * 1024
KEEP = 5


def unpack(data, dest):
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as archive:
        for item in archive:
            if item.isdir() and item.name == "assets":
                continue
            if not item.isfile() or not re.fullmatch(
                r"index\.html|[\w-]+\.avif|assets/[\w.-]+\.(?:js|css|mp3|avif|png|svg|webp|woff2)",
                item.name, re.ASCII
            ) or not 0 < item.size <= LIMIT or item.sparse is not None:
                raise ValueError(f"Unexpected build entry: {item.name!r}")
            target = dest / item.name
            target.parent.mkdir(exist_ok=True)
            with target.open("xb") as output:
                shutil.copyfileobj(archive.extractfile(item), output)

    html = (dest / "index.html").read_text()
    bundle = re.search(r'src="/(assets/index-[\w-]+\.js)"', html)
    if not bundle or not (dest / bundle[1]).is_file():
        raise ValueError("Missing game bundle")
    for path in re.findall(r'/(?:assets/[\w.-]+\.mp3|coast[\w-]*\.avif)', html + (dest / bundle[1]).read_text()):
        if not (dest / path[1:]).is_file():
            raise ValueError(f"Missing game asset: {path}")


def publish(root, revision, data):
    os.umask(0o022)
    with (root / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        release = Path(tempfile.mkdtemp(prefix=revision + "-", dir=root))
        try:
            unpack(data, release)
            release.chmod(0o755)
            pending = root / ".next"
            pending.unlink(missing_ok=True)
            pending.symlink_to(release.name)
            pending.replace(root / "current")
        except Exception:
            shutil.rmtree(release)
            raise

        older = sorted(
            (p for p in root.iterdir() if p != release and re.fullmatch(r"[a-f0-9]{40}-[\w-]+", p.name)),
            key=lambda p: p.stat().st_mtime_ns, reverse=True
        )
        for path in older[KEEP - 1:]:
            shutil.rmtree(path)
        print(f"Published {release.name}")


if __name__ == "__main__":
    match = re.fullmatch(r"publish ([a-f0-9]{40}) ([a-f0-9]{64})", os.environ.get("SSH_ORIGINAL_COMMAND", ""))
    if not match:
        sys.exit("Expected a release revision and SHA-256 checksum")
    data = sys.stdin.buffer.read(LIMIT + 1)
    if len(data) > LIMIT or hashlib.sha256(data).hexdigest() != match[2]:
        sys.exit("Archive too large or checksum mismatch")
    publish(RELEASES, match[1], data)
