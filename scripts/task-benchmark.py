"""Compare end-to-end MCP task latency on Linux. Same argv as desktop-benchmark.
Use an isolated display. All profile data is created in temporary directories.
"""
import json
import os
from pathlib import Path
import socket
import sqlite3
import statistics
import sys
import tempfile
import time

import psutil
from upgrade_smoke import launch, call


def measure(root, name, command):
    env = dict(os.environ, XDG_DATA_HOME=str(root/'data'),
               XDG_CONFIG_HOME=str(root/'config'), XDG_CACHE_HOME=str(root/'cache'))
    with launch(command, env):
        time.sleep(6)
    if name == 'Box':
        profile = root/'config'/'Box'
        (profile/'mcp.json').write_text(json.dumps({'enabled':True}))
    else:
        profile = root/'data'/'io.github.da3m0nz.podbox'
        db = sqlite3.connect(next(profile.rglob('*.localstorage')))
        with db:
            db.execute('INSERT OR REPLACE INTO ItemTable VALUES (?,?)',
                       ('podbox.mcp','true'.encode('utf-16le')))
        db.close()
    with socket.socket() as check:
        check.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        check.bind(('127.0.0.1', 7331))
    with launch(command, env):
        time.sleep(5)
        token = (profile/'mcp-token').read_text().strip()
        tools = call(token, 'tools/list')['tools']
        assert len(tools) >= 2

        def timed(tool, args):
            start = time.perf_counter()
            result = call(token, 'tools/call', {'name':tool, 'arguments':args})
            ms = (time.perf_counter() - start) * 1000
            data = json.loads(result['content'][0]['text'])
            assert data['ok'], data
            return ms, data['data']

        timings = {'create': [], 'list': []}
        for i in range(105):
            ms, _ = timed('create_task', {'title':f'نمونه آزمایش {i:03}'})
            if i >= 5:
                timings['create'].append(ms)
        time.sleep(3)
        for i in range(105):
            ms, data = timed('list_tasks', {'search':'نمونه آزمایش', 'limit':200})
            assert data['count'] == 105
            if i >= 5:
                timings['list'].append(ms)
        time.sleep(5)
        cohort = psutil.Process().children(recursive=True)
        pss = sum(proc.memory_full_info().pss for proc in cohort
                  if proc.status() != psutil.STATUS_ZOMBIE)
        for tool, values in timings.items():
            print(name,tool,'median / p95 ms',round(statistics.median(values),2),
                  round(sorted(values)[94],2),flush=True)
        print(name, 'PSS MiB', round(pss/1048576,1), flush=True)


for name, argv in zip(['Box','PodBox'], sys.argv[1:], strict=True):
    with tempfile.TemporaryDirectory() as directory:
        measure(Path(directory), name, json.loads(argv))
