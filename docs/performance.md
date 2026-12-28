# Waterfront rendering and launch size

Measurements for [#66](https://github.com/mikesmnx/suptaxi/issues/66) use the [#65 baseline](https://github.com/mikesmnx/suptaxi/commit/4afe354). Chrome 159 ran headless on Windows with an Intel UHD Graphics GPU through ANGLE D3D11. The phone figures use Chrome touch and viewport emulation on that same GPU. Physical phone performance remains unmeasured.

## Rendering

Run `node profile.mjs` for the current tree or `node profile.mjs path/to/checkout` for a comparison with dependencies installed. The Vite fixture fixes the rider choices, advances the game by 1/60 s per frame and moves the board and camera through the same poses. Each setting samples 30 frames after eight warmups at each of five piers, the yacht, station, open bay and a waterfront café, in Calm and Strong wind. The 540 frame intervals include browser scheduling and refresh limits. They are not isolated GPU timings.

The desktop viewport is 1280 × 720 at DPR 1. The 390 × 844 phone viewport at DPR 2 renders at 499 × 1080 on High and 390 × 844 on Low. Each pass reports mean draw calls and submitted triangles per frame. The shadow map is generated once during the mirror render. The probe subtracts its counts from the reflection pass.

| View | Mean interval, ms | Shadow calls / triangles | Reflection calls / triangles | Main calls / triangles |
| --- | ---: | ---: | ---: | ---: |
| Desktop High before | 29.41 | 40.9 / 431,052 | 54.8 / 450,941 | 55.7 / 450,456 |
| Desktop High after | 24.26 | 33.5 / 55,304 | 62.1 / 261,098 | 68.2 / 279,918 |
| Desktop Low before | 31.11 | 40.9 / 431,052 | 54.8 / 450,941 | 55.7 / 450,456 |
| Desktop Low after | 34.44 | 33.5 / 55,304 | 62.1 / 261,098 | 68.2 / 279,918 |
| Phone High before | 21.82 | 40.9 / 431,052 | 49.1 / 442,595 | 50.0 / 442,471 |
| Phone High after | 18.95 | 33.5 / 55,304 | 51.4 / 221,906 | 57.2 / 239,630 |
| Phone Low before | 17.87 | 40.9 / 431,052 | 49.1 / 442,595 | 50.0 / 442,471 |
| Phone Low after | 18.39 | 33.5 / 55,304 | 51.4 / 221,906 | 57.2 / 239,630 |

Across passes, desktop submissions fell from 1.33 million to 596 thousand triangles per frame, with about 12 additional draw calls. Phone submissions fell from 1.32 million to 517 thousand, with about two extra calls. Quality affects target resolutions, so both modes submit the same geometry for a given viewport.

High frame intervals fell in this run. Low was slower, so I repeated both Low profiles in reverse order, running the changed version first. The desktop baseline and changed version then measured 28.12 and 27.93 ms, and the emulated phone measured 17.62 and 16.67 ms. The two trials disagree on the direction of the Low result. The lower triangle count is repeatable, but a Low frame-rate benefit is unproven. A useful next test would compare fewer, wider tree sections on a physical phone to see whether reducing draw calls outweighs the extra triangles.

The guide made three bounds reads per steady frame before and zero after on both viewports. Across the complete route including warmups, Chrome recorded 542 layouts and 1,106 style recalculations before in each setting. Afterward it recorded 541 layouts and 685 style recalculations on desktop and 542 and 1,106 on the emulated phone. The cache removes synchronous reads in the guide. It does not eliminate browser layout.

## What changed

- The original spheres around long coastal strips intersected the 26 × 14 m shadow camera even far offshore. In an open-bay sample the shadow pass submitted 414,011 triangles. With world-space box and light-frustum checks, pier and reef sections and smaller tree batches it submitted 23,017. The coast, harbour, promenade and nearby piers can still cast. Inland lots, windows, Trilogy and hillside geometry still receive lighting but no longer cast. The horizon already had shadows disabled.
- Merging continuous promenade strips removed 26,508 triangles from the hard mesh (85,888 to 59,380). Runs stop at changes in slope and median gaps. Coloured tiles and lane markings stay separate.
- The land shader already had no foliage discard. Limiting leaf shading to batches containing greenery added no draws to the spatial split and matched all 18 desktop High captures pixel for pixel. There was no clear independent frame-time improvement. Thin or mixed surfaces keep both sides. A broader culling trial exposed a hole below the West lighthouse and open boat ends. The final version retains both sides there and in the shadow pass. Correct outward winding also reduced speckling on the sunlit yacht.
- Pier projection now happens once on the CPU. The shader skips both loops outside the padded bounds. Two axis-aligned distance checks keep the station and yacht independent of those bounds. Across 18 desktop High captures the maximum channel difference from the original projection was 1/255. The 0.01 shallow cutoff also differed by up to 1/255 but introduced a hard threshold for little measurable benefit. The continuous fade remains.
- The mirror skips spray, pedestrians, traffic and distant hills. The player, boats and docking structures remain. High uses half the buffer width and height and Low uses 35%, down from 75% and 50%. That cuts target pixels by about 56% and 51%, respectively, with softer fine detail. The shared shadow pass retains its casters. An explicit opaque WebGL2 context with a transparent mirror clear produced no clear timing win. Three r188 requests an alpha channel internally even when its renderer option is false, so the existing canvas setup stays.
- HUD rectangles are cached until a size, viewport, map, badge, shop or dialog change. Tests compare the cache to live bounds and check steady frames, map toggles, speed changes and waypoint clearance.

### Exploratory runs

These shorter desktop High runs took 12 moving samples per stop and wind after four warmups, with a synchronized capture before each sequence. Counts below are means of the final frame at each stop and wind. Timings are means of all 216 intervals. Each row builds on the previous row through the mirror change. The two rejected trials each start from the mirror version. The short runs show considerable timing variation, so the geometry counts and image comparisons are more useful for assessing individual changes.

| Version | Shadow triangles | Mirror triangles | Main triangles | ms |
| --- | ---: | ---: | ---: | ---: |
| #65 | 431,052 | 450,571 | 450,568 | 22.9 |
| Spatial batches, light frustum, merged strips and HUD cache | 75,930 | 283,617 | 281,346 | 23.5 |
| Additional light box test and foliage material | 55,330 | 283,617 | 281,346 | 26.8 |
| Broad front-face trial | 55,330 | 283,617 | 281,346 | 21.8 |
| Bounded ocean loops | 55,330 | 283,617 | 281,346 | 23.2 |
| Selective face culling and lighter mirror | 55,330 | 263,083 | 281,346 | 20.2 |
| Trial with 0.01 cutoff | 55,330 | 263,083 | 281,346 | 19.6 |
| Trial with opaque canvas | 55,330 | 263,083 | 281,346 | 21.6 |

## Initial transfer

Cold Vite production preview loads in fresh browser contexts, before gameplay or audio requests. Totals sum Chrome Resource Timing `transferSize` for the document, compressed JavaScript and selected splash. The standalone row gives the on-disk HTML size.

| View | Before (bytes) | After (bytes) | Reduction |
| --- | ---: | ---: | ---: |
| Desktop High | 760,706 | 570,588 | 25.0% |
| Desktop Low | 367,890 | 321,008 | 12.7% |
| Phone High | 638,221 | 485,251 | 24.0% |
| Phone Low | 332,299 | 295,114 | 11.2% |
| Standalone | 8,612,626 | 8,039,410 | 6.7% |

Sharp at effort 5 encoded the original 551,816-byte landscape JPEG as 482,444-byte WebP at quality 90 (39.31 dB RGB PSNR) and 360,058-byte AVIF at quality 75 (40.31 dB). All four variants use AVIF quality 75 at their existing dimensions. All four decoded in Chrome in both hosted and offline tests. Browsers without AVIF support get the CSS gradient.
