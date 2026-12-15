"""Measure the Persian welcome panel on a dedicated 1440x960 Xvfb display.
Requires psutil and Pillow with XCB support. Run only with disposable XDG paths.
The two arguments are JSON argv arrays for Box and PodBox, respectively.
Append --fresh to allocate new XDG folders per launch, including warmups.
This includes first-run initialization but does not flush OS disk caches.
"""
import json
import os
import signal
import statistics
import subprocess
import sys
import time
import tempfile

import psutil
from PIL import ImageGrab

commands = dict(zip(["Box", "PodBox"], map(json.loads, sys.argv[1:3]), strict=True))


def ready(dashboard=False):
    # Both apps use the same white onboarding panel with a dark Next button
    # in the lower left. Reject blank splash screens and unpainted windows.
    image = ImageGrab.grab(xdisplay=os.environ["DISPLAY"])
    assert image.size == (1440, 960)
    if dashboard:
        # The two sidebars paint on opposite edges before the delayed tour.
        for bounds in [(12, 52, 330, 220), (1220, 72, 1435, 252)]:
            h = image.crop(bounds).convert("L").histogram()
            if sum(h[:115]) < 120 or sum(h[226:]) < 8500:
                return False
        return True
    crop = image.crop((523, 590, 623, 700)).convert("L")
    histogram = crop.histogram()
    return (sum(histogram[:60]) > 1200 and sum(histogram[240:]) > 4000
            and min(image.getpixel((720, 320))[:3]) > 220
            and max(image.getpixel((450, 320))[:3]) < 210)


def run(name):
    if "--fresh" in sys.argv[3:]:
        with tempfile.TemporaryDirectory(prefix="podbox-bench-") as root:
            env = dict(os.environ, XDG_DATA_HOME=os.path.join(root, "data"),
                       XDG_CACHE_HOME=os.path.join(root, "cache"),
                       XDG_CONFIG_HOME=os.path.join(root, "config"))
            return measure(name, env)
    return measure(name, os.environ)


def measure(name, env):
    assert not ready(), "Display must be empty before launching"
    start = time.monotonic()
    app = subprocess.Popen(commands[name], env=env, start_new_session=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        while not ready(True):
            if app.poll() is not None or time.monotonic() - start > 10:
                raise RuntimeError(f"{name} dashboard did not render")
            time.sleep(.015)
        dashboard = round((time.monotonic() - start) * 1000)
        while not ready():
            if app.poll() is not None or time.monotonic() - start > 20:
                raise RuntimeError(f"{name} welcome panel did not render")
            time.sleep(.015)
        elapsed = round((time.monotonic() - start) * 1000)
        time.sleep(5)
        assert ready()
        parent = psutil.Process(app.pid)
        cohort = [parent, *parent.children(recursive=True)]
        samples = []
        for proc in cohort:
            with proc.oneshot():
                if proc.status() != psutil.STATUS_ZOMBIE:
                    samples.append(proc.memory_full_info().pss)
        return [dashboard, elapsed, round(sum(samples) / 1048576, 1)]
    finally:
        if app.poll() is None:
            app.send_signal(signal.SIGTERM)
            app.wait(timeout=8)
        time.sleep(.5)


for app in commands:
    print("warmup", app, run(app), flush=True)
results = {app: [] for app in commands}
for i in range(6):
    for app in (list(commands) if i % 2 == 0 else list(reversed(commands))):
        result = run(app)
        results[app].append(result)
        print(i + 1, app, result, flush=True)
for app, rows in results.items():
    print(app, "median dashboard ms, welcome ms, MiB PSS", [statistics.median(col) for col in zip(*rows)])
