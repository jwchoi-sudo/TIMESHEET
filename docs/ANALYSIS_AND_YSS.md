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
