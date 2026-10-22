# Documentation Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize project docs into living vs archive trees, slim overlapping summaries, and point future dated supplement plans at `docs/archive/analysis/`.

**Architecture:** Create `docs/archive/` with mirrored `superpowers` and `analysis` subtrees. Move completed design/plan and dated analysis files with `git mv` (no deletes). Add `docs/README.md` + `docs/archive/README.md` indexes, update `CONVENTIONS.md` and slim `ANALYSIS_AND_YSS.md`, then retarget supplement script dry-run outputs to archive paths.

**Tech Stack:** Git, Markdown, Node.js scripts (`scripts/supplementYSS.js`, `scripts/supplementSMJ.js`)

**Spec:** `docs/superpowers/specs/2026-08-10-docs-cleanup-design.md`

## Global Constraints

- No documentation file deletion — `git mv` only.
- Do not edit `assets/markdown/`.
- Do not re-run analyses or change supplement business logic; path/reference updates only.
- Keep under living `docs/superpowers/`: `2026-08-10-admin-excel-export-*`, `2026-08-10-docs-cleanup-*` (this plan + its design).
- Keep `docs/analysis/yss/overview.md` and `docs/analysis/sjh/client-3cycles.md` in place.
- Do not commit unless the user explicitly asks (stage changes; wait for approval).
- Every task’s requirements implicitly include this section.

---

## File map

| File | Responsibility |
|------|----------------|
| `docs/archive/**` | Completed/historical docs after moves |
| `docs/archive/README.md` | How to find archived material |
| `docs/README.md` | Docs entry index (living / in-progress / archive) |
| `docs/CONVENTIONS.md` | Placement + archive-on-complete + script output paths |
| `docs/ANALYSIS_AND_YSS.md` | Slim ops summary + archive links |
| `README.md` | Point to `docs/README.md`; keep living deep links accurate |
| `scripts/supplementYSS.js` | Dry-run plan path → `docs/archive/analysis/yss/` |
| `scripts/supplementSMJ.js` | Dry-run plan path → `docs/archive/analysis/smj/` |
| `docs/analysis/smj/README.md` | Placeholder when no living SMJ artifact remains |

---

### Task 1: Create archive tree and move completed docs

**Files:**
- Create dirs: `docs/archive/superpowers/specs/`, `docs/archive/superpowers/plans/`, `docs/archive/analysis/yss/`, `docs/archive/analysis/smj/`, `docs/archive/analysis/sjh/`
- Move (via `git mv`): all files listed in the Spec move map
- Create: `docs/analysis/smj/README.md` (after SMJ plan is moved)

**Interfaces:**
- Produces: archived paths exactly as in Spec § Move map
- Consumes: none

- [ ] **Step 1: Create archive directories**

```bash
mkdir -p docs/archive/superpowers/specs \
  docs/archive/superpowers/plans \
  docs/archive/analysis/yss \
  docs/archive/analysis/smj \
  docs/archive/analysis/sjh
```

Expected: directories exist (empty until moves).

- [ ] **Step 2: Move completed Superpowers specs**

```bash
git mv docs/superpowers/specs/2026-07-07-mail-register-summary-design.md docs/archive/superpowers/specs/
git mv docs/superpowers/specs/2026-07-07-smj-supplement-design.md docs/archive/superpowers/specs/
git mv docs/superpowers/specs/2026-07-07-yss-supplement-design.md docs/archive/superpowers/specs/
git mv docs/superpowers/specs/2026-08-04-yss-supplement-design.md docs/archive/superpowers/specs/
```

- [ ] **Step 3: Move completed Superpowers plans**

```bash
git mv docs/superpowers/plans/2026-07-07-mail-register-summary.md docs/archive/superpowers/plans/
git mv docs/superpowers/plans/2026-07-07-smj-supplement.md docs/archive/superpowers/plans/
git mv docs/superpowers/plans/2026-07-07-yss-supplement.md docs/archive/superpowers/plans/
git mv docs/superpowers/plans/2026-08-04-yss-supplement.md docs/archive/superpowers/plans/
```

- [ ] **Step 4: Move dated analysis artifacts**

```bash
git mv docs/analysis/yss/2026-04-10.md docs/archive/analysis/yss/
git mv docs/analysis/yss/2026-04-10-after-supplement.md docs/archive/analysis/yss/
git mv docs/analysis/yss/2026-04-10-weekly.md docs/archive/analysis/yss/
git mv docs/analysis/yss/2026-07-07-supplement-plan.md docs/archive/analysis/yss/
git mv docs/analysis/yss/2026-07-31-supplement-plan.md docs/archive/analysis/yss/
git mv docs/analysis/smj/2026-07-07-supplement-plan.md docs/archive/analysis/smj/
git mv docs/analysis/sjh/plan.md docs/archive/analysis/sjh/
```

- [ ] **Step 5: Add SMJ living placeholder**

Create `docs/analysis/smj/README.md`:

```markdown
# SMJ analysis

Living rollup outputs for SMJ would live here.

Dated supplement dry-run plans are under [`docs/archive/analysis/smj/`](../../archive/analysis/smj/).
```

- [ ] **Step 6: Verify living vs archive inventory**

```bash
echo "=== living superpowers ==="
ls docs/superpowers/specs/ docs/superpowers/plans/
echo "=== living analysis ==="
ls docs/analysis/yss/ docs/analysis/smj/ docs/analysis/sjh/
echo "=== archive ==="
ls docs/archive/superpowers/specs/ docs/archive/superpowers/plans/
ls docs/archive/analysis/yss/ docs/archive/analysis/smj/ docs/archive/analysis/sjh/
```

Expected living superpowers includes only:
- `2026-08-10-admin-excel-export-design.md`
- `2026-08-10-docs-cleanup-design.md`
- `2026-08-10-admin-excel-export.md`
- `2026-08-10-docs-cleanup.md` (this plan — create/save before or during this work; must remain living)

Expected living analysis:
- `yss/overview.md`
- `smj/README.md`
- `sjh/client-3cycles.md`

Expected archive: all files from Spec move map.

- [ ] **Step 7: Stage (do not commit unless user asks)**

```bash
git add -A docs/archive docs/analysis docs/superpowers
git status
```

---

### Task 2: Write docs indexes

**Files:**
- Create: `docs/archive/README.md`
- Create: `docs/README.md`

**Interfaces:**
- Consumes: archive layout from Task 1
- Produces: entry-point indexes linked from root README in Task 5

- [ ] **Step 1: Create `docs/archive/README.md`**

```markdown
# Archived documentation

Completed Superpowers designs/plans and dated analysis/supplement plans live here. Prefer living docs under [`docs/README.md`](../README.md) for current truth.

## Layout

| Path | Contents |
|------|----------|
| `superpowers/specs/` | Finished design specs |
| `superpowers/plans/` | Finished implementation plans |
| `analysis/yss/` | Dated YSS analysis and supplement dry-runs |
| `analysis/smj/` | Dated SMJ supplement dry-runs |
| `analysis/sjh/` | Historical SJH planning (`plan.md`) |

## Finding something

1. Check [`docs/README.md`](../README.md) for living / in-progress lists.
2. Search this tree by topic date prefix `YYYY-MM-DD-`.
3. Operational summaries: [`ANALYSIS_AND_YSS.md`](../ANALYSIS_AND_YSS.md).
```

- [ ] **Step 2: Create `docs/README.md`**

```markdown
# Documentation index

Start here. Living docs are current; archive is historical.

## Living docs

| Doc | Purpose |
|-----|---------|
| [ANALYSIS_AND_YSS.md](ANALYSIS_AND_YSS.md) | Analysis UI + YSS/SMJ ops summary |
| [ARCHIVE_CENTER_USER_GUIDE.md](ARCHIVE_CENTER_USER_GUIDE.md) | Archive Center user guide |
| [PROJECT_IMPROVEMENTS.md](PROJECT_IMPROVEMENTS.md) | Improvement backlog (IMP-*) |
| [CONVENTIONS.md](CONVENTIONS.md) | File placement, naming, archive rules |

Root project overview: [README.md](../README.md).

## Latest analysis outputs

| Path | Purpose |
|------|---------|
| [analysis/yss/overview.md](analysis/yss/overview.md) | Latest YSS rollup (`analyzeYSS.js`) |
| [analysis/sjh/client-3cycles.md](analysis/sjh/client-3cycles.md) | SJH client 3-cycle notes |
| [analysis/smj/README.md](analysis/smj/README.md) | SMJ living folder pointer |

## In-progress Superpowers

| Spec / Plan | Topic |
|-------------|--------|
| [specs/2026-08-10-admin-excel-export-design.md](superpowers/specs/2026-08-10-admin-excel-export-design.md) / [plans/2026-08-10-admin-excel-export.md](superpowers/plans/2026-08-10-admin-excel-export.md) | Admin full-period Excel export |
| [specs/2026-08-10-docs-cleanup-design.md](superpowers/specs/2026-08-10-docs-cleanup-design.md) / [plans/2026-08-10-docs-cleanup.md](superpowers/plans/2026-08-10-docs-cleanup.md) | Documentation cleanup |

## Archive

Historical designs, plans, and dated analysis: [archive/README.md](archive/README.md).
```

- [ ] **Step 3: Spot-check relative links resolve**

```bash
test -f docs/ANALYSIS_AND_YSS.md && test -f docs/archive/README.md && test -f docs/analysis/yss/overview.md && echo OK
```

Expected: `OK`

- [ ] **Step 4: Stage**

```bash
git add docs/README.md docs/archive/README.md
git status
```

---

### Task 3: Update CONVENTIONS.md

**Files:**
- Modify: `docs/CONVENTIONS.md` (replace full file content below)

**Interfaces:**
- Consumes: archive + living layout from Tasks 1–2
- Produces: rules referenced by scripts/docs going forward

- [ ] **Step 1: Replace `docs/CONVENTIONS.md` with**

```markdown
# Conventions

## 파일 배치 원칙

- 프로젝트 루트에는 실행/설정 진입점 파일만 둡니다.
- **최신** 분석 롤업(예: `overview.md`)은 `docs/analysis/<topic>/`에 둡니다.
- **시점별·과거** 분석/보완 dry-run 계획은 `docs/archive/analysis/<topic>/`에 둡니다.
- 진행 중 Superpowers design/plan은 `docs/superpowers/{specs,plans}/`에 둡니다.
- **완료된** Superpowers design/plan은 `docs/archive/superpowers/{specs,plans}/`로 옮깁니다.
- 문서 인덱스는 `docs/README.md`, 아카이브 안내는 `docs/archive/README.md`입니다.
- 임시 산출물은 `data/tmp/`에 둡니다.
- 데이터 백업은 `data/backups/`에 둡니다.
- 앱 감사 가이드 본문(`assets/markdown/`)은 프로세스 문서 정리 대상이 아닙니다.

## 완료 시 아카이브 절차

1. `git mv`로 design/plan(및 해당 dated analysis plan)을 `docs/archive/...`로 이동
2. 관련 living 가이드(예: `ANALYSIS_AND_YSS.md`)에 1단락 요약 + archive 링크 추가
3. 필요 시 `docs/README.md`의 In-progress 목록 갱신

## 네이밍 규칙

- 분석 보고서: `kebab-case.md` (필요 시 날짜 접두어 `YYYY-MM-DD-`)
- Superpowers: `YYYY-MM-DD-<topic>-design.md` / `YYYY-MM-DD-<topic>.md`
- 임시 파일: `kebab-case.json`
- 백업 파일: `<topic>_backup_YYYYMMDD_HHmmss.json`

## Git 추적 규칙

- `data/tmp/*.json`은 기본적으로 Git에서 제외합니다.
- `data/backups/*.json`은 운영상 필요한 경우만 추적합니다.
- `node_modules/`는 추적하지 않습니다.
- 문서 정리 시 파일 **삭제 금지** — `git mv`만 사용합니다.

## 스크립트 출력 기본 경로

- 최신 롤업 분석 출력: `docs/analysis/<topic>/` (예: `overview.md`)
- 시점별 supplement/dry-run 계획: `docs/archive/analysis/<topic>/`
- 임시 계산 스크립트 출력: `data/tmp/`
- 백업 생성 스크립트 출력: `data/backups/`
```

- [ ] **Step 2: Stage**

```bash
git add docs/CONVENTIONS.md
```

---

### Task 4: Slim ANALYSIS_AND_YSS.md

**Files:**
- Modify: `docs/ANALYSIS_AND_YSS.md` (replace with content below)

**Interfaces:**
- Consumes: archive paths from Task 1
- Produces: single living ops summary for YSS/SMJ/Analysis

- [ ] **Step 1: Replace `docs/ANALYSIS_AND_YSS.md` with**

```markdown
# Analysis 탭 및 YSS/SMJ 관련 문서

운영 요약입니다. 완료된 design/plan·시점별 dry-run 상세는 [docs/archive](archive/README.md)를 보세요.

## 1. Analysis 탭 (웹 UI)

Client별 타임시트를 12개월 기준으로 시각화·분석하는 대시보드입니다.

- **경로:** `GET /analysis` (인증 필요)
- **구성:** 좌측 Client 목록, 우측 12개월 트렌드 차트·월별 통계·특이사항·Client별 노트
- **데이터:** 직전 12개월, America/Chicago 기준
- **관련 코드:** `routes/analysis.js`, `controllers/analysisController.js`, `services/analysisService.js`, `views/analysis/index.ejs`, `model/clientNote.js`
- **인덱스 생성(1회):** `node scripts/createAnalysisIndexes.js`

---

## 2. YSS 타임시트 분석 (스크립트)

| 항목 | 내용 |
|------|------|
| **스크립트** | `scripts/analyzeYSS.js` |
| **실행** | `node scripts/analyzeYSS.js` |
| **출력** | `docs/analysis/yss/overview.md` |
| **전제** | `MONGODB_URI` 등 `.env` 설정 필요 |

---

## 3. YSS 타임시트 보완

YSS(`006`) 누락/부족 구간을 JWC(`002`)·WHJ(`005`) Audit 참조 및 CKP\|000\|600 보충으로 채웁니다.

### 전제

| 항목 | 값 |
|------|-----|
| Audit | projectCode ∈ `100`,`101`,`104` 또는 activityCode `010` |
| 보충용 | Client **CKP**, Project **000**, Activity **600** |
| 주 | 월~금 8h/일·40h/주 (주 시작: 월요일) |

### 규칙 요약

1. **특수 기간(예: 2025-11 ~ 2026-02-23, 2026-04-11 ~ 2026-07-31):** JWC/WHJ 일별 Audit 중 큰 값을 Employee `006`으로 복사하고, 평일 8h 부족분은 CKP\|000\|600.
2. **그 외 기간:** 평일/주 미달분만 CKP\|000\|600.

**반영 현황:** 특수 기간 보완은 **2026-07-31까지** 실행·문서화됨. 상세 dry-run/design/plan은 archive 참고.

| 종류 | 경로 |
|------|------|
| 최신 dry-run (실행분) | [archive/analysis/yss/2026-07-31-supplement-plan.md](archive/analysis/yss/2026-07-31-supplement-plan.md) |
| 이전 dry-run | [archive/analysis/yss/2026-07-07-supplement-plan.md](archive/analysis/yss/2026-07-07-supplement-plan.md) |
| Design (07-31 연장) | [archive/superpowers/specs/2026-08-04-yss-supplement-design.md](archive/superpowers/specs/2026-08-04-yss-supplement-design.md) |
| Plan (07-31 연장) | [archive/superpowers/plans/2026-08-04-yss-supplement.md](archive/superpowers/plans/2026-08-04-yss-supplement.md) |
| Design (04-11 시작) | [archive/superpowers/specs/2026-07-07-yss-supplement-design.md](archive/superpowers/specs/2026-07-07-yss-supplement-design.md) |
| Plan (04-11 시작) | [archive/superpowers/plans/2026-07-07-yss-supplement.md](archive/superpowers/plans/2026-07-07-yss-supplement.md) |

### 스크립트

| 항목 | 내용 |
|------|------|
| **스크립트** | `scripts/supplementYSS.js` |
| **권장** | dry-run 후 플래그로 insert |
| **dry-run 출력** | `docs/archive/analysis/yss/<YYYY-MM-DD>-supplement-plan.md` |

---

## 4. SMJ 타임시트 보완

SMJ(`010`) 퇴사 전 누락 구간(2026-06-08 ~ 2026-06-30)을 4~5월 평일 템플릿 순환 복제 + CKP\|000\|600 보충으로 채웁니다. 해당 날 기존 SMJ 레코드가 있으면 스킵.

**반영 현황:** 2026-07-07 기준 계획·스크립트 문서화 완료. 상세는 archive.

| 종류 | 경로 |
|------|------|
| Dry-run | [archive/analysis/smj/2026-07-07-supplement-plan.md](archive/analysis/smj/2026-07-07-supplement-plan.md) |
| Design | [archive/superpowers/specs/2026-07-07-smj-supplement-design.md](archive/superpowers/specs/2026-07-07-smj-supplement-design.md) |
| Plan | [archive/superpowers/plans/2026-07-07-smj-supplement.md](archive/superpowers/plans/2026-07-07-smj-supplement.md) |

### 스크립트

| 항목 | 내용 |
|------|------|
| **스크립트** | `scripts/supplementSMJ.js` |
| **실행** | `node scripts/supplementSMJ.js` (dry-run) → `--execute` |
| **dry-run 출력** | `docs/archive/analysis/smj/<YYYY-MM-DD>-supplement-plan.md` |
```

- [ ] **Step 2: Verify archive link targets exist**

```bash
test -f docs/archive/analysis/yss/2026-07-31-supplement-plan.md \
  && test -f docs/archive/superpowers/specs/2026-08-04-yss-supplement-design.md \
  && test -f docs/archive/analysis/smj/2026-07-07-supplement-plan.md \
  && echo OK
```

Expected: `OK`

- [ ] **Step 3: Stage**

```bash
git add docs/ANALYSIS_AND_YSS.md
```

---

### Task 5: Retarget supplement script plan paths

**Files:**
- Modify: `scripts/supplementYSS.js` (plan output path + console message)
- Modify: `scripts/supplementSMJ.js` (`PLAN_PATH`)

**Interfaces:**
- Consumes: `docs/archive/analysis/{yss,smj}/` from Task 1
- Produces: future dry-runs land in archive (per Spec / CONVENTIONS)

- [ ] **Step 1: Update YSS plan path**

In `scripts/supplementYSS.js`, change `writeSupplementPlan` output path and the matching `console.log`:

From:

```javascript
const outPath = path.join(__dirname, '..', 'docs', 'analysis', 'yss', '2026-07-31-supplement-plan.md');
```

To:

```javascript
const outPath = path.join(__dirname, '..', 'docs', 'archive', 'analysis', 'yss', '2026-07-31-supplement-plan.md');
```

From:

```javascript
console.log('📄 Plan written to docs/analysis/yss/2026-07-31-supplement-plan.md');
```

To:

```javascript
console.log('📄 Plan written to docs/archive/analysis/yss/2026-07-31-supplement-plan.md');
```

(Keep the filename as-is; only the directory changes. Do not change supplement rules.)

- [ ] **Step 2: Update SMJ plan path**

In `scripts/supplementSMJ.js`, change:

```javascript
const PLAN_PATH = path.join(__dirname, '..', 'docs', 'analysis', 'smj', '2026-07-07-supplement-plan.md');
```

To:

```javascript
const PLAN_PATH = path.join(__dirname, '..', 'docs', 'archive', 'analysis', 'smj', '2026-07-07-supplement-plan.md');
```

- [ ] **Step 3: Confirm no other script writes dated plans beside overview**

```bash
rg -n "docs/analysis/(yss|smj)/.*supplement" scripts/
```

Expected: no matches (or only comments that you then fix). `analyzeYSS.js` may still mention `docs/analysis/yss/overview.md` — that is correct.

- [ ] **Step 4: Stage**

```bash
git add scripts/supplementYSS.js scripts/supplementSMJ.js
```

---

### Task 6: Update root README and fix living-path references

**Files:**
- Modify: `README.md` (문서 섹션 + 산출물 규칙 한 줄)
- Search/fix any **living** docs/scripts still pointing at moved paths

**Interfaces:**
- Consumes: `docs/README.md` from Task 2
- Produces: unbroken entry from repo root

- [ ] **Step 1: Update root README “산출물 저장 규칙”**

Replace the bullet:

```markdown
- 분석 보고서(`ANALYSIS_*`)는 `docs/analysis/` 하위 주제 폴더에 저장합니다.
```

With:

```markdown
- 최신 분석 롤업은 `docs/analysis/`에, 시점별 보완 계획은 `docs/archive/analysis/`에 둡니다. 상세: `docs/CONVENTIONS.md`.
```

- [ ] **Step 2: Update root README “문서” 섹션**

Replace the `## 문서` block with:

```markdown
## 문서

- **문서 인덱스:** [docs/README.md](docs/README.md) – living / in-progress / archive 안내
- **Analysis 탭·YSS/SMJ:** [docs/ANALYSIS_AND_YSS.md](docs/ANALYSIS_AND_YSS.md)
- **운영 규칙:** [docs/CONVENTIONS.md](docs/CONVENTIONS.md)
- **프로젝트 개선 제안:** [docs/PROJECT_IMPROVEMENTS.md](docs/PROJECT_IMPROVEMENTS.md)
- **아카이브:** [docs/archive/README.md](docs/archive/README.md)
```

- [ ] **Step 3: Search for broken living references to moved paths**

```bash
rg -n "docs/analysis/yss/2026-|docs/analysis/smj/2026-|docs/analysis/sjh/plan|docs/superpowers/(specs|plans)/2026-07-07-|docs/superpowers/(specs|plans)/2026-08-04-" \
  --glob '!docs/archive/**' \
  --glob '!docs/superpowers/plans/2026-08-10-docs-cleanup.md' \
  --glob '!docs/superpowers/specs/2026-08-10-docs-cleanup-design.md'
```

Expected: no hits in living docs/scripts (archived files may still self-reference old paths — ignore those under `docs/archive/`). If hits appear in `README.md`, `docs/ANALYSIS_AND_YSS.md`, `docs/CONVENTIONS.md`, `docs/README.md`, or `scripts/`, update them to archive paths.

Note: This cleanup plan and design intentionally mention old paths in the move map — exclude them from “must fix” via the globs above, or leave those two files as historical instructions.

- [ ] **Step 4: Stage**

```bash
git add README.md
git status
```

---

### Task 7: Final verification

**Files:**
- None new — verify Spec success criteria

**Interfaces:**
- Consumes: all prior tasks

- [ ] **Step 1: Structure checklist**

```bash
# Living must exist
test -f docs/README.md \
  && test -f docs/archive/README.md \
  && test -f docs/analysis/yss/overview.md \
  && test -f docs/analysis/sjh/client-3cycles.md \
  && test -f docs/superpowers/specs/2026-08-10-docs-cleanup-design.md \
  && test -f docs/superpowers/plans/2026-08-10-docs-cleanup.md \
  && test -f docs/superpowers/specs/2026-08-10-admin-excel-export-design.md \
  && test -f docs/superpowers/plans/2026-08-10-admin-excel-export.md \
  && echo living_ok

# Moved must NOT remain in old locations
! test -f docs/analysis/yss/2026-07-31-supplement-plan.md \
  && ! test -f docs/superpowers/specs/2026-07-07-yss-supplement-design.md \
  && ! test -f docs/analysis/sjh/plan.md \
  && test -f docs/archive/analysis/yss/2026-07-31-supplement-plan.md \
  && test -f docs/archive/superpowers/specs/2026-07-07-yss-supplement-design.md \
  && test -f docs/archive/analysis/sjh/plan.md \
  && echo archive_ok
```

Expected: `living_ok` and `archive_ok`

- [ ] **Step 2: Script path smoke check**

```bash
node -e "const p=require('path'); const a=p.join('docs','archive','analysis','yss','2026-07-31-supplement-plan.md'); const b=p.join('docs','archive','analysis','smj','2026-07-07-supplement-plan.md'); console.log(require('fs').existsSync(a), require('fs').existsSync(b));"
```

Expected: `true true`

- [ ] **Step 3: Show staged summary for user commit approval**

```bash
git status
git diff --cached --stat
```

Do **not** commit unless the user explicitly asks.

---

## Spec coverage (self-review)

| Spec requirement | Task |
|------------------|------|
| `docs/archive/` structure | 1 |
| Move map (superpowers + analysis) | 1 |
| Keep admin-excel + docs-cleanup + overview + client-3cycles | 1, 7 |
| `docs/README.md` + `archive/README.md` | 2 |
| Update CONVENTIONS | 3 |
| Slim ANALYSIS_AND_YSS + archive links | 4 |
| Future dry-runs → `docs/archive/analysis/` | 5 |
| Root README pointer / living path fixes | 6 |
| Verification / no deletes | 7 |
| Out of scope assets/markdown | Global Constraints |

No placeholders remain after self-review.
