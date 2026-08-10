# Mail Register 현황 요약 설계

- **작성일:** 2026-07-07
- **상태:** Implemented
- **관련 링크:** [Mail Register (Google Sheet)](https://docs.google.com/spreadsheets/d/1mo4IBoUP5Yrs3s3r8d1sn_TYkwjistyrBaLl8fx90x4/edit?usp=sharing)
- **관련 파일 (예정):** `services/mailRegisterService.js`, `views/mail-register.ejs`, `views/partials/navbar.ejs`

## 1. 배경

Mail Register는 메일 수·발신 대장으로, 현재 Timesheet 앱 네비게이션 바에서 **외부 Google Sheets 링크**로만 제공된다. 직원은 시트를 직접 열어야 미처리 건을 확인할 수 있어, 관리 차원에서 한눈에 보는 요약이 없다.

### 시트 구조 (gid=0)

상단에 안내 행이 있고, 데이터 헤더는 `#` 컬럼이 있는 행에서 시작한다.

| 컬럼 | 용도 |
|------|------|
| `#` | 일련번호 (`25-I-001` 형식) |
| `수발신` | 수신 / 발신 |
| `Date` | 수·발신 날짜 |
| `수신자/발신자` | 담당자 이니셜 (CYK, SMJ, SDP 등) |
| `클라이언트` | 클라이언트명 |
| `안내` | 클라이언트 안내 날짜 |
| `진행상황` | `완료` / `진행중` / `-` / (빈칸) |
| `내용` | 메일 내용 요약 |

### 현황 (2026-07-07 기준, 489건)

| 진행상황 | 건수 |
|----------|------|
| 완료 | 432 |
| 진행중 | 2 |
| `-` | 11 |
| (빈칸) | 44 |
| **미완료 합계** | **57** |

미완료 담당자별: CYK 36, SHP 11, SMJ 5, EWK 3, SDP 2

## 2. 목표

Google Sheets Mail Register의 **미완료 건 현황**을 Timesheet 앱 안에서 요약하여, 전 직원이 로그인 후 바로 확인할 수 있게 한다.

### 성공 기준

- 네비 `Mail Register` 옆에 미완료 건수 배지 표시
- `/mail-register` 요약 페이지에서 담당자별·목록별 상세 확인
- 페이지 로드 시 Google Sheets에서 실시간 조회
- 기존 Google Sheet 직접 링크 접근 유지

## 3. 결정 사항

| 항목 | 결정 |
|------|------|
| 미완료 정의 | `진행상황` ≠ `완료` (`진행중`, `-`, 빈칸 포함) |
| 대상 사용자 | 로그인한 전 직원 (`isAuthenticated`) |
| 표시 방식 | 네비 배지 + 앱 내 요약 페이지 (D) |
| 데이터 갱신 | 페이지 요청 시 실시간 fetch (캐시 없음) |
| 연동 방식 | 공개 CSV Export + 서버 파싱 (접근 1) |
| 담당자 매핑 | 시트 `수신자/발신자` = `employeeCode` (3자 이니셜) |

## 4. 접근 방식 비교

### 접근 1: 공개 CSV Export + 서버 파싱 (채택)

- URL: `https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid={GID}`
- 장점: API 키 불필요, 빠른 구현, 현재 공개 설정과 일치
- 단점: 시트 비공개 전환 시 중단, 상단 안내 행 파싱 필요

### 접근 2: Google Sheets API (서비스 계정)

- 장점: 비공개 시트 지원, 안정적 컬럼 접근
- 단점: GCP 설정·유지보수 부담

### 접근 3: Google Apps Script Web App

- 장점: 집계 로직을 시트 측에 위임 가능
- 단점: 스크립트 별도 배포·관리

**채택:** 접근 1. 시트가 "링크가 있는 모든 사용자 → 뷰어"로 설정되어 있으며, 데이터 규모(~500건)와 요구사항에 적합하다. 비공개 전환 시 접근 2로 마이그레이션 가능.

## 5. 아키텍처

```
[Google Sheet (공개 CSV)]
        ↓ HTTP GET (페이지 요청 시)
[mailRegisterService.js]  ← CSV 파싱 + 미완료 집계
        ↓
[mailRegisterController]  → GET /mail-register (요약 페이지)
[mailRegisterLocals.js]   → res.locals.mailPendingCount (navbar)
        ↓
[navbar.ejs]              → "Mail Register (57)" 배지
[views/mail-register.ejs] → 담당자별·목록 상세
```

### 환경 변수

| 변수 | 설명 | 기본값 |
|------|------|--------|
| `MAIL_REGISTER_SHEET_ID` | Google Sheets ID | `1mo4IBoUP5Yrs3s3r8d1sn_TYkwjistyrBaLl8fx90x4` |
| `MAIL_REGISTER_GID` | 시트 탭 gid | `0` |

`.env.example`에 문서화. 필수 env 검증(`validateEnv`)에는 포함하지 않음 — 미설정 시 기본값 사용.

## 6. UI 설계

### 6.1 네비게이션 바

- `Mail Register` 링크 대상: `/mail-register` (앱 내 요약 페이지)
- 미완료 > 0일 때 Bulma `tag is-warning is-light` 배지로 건수 표시
- 미완료 0건: 배지 숨김
- fetch 실패: 배지 숨김 (앱 정상 동작 유지)

### 6.2 요약 페이지 (`/mail-register`)

Monitoring 페이지와 동일한 `container is-fluid` + Bulma 스타일.

**상단:** 제목 + `Open Google Sheet ↗` 버튼 (기존 시트 URL, `target="_blank"`)

**요약 카드 (3칸):** 전체 미완료 / 수신 미완료 / 발신 미완료

**담당자별 테이블:**

| 담당자 | 미완료 | 진행중 | 미입력(-/빈칸) |
|--------|--------|--------|----------------|

- 로그인 사용자 `employeeCode`와 일치하는 행: `has-background-info-light` 강조

**미완료 목록 테이블:**

| # | 수발신 | Date | 담당자 | 클라이언트 | 진행상황 | 내용 |
|---|--------|------|--------|-----------|----------|------|

- 정렬: Date 내림차순
- `진행상황` 태그: `진행중` → warning, `-`/빈칸 → light
- `내용`: 50자 truncate, hover title

**하단:** `Last updated: {fetchedAt}` (America/Chicago)

## 7. 데이터 흐름

### 7.1 `mailRegisterService.fetchAndSummarize()`

1. CSV URL 조합 후 `fetch()` (timeout 10초)
2. CSV 텍스트 파싱 (UTF-8)
3. `#` 컬럼이 있는 행을 헤더로 탐색
4. 데이터 행 필터: `#` 값이 `^\d{2}-[IO]-\d{3}$` 패턴
5. 미완료: `진행상황.trim() !== '완료'`
6. 집계 반환

### 7.2 서비스 반환 구조

```javascript
{
  fetchedAt: Date,
  totalPending: number,
  incomingPending: number,
  outgoingPending: number,
  byHandler: [
    { handler: string, total: number, inProgress: number, unset: number }
  ],
  items: [
    { id, type, date, handler, client, status, summary }
  ],
  error: string | null
}
```

### 7.3 네비 미들웨어

- 인증된 라우트에서 `fetchAndSummarize()` 호출
- `res.locals.mailPendingCount = summary.totalPending` (실패 시 `null`)
- `res.locals.mailSummaryError` (실패 시 메시지, 선택)

## 8. 에러 처리

| 상황 | 동작 |
|------|------|
| Google 응답 실패 / timeout | 요약 페이지: `notification is-warning` + 시트 직접 링크 |
| 헤더 `#` 미발견 | 로그 + "시트 형식이 변경되었습니다" |
| 미완료 0건 | "모든 메일이 완료되었습니다" |
| 데이터 없음 | "등록된 메일이 없습니다" |
| 네비 fetch 실패 | 배지 숨김, 앱 정상 동작 |

에러는 `winston` logger에 기록.

## 9. 파일 구성

| 파일 | 역할 |
|------|------|
| `services/mailRegisterService.js` | CSV fetch, 파싱, 집계 |
| `controllers/mailRegisterController.js` | 요약 페이지 렌더 |
| `routes/mailRegister.js` | `GET /mail-register` |
| `views/mail-register.ejs` | 요약 UI |
| `middleware/mailRegisterLocals.js` | navbar용 `res.locals` |
| `views/partials/navbar.ejs` | 배지 + 링크 변경 |
| `app.js` | 라우트·미들웨어 등록 |
| `.env.example` | env 변수 문서화 |
| `tests/services/mailRegisterService.test.js` | 단위 테스트 |

## 10. 테스트

### 단위 테스트 (fixture CSV)

- 정상 파싱 및 미완료 집계 (`완료` 제외)
- 상단 안내 행 스킵 (헤더 `#` 행 탐색)
- 담당자별 집계
- 잘못된 CSV / 헤더 없음 → `error` 반환

### 수동 확인

- [ ] `/mail-register` 수치가 시트와 일치
- [ ] 네비 배지 = 전체 미완료 건수
- [ ] 시트에서 1건 `완료` 처리 후 새로고침 → 카운트 감소
- [ ] 본인 `employeeCode` 행 강조 표시
- [ ] `Open Google Sheet` 버튼으로 원본 시트 접근

## 11. 리스크 및 완화

| 리스크 | 완화 |
|--------|------|
| 시트 비공개 전환 | env로 Sheet ID 관리; 필요 시 Sheets API로 마이그레이션 |
| 시트 상단 구조 변경 | `#` 헤더 탐색 + 파싱 실패 시 명확한 에러 메시지 |
| 매 페이지 Google fetch 지연 | timeout 10s; 실패 시 네비 배지만 숨김 |
| 담당자 이니셜 ≠ employeeCode | 현재 동일 체계 가정; 불일치 시에도 집계는 동작 |

## 12. 범위 외 (Out of Scope)

- Google Sheets 쓰기 (상태 변경은 시트에서 직접)
- 이메일 알림 / Slack 연동
- 담당자별 필터 "본인 건만" 보기 (전체 공개; 본인 행만 강조)
- 서버 캐시 / 정기 동기화
