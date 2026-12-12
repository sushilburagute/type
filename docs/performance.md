# Performance

Run `pnpm build && pnpm size`. The entry file has an 80 KiB gzip budget. The combined entry and statically preloaded scripts have a separate 104 KiB gzip ceiling. Both exclude CSS, fonts, later lazy chunks and offline installation traffic. CI reports the combined number. The previous single-entry check could miss code split into dependencies.

The native editor debounces store commits. Statistics count regex matches without building word arrays. Above 100,000 characters a worker calculates statistics. Formatting switches to a worker at 64,000 characters. Sorting reuses an Intl.Collator. Above 1,200 display lines the comparison renders in 32-row increments with a 160-row window. While comparing, the app temporarily unloads large textarea values after flushing to the store. This avoids layout work on hidden native line nodes. Closing the comparison restores the current documents and selections. Reloading the native value can reset browser typing history. Transformation history stays available.

A single editor skips comparison prefetch. CSS keycaps disappear via the placeholder state and respect reduced motion.

## Local reference run

A Windows Chromium run with two Playwright workers measured 103 ms to warm focus and 0.9 ms p95 from keydown to input. The 10 MiB save and reload took 4.74 s. Loading two 100,000-line documents and showing the comparison took 5.25 s. The p95 scroll frame interval was 24.4 ms, down from 660 ms before releasing hidden textarea values. These are individual synthetic runs. The frame interval still exceeds a 60 fps frame budget.

## Reproduce

Run `pnpm build:e2e`, then `pnpm bench`. The Chromium probes measure warm navigation to observed editor focus, keydown to input for 100 characters, 10 MiB save and reload, and comparison of two 100,000-line inputs with a final change. The diff probe checks a 160-row DOM limit and measures animation frame intervals during scripted scrolling.

The targets are warm focus under 500 ms and p95 input handling under 16 ms. CI allows two seconds for warm focus on shared runners. Keydown to input excludes paint and browser automation overhead. The large-document checks establish functionality for these fixtures. They do not measure battery use, memory ceilings or arbitrary worst-case edits.
