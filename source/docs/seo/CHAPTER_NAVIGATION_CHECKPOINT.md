# SOTW chapter editorial navigation — durable resume checkpoint

Date: 2026-12-06. Active work: retrospective review of already evaluated chapter introductions and original chapter arguments; prefaces and book introductions are complete for this workstream and are out of scope. Do not resume new chapter processing until the retrospective review is cleared.

## Owner rule (current)
Meaningful navigation first. Under 1,000 UTF-16 characters generally continuous unless logical navigation helps; 1,000–1,400 evaluate; over 1,400 requires subdivision. Where subdivision is necessary, aim for roughly 800 characters or fewer per section; use shorter sections where logical. Do not split sentences mechanically or create generic numbered headings. Preserve the full exact source text, author sequence, notes, quotations, source IDs and source scope. Editorial headings are navigation metadata, not original author text. Existing source scope/attribution issues remain pending separately.

## Current checkpoint — retrospective batch 6
Parent baseline: 2d9510ead3f5f93b2a48b0e813c33d59622e715c. Batch 2 corrected Calvin Psalms 3, 4, 5, 10, 16, 22, 32, 35, 36 (41 sections; commit 2014dad9a7c556e99f2e0dab9b41c8ac00596a2b). Batch 3 corrected Calvin Psalms 6, 7, 18, 37, 38, 39 (39 sections; commit 12205156b5a4fda7e86073214c67adcd80f6dbc3). Batch 4 corrected Calvin Psalms 30, 34, 42, 44, 47, 48 (45 sections; commit 2d9510ead3f5f93b2a48b0e813c33d59622e715c). Batch 5 corrected Calvin Psalms 51, 52, 53, 57, 59, 60 (38 sections). Batch 6 corrected Calvin Psalms 45, 46, 50, 56, 62, 63 (33 sections), parent 8a7453ac6d2c3627ed27e2acb4172fbb741aa149. Cumulative: 33 chapters, 196 logical sections. All batches verified exact content_plain reconstruction with contiguous UTF-16 offsets, every section at most 800 characters; source entry IDs, fragment hash fields and spans matched. Original bytes and source scope unchanged. Independent SHA-256 recomputation and browser/deployment testing not performed. Existing reading IDs preserved at unchanged starts; new IDs allocated for new starts. Psalm 9 already meets the target. Original prefaces/book intros and all runtime code untouched. Recovery: use the parent commit's two affected metadata paths and this checkpoint, preserve unrelated newer work.

## Inventory remaining
{
  "unreviewed": 1634,
  "continuous": 160,
  "curated": 54,
  "continuousOver1400": 23,
  "continuous1000to1400": 26,
  "curatedOver800": 20,
  "curatedSectionsOver800": 63
}

Next: Calvin Psalm 65 onward among flagged records, then all remaining flagged Henry and Keil & Delitzsch records. Evaluate every 1,000–1,400 continuous introduction for useful navigation. Keep new chapter processing paused until retrospective clearance. Resume Henry Job 33 onward afterward. Re-read current main and checkpoint, retain prior editorial_batches, update both JSON metadata files and checkpoint atomically per batch. Do not restart previously corrected chapters or claim source-scope approval from navigation QA.
