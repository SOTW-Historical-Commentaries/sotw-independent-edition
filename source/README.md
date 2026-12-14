# SOTW Independent Edition — preservation candidate

**Status: PRE-BETA / NOT RELEASE-CERTIFIED.**  
Baseline: 7fbb8afca492e0c723e888e707c6612c4a6b4352 (2026-12-14).

The public branding remains Servants of the Way. This archive is an isolated source copy, not an update to any current production site. All six historical commentary collections and their source files are retained. The modern pastoral collection and its dedicated UI, search, data, routes, and editorial dependencies have been removed from the candidate.

## Recover and test

1. Keep this ZIP, its SHA-256, and the original repository archive separately.
2. Extract this ZIP to a separate folder; do not overwrite an existing installation.
3. Verify the included SHA256SUMS.txt against the extracted files (`sha256sum -c SHA256SUMS.txt` on systems with GNU coreutils).
4. Serve the extracted root using a static HTTP server (for example, from the root run `python -m http.server 8000`, then open `http://localhost:8000/mobile-bible-sotw/`). The reader uses fetch requests and is not designed for direct file:// navigation.
5. The shared directory `mobile-bible-beta/` contains the preserved and adapted common scripts, styles and local study data, not a second branded reader.
6. The reader currently still requests external published Bible and language datasets. Consult INDEPENDENT_DEPENDENCIES.json. Acquire and verify the pinned source archives, localize runtime paths, audit rights, and verify independent recovery with external data hosts unavailable.
7. Run full mobile and desktop browser regression tests including translations, historical commentary, search, original-language tools, topics, questions, ASV facsimile, reader history, share/deep links, and installed PWA behavior.
8. Keep the staged noindex metadata until an independent deployment and its canonical URLs are approved. Do not reuse another site's ownership verification or sitemap.

## Verification in this preparation session

- Source ZIP CRC and inventory passed.
- JavaScript syntax checks passed.
- Reader and public library local links, service-worker shell files, and historical citation routing unit check passed.
- Browser execution blocked by the test environment; end-to-end behavior is NOT certified.
- External source archives have not been collected. Full recovery without the original resource hosts is NOT certified.
- No deployment or repository modification has been made.

Historical source texts remain intact, including all biblical personal names and original historical wording.
