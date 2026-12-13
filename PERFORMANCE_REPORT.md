# Performance report · 13 December 2026

## Measurements

| Metric | Original | Updated |
|---|---:|---:|
| Loopback p95, guest WebSocket harness | 2.39 ms, 116 requests | 9.34 ms, 120 requests |
| Inlined game HTML | 1,190,474 bytes | 1,196,588 bytes |
| Dice CSS duration observed in Chrome | 220 ms | 300 ms |
| Selected five-step ordinary walk | 440 ms | 440 ms |
| Automatic five-step ordinary walk | 525 ms | 525 ms |

The final run measured an unchanged poll data object of 66 bytes versus 457 bytes for the full Ludo view and 487 bytes for Snakes. That saves 85.6% and 86.4% respectively for these examples, excluding envelopes, authorization, transport headers and TLS. Live fallback refresh changed from 1.8 seconds to 12 seconds in active play and 3 seconds while waiting. Room changes trigger separate updates. These are configured intervals, not measured traffic rates.

The MongoDB path had **higher p95 latency**. The old harness used in-memory SQLite. The new run adds a replica set, durable writes, reconnects and conditional reads. Intermediate runs measured 9.09, 12.73 and 9.80 ms. Different workloads and machine load prevent attribution to one change. There is no evidence of a general speedup. Benchmark in the intended Atlas region with signed-in users before committing to a latency budget.

## Browser observations

Headless desktop Chrome with mobile viewports. One synthetic double click per scene, elapsed time to an animation frame exposing the die, then 24 frame intervals. The final run observed the following values.

| Viewport and game | JS click to observed cube | Frame callbacks per second |
|---|---:|---:|
| 320 × 568, local Ludo | 12.9 ms | 40.0 |
| 412 × 915, CPU Snakes | 7.5 ms | 42.4 |
| 768 × 1024, local Ludo | 11.7 ms | 38.9 |

An earlier tablet run took 224.8 ms to the first sampled frame under concurrent build activity. These short samples are noisy, exclude real touch dispatch and display presentation, and do not establish sub-50 ms touch latency or 60 FPS. The 76 ms step and 85 ms automatic lead are deterministic animation parameters. A short automatic move now reserves at least 300 ms for the die. Capture and jump tails are intentionally longer.

## Engineering decisions

Existing static board caching, SVG layers, reusable roll buffer, optimistic selected paths and requestAnimationFrame rendering were retained. The update reuses noise buffers, avoids rebuilding the seat cards every animation frame, memoizes Snakes, limits clock-driven renders, pauses hidden work and guards against stale responses. The server persists room changes and phase transitions, never animation frames.

The native shell continues to handle platform capabilities. No board was ported to native TSX. The boards depend on the DOM, SVG, Web Audio and CSS, and device parity has not been measured. Profile a signed preview on low-end and mid-range phones with Android frame timelines, WebView performance traces, touch-to-display recordings and memory measurements. Compare the same sequences before considering native animation work.
