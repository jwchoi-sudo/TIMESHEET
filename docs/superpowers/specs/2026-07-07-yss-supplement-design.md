# YSS 타임시트 보완 설계 (2026-04-11 ~ 2026-07-07)

- **작성일:** 2026-07-07
- **상태:** Approved
- **관련 스크립트:** `scripts/supplementYSS.js`, `scripts/analyzeYSS.js`
- **관련 문서:** `docs/ANALYSIS_AND_YSS.md`

## 1. 배경

YSS(006)는 JWC(002)와 WHJ(005)의 감사 업무를 **Supervise**하는 역할을 수행한다. Supervise 시간은 JWC/WHJ Audit과 동일한 Client·Project·Activity(`010`)로 기록한다.

2026-04-10 이후 YSS 타임시트 입력이 중단되어 2026-04-11 ~ 2026-07-07 구간에 공백이 발생했다. JWC/WHJ는 동일 기간 Audit 입력이 존재하므로, 기존 보완 규칙을 확장하여 YSS 공백을 채운다.

### 현황 (2026-07-07 기준)

| 직원 | 마지막 입력 | 공백 기간 입력 |
|------|------------|---------------|
| YSS (006) | 2026-04-10 | 0건 |
| JWC (002) | 2026-06-04 | 351h (Audit ~195.5h) |
| WHJ (005) | 2026-06-14 | 376h (Audit ~243.75h) |

## 2. 목표

2026-04-11 ~ 2026-07-07 구간의 YSS 타임시트를 다음 규칙으로 보완한다.

1. JWC/WHJ 일별 Audit 중 큰 값을 YSS로 복사 (Supervise, Activity `010` 유지)
2. 평일 8시간 미달분을 CKP|000|600(Administration)으로 보충

## 3. 결정 사항

| 항목 | 결정 |
|------|------|
| Supervise 코딩 | JWC/WHJ Audit과 동일 (Client·Project·Activity `010`) |
| 보완 기간 | 2026-04-11 ~ 2026-07-07 |
| 8h 보충 | 평일 미달분 → CKP\|000\|600 |
| 구현 방식 | 기존 `supplementYSS.js`의 `SPECIAL_PERIODS` 확장 (접근 A) |

## 4. 보완 규칙

### 4.1 Audit 정의

다음 중 하나를 만족하면 Audit으로 간주한다.

- `projectCode` ∈ `100`, `101`, `104`
- `activityCode` = `010`

### 4.2 규칙 1: JWC/WHJ Audit 복사

**대상:** `SPECIAL_PERIODS` 내 모든 날짜 (신규 구간 포함)

**로직:**

1. 해당 날짜 JWC Audit 합계, WHJ Audit 합계를 각각 계산
2. 두 합계 중 큰 값을 선택
3. 큰 쪽의 대표 레코드(첫 번째)에서 `clientCode`, `projectCode`, `activityCode`를 가져옴
4. `employeeCode`만 `006`으로 바꿔 YSS 레코드 생성, `hoursWorked` = max(JWC, WHJ)

**Idempotency (신규):**

- 해당 날짜에 YSS 레코드가 1건이라도 있으면 규칙 1 스킵

### 4.3 규칙 2: 8h 보충 (CKP|000|600)

**대상:** `SPECIAL_PERIODS` 내 평일(월~금)

**로직:**

1. 해당 날짜 YSS 기존 입력 합계 계산 (규칙 1 반영 후 또는 기존 DB 기준)
2. `shortfall = max(0, 8 - totalEntered)`
3. `shortfall > 0`이면 CKP|000|600 레코드 1건 추가

**참고:** JWC/WHJ Audit이 없는 평일은 규칙 1이 스킵되고, 규칙 2만으로 8h CKP가 입력된다 (7월 5평일 해당).

### 4.4 규칙 4 (그 외 기간)

이번 보완 범위(4/11~7/7)는 `SPECIAL_PERIODS`에 포함되므로 규칙 4 대상이 아니다.

### 4.5 주말·공휴일

주말(토·일)은 규칙 2 대상에서 제외한다. 공휴일 자동 제외는 이번 범위에 포함하지 않는다.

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
- dry-run 결과 → `docs/analysis/yss/2026-07-07-supplement-plan.md` (실행 시 생성)

## 6. 예상 규모 (dry-run 시뮬레이션)

| 항목 | 값 |
|------|-----|
| 대상 평일 | 62일 |
| 규칙 1 (Audit 복사) | ~36건 / ~212.5h |
| 규칙 2 (CKP 보충) | ~52건 / ~284.5h |
| **합계** | **~88건 / ~497h** |

### 월별 예상

| 월 | 평일 | 예상 합계 | Audit 복사 | CKP 보충 |
|----|------|----------|-----------|---------|
| 2026-04 | 14 | 112h | 67.5h | 44.5h |
| 2026-05 | 21 | 168h | 93h | 75h |
| 2026-06 | 22 | 177h | 52h | 125h |
| 2026-07 | 5 | 40h | 0h | 40h |

## 7. 실행 절차

```
1. dry-run
   node scripts/supplementYSS.js

2. 리뷰
   - 콘솔 요약 및 supplement-plan.md 확인
   - 월별 40h 이상 여부 확인

3. 실행 (승인 후)
   node scripts/supplementYSS.js --execute

4. 검증
   node scripts/analyzeYSS.js
```

## 8. 검증 기준

| # | 기준 | 기대값 |
|---|------|--------|
| 1 | YSS 마지막 입력일 | 2026-07-07 |
| 2 | 4~7월 평일 YSS 합계 | ≥ 8h (입력 있는 날) |
| 3 | JWC/WHJ Audit 있는 평일 | YSS에 동일 client/project/010 존재 |
| 4 | 40h 미달 월 | 0개월 |
| 5 | Idempotency | dry-run 재실행 시 건수 불변 |

## 9. 에러 처리

| 상황 | 처리 |
|------|------|
| MongoDB 연결 실패 | `.env` MONGODB_URI 확인; DNS 이슈 시 `8.8.8.8` fallback 고려 |
| JWC/WHJ Audit 0h | 규칙 1 스킵, 규칙 2만 8h CKP |
| YSS 이미 8h 이상 | 규칙 2 스킵 |
| `--execute` 없음 | DB 미변경 (dry-run) |

## 10. 범위 밖

- CLI `--from`/`--to` 파라미터화
- 주 40h 별도 레코드 보충
- 공휴일 자동 제외
- 다른 직원(SJH, SMJ 등) 보완

## 11. 승인 이력

| 날짜 | 승인자 | 내용 |
|------|--------|------|
| 2026-07-07 | User | 섹션 1 (목표·범위) 승인 |
| 2026-07-07 | User | 섹션 2 (구현·실행·검증) 승인 |
