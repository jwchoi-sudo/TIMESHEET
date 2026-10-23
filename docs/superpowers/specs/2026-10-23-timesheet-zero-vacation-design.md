# 타임시트 0시간 숨김, Zero entry 모니터링, Vacation 미래 날짜

- **작성일:** 2026-10-23
- **상태:** Approved
- **관련 파일:** `middleware/validators/timesheetValidator.js`, `model/timesheet.js`, `services/timesheetPolicy.js`, `services/timesheetService.js`, `middleware/timesheetPolicy.js`, `routes/index.js`, `controllers/adminController.js`, `services/adminService.js`, `views/admin/monitoring.ejs`, `views/index.ejs`

## 1. 배경

수정 화면에서 시간을 0으로 저장하면 검증이 `Hours worked must be between 0.01 and 24`로 거절한다. 스키마도 0을 거부한다. 목록 조회는 이미 `hoursWorked !== 0`만 보여 준다. 엔트리를 지우는 흐름이 없으므로, 0으로 저장해 목록에서 숨기고 모니터링에서 따로 본다.

일반 업무 시간을 오늘 이후 날짜에 넣을 수 없게 한다. Vacation(`CKP` / `000` / `605`)만 미래 날짜를 허용한다. 이미 Vacation인 줄은 그 세 코드 밖으로 바꾸지 못한다.

## 2. 목표

- 수정에서 0시간을 저장하면 타임시트 테이블에서 빠지고, DB에는 남는다.
- 새 입력은 0.01 이상만 받는다.
- 선택한 주의 0시간 줄을 모니터링 주간 표 아래에 따로 보여 준다.
- 오늘 이후 날짜는 Vacation 코드일 때만 저장된다. 신규와 수정 모두 적용한다.

### 성공 기준

- 수정 `hoursWorked: 0`이 400 없이 저장되고, 목록 API/화면 결과에 없다.
- 신규 `hoursWorked: 0`은 400이고 메시지는 `Hours worked must be between 0.01 and 24`이다.
- 음수와 24 초과는 신규와 수정 모두 거부된다.
- 저장되는 고객/프로젝트/액티비티가 `CKP` / `000` / `605`가 아니면, America/Chicago 기준 오늘보다 늦은 날짜는 400이다. 메시지는 `Only vacation (CKP / 000 / 605) can be dated after today`이다.
- 기존 문서가 그 세 코드이면, 다른 코드로 바꾸는 수정은 400이다. 메시지는 `Vacation entries must stay CKP / 000 / 605`이다. 시간, 날짜, 메모, 직원은 바꿀 수 있다.
- 수정에서 시간이 0이면 미래 날짜 검사는 건너뛴다. Vacation 코드 잠금은 그대로다.
- `/admin/monitoring`의 이번 주·지난주와 같은 기간의 0시간 줄이 별도 표에 나온다. 열은 직원, 날짜, 고객, 프로젝트, 액티비티, 수정 시각이다.
- 주간 합계는 0시간 줄을 제외한다. 그 날의 다른 입력이 없으면 미입력(`-`)으로 남는다.
- 엑셀 전체 내보내기와 리마인더 합계 로직은 바꾸지 않는다.

## 3. 결정 사항

| 항목 | 결정 |
|------|------|
| 0시간의 의미 | 줄 삭제 없이 저장. 목록은 기존 `$ne: 0` 필터를 유지 |
| 0 허용 범위 | 수정만. 신규는 0.01–24 |
| 상한 | 24 |
| Vacation | `clientCode=CKP`, `projectCode=000`, `activityCode=605`. trim 후 완전 일치 |
| 오늘 | `America/Chicago`의 달력 날짜 (`YYYY-MM-DD`) |
| 엔트리 날짜 | Date는 UTC 달력 날짜 (`toISOString`의 앞 10자). 문자열은 앞 10자. 이 값이 Chicago 오늘보다 크면 미래 |
| 미래 + 0시간 | 수정에서 허용 (숨김). 신규 0시간은 시간 검증에서 이미 거부 |
| Vacation 잠금 | 저장된 줄이 Vacation이면 제출 코드도 Vacation이어야 함. 일반 줄을 Vacation으로 바꾸는 것은 허용 |
| 검사 순서 | 수정: 시간 검증 → 정책(기존 문서 로드) → changelog → 저장. 정책 실패 시 changelog를 쓰지 않음 |
| JSON 오류 | `{ ok: false, errors: [{ type, msg, path, location }] }` |
| HTML 오류 | flash `error` 후 `redirect('back')`. 기존 시간 검증과 같은 `req.accepts('json')` 분기 |
| 모니터링 | 주 선택과 같은 `weekStart`–`weekEnd`의 `hoursWorked === 0` |
| 내보내기·리마인더 | 변경 없음 |

## 4. 접근 방식

0시간을 그대로 저장한다. 목록이 이미 0을 빼고, 줄이 남아 모니터링할 수 있다.

1. `services/timesheetPolicy.js`가 Vacation 판별과 `assertTimesheetPolicy({ existing, data })`를 가진다. 실패 시 `AppError`(400)이며 `field`에 `timesheetDate` 또는 `clientCode`를 담는다.
2. `POST /`는 시간 0.01–24. `POST /edit/:id`는 시간 0–24. 스키마는 0 이상 24 이하만 검사하고, 0을 거부하던 커스텀 검사와 `console.log`는 제거한다.
3. 수정 라우트에서 changelog 앞에 정책 미들웨어를 둔다. 생성·수정의 서비스 메서드도 저장 전에 같은 함수를 호출한다.
4. `adminService.getZeroHourEntries(weekOffset)`가 해당 주 0시간 줄을 직원, 날짜 순으로 반환한다. 모니터링 화면이 주간 표 아래에 렌더한다.
5. 주간 합계 aggregate의 `$match`에 `hoursWorked: { $ne: 0 }`를 넣는다.
6. 신규 화면 시간 input의 `min`은 `0.01`. 수정 화면은 `0`.

## 5. 에러

| 상황 | path | msg |
|------|------|-----|
| 신규 0, 음수, 0.01 미만, 24 초과 | `hoursWorked` | `Hours worked must be between 0.01 and 24` |
| 수정 음수 또는 24 초과 | `hoursWorked` | `Hours worked must be between 0 and 24` |
| 미래 날짜 + Vacation 아님 + 시간 > 0 | `timesheetDate` | `Only vacation (CKP / 000 / 605) can be dated after today` |
| 저장된 Vacation의 코드 변경 | `clientCode` | `Vacation entries must stay CKP / 000 / 605` |

## 6. 테스트

- 정책: 미래 일반 거부, 미래 Vacation 허용, 오늘·과거 일반 허용, Vacation 코드 변경 거부, 일반→Vacation 허용, 수정 0시간은 미래여도 허용, 그 0시간에서도 코드 변경은 거부.
- 검증: 신규 0 거부, 수정 0 허용, 양쪽 음수·24 초과 거부.
- 서비스: 생성·수정이 정책을 호출한 뒤에 저장한다. 목록 조회는 계속 0을 제외한다.
- 모니터링: 선택한 주의 0시간만 반환한다. 주간 합계 쿼리는 0시간을 제외한다.
- 화면: 모니터링 템플릿에 Zero entries 표가 있다. 신규 시간 input `min`은 `0.01`이다.
