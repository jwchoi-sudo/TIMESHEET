# SMJ Supplement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Backfill SMJ(010) timesheet 2026-06-08 ~ 2026-06-30 using Apr-May template rotation.

**Spec:** `docs/superpowers/specs/2026-07-07-smj-supplement-design.md`

## Tasks (completed)

1. `scripts/supplementSMJ.js` — rotation + CKP filler + plan writer
2. `tests/scripts/supplementSMJ.test.js` — 7 unit tests
3. `docs/ANALYSIS_AND_YSS.md` §4
4. dry-run → `docs/analysis/smj/2026-07-07-supplement-plan.md`
5. `--execute` (human gate)
6. verify June totals

## Dry-run result

- 32 templates, 17 target weekdays
- 60 records / 136.5h
