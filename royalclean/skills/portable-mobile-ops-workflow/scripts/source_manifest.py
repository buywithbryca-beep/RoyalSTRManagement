#!/usr/bin/env python3
"""Generate a complete Git-aware source manifest. Never upload or authenticate."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path, PurePosixPath

BLOCKED_DIRS = {".git", "node_modules", "dist", "coverage", ".netlify", ".vercel", ".manus", "__pycache__", "playwright-report", "test-results"}
BLOCKED_FILES = {".npmrc", "credentials.json", "service-account.json", "id_rsa", "id_ed25519"}
BLOCKED_SUFFIXES = {".pem", ".key", ".p12", ".pfx", ".pyc"}


def safe_path(value):
    p = PurePosixPath(value)
    if not value or p.is_absolute() or "\\" in value or any(x in {"", ".", ".."} for x in value.split("/")):
        raise ValueError(f"Unsafe source path: {value!r}")
    return p


def forbidden(p):
    return (any(x in BLOCKED_DIRS for x in p.parts) or p.name in BLOCKED_FILES or
            p.suffix in BLOCKED_SUFFIXES or
            (p.name.startswith(".env") and p.name != ".env.example"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    root = args.root.resolve(strict=True)
    output = args.output.resolve()
    if output.is_relative_to(root):
        parser.error("Write the manifest outside the source root to avoid self-inclusion.")
    paths = subprocess.check_output(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "."], cwd=root)
    files = []
    for raw in sorted(set(paths.split(b"\0")) - {b""}):
        relative = raw.decode("utf-8")
        p = safe_path(relative)
        if forbidden(p):
            raise ValueError(f"Secret/generated artifact included in source: {relative}")
        source = root.joinpath(*p.parts)
        cursor = root
        for part in p.parts:
            cursor = cursor / part
            if cursor.is_symlink():
                raise ValueError(f"Symlink not supported in source delivery: {relative}")
        if not source.resolve(strict=True).is_relative_to(root) or not source.is_file():
            raise ValueError(f"Not a regular source file within root: {relative}")
        content = source.read_bytes()
        sha = hashlib.sha1(f"blob {len(content)}\0".encode() + content).hexdigest()
        files.append({"path": relative, "bytes": len(content), "sha": sha})
    if not files:
        raise ValueError("No source files found; check application root and Git state.")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"algorithm": "git-blob-sha1", "files": files}, indent=2) + "\n")
    print(f"Manifest written: {output}; {len(files)} regular source files")


if __name__ == "__main__":
    main()
