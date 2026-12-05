"""Finite recheck after the Vite security update; preserve initial December 5 evidence."""
from datetime import datetime, timezone
from pathlib import Path
import hashlib
import json
import os
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[2]
AUDIT = Path(__file__).resolve().parent
OUT = AUDIT / "postpatch"
OUT.mkdir(exist_ok=True)
commands = []
steps = [
    ("clean-install", ["npx", "--yes", "npm@10.8.2", "ci"]),
    ("services", ["node", "--test", "--test-reporter=tap", "qa/practice-clock.test.mjs", "qa/practice-rooms.test.mjs", "qa/practice-turnover.test.mjs"]),
    ("ops-configuration", ["python3", "qa/reverification-2026-12-05/verify-ops-configuration.py"]),
    ("journey", ["python3", "qa/full_journey.py"]),
    ("recovery", ["python3", "qa/edge_recovery.py"]),
]
for name, argv in steps:
    print(f"START patched-source {name}", flush=True)
    env = dict(os.environ)
    if name in {"journey", "recovery"}:
        env["PYTHONPATH"] = str(AUDIT) + (os.pathsep + env["PYTHONPATH"] if env.get("PYTHONPATH") else "")
        env["ROYALCLEAN_QA_BROWSER_AUDIT"] = str(OUT / f"{name}-browser-audit.json")
    started = datetime.now(timezone.utc).isoformat()
    result = subprocess.run(argv, cwd=ROOT, env=env, capture_output=True, text=True)
    log = OUT / f"{name}.txt"
    log.write_text(result.stdout + result.stderr)
    commands.append({"name": name, "argv": argv, "started_at_utc": started, "finished_at_utc": datetime.now(timezone.utc).isoformat(), "exit_code": result.returncode, "log": str(log), "log_sha256": hashlib.sha256(log.read_bytes()).hexdigest()})
    print(f"DONE patched-source {name}: exit {result.returncode}", flush=True)
    if result.returncode:
        raise RuntimeError(f"{name} failed; inspect {log}")
for filename in ["full-journey-results.json", "edge-recovery-results.json"]:
    shutil.copy2(ROOT / "qa" / filename, OUT / filename)
journey = json.loads((OUT / "full-journey-results.json").read_text())
recovery = json.loads((OUT / "edge-recovery-results.json").read_text())
assert len(journey["checks"]) == 129 and all(x["pass"] for x in journey["checks"])
assert len(recovery["checks"]) == 40 and all(x["pass"] for x in recovery["checks"])
assert "# tests 168" in (OUT / "services.txt").read_text() and "# fail 0" in (OUT / "services.txt").read_text()
audits = {name: json.loads((OUT / f"{name}-browser-audit.json").read_text()) for name in ["journey", "recovery"]}
report = {"completed_at_utc": datetime.now(timezone.utc).isoformat(), "vite": "7.3.8", "npm_ci_build": "10.8.2", "commands": commands, "services_passed": 168, "ops_tests_passed": 16, "journey_passed": 129, "recovery_cases_passed": 4, "recovery_assertions_passed": 40, "screenshots": len(journey["screenshots"]), "build_index_sha256": hashlib.sha256((ROOT / "dist/index.html").read_bytes()).hexdigest(), "browser_audits": audits, "scope": "Final local patched source only; no real phone, live OPS call or provider deployment. Initial report.json retained as pre-update evidence."}
(OUT / "report.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps({k: v for k, v in report.items() if k not in {"commands", "browser_audits"}}, indent=2), flush=True)
