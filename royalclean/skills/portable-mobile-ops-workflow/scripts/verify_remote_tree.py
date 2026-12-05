#!/usr/bin/env python3
"""Compare a source manifest to saved GitHub recursive trees; no network or writes."""
import argparse
import json
import re
from pathlib import Path
from source_manifest import safe_path


def load_tree(path):
    data = json.loads(path.read_text())
    if data.get("truncated") or not isinstance(data.get("tree"), list):
        raise ValueError(f"Incomplete recursive tree: {path}")
    seen = set()
    for entry in data["tree"]:
        safe_path(entry["path"])
        if entry["path"] in seen:
            raise ValueError("Duplicate remote path")
        seen.add(entry["path"])
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", required=True, type=Path)
    parser.add_argument("--tree", required=True, type=Path)
    parser.add_argument("--prefix", required=True)
    parser.add_argument("--baseline-tree", type=Path)
    args = parser.parse_args()
    prefix = str(safe_path(args.prefix))
    manifest = json.loads(args.manifest.read_text())
    if manifest.get("algorithm") != "git-blob-sha1":
        raise ValueError("Unsupported manifest algorithm")
    expected = {}
    for file in manifest["files"]:
        path = str(safe_path(file["path"]))
        if path in expected or not re.fullmatch(r"[a-f0-9]{40}", file["sha"]):
            raise ValueError("Invalid manifest path/hash")
        expected[path] = file["sha"]
    if not expected:
        raise ValueError("Empty source manifest")
    tree = load_tree(args.tree)
    actual = {}
    unsupported = []
    for entry in tree["tree"]:
        if not entry["path"].startswith(prefix + "/") or entry["type"] == "tree":
            continue
        path = entry["path"][len(prefix) + 1:]
        if entry["type"] != "blob" or entry.get("mode") == "120000":
            unsupported.append(path)
        else:
            actual[path] = entry["sha"]
    missing = sorted(set(expected) - set(actual))
    extra = sorted(set(actual) - set(expected))
    mismatched = sorted(p for p in expected.keys() & actual.keys() if expected[p] != actual[p])
    outside_unchanged = None
    if args.baseline_tree:
        baseline = load_tree(args.baseline_tree)
        def outside(data):
            return {e["path"]: (e["type"], e.get("mode"), e["sha"]) for e in data["tree"]
                    if e["path"] != prefix and not e["path"].startswith(prefix + "/")}
        outside_unchanged = outside(tree) == outside(baseline)
    ok = not (missing or extra or mismatched or unsupported) and outside_unchanged is not False
    print(json.dumps({"ok": ok, "remote_tree_sha": tree.get("sha"), "files_compared": len(expected),
                      "missing": missing, "extra": extra, "mismatched": mismatched,
                      "unsupported": unsupported, "outside_unchanged": outside_unchanged}, indent=2))
    raise SystemExit(0 if ok else 1)


if __name__ == "__main__":
    main()
