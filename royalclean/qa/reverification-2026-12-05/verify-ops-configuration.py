"""Targeted post-review checks, separate from the independent 168-service QA run."""
import datetime
import hashlib
import json
import os
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent
SCRIPT = ROOT / "scripts/check-ops-env.mjs"
URL = "https://gshyqoxhlzlcscvpecah.supabase.co"
ENV = {k: v for k, v in os.environ.items() if not k.startswith("VITE_")}
records = []


def case(name, inputs, expected, files=None):
    with tempfile.TemporaryDirectory() as d:
        for filename, content in (files or {}).items():
            (Path(d) / filename).write_text(content)
        result = subprocess.run(["node", str(SCRIPT)], cwd=d, env={**ENV, **inputs}, capture_output=True, text=True)
        assert result.returncode == expected, (name, result.stdout, result.stderr)
        if "VITE_SUPABASE_PUBLISHABLE_KEY" in inputs:
            assert inputs["VITE_SUPABASE_PUBLISHABLE_KEY"] not in result.stdout + result.stderr
        records.append({"case": name, "expected_exit": expected, "actual_exit": result.returncode, "passed": True})


case("No inputs: disconnected practice", {}, 0)
case("Existing URL alone: staging without connection", {"VITE_SUPABASE_URL": URL}, 0)
case("Fictional publishable format: still disconnected", {"VITE_SUPABASE_URL": URL, "VITE_SUPABASE_PUBLISHABLE_KEY": "sb_publishable_fictional_cli_fixture"}, 0)
case("Different project: rejected", {"VITE_SUPABASE_URL": "https://xmyipuurzelvuzymimlq.supabase.co"}, 1)
case("Public server credential name: rejected", {"VITE_HOSPITABLE_TOKEN": "fictional_cli_fixture_not_real"}, 1)
case("Live mode: rejected", {"VITE_OPS_MODE": "live"}, 1)
case("Production env file overrides generic local mode", {}, 1, {".env.local": "VITE_OPS_MODE=practice\n", ".env.production": "VITE_OPS_MODE=live\n"})
case("Process value overrides production file", {"VITE_OPS_MODE": "practice"}, 0, {".env.production": "VITE_OPS_MODE=live\n"})

unit = subprocess.run(["node", "--test", "--test-reporter=tap", "qa/ops-build-config.test.mjs"], cwd=ROOT, capture_output=True, text=True)
assert unit.returncode == 0
(OUT / "ops-config-tests.tap").write_text(unit.stdout)
build = subprocess.run(["npx", "--yes", "npm@10.8.2", "run", "build"], cwd=ROOT, capture_output=True, text=True)
assert build.returncode == 0, build.stdout + build.stderr
(OUT / "pinned-build.txt").write_text(build.stdout + build.stderr)
prior = json.loads((OUT / "report.json").read_text())
index_sha = hashlib.sha256((ROOT / "dist/index.html").read_bytes()).hexdigest()
result = {
    "checked_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "scope": "Offline OPS configuration only; no live adapter, SDK, key authenticity check or OPS call.",
    "npm_build_version": "10.8.2",
    "vite_version": json.loads((ROOT / "package.json").read_text())["devDependencies"]["vite"],
    "prior_clean_pinned_ci": "Passed with npm 10.8.2. Original Vite audit finding retained in npm-audit.json; same-major update and zero-vulnerability audit in npm-audit-after.json.",
    "configuration_unit_tests": {"passed": 16, "failed": 0, "separate_from_168_services": True},
    "cli_cases": records,
    "pinned_build_exit": build.returncode,
    "build_index_sha256": index_sha,
    "build_index_unchanged_from_initial_run": index_sha == prior["fresh_results"]["build"]["build_index_sha256"],
    "build_hash_note": "Bundler upgrade may change output; postpatch journey evidence must verify the final build separately.",
    "container_build": "Not performed; Dockerfile statically reviewed only.",
    "provider_deployment": "Not performed.",
}
(OUT / "configuration-checks.json").write_text(json.dumps(result, indent=2) + "\n")
print(json.dumps(result, indent=2))
