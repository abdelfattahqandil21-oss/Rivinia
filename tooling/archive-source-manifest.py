#!/usr/bin/env python3
import hashlib
import json
import os
import subprocess
import sys
import tarfile
from pathlib import Path


archive_path = Path(sys.argv[1]).resolve()
repo_dir = Path(__file__).resolve().parents[1]


def git(*args: str) -> str:
    return subprocess.check_output(["git", "-C", str(repo_dir), *args], text=True).strip()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


excluded_parts = {
    ".angular",
    "coverage",
    "dist",
    "node_modules",
    "playwright-report",
    "test-results",
}
excluded_suffixes = {".tgz", ".tar", ".tar.gz", ".zip", ".pem", ".p12", ".key"}
files = []

with tarfile.open(archive_path, "r:gz") as archive:
    for member in archive.getmembers():
        if member.isdir():
            continue
        path = member.name.removeprefix("Rivinia/")
        basename = os.path.basename(path)
        if (
            any(part in excluded_parts for part in Path(path).parts)
            or basename == ".env"
            or any(path.endswith(suffix) for suffix in excluded_suffixes)
        ):
            raise SystemExit(f"Generated or sensitive path is not allowed in source archive: {path}")
        entry = {"path": member.name, "mode": oct(member.mode), "type": "file"}
        if member.isfile():
            stream = archive.extractfile(member)
            if stream is None:
                raise SystemExit(f"Could not read source archive member: {member.name}")
            digest = hashlib.sha256()
            size = 0
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                size += len(chunk)
                digest.update(chunk)
            entry.update({"size": size, "sha256": digest.hexdigest()})
        elif member.issym():
            entry.update({"type": "symlink", "target": member.linkname})
        else:
            raise SystemExit(f"Unsupported source archive member type: {member.name}")
        files.append(entry)

manifest = {
    "format": 1,
    "commit": git("rev-parse", "HEAD"),
    "tree": git("rev-parse", "HEAD^{tree}"),
    "subject": git("show", "-s", "--format=%s", "HEAD"),
    "archive": archive_path.name,
    "archiveSha256": sha256_file(archive_path),
    "archiveBytes": archive_path.stat().st_size,
    "fileCount": len(files),
    "files": files,
}
manifest_path = Path(f"{archive_path}.manifest.json")
manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(f"SHA-256: {manifest['archiveSha256']}")
print(f"Commit: {manifest['commit']}")
print(f"Source files: {manifest['fileCount']}")
