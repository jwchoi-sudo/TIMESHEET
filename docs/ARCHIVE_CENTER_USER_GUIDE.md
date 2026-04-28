# Archive Center 사용자 가이드 (Staff)

이 문서는 `Archive Center`를 통해 조서 입고 기록을 저장하고, 사후 무결성 검증 및 수동 보고 메일 발송을 수행하는 절차를 안내합니다.

---

## 1) 목적

- 파일 업로드 없이 입고 증적(해시/경로/시각) 기록
- SHA-256 비교로 진본성(Authenticity) 검증
- `Archived At - Audit Report Date` 기준 60일 준수 판정

핵심 원칙:

- 경로(Path)는 참조 정보
- 진본성의 절대 기준은 해시값

---

## 2) 사전 준비

1. 최종 `.zip` 조서 파일
2. `Client`, `Project`, `Yearend`, `Audit Report Date`
3. 실제 보관 경로 (수동 입력)
   - 예: `D:/Audit/2025/ClientA/final_workpaper.zip`

주의:

- Archive Center는 파일을 서버로 업로드하지 않음
- 해시는 브라우저에서 로컬 계산

---

## 3) 화면 구성

- **왼쪽: Archive Ledger**
  - 기존 입고 기록 목록
  - Engagement Code, Compliance, Archived At 확인
- **오른쪽: Action Panel**
  - Step 1: 해시 계산
  - Step 2: 입고 저장
  - Step 3: 무결성 검증

---

## 4) 절차 A: Save Archive Evidence

### A-1. 해시 계산

1. `.zip` 파일 선택
2. `Calculate Hash` 클릭
3. 진행률 100% 확인
4. SHA-256 값 생성 확인

### A-2. 메타데이터 입력

아래 필수값 입력:

- Client Code
- Project Code
- Yearend
- Audit Report Date
- Archive Storage Path (Manual)

### A-3. 저장

1. `Save Record` 클릭
2. 성공 메시지 확인
3. Archive Ledger에 반영 확인

시스템 동작:

- Engagement Code 자동 생성: `ClientCode-ProjectCode-YYYYMMDD`
- Compliance 자동 계산: `Within 60 days` / `Overdue`
- Archived At 서버 시각 기록

저장 차단 조건:

- 동일 `Client + Project + Yearend` 중복
- 경로 미입력/유효하지 않은 입력

---

## 5) 절차 B: Verify Integrity

### B-1. 검증 준비

1. Ledger 대상 행에서 `Use` 클릭
2. Engagement Code 자동 입력 확인
3. 현재 `.zip` 다시 선택 후 `Calculate Hash`

### B-2. 검증 실행

1. Engagement Code/해시 확인
2. `Verify Against Latest Record` 클릭

### B-3. 결과 확인

- **Authentic**: 현재 해시 == 저장 해시
- **Compromised**: 현재 해시 != 저장 해시

검증 후:

1. Verification Report 모달 확인
2. `Print / Export PDF`로 보고서 저장

---

## 6) 결과 해석

### Authentic

- 입고 기준 파일 내용과 현재 파일 내용이 일치
- 기술적으로 진본성 확인

### Compromised

- 입고 기준과 현재 파일 내용이 다름
- 가능 원인: 파일 오선택, 사후 수정, 파일 교체

### Path Independence

- 파일 경로가 바뀌어도 파일 바이트가 동일하면 해시는 동일

---

## 7) 60일 준수 해석

계산 기준:

- `Archived At (서버 시각) - Audit Report Date`

상태:

- `Within 60 days`: 정책 기준 내
- `Overdue`: 정책 기준 초과

---

## 8) 수동 메일 발송 절차 (Manual)

현재 시스템은 이메일 자동 발송을 수행하지 않습니다.  
검증 후 아래 절차로 수동 발송합니다.

1. 보고서 모달에서 `Print / Export PDF` 클릭
2. PDF 저장
3. 메일 클라이언트에서 신규 메일 작성
4. 제목/본문 작성 후 PDF 첨부 발송

권장 메일 템플릿:

- 제목:
  - `[Archive Verification] {EngagementCode} - {Authentic|Compromised}`
- 본문:
  - Engagement Code: `{...}`
  - Verification Result: `{...}`
  - Yearend: `{YYYY-MM-DD}`
  - Audit Report Date: `{YYYY-MM-DD}`
  - Archived At: `{YYYY-MM-DD}`
  - Hash (Current): `{SHA-256}`
  - Hash (Archived): `{SHA-256}`
  - 첨부: Verification Report PDF

---

## 9) 체크리스트

저장 전:

- [ ] 올바른 `.zip` 선택
- [ ] SHA-256 생성 완료
- [ ] Client/Project/Yearend/Audit Report Date 입력 완료
- [ ] 실제 보관 경로 입력 완료

검증 전:

- [ ] 올바른 Engagement Code 선택
- [ ] 현재 해시 재계산 완료
- [ ] 결과 확인 및 PDF 보관

