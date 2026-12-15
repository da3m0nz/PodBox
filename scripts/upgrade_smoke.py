"""Linux integration check. Pass the 0.1 and current packaged binaries on a
dedicated Xvfb display. Uses only disposable WebKit and SQLite profiles."""
import contextlib
import json
import os
from pathlib import Path
import signal
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request


@contextlib.contextmanager
def launch(binary, env):
    app = subprocess.Popen(binary if isinstance(binary, list) else [binary], env=env, start_new_session=True, stderr=subprocess.DEVNULL)
    try:
        yield
        assert app.poll() is None
    finally:
        if app.poll() is None:
            app.send_signal(signal.SIGTERM)
            app.wait(timeout=10)


def call(token, method, params=None):
    request = urllib.request.Request(
        'http://127.0.0.1:7331/mcp',
        data=json.dumps(dict(id=1, jsonrpc='2.0', method=method, params=params or {})).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token})
    with urllib.request.urlopen(request, timeout=15) as response:
        return json.load(response)['result']


def test(root, old, new):
    # Never send test requests to an existing listener.
    with socket.socket() as check:
        check.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        check.bind(('127.0.0.1', 7331))
    env = dict(os.environ, XDG_DATA_HOME=str(root/'data'),
               XDG_CONFIG_HOME=str(root/'config'), XDG_CACHE_HOME=str(root/'cache'))
    profile = root/'data'/'io.github.da3m0nz.podbox'
    with launch(old, env):
        time.sleep(18)
    assert not (profile/'workspace.sqlite3').exists()
    # Enable MCP for this test profile only, using WebKitGTK's UTF-16 store.
    local = sqlite3.connect(next(profile.rglob('*.localstorage')))
    with local:
        assert local.execute("SELECT count(*) FROM ItemTable WHERE key='second_brain_onboarding_seeded_v1'").fetchone()[0]
        local.execute('INSERT OR REPLACE INTO ItemTable VALUES (?,?)',
                      ('podbox.mcp', 'true'.encode('utf-16le')))
    local.close()
    with launch(new, env):
        token_file = profile/'mcp-token'
        for _ in range(200):
            if token_file.exists():
                break
            time.sleep(.1)
        token = token_file.read_text()
        time.sleep(3)
        sql = sqlite3.connect(profile/'workspace.sqlite3')
        assert sql.execute('SELECT demo FROM migrated').fetchall() == [(0,)]
        counts = dict(sql.execute('SELECT kind,count(*) FROM records GROUP BY kind'))
        assert counts['notes'] == 2 and counts['tasks'] == 4, counts
        try:
            call('invalid', 'ping')
            raise AssertionError('MCP accepted an invalid token')
        except urllib.error.HTTPError as err:
            assert err.code == 401
        assert call(token, 'initialize')['serverInfo']['name'] == 'PodBox'
        print('Upgraded', counts, 'MCP tools', len(call(token, 'tools/list')['tools']))
        for name, args in [('get_overview', {}), ('create_task', {'title':'PodBox integration'}),
                           ('list_tasks', {})]:
            result = call(token, 'tools/call', {'name':name,'arguments':args})
            assert not result['isError'], result
        assert sql.execute("SELECT count(*) FROM records WHERE kind='tasks'").fetchone()[0] == 5
        sql.close()
    with launch(new, env):
        time.sleep(12)
        sql = sqlite3.connect(profile/'workspace.sqlite3')
        assert sql.execute("SELECT count(*) FROM records WHERE kind='tasks'").fetchone()[0] == 5
        sql.close()
    print('Persistence and MCP checks passed')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        test(Path(tmp), *sys.argv[1:])
