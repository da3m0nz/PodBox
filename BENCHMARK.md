# PodBox 0.2.0 and Box 0.4.0 on Linux

On this machine PodBox used **26.3% less proportional memory** on the welcome screen. Its dashboard took **961 ms longer** to appear. The results do not establish an overall speed advantage.

| Median of six launches | Box | PodBox |
|---|---:|---:|
| Dashboard visible | 646 ms | 1,607 ms |
| Welcome panel visible | 1,684.5 ms | 2,469.5 ms |
| Process tree PSS at welcome + 5 seconds | 351.15 MiB | 258.70 MiB |

## Setup

- Debian 13 x86-64, 4 CPU quota, 16 GiB memory limit, Xvfb 1440×960. Both app windows were 1440×900 in the light theme.
- [Box at f9c0da1](https://github.com/pixeler/Box/tree/f9c0da1cb84bbac3399fefcb637e3913376ee448) used the upstream production Vite entry and Electron 45.1.0 in packaged mode with an unpacked resources directory. Both builds used the same installed frontend dependency set. The isolated Linux test used Electron's no-sandbox flag. Do not use that flag for normal desktop sessions.
- PodBox used an optimized Rust build with the production Tauri asset protocol and WebKitGTK 4.1 (2.52.6). The local WebKit library was pointed at the extracted runtime in the test directory. DMA-BUF rendering was disabled on the virtual display.
- Each app used its own disposable, previously seeded guest profile with the same starter workload of four tasks, two notes, a tag and a folder. Migration time is excluded. Cloud sync and MCP were off for startup measurements.
- One warm-up per application, then six pairs alternating launch order. Timings start immediately before process creation. A screenshot poll checks contrast in both sidebar regions, then the welcome panel and its dark button. The welcome dialog includes the app's deliberate 900 ms timer. These are approximate visual milestones. They do not measure input latency.
- PSS is proportional set size, summed across the app process and its live descendants using Linux process accounting. Shared pages are apportioned. This is a single idle sample per launch, not peak memory.
- One earlier partial series stopped when the dashboard check timed out. The table uses the complete rerun. The harness terminated each process group after sampling, which produced Electron shutdown warnings. The checked-in script now signals only the parent for cleanup. Neither the display nor graphics paths represent a hardware-accelerated Windows desktop.

## Recorded launches

| Pair | Box dashboard ms | PodBox dashboard ms | Box welcome ms | PodBox welcome ms | Box MiB | PodBox MiB |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 874 | 1725 | 1759 | 2568 | 334.7 | 260.9 |
| 2 | 533 | 1266 | 1513 | 2135 | 334.5 | 257.0 |
| 3 | 639 | 1437 | 1609 | 2313 | 354.6 | 258.7 |
| 4 | 723 | 1651 | 1690 | 2477 | 352.4 | 258.7 |
| 5 | 547 | 1625 | 1696 | 2462 | 349.9 | 261.4 |
| 6 | 653 | 1589 | 1679 | 2634 | 360.4 | 256.8 |

## Reproducing the checks

Use Python 3.11+, psutil and Pillow with XCB support. Start a dedicated Xvfb display and point DISPLAY at it. Set XDG_DATA_HOME, XDG_CACHE_HOME and XDG_CONFIG_HOME to fresh temporary locations. Open both apps once, allow them to seed the guest workspace and close them without dismissing the tour. Run with the paths to your packaged executables as JSON argument arrays.

```sh
python3 scripts/desktop-benchmark.py '["/path/to/Box"]' '["/path/to/podbox"]'
python3 scripts/task-benchmark.py '["/path/to/Box"]' '["/path/to/podbox"]'
python3 scripts/upgrade_smoke.py /path/to/podbox-0.1 /path/to/podbox-0.2
```

The last check launches both PodBox versions with a single disposable profile. It verifies the migrated counts, the rejection of an invalid bearer token, tool discovery, creation and listing of a task, and persistence of all five tasks on the next launch. Both the debug build and the optimized Linux binary passed.

## Task workload over MCP

A second test used the same two Linux apps, each with a fresh guest profile. The client added 105 distinct Persian tasks over the authenticated loopback endpoint, waited three seconds, then requested the 105 matching tasks 105 times. It checked every result count. The first five calls of each type were excluded from latency statistics. The process tree was sampled five seconds after the last read.

| Final paired run | Box | PodBox |
|---|---:|---:|
| Create median | 45.30 ms | 3.24 ms |
| Create p95 | 86.64 ms | 5.85 ms |
| List median | 6.16 ms | 6.42 ms |
| List p95 | 12.17 ms | 12.45 ms |
| PSS after workload | 491.4 MiB | 309.1 MiB |

These are end-to-end tool response times, including the HTTP and renderer bridges. They exclude the time it takes the UI to repaint. PodBox commits the write before responding, then groups view refresh requests across a burst. It waits for 120 ms of quiet and schedules a refresh within 750 ms of the first write, subject to WebView timer throttling. Manual UI notifications remain immediate.

The launch test above preceded this tool-only change. The initial task run, before grouping refreshes, measured 123.97 ms and 142.63 ms for median creation, 6.22 ms and 5.08 ms for median listing, and 459.5 MiB and 546.1 MiB for post-workload PSS (Box and PodBox respectively). Box also varied significantly between runs. Treat the final comparison as a result for this particular burst, not a universal speed ratio. The tests did not measure Windows, Android or macOS.
