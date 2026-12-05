"""Finite authorized local QA execution; no application/source/test edits or Git writes."""
from pathlib import Path
from datetime import datetime, timezone
import hashlib
import importlib.metadata
import json
import os
import re
import shutil
import subprocess
import time

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent

def now():
    return datetime.now(timezone.utc).isoformat()

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def record(path):
    stat = path.stat()
    result = {'path': str(path), 'sha256': digest(path), 'bytes': stat.st_size, 'mtime_utc': datetime.fromtimestamp(stat.st_mtime, timezone.utc).isoformat()}
    if path.suffix == '.json':
        data = json.loads(path.read_text())
        checks = data.get('checks', [])
        result.update({'checked_at':data.get('checked_at'), 'checks_total':len(checks), 'checks_passed':sum(bool(c['pass']) for c in checks), 'failed_checks':[c for c in checks if not c['pass']], 'cases_total':len(data.get('cases', [])), 'cases_passed':sum(bool(c['pass']) for c in data.get('cases', [])), 'screenshots_reported':len(data.get('screenshots', [])), 'error_fields':{k:v for k,v in data.items() if 'error' in k or 'external' in k}, 'checks_by_width':{str(w):sum(c['name'].startswith(str(w)+'px ') for c in checks) for w in [375,390,430]}})
    return result

baseline = {'captured_at':now(), 'json_evidence':[], 'reviewed_files':[], 'journey_screenshot_manifest':[], 'service_test_declarations':{}}
for relative in ['qa/full-journey-results.json','qa/media/results.json','qa/media/hero-guard-results.json','qa/edge-recovery-results.json']:
    path = ROOT / relative
    baseline['json_evidence'].append(record(path))
    shutil.copy2(path, OUT / 'baseline' / (relative.replace('/', '__')))
for relative in ['qa/README.md','qa/practice-clock.test.mjs','qa/practice-rooms.test.mjs','qa/practice-turnover.test.mjs','qa/full_journey.py','qa/edge_recovery.py','qa/media/checks.py','qa/media/hero_guard.py','src/App.tsx','public/clean/assets/icons/icon-192.png']:
    path = ROOT / relative
    if path.exists():
        baseline['reviewed_files'].append(record(path))
        if relative.endswith('.test.mjs'):
            baseline['service_test_declarations'][relative] = len(re.findall(r'(?m)^test\([\'\"]', path.read_text()))
for path in sorted((ROOT / 'qa/journey-screenshots').glob('*.png')):
    baseline['journey_screenshot_manifest'].append(record(path))
baseline['historical_only_not_rerun'] = ['qa/media/results.json', 'qa/media/hero-guard-results.json']
(OUT / 'baseline-summary.json').write_text(json.dumps(baseline, indent=2)+'\n')

commands = {'execution_date_requested':'2026-12-05', 'started_at':now(), 'root':str(ROOT), 'environment':{'node':subprocess.check_output(['node','--version'],text=True).strip(), 'npm':subprocess.check_output(['npm','--version'],text=True).strip(), 'python':subprocess.check_output(['python3','--version'],text=True).strip(), 'playwright':importlib.metadata.version('playwright')}, 'commands':[]}
steps = [
    ('typecheck', ['npm','run','check'], 'typecheck.log'),
    ('services', ['node','--test','qa/practice-clock.test.mjs','qa/practice-rooms.test.mjs','qa/practice-turnover.test.mjs'], 'services.tap'),
    ('build', ['npm','run','build'], 'build.log'),
    ('journey', ['python3','qa/full_journey.py'], 'journey.log'),
    ('recovery', ['python3','qa/edge_recovery.py'], 'recovery.log'),
]
for name, argv, filename in steps:
    if name in ('journey','recovery') and any(c['name']=='build' and c['exit_code'] != 0 for c in commands['commands']):
        print('SKIP '+name+' due to build failure',flush=True)
        continue
    item = {'name':name, 'argv':argv, 'command':' '.join(argv), 'started_at':now(), 'log':str(OUT/filename)}
    env = dict(os.environ)
    if name in ('journey','recovery'):
        env['PYTHONPATH'] = str(OUT) + (os.pathsep + env['PYTHONPATH'] if env.get('PYTHONPATH') else '')
        env['ROYALCLEAN_QA_BROWSER_AUDIT'] = str(OUT/(name+'-browser-audit.json'))
        item['audit_path'] = env['ROYALCLEAN_QA_BROWSER_AUDIT']
        item['instrumentation'] = 'Own opt-in sitecustomize console/runtime monitoring and no-external-network guard; existing test source unchanged.'
    started = time.monotonic()
    print('START '+item['command']+' at '+item['started_at'],flush=True)
    with (OUT/filename).open('w') as log:
        process = subprocess.Popen(argv,cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
        for line in process.stdout:
            log.write(line); log.flush()
            if name != 'services' or line.startswith(('# tests ', '# pass ', '# fail ', '# duration_ms ')):
                print(line.rstrip(),flush=True)
        item['exit_code'] = process.wait()
    item['finished_at'] = now()
    item['duration_seconds'] = round(time.monotonic()-started,3)
    item['log_sha256'] = digest(OUT/filename)
    commands['commands'].append(item)
    (OUT/'command-results.json').write_text(json.dumps(commands,indent=2)+'\n')
    print('DONE '+name+' exit='+str(item['exit_code']),flush=True)
commands['finished_at'] = now()
commands['all_commands_passed'] = len(commands['commands']) == 5 and all(c['exit_code']==0 for c in commands['commands'])
commands['build_index_sha256'] = digest(ROOT/'dist/index.html') if (ROOT/'dist/index.html').exists() else None
commands['reviewed_files_after'] = [{**record(Path(item['path'])), 'unchanged_since_baseline':digest(Path(item['path']))==item['sha256']} for item in baseline['reviewed_files']]
(OUT/'command-results.json').write_text(json.dumps(commands,indent=2)+'\n')
print('COMPLETE '+str(commands['all_commands_passed'])+' at '+commands['finished_at'],flush=True)
