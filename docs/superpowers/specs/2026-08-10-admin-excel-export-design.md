# Admin 전체 기간 Excel 데이터 추출 설계

- **작성일:** 2026-08-10
- **상태:** Approved (pending implementation)
- **참고 형식:** `data/all-data-export_2026-08-04_162336.xlsx`
- **참고 스크립트:** `scripts/exportAllToExcel.js`
- **관련 파일 (예정):** `services/exportService.js` (또는 `adminService` 내 공유 로직), `controllers/adminController.js`, `routes/admin.js`, `views/partials/navbar.ejs`, `views/admin/monitoring.ejs`, `package.json`

## 1. 배경

전체 DB 데이터를 Excel로 뽑는 CLI(`scripts/exportAllToExcel.js`)는 이미 있다. Admin UI에는 Monitoring의 **Export to CSV**(타임시트만)만 있어, 관리자가 앱에서 전체 기간·전체 컬렉션을 동일 형식으로 받기 어렵다.

## 2. 목표

Admin 메뉴에서 **전체 기간** 데이터를 참고 xlsx와 **동일한 멀티시트 형식**으로 즉시 다운로드할 수 있게 한다. 기존 CSV export는 제거한다.

### 성공 기준

- Admin 드롭다운에 `Export All Data` 항목이 있고, 클릭 시 `.xlsx`가 다운로드된다
- 시트/컬럼/날짜 포맷이 `scripts/exportAllToExcel.js` 출력과 일치한다
- Monitoring의 `Export to CSV` 버튼 및 CSV export 라우트·서비스가 제거된다
- CLI 스크립트는 공유 로직을 사용해 동일 형식을 유지한다

## 3. 결정 사항

| 항목 | 결정 |
|------|------|
| UI 위치 | Admin 드롭다운 → `Export All Data` (옵션 B) |
| 다운로드 | 클릭 즉시 `GET /admin/export/all` 응답으로 파일 전송 |
| 기간 | 전체 기간 (날짜 필터 없음) |
| 형식 | ExcelJS `.xlsx`, 참고 파일·스크립트와 동일 |
| CSV export | 완전 삭제 (UI, route, controller, service) |
| 인증 | 기존 Admin과 동일 (`isAuthenticated` + `apiLimiter`) |
| CLI | `scripts/exportAllToExcel.js` 유지, 공유 서비스 호출 |

## 4. 접근 방식

**채택: 공유 서비스 + Admin 다운로드**

1. Excel 생성 로직을 서비스로 추출 (권장: `services/exportService.js`)
2. Admin 컨트롤러가 버퍼를 받아 `Content-Disposition: attachment`로 응답
3. CLI는 동일 서비스로 workbook을 만든 뒤 `data/all-data-export_*.xlsx`에 저장
4. `exceljs`를 `package.json` 의존성에 추가

대안(컨트롤러 복제, CLI spawn)은 중복·복잡도 때문에 채택하지 않음.

## 5. Excel 형식 (참고 파일과 동일)

타임존: `America/Chicago`  
날짜: `YYYY-MM-DD` / 일시: `YYYY-MM-DD HH:mm:ss`  
다운로드 파일명: `all-data-export_YYYY-MM-DD_HHmmss.xlsx`

| 시트 | 주요 컬럼 |
|------|-----------|
| Timesheets | Employee/Client/Project/Activity Code·Name, Timesheet Date, Hours Worked, Notes, Entry/Edit/Created/Updated |
| Employees | Employee Code/Name, Status, Deactivated At, Created/Updated |
| Clients | Client Alias/Name, Status, Created/Updated |
| ArchiveRecords | Eng/Client/Project Code, Settlement/Report Date, Compliance, Hash, File Path, Server Timestamp, Created |
| ClientNotes | Client Alias, Note, Last Edited By, Created/Updated |
| ChangeLogs | Document ID, Changes (JSON), Timestamp |

이름 매핑: Employee/Client는 DB( inactive 포함), Project/Activity는 `data/project.js`.

## 6. 변경 범위

### 추가/수정

- `package.json` — `exceljs` dependency
- `services/exportService.js` — workbook 생성 (`buildAllDataWorkbook` → Buffer 또는 Workbook)
- `controllers/adminController.js` — `exportAllData` 추가, CSV 메서드 삭제
- `services/adminService.js` — `exportTimesheetsToCSV` 삭제
- `routes/admin.js` — `GET /export/all` 추가, `/export/timesheets` 삭제
- `views/partials/navbar.ejs` — Admin 드롭다운에 `Export All Data` 링크
- `views/admin/monitoring.ejs` — CSV 버튼 제거
- `scripts/exportAllToExcel.js` — 공유 서비스 사용으로 리팩터

### 삭제

- CSV export UI·API·서비스 로직 전부

## 7. 데이터 흐름

```
Admin navbar "Export All Data"
  → GET /admin/export/all (auth)
  → adminController.exportAllData
  → exportService.buildAllDataWorkbook()
  → res attachment (xlsx buffer)
```

## 8. 에러 처리

- 생성 실패 시 로그 + flash error 후 `/admin/monitoring`으로 리다이렉트 (기존 CSV export와 동일 패턴)
- 대용량 시 동기 생성으로 충분; 별도 큐/스트리밍은 범위 밖

## 9. 테스트 / 검증

- 로그인 후 Admin → Export All Data → 파일 다운로드 확인
- 시트 6개·헤더·샘플 행이 참고 xlsx와 대응하는지 확인
- Monitoring에 CSV 버튼이 없고 `/admin/export/timesheets`가 404인지 확인
- (선택) CLI `node scripts/exportAllToExcel.js`가 동일 구조로 파일을 쓰는지 확인

## 10. 범위 밖

- 기간/필터 UI
- 권한 세분화 (admin-only role)
- 비동기 job / 이메일 전송
- README 대규모 개편 (라우트 한 줄 정도만 필요 시 최소 반영)
