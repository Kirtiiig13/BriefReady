# Performance report

Observed production output from `npm run build`. Vite reports decimal kB. Sizes describe assets, not page loading time.

| Asset | kB | gzip kB |
| --- | ---: | ---: |
| Previous Phase 4 index JS | 409.82 | 130.11 |
| Phase 5 index JS | 363.53 | 117.33 |
| GSAP | 114.55 | 45.32 |
| Motion | 144.87 | 48.30 |
| Workspace JS | 63.55 | 20.24 |
| Intelligence centre JS | 66.86 | 20.79 |
| Ripple JS | 205.72 | 67.63 |
| Main CSS | 93.74 | 25.04 |
| Workspace CSS | 15.73 | 4.38 |
| Ripple CSS | 15.87 | 2.67 |

The compressed main JS chunk shrank by 12.78 kB, about 9.8%. The table excludes fonts. Shared motion code, styles and later requests also affect transfer. The main chunk delta alone cannot establish faster page loads. Build time was 6.17 s on the verification host.

Workspace routes, the intelligence centre and the interactive graph have separate load boundaries. The demonstration has zero API traffic in the tested tour. The activity endpoint uses at most four owner-filtered statements per call. Returned data still grows with workspace size. The compact simulation context limits unnecessary provider input. Activity and consent dialogues do not themselves start paid jobs.

For Phase 6 record cold and warm navigation, slow-device interaction latency, graph panning and provider p50/p95 on a consented workload. Profile large histories before adding pagination. No live-provider throughput, Lighthouse, production load, physical phone or sustained FPS measurements were made.
