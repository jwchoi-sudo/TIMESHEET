# YSS 타임시트 보완 설계 (기간 연장 → 2026-07-31)

- **작성일:** 2026-08-04
- **상태:** Approved
- **관련 스크립트:** `scripts/supplementYSS.js`, `scripts/analyzeYSS.js`
- **관련 문서:** `docs/ANALYSIS_AND_YSS.md`, `docs/superpowers/specs/2026-07-07-yss-supplement-design.md`

## 1. 배경

YSS(006) 보완은 2026-07-07까지 완료되었다. 7월은 평일 5일(7/1~7/7)만 채워져 **40h**이며, 7/8~7/31 공백이 남아 있다. 동일 규칙으로 기간을 **2026-07-31**까지 연장한다.

### 현황 (2026-07-07 overview 기준)

| 항목 | 값 |
|------|-----|
| YSS 마지막 입력 | 2026-07-07 |
| 2026-07 합계 | 40h / 5건 |
| 160h 대비 7월 부족 | 120h |

## 2. 목표

`SPECIAL_PERIODS` 마지막 구간을 `2026-04-11` ~ **`2026-07-31`**로 연장하고, 기존 규칙으로 YSS 공백을 채운다.

- 이미 보완된 4/11~7/7은 idempotency로 스킵
- 신규 대상은 **2026-07-08 ~ 2026-07-31**

## 3. 결정 사항

| 항목 | 결정 |
|------|------|
| 구현 방식 | 접근 A — `SPECIAL_PERIODS` / `NEW_PERIOD_END`만 `2026-07-31`로 연장 |
| Supervise 코딩 | JWC/WHJ Audit 대표 레코드 client/project/activity 복사 |
| 8h 보충 | 평일 미달분 → CKP\|000\|600 |
| 규칙 변경 | 없음 (2026-07-07 설계와 동일) |

## 4. 보완 규칙

2026-07-07 설계 §4와 동일.

1. **규칙 1:** SPECIAL 기간 모든 달력일 — JWC/WHJ Audit 중 큰 값(동점 시 JWC)을 YSS로 복사. 해당일 YSS 레코드가 있으면 스킵.
2. **규칙 2:** SPECIAL 기간 평일 — `shortfall = max(0, 8 - totalEntered)` → CKP\|000\|600.
3. **규칙 4:** 이번 연장 구간은 SPECIAL에 포함되므로 대상 아님.
4. **주말·공휴일:** 규칙 1은 주말 포함, 규칙 2는 평일만. 공휴일 자동 제외 없음.

## 5. 구현 변경

### 5.1 `scripts/supplementYSS.js`

```javascript
{ start: '2026-04-11', end: '2026-07-31' },
const NEW_PERIOD_END = '2026-07-31';
```

- 헤더 주석 기간 문구 갱신
- dry-run plan 출력 경로: `docs/analysis/yss/2026-07-31-supplement-plan.md`

### 5.2 테스트

- `tests/scripts/supplementYSS.test.js` — `NEW_PERIOD_END` / 기간 관련 기대값 갱신

### 5.3 문서

- `docs/ANALYSIS_AND_YSS.md` — 특수 기간을 2026-07-31까지로 갱신, 7월 예상 규모 갱신

## 6. 예상 규모 (7/8~7/31만, 오프라인 근사)

| 항목 | 값 |
|------|-----|
| 대상 평일 (7/8~7/31) | 18일 |
| 예상 합계 | ~144h (Audit 유무에 따라 Rule1/Rule2 분배) |

정확한 Audit/CKP 분배는 dry-run plan으로 확정한다. 새 Audit 데이터가 없는 동일 DB 상태에서 4/11~7/7을 재실행하면 신규 0건이어야 한다.

### 7월 전체 (보완 후 목표)

| 항목 | 값 |
|------|-----|
| 7월 평일 | 23일 |
| 목표 합계 | ~184h (일 8h × 평일) |
| 기존(7/1~7/7) | 40h |
| 신규(7/8~7/31) | ~144h |

## 7. 실행 절차

```
1. dry-run
   node scripts/supplementYSS.js
   → docs/analysis/yss/2026-07-31-supplement-plan.md

2. 리뷰
   - 7/8~7/31 일별 내역 확인
   - 4/11~7/7에서 신규 Rule 2/Rule 4가 0건인지 확인하고, 새로 도착한 Audit 데이터에 따른 Rule 1 backfill은 건별로 사람 검토에서 확인

3. 실행 (승인 후)
   node scripts/supplementYSS.js --execute

4. 검증
   node scripts/analyzeYSS.js
```

## 8. 검증 기준

| # | 기준 | 기대값 |
|---|------|--------|
| 1 | YSS 마지막 입력일 | ≥ 2026-07-31 (해당 평일) |
| 2 | 7/8~7/31 평일 YSS 합계 | ≥ 8h/일 |
| 3 | JWC/WHJ Audit 있는 날 | YSS에 동일 client/project/activity |
| 4 | 2026-07 월 합계 | ~176h 이상 (40h 미달 해소) |
| 5 | execute idempotency | `--execute` 두 번째 실행 시 신규 0건 |

## 9. 에러 처리

| 상황 | 처리 |
|------|------|
| MongoDB 연결 실패 | `.env` MONGODB_URI; DNS fallback |
| JWC/WHJ Audit 0h | 규칙 1 스킵, 규칙 2만 8h CKP |
| YSS 이미 8h 이상 | 규칙 2 스킵 |
| `--execute` 없음 | dry-run (DB 미변경) |

## 10. 범위 밖

- CLI `--from`/`--to` 파라미터화
- 주 40h 별도 레코드 보충
- 공휴일 자동 제외
- 다른 직원 보완

## 11. 승인 이력

| 날짜 | 승인자 | 내용 |
|------|--------|------|
| 2026-08-04 | User | 동일 규칙 + 접근 A 승인 |
| 2026-08-04 | User | §2 범위·목표, §5 파일 변경, §7~8 실행·검증 승인 |
