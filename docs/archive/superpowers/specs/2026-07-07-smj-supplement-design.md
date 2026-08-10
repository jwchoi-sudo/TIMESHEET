# SMJ 타임시트 보완 설계 (2026-06-08 ~ 2026-06-30)

- **작성일:** 2026-07-07
- **상태:** Approved (rev 2)
- **관련 스크립트:** `scripts/supplementSMJ.js` (신규)
- **참고:** `scripts/supplementYSS.js` (패턴), `docs/superpowers/specs/2026-07-07-yss-supplement-design.md`

## 1. 배경

SMJ(010)는 2026-06-30까지 근무 후 퇴사했다. 마지막 타임시트 입력은 2026-06-07(일요일, 4h)이며, 2026-06-08 ~ 2026-06-30 평일 17일이 전부 누락되어 6월 합계가 36h에 그쳤다.

4~5월(직전 2개월) SMJ는 평일 기준 안정적으로 입력되어 있으며(입력일 32일, 일평균 ~8h), 해당 패턴을 순환 복제하여 퇴사 전 누락분을 보완한다.

### 현황 (2026-07-07 기준)

| 항목 | 값 |
|------|-----|
| 마지막 입력 | 2026-06-07 |
| 6월 합계 | 36h (5일) |
| 누락 평일 (6/8~6/30) | 17일 |
| 참조 기간 (4~5월) 평일 템플릿 | 32일 |
| DB Employee 상태 | `active` (비활성화는 별도) |

## 2. 목표

2026-06-08 ~ 2026-06-30 구간의 SMJ 누락 평일을 2026-04-01 ~ 2026-05-31 실제 입력 패턴 순환 복제로 보완한다.

## 3. 결정 사항

| 항목 | 결정 |
|------|------|
| 대상 직원 | SMJ (010) |
| 보완 기간 | 2026-06-08 ~ 2026-06-30 |
| 참조 기간 | 2026-04-01 ~ 2026-05-31 |
| 방식 | 참조 평일 템플릿 **순환 로테이션** |
| 8h 보충 | 미달 시 CKP\|000\|600 |
| 주말 | 제외 (평일만) |
| 8h 초과 템플릿 | 그대로 복사 (축소 안 함) |
| 구현 | `scripts/supplementSMJ.js` 신규 (접근 A) |
| Timezone | `America/Chicago` (YSS와 동일) |

## 4. 보완 규칙

### 4.1 참조 템플릿 수집

1. 기간: 2026-04-01 ~ 2026-05-31
2. 조건: SMJ(010) 레코드가 1건 이상 있는 **평일**(월~금)
3. 정렬: `timesheetDate` 오름차순
4. 각 템플릿 = 해당 날짜의 **전체 SMJ 레코드** (client/project/activity/hoursWorked 유지)

예상 템플릿 수: **32일**

### 4.2 대상일 식별

1. 기간: 2026-06-08 ~ 2026-06-30
2. 조건: 평일(월~금) **AND** 해당 날 SMJ 레코드 **0건**
3. 정렬: 날짜 오름차순

예상 대상일: **17일**

**Idempotency:** 해당 날짜에 SMJ 레코드가 1건이라도 있으면 대상에서 제외 (6/7 일요일 4h 입력은 유지).

**수용 동작:** 대상일에 SMJ 레코드가 1건이라도 있으면 해당일 **전체 스킵** (부분 보충 없음). 이번 공백 구간(6/8~6/30)에는 기존 입력이 없으므로 실질적 영향 없음.

### 4.3 순환 복제

대상일 `targets[i]`에 대해 참조 템플릿 `templates[i % templates.length]`의 모든 레코드를 복사한다.

| 필드 | 처리 |
|------|------|
| `employeeCode` | `010` |
| `timesheetDate` | 대상일 (`moment.tz(targetDate, 'America/Chicago').startOf('day')`) |
| `clientCode`, `projectCode`, `activityCode`, `hoursWorked` | 템플릿 그대로 |
| `_id`, `entryDate`, `editDate`, `notes`, timestamps | **복사 안 함** (신규 insert) |

동일 날짜 내 레코드는 `clientCode`, `projectCode`, `activityCode` 오름차순으로 안정 정렬.

### 4.4 8h 보충 (CKP|000|600)

복제 후 해당 날 합계가 8h 미만이면:

```
shortfall = max(0, 8 - totalCopied)
```

`shortfall > 0` → CKP|000|600 레코드 1건 추가.

**참고:** 4~5월 참조 평일은 전부 ≥8h이므로 보충 0건 예상. 규칙은 방어적으로 유지.

### 4.5 8h 초과

참조 템플릿 합계가 8h를 초과(예: 8.5h)하면 **그대로 복사**. 축소하지 않는다.

## 5. 구현 변경

### 5.1 신규 `scripts/supplementSMJ.js`

| 함수 | 역할 |
|------|------|
| `collectReferenceTemplates()` | 4~5월 평일 템플릿 수집 |
| `findTargetDates()` | 6/8~6/30 누락 평일 |
| `buildRecordsForDate(targetDate, template)` | 복제 + 8h 보충 (pure) |
| `writeSupplementPlan(records)` | dry-run markdown |
| `main()` | dry-run / `--execute` |

**인프라:**
- `dns.setServers(['8.8.8.8', '1.1.1.1'])` — Atlas SRV fallback
- `process.env.MONGODB_URI || process.env.MONGO_URI`
- `module.exports` — pure 함수 export
- **날짜별 `insertMany`** — 해당일 레코드 전부 한 번에 insert (부분일 방지)

### 5.4 dry-run plan 파일

경로: `docs/analysis/smj/2026-07-07-supplement-plan.md`

| Date | TemplateDate | Client | Project | Activity | Hours | Source |
|------|--------------|--------|---------|----------|-------|--------|
| 2026-06-08 | 2026-04-01 | ... | ... | ... | ... | template / CKP filler |

- `TemplateDate`: 순환에 사용된 참조일 (감사 추적)
- dry-run 시 in-memory로 전체 레코드 생성 후 plan 작성 (DB 미변경)
- `fs.mkdirSync(..., { recursive: true })` before write

### 5.2 테스트 `tests/scripts/supplementSMJ.test.js`

- `buildRecordsForDate` 복제 건수·합계
- CKP 보충 (`<8h` 템플릿)
- `>8h` 템플릿 → 축소 없음
- 복제 합계 ≥8h → CKP 없음
- 순환 인덱스 `targets[16]` → `templates[16 % 32]`
- `findTargetDates`: 기존 레코드 있으면 제외
- `collectReferenceTemplates`: 0 templates → 에러
- `findTargetDates`: 0 targets → 빈 plan, 정상 종료
- 주말 제외 (대상·참조 모두)

### 5.3 문서

- `docs/analysis/smj/2026-07-07-supplement-plan.md` — dry-run 출력
- `docs/ANALYSIS_AND_YSS.md` §4 또는 별도 SMJ 섹션 — 규칙 요약

## 6. 예상 규모 (시뮬레이션)

| 항목 | 값 |
|------|-----|
| 참조 템플릿 | 32일 |
| 대상 평일 | 17일 |
| 예상 레코드 | ~60건 |
| 예상 시간 | ~136.5h |
| CKP 보충 | 0건 |
| 6월 보완 후 합계 | ~172.5h (36h + 136.5h) |

### 대상일 목록

2026-06-08, 06-09, 06-10, 06-11, 06-12, 06-15, 06-16, 06-17, 06-18, 06-19, 06-22, 06-23, 06-24, 06-25, 06-26, 06-29, 06-30

## 7. 실행 절차

```
1. npm test -- tests/scripts/supplementSMJ.test.js
2. node scripts/supplementSMJ.js
3. docs/analysis/smj/2026-07-07-supplement-plan.md 리뷰
4. node scripts/supplementSMJ.js --execute   # 승인 후
5. node scripts/supplementSMJ.js --execute   # idempotency (0건)
6. 6월 합계·마지막 입력일 확인

**중단 후 재실행:** 날짜별 insert 완료된 날은 idempotency로 스킵, 미완료 날만 처리.
```

## 8. 검증 기준

| # | 기준 | 기대값 |
|---|------|--------|
| 1 | 마지막 입력일 | 2026-06-30 |
| 2 | 6/8~6/30 평일 | 전일 입력 있음 |
| 3 | 6월 합계 | ~172.5h |
| 4 | execute 재실행 | 0건 추가 |
| 5 | dry-run 재실행 | 건수·합계 불변 |
| 6 | TemplateDate 매핑 | plan의 순환 인덱스와 일치 |
| 7 | 6월 SMJ 합계 | ~172.5h |

## 9. 에러 처리

| 상황 | 처리 |
|------|------|
| 참조 템플릿 0건 | 에러 종료 |
| 대상일 0건 | 정상 종료 (이미 보완됨) |
| MongoDB 연결 실패 | DNS fallback + `.env` 확인 |
| `--execute` 없음 | DB 미변경 |
| execute 중단 | 재실행 시 완료된 날 스킵, 미완료 날만 insert |

## 10. 범위 밖

- 4~5월 누락 평일 보완
- SMJ Employee `inactive` 처리 (Admin 별도)
- 8h 초과 템플릿 축소
- 범용 `--employee` CLI

## 11. 승인 이력

| 날짜 | 승인자 | 내용 |
|------|--------|------|
| 2026-07-07 | User | §2 목표·§3 결정 (기간 A, 순환 C, 8h보충 A) |
| 2026-07-07 | User | §5 구현·§7 실행·§8 검증 승인 |
| 2026-07-07 | Spec review | rev 2 — timezone, plan schema, per-date insert |
