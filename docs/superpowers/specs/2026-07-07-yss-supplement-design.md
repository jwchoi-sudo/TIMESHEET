# YSS 타임시트 보완 설계 (2026-04-11 ~ 2026-07-07)

- **작성일:** 2026-07-07
- **상태:** Approved (rev 2)
- **관련 스크립트:** `scripts/supplementYSS.js`, `scripts/analyzeYSS.js`
- **관련 문서:** `docs/ANALYSIS_AND_YSS.md`

## 1. 배경

YSS(006)는 JWC(002)와 WHJ(005)의 감사 업무를 **Supervise**하는 역할을 수행한다. Supervise 시간은 JWC/WHJ Audit과 동일한 Client·Project·Activity로 기록한다 (대표 Audit 레코드의 `activityCode`를 그대로 복사; 일반적으로 `010`).

2026-04-10 이후 YSS 타임시트 입력이 중단되어 2026-04-11 ~ 2026-07-07 구간에 공백이 발생했다. JWC/WHJ는 동일 기간 Audit 입력이 존재하므로, 기존 보완 규칙을 확장하여 YSS 공백을 채운다.

### 현황 (2026-07-07 기준)

| 직원 | 마지막 입력 | 공백 기간 입력 |
|------|------------|---------------|
| YSS (006) | 2026-04-10 | 0건 |
| JWC (002) | 2026-06-04 | 351h (Audit ~195.5h) |
| WHJ (005) | 2026-06-14 | 376h (Audit ~243.75h) |

## 2. 목표

2026-04-11 ~ 2026-07-07 구간의 YSS 타임시트를 다음 규칙으로 보완한다.

1. JWC/WHJ 일별 Audit 중 큰 값을 YSS로 복사 (Supervise)
2. 평일 8시간 미달분을 CKP|000|600(Administration)으로 보충

**참고:** 규칙 2는 **일 8h**만 생성한다. 월 40h 충족은 일 8h × 평일 수로 자연스럽게 달성되며, 사후 검증은 `analyzeYSS.js`로 확인한다. 주 40h 별도 보충 레코드는 생성하지 않는다.

## 3. 결정 사항

| 항목 | 결정 |
|------|------|
| Supervise 코딩 | JWC/WHJ Audit 대표 레코드의 client/project/activity 그대로 복사 |
| 보완 기간 | 2026-04-11 ~ 2026-07-07 |
| 8h 보충 | 평일 미달분 → CKP\|000\|600 |
| 구현 방식 | 기존 `supplementYSS.js`의 `SPECIAL_PERIODS` 확장 (접근 A) |

## 4. 보완 규칙

> **규칙 3**은 스크립트 주석에만 존재한다: 주는 일~토(월요일 시작), 월~금 8h/40h 목표.

### 4.1 Audit 정의

다음 중 하나를 만족하면 Audit으로 간주한다.

- `projectCode` ∈ `100`, `101`, `104`
- `activityCode` = `010`

### 4.2 규칙 1: JWC/WHJ Audit 복사

**대상:** `SPECIAL_PERIODS` 내 **모든 달력일** (주말 포함). JWC/WHJ가 주말에 Audit을 입력한 경우에도 복사한다.

**로직:**

1. 해당 날짜 JWC Audit 합계, WHJ Audit 합계를 각각 계산
2. 두 합계 중 큰 값을 선택; **동점이면 JWC 우선** (`jwcTotal >= whjTotal`)
3. 큰 쪽의 Audit 레코드 중 첫 번째에서 `clientCode`, `projectCode`, `activityCode`를 가져옴
4. `employeeCode`만 `006`으로 바꿔 YSS 레코드 생성, `hoursWorked` = max(JWC, WHJ)

**Idempotency:**

- 해당 날짜에 YSS 레코드가 1건이라도 있으면 규칙 1 스킵
- **수용 동작:** 해당 날짜에 YSS가 부분 입력(예: 2h CKP)되어 있으면 Audit 복사는 스킵되고, 규칙 2만 8h까지 보충한다. 이번 공백 구간(4/11~)에는 YSS 기존 입력이 없으므로 실질적 영향 없음.

### 4.3 규칙 2: 8h 보충 (CKP|000|600)

**대상:** `SPECIAL_PERIODS` 내 평일(월~금)

**로직:**

1. 해당 날짜 YSS 기존 입력 합계 계산
2. `shortfall = max(0, 8 - totalEntered)`
3. `shortfall > 0`이면 CKP|000|600 레코드 1건 추가

**Idempotency:**

- 재실행 시 DB 합계 기준으로 `shortfall`을 계산하므로, 이미 8h 이상이면 스킵
- `--execute`를 두 번 실행해도 두 번째에는 신규 CKP 레코드 0건
- dry-run은 DB를 변경하지 않으므로 건수는 안정적이나, 규칙 1 예정분이 규칙 2 계산에 반영되지 않아 **과대 추정 가능** (§5.4 참고)

**참고:** JWC/WHJ Audit이 없는 평일은 규칙 1이 스킵되고, 규칙 2만으로 8h CKP가 입력된다 (7월 5평일 해당).

### 4.4 규칙 4 (그 외 기간)

이번 보완 범위(4/11~7/7)는 `SPECIAL_PERIODS`에 포함되므로 규칙 4 대상이 아니다.

### 4.5 주말·공휴일

- 규칙 1: 주말 포함 (JWC/WHJ Audit 있으면 복사)
- 규칙 2: 주말 제외 (평일만 8h 보충)
- 공휴일 자동 제외는 이번 범위에 포함하지 않는다

## 5. 구현 변경

### 5.1 `scripts/supplementYSS.js`

```javascript
// SPECIAL_PERIODS에 추가
{ start: '2026-04-11', end: '2026-07-07' },
```

### 5.2 규칙 1 idempotency 보강

`rule1_copyAuditFromJWCOrWHJ` 내 각 날짜 처리 시:

```javascript
const existingYSS = await Timesheet.find({
  employeeCode: YSS_CODE,
  timesheetDate: { $gte: dayStart, $lte: dayEnd },
}).lean();
if (existingYSS.length > 0) continue;
```

### 5.3 문서 동기화

- `docs/ANALYSIS_AND_YSS.md` — 신규 특수 기간 및 예상 규모 반영

### 5.4 dry-run 정확도 및 plan 파일 생성

**문제:** 현재 스크립트는 dry-run 시 규칙 1 예정 레코드를 DB에 쓰지 않으므로, 규칙 2가 규칙 1 시간을 반영하지 못해 CKP 보충분을 과대 계산할 수 있다.

**해결 (구현 시):**

1. `main()`에서 규칙 1 결과를 규칙 2에 in-memory로 전달하여 dry-run/execute 모두 정확한 `shortfall` 계산
2. dry-run 종료 시 `docs/analysis/yss/2026-07-07-supplement-plan.md` 생성 (일별: 날짜 · 규칙 · client · hours · source)

**§6 예상 규모**는 오프라인 시뮬레이션(규칙 1+2 연동) 기준이며, 스크립트 dry-run 수정 전후 모두 이 수치를 목표로 한다.

## 6. 예상 규모 (오프라인 시뮬레이션, 규칙 1+2 연동)

| 항목 | 값 |
|------|-----|
| 대상 평일 | 62일 |
| 규칙 1 (Audit 복사) | ~36건 / ~212.5h |
| 규칙 2 (CKP 보충) | ~52건 / ~284.5h |
| **합계** | **~88건 / ~497h** |

### 월별 예상 (부분 월: 4월 11일~, 7월 7일~)

| 월 | 평일 | 예상 합계 | Audit 복사 | CKP 보충 |
|----|------|----------|-----------|---------|
| 2026-04 | 14 | 112h | 67.5h | 44.5h |
| 2026-05 | 21 | 168h | 93h | 75h |
| 2026-06 | 22 | 177h | 52h | 125h |
| 2026-07 | 5 | 40h | 0h | 40h |

`hoursWorked`는 기존 DB 관례를 따른다 (0.5h 단위).

## 7. 실행 절차

```
1. dry-run
   node scripts/supplementYSS.js
   → 콘솔 요약 + docs/analysis/yss/2026-07-07-supplement-plan.md

2. 리뷰
   - plan 파일 일별 내역 및 월별 합계 확인
   - 월별 40h 이상 여부 확인

3. 실행 (승인 후)
   node scripts/supplementYSS.js --execute

4. 검증
   node scripts/analyzeYSS.js
```

**중단 후 재실행:** 규칙 1 → 규칙 2 순서로 실행되며, 각 규칙의 idempotency로 부분 실행 후 재실행해도 안전하다.

## 8. 검증 기준

| # | 기준 | 기대값 |
|---|------|--------|
| 1 | YSS 마지막 입력일 | 2026-07-07 |
| 2 | 4~7월 평일 YSS 합계 | ≥ 8h (입력 있는 날) |
| 3 | JWC/WHJ Audit 있는 평일 | YSS에 동일 client/project/activity 존재 |
| 4 | 40h 미달 월 (`analyzeYSS.js`) | 0개월 (사후 검증, 생성 규칙 아님) |
| 5 | dry-run idempotency | dry-run 재실행 시 건수 불변 |
| 6 | execute idempotency | `--execute` 두 번째 실행 시 신규 0건 |

## 9. 에러 처리

| 상황 | 처리 |
|------|------|
| MongoDB 연결 실패 | `.env` MONGODB_URI 확인; DNS 이슈 시 `8.8.8.8` fallback 고려 |
| JWC/WHJ Audit 0h | 규칙 1 스킵, 규칙 2만 8h CKP |
| YSS 이미 8h 이상 | 규칙 2 스킵 |
| `--execute` 없음 | DB 미변경 (dry-run) |
| execute 중단 | 재실행 시 idempotency로 이어서 처리 |

## 10. 범위 밖

- CLI `--from`/`--to` 파라미터화
- 주 40h 별도 레코드 보충
- 공휴일 자동 제외
- 다른 직원(SJH, SMJ 등) 보완

## 11. 승인 이력

| 날짜 | 승인자 | 내용 |
|------|--------|------|
| 2026-07-07 | User | §2 목표·§3 결정 사항 승인 |
| 2026-07-07 | User | §5 구현·§7 실행·§8 검증 승인 |
| 2026-07-07 | Spec review | rev 2 — idempotency·dry-run·plan 파일 보강 |
