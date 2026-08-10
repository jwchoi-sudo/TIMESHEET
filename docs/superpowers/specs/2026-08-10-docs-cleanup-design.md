# Design: Documentation Cleanup

- **Date:** 2026-08-10
- **Status:** Approved for planning
- **Goal:** Make project docs easier to find, remove duplication of “current truth,” and archive completed/historical material without deleting history.

## Problem

The repo has accumulated overlapping documentation:

| Bucket | Location | Issue |
|--------|----------|--------|
| Living guides | `docs/*.md`, `README.md` | No single index; `ANALYSIS_AND_YSS.md` mixes ops summary with long historical tables |
| Analysis outputs | `docs/analysis/{yss,smj,sjh}/` | Dated supplement plans sit next to current `overview.md` |
| Superpowers artifacts | `docs/superpowers/{specs,plans}/` | Completed designs/plans remain beside active work |
| App content | `assets/markdown/` | Not project process docs (out of scope) |

Same topics (especially YSS/SMJ supplement) appear as analysis plans **and** superpowers design/plan pairs, so “what is current?” is unclear.

## Decisions (from brainstorming)

1. **Scope:** Findability (index) + dedupe of current truth + archive of finished/historical docs.
2. **Archive method:** Move with `git mv`; leave short summaries + links in living docs. No file deletion.
3. **Living set:** `README.md`, `docs/README.md` (new), `docs/CONVENTIONS.md`, `docs/ANALYSIS_AND_YSS.md`, `docs/ARCHIVE_CENTER_USER_GUIDE.md`, `docs/PROJECT_IMPROVEMENTS.md`, plus **latest** analysis outputs (e.g. `docs/analysis/yss/overview.md`). Keep `docs/analysis/sjh/client-3cycles.md` if still referenced as current; archive the large `sjh/plan.md`.
4. **Future Superpowers work:** Continue writing new specs/plans under `docs/superpowers/{specs,plans}/`. Move to archive when the work is done and no longer actively consulted.
5. **Approach:** Archive folder + index (not in-place status badges only, not aggressive content merges).

## Target structure

```
docs/
  README.md                      # Index: living vs in-progress vs archive
  CONVENTIONS.md                 # Placement, naming, archive-on-complete rules
  ANALYSIS_AND_YSS.md            # Slim ops summary + archive links
  ARCHIVE_CENTER_USER_GUIDE.md
  PROJECT_IMPROVEMENTS.md
  analysis/
    yss/overview.md              # Latest script output only (in living tree)
    smj/                         # Keep only current artifacts if any; else empty/README
    sjh/client-3cycles.md        # Keep if current reference
  superpowers/
    specs/                       # In-progress / still-current only
    plans/
  archive/
    README.md                    # How to find archived material
    superpowers/
      specs/
      plans/
    analysis/
      yss/
      smj/
      sjh/
```

Root `README.md` gains a one-line pointer to `docs/README.md` as the docs entry point (existing deep links can remain and be adjusted where paths change).

## Move map (initial cleanup)

### Move to `docs/archive/superpowers/specs/`

- `2026-07-07-mail-register-summary-design.md`
- `2026-07-07-smj-supplement-design.md`
- `2026-07-07-yss-supplement-design.md`
- `2026-08-04-yss-supplement-design.md`

### Move to `docs/archive/superpowers/plans/`

- `2026-07-07-mail-register-summary.md`
- `2026-07-07-smj-supplement.md`
- `2026-07-07-yss-supplement.md`
- `2026-08-04-yss-supplement.md`

### Keep under `docs/superpowers/` (still current for now)

- `specs/2026-08-10-admin-excel-export-design.md`
- `plans/2026-08-10-admin-excel-export.md`
- This design: `specs/2026-08-10-docs-cleanup-design.md` (and its plan, once written)

When admin Excel export and this cleanup are no longer actively referenced, move them to archive under the same ongoing rule.

### Move to `docs/archive/analysis/yss/`

- `2026-04-10.md`
- `2026-04-10-after-supplement.md`
- `2026-04-10-weekly.md`
- `2026-07-07-supplement-plan.md`
- `2026-07-31-supplement-plan.md`

### Move to `docs/archive/analysis/smj/`

- `2026-07-07-supplement-plan.md`

### Move to `docs/archive/analysis/sjh/`

- `plan.md`

### Stay in living analysis tree

- `docs/analysis/yss/overview.md`
- `docs/analysis/sjh/client-3cycles.md`

## Deduplication rules

1. Do **not** merge analysis supplement-plans with superpowers design/plan into a new combined file. Move both to archive; put one short summary + links in `ANALYSIS_AND_YSS.md` (or the relevant living guide).
2. Slim `ANALYSIS_AND_YSS.md`: keep Analysis UI notes, script paths, prerequisites, and a short rule summary. Replace long monthly estimate tables and dated narrative with “reflected through YYYY-MM-DD” plus archive links.
3. Update hardcoded paths in scripts, README, and living docs that point at moved files.
4. **Future dated supplement/dry-run plans:** scripts write directly under `docs/archive/analysis/<topic>/` (not beside `overview.md`). Latest rollup outputs such as `overview.md` continue to write under `docs/analysis/<topic>/`. Reflect this in CONVENTIONS and in script default paths during implementation.
5. Never delete documentation files as part of this work; use `git mv` only.

## Living document changes

### `docs/README.md` (create)

Sections:

- Living docs (links + one-line purpose)
- Latest analysis outputs
- In-progress Superpowers specs/plans
- Archive (link to `docs/archive/README.md`)

### `docs/CONVENTIONS.md` (update)

Add:

- Completed design/plan → `docs/archive/superpowers/{specs,plans}/`
- Dated / historical analysis plans → `docs/archive/analysis/<topic>/`
- Latest script outputs (e.g. `overview.md`) stay in `docs/analysis/<topic>/`
- On complete: add ~1 paragraph summary + archive path to the relevant living guide; refresh `docs/README.md` if needed

### `docs/ANALYSIS_AND_YSS.md` (slim)

Keep operational truth. Point to archived YSS/SMJ plans and designs for detail.

### Unchanged content (index only)

- `ARCHIVE_CENTER_USER_GUIDE.md`
- `PROJECT_IMPROVEMENTS.md`

### Out of scope

- Editing `assets/markdown/` (app audit-guide content)
- Re-running analyses or changing business logic
- Code behavior changes beyond path/reference fixes required by moves
- Deleting files or rewriting git history

## Ongoing process

When a feature or supplement is implemented and the design/plan is no longer the active working doc:

1. `git mv` specs/plans (and dated analysis plans) into `docs/archive/...`
2. Add a short summary + link on the living guide
3. Update `docs/README.md` if the “in progress” list changed

## Verification

- Completed/historical docs listed in the move map exist only under `docs/archive/` (except the explicitly kept current set)
- `docs/analysis/yss/overview.md` remains in place
- Links in `docs/README.md`, `docs/archive/README.md`, `CONVENTIONS.md`, and slimmed `ANALYSIS_AND_YSS.md` resolve
- Repo search for old paths of moved files shows no broken references in living docs/scripts (archived plans may still mention old paths internally; that is acceptable)
- Root `README.md` still points at the correct living docs

## Risks

- External notes or habits may still cite old paths → mitigate with `docs/README.md` + CONVENTIONS as the single entry point
- Scripts that still write dated plans under `docs/analysis/` would recreate clutter → mitigate by changing those default output paths to `docs/archive/analysis/<topic>/` in the same implementation

## Success criteria

- A newcomer can open `docs/README.md` and know what to read vs ignore
- One living summary per operational topic; detail lives in archive
- Future Superpowers workflow unchanged (write under `docs/superpowers/`, archive when done)
