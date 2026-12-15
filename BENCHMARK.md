# PodBox 0.2.1 and Box 0.4.0 on Linux

The PodBox dashboard appeared **733 ms sooner** than in the [0.2.0 measurements](https://github.com/da3m0nz/PodBox/blob/b8232f6/BENCHMARK.md). On a seeded profile it still trailed Box by 257.5 ms. The welcome panel appeared sooner in PodBox. Its shorter delay contributes to that result.

## How to read the numbers

- The clock starts at process launch. A screenshot poll waits for both sidebars, then for the welcome panel and its dark button. These are visual milestones. They do not measure input latency. PSS is proportional memory summed over each running process tree five seconds after the welcome panel appears. It is an idle sample.
- On Linux, PodBox now lets WebKit load the local document before mapping its window. This avoids a synchronous wait drawing an empty backing store. The main JS chunk shrank from 631 to 547 KiB after splitting off the assistant and tag views. The first-run tour delay changed from 900 to 180 ms. Box retained its original delay.
- Debian 13 x86-64, four CPU quota, 16 GiB RAM limit, Xvfb at 1440×960, light theme, 1440×900 windows. [Box f9c0da1](https://github.com/pixeler/Box/tree/f9c0da1cb84bbac3399fefcb637e3913376ee448) ran its production Vite build on Electron 45.1.0 in packaged mode with unpacked resources and sandbox disabled inside this isolated test. PodBox used the local optimized Rust binary from the same sources as the release with Tauri custom protocol and WebKitGTK 4.1 (2.52.6), pointed at the extracted runtime. DMA-BUF was disabled on the virtual display. Windows, Android and the CI packages were not timed.
- Both series warmed each app once and then alternated which ran first across six pairs. Each launch starts a new process. OS file caches stay warm. Cloud sync and MCP were off. The last column is PodBox relative to Box. Negative numbers mean less time or memory.

## Seeded guest profile

Each app had four starter tasks, two notes, a tag and a folder. No migration ran during this series.

| Median | Box | PodBox | Change |
|---|---:|---:|---:|
| Dashboard, ms | 616.5 | 874.0 | 41.8 % |
| Welcome, ms | 1549.0 | 1128.5 | -27.1 % |
| PSS, MiB | 344.3 | 262.2 | -23.8 % |

| Pair | Box dashboard ms | PodBox dashboard ms | Box welcome ms | PodBox welcome ms | Box MiB | PodBox MiB |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 512 | 796 | 1495 | 1077 | 327.3 | 264.0 |
| 2 | 630 | 952 | 1582 | 1182 | 360.0 | 267.0 |
| 3 | 560 | 1009 | 1516 | 1202 | 337.7 | 257.1 |
| 4 | 605 | 840 | 1502 | 1095 | 339.3 | 267.2 |
| 5 | 669 | 895 | 1658 | 1105 | 355.0 | 260.4 |
| 6 | 628 | 853 | 1654 | 1152 | 349.3 | 257.5 |

## Empty profile

Each launch used new temporary XDG data, configuration and cache directories. This includes storage initialization. The apps can continue seeding data after the first frame.

| Median | Box | PodBox | Change |
|---|---:|---:|---:|
| Dashboard, ms | 1175.5 | 1506.0 | 28.1 % |
| Welcome, ms | 2180.0 | 1680.0 | -22.9 % |
| PSS, MiB | 361.0 | 262.45 | -27.3 % |

| Pair | Box dashboard ms | PodBox dashboard ms | Box welcome ms | PodBox welcome ms | Box MiB | PodBox MiB |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 1120 | 1721 | 2179 | 1902 | 357.1 | 261.9 |
| 2 | 1708 | 1449 | 2704 | 1645 | 346.1 | 262.2 |
| 3 | 1183 | 1475 | 2181 | 1643 | 366.6 | 262.7 |
| 4 | 1157 | 1453 | 2168 | 1607 | 364.9 | 263.8 |
| 5 | 1168 | 1537 | 2138 | 1715 | 344.5 | 263.2 |
| 6 | 1218 | 1640 | 2182 | 1848 | 365.3 | 261.2 |

## Task workload over MCP

On a fresh guest profile per app, the client created 105 Persian tasks, waited three seconds, then requested all 105 matches 105 times. Every count was verified. Latencies omit the first five calls of each kind. PSS was sampled five seconds after the last read.

| Metric | Box | PodBox |
|---|---:|---:|
| Create median | 67.89 ms | 3.54 ms |
| Create p95 | 138.36 ms | 5.11 ms |
| List median | 5.31 ms | 5.23 ms |
| List p95 | 13.07 ms | 11.02 ms |
| PSS after workload | 460.7 MiB | 315.7 MiB |

These times include the HTTP and renderer bridges and exclude UI repaint. PodBox commits writes before responding and groups view refreshes during a burst. This is one paired workload. The small list difference is within the variation seen across runs.

## Reproduce

Use Python 3.11+, psutil and Pillow with XCB support on a dedicated Xvfb display. Set DISPLAY and point XDG_DATA_HOME, XDG_CACHE_HOME and XDG_CONFIG_HOME to disposable directories. For the seeded test open each app once, wait for starter data and close without dismissing the tour.

```sh
python3 scripts/desktop-benchmark.py '["/path/to/Box"]' '["/path/to/podbox"]'
python3 scripts/desktop-benchmark.py '["/path/to/Box"]' '["/path/to/podbox"]' --fresh
python3 scripts/task-benchmark.py '["/path/to/Box"]' '["/path/to/podbox"]'
python3 scripts/upgrade_smoke.py /path/to/podbox-0.1 /path/to/podbox-0.2.1
```

The migration check passed on Linux. It copied one folder, two notes, a tag and four tasks from 0.1, discovered 17 tools, rejected an invalid token and verified that a fifth task persisted across a restart.
