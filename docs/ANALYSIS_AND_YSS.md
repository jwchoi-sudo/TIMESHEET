# Analysis 탭 및 YSS 관련 문서

## 1. Analysis 탭 (웹 UI)

Client별 타임시트를 12개월 기준으로 시각화·분석하는 대시보드입니다.

- **경로:** `GET /analysis` (인증 필요)
- **구성:** 좌측 Client 목록, 우측 12개월 트렌드 차트·월별 통계·특이사항·Client별 노트
- **데이터:** 직전 12개월, America/Chicago 기준
- **관련 코드:** `routes/analysis.js`, `controllers/analysisController.js`, `services/analysisService.js`, `views/analysis/index.ejs`, `model/clientNote.js`
- **인덱스 생성(1회):** `node scripts/createAnalysisIndexes.js`

---

## 2. YSS 타임시트 분석 (스크립트)

직원 YSS(006)의 타임시트를 DB에서 추출해 월별·Client별 집계 및 40h 미달 현황을 산출합니다.

| 항목 | 내용 |
|------|------|
| **스크립트** | `scripts/analyzeYSS.js` |
| **실행** | `node scripts/analyzeYSS.js` |
| **출력** | `docs/analysis/yss/overview.md` (월별 시간, 40h/160h 미달 현황, Client별 시간) |
| **전제** | `MONGODB_URI` 등 `.env` 설정 필요 |

---

## 3. YSS 타임시트 보완 (계획·스크립트)

YSS 입력 누락/부족 구간을 JWC·WHJ Audit 참조 및 CKP\|000\|600 보충으로 채우는 로직입니다.

### 3.1 전제

| 항목 | 값 |
|------|-----|
| YSS | `006`, JWC `002`, WHJ `005` |
| Audit | projectCode ∈ `100`,`101`,`104` 또는 activityCode `010` |
| 보충용 | Client **CKP**, Project **000**, Activity **600** |
| 주 | 일~토(월요일 시작), 월~금 8h/일·40h/주 |

### 3.2 보완 규칙 요약

1. **2025-11, 2025-12, 2026-01, 2026-02(23일까지)**  
   - JWC·WHJ의 **일별 Audit** 시간 중 **큰 값**을 찾아, **Employee Code만 006**으로 바꿔 YSS 레코드로 입력.  
   - 같은 기간 **월~금 8h/일·주 40h** 부족분은 **CKP \| 000 \| 600**으로 추가.

2. **그 외 기간**  
   - **일 8h·주 40h** 미달인 평일/주만 대상으로 부족분을 **CKP \| 000 \| 600**으로 추가.

5. **2026-04-11 ~ 2026-07-31**
   - YSS 공백 보완, JWC/WHJ Supervise(Audit 동일 코딩) 복사 + 평일 8h CKP 보충

#### 예상 규모 (2026-04-11 ~ 2026-07-31)

| 월 | 평일 | 예상 합계 | Audit 복사 | CKP 보충 |
|----|------|----------|-----------|---------|
| 2026-04 | 14 | 112h | 67.5h | 44.5h |
| 2026-05 | 21 | 168h | 93h | 75h |
| 2026-06 | 22 | 185h | 60h | 125h |
| 2026-07 | 23 | 161.5h | 100.5h | 61h |

July overview's 205.5h includes roughly 4h residual from organic DB activity between dry-run and analysis.

### 3.3 스크립트

| 항목 | 내용 |
|------|------|
| **스크립트** | `scripts/supplementYSS.js` |
| **권장** | 먼저 dry-run으로 추가될 레코드만 출력한 뒤, 플래그로 실제 insert 실행 |

상세 로직·옵션·구현 시 확인 사항은 이전 `PLAN_YSS_SUPPLEMENT.md` 내용을 코드 주석 또는 스크립트 내 doc으로 참고할 수 있습니다.

---

## 4. SMJ 타임시트 보완 (계획·스크립트)

SMJ(010) 퇴사 전 누락 구간을 **4~5월 실제 입력 패턴 순환 복제**로 보완합니다.

### 4.1 전제

| 항목 | 값 |
|------|-----|
| SMJ | `010` |
| 보완 기간 | 2026-06-08 ~ 2026-06-30 |
| 참조 기간 | 2026-04-01 ~ 2026-05-31 (평일 템플릿 32일) |
| 보충용 | CKP \| 000 \| 600 (8h 미달 시) |

### 4.2 보완 규칙 요약

1. 참조 평일 템플릿을 날짜순 정렬 후, 누락 평일에 `i % templates.length` 순환 복제
2. 복제 후 8h 미달분은 CKP \| 000 \| 600 추가
3. 해당 날 SMJ 레코드가 1건이라도 있으면 스킵

#### 예상 규모

| 항목 | 값 |
|------|-----|
| 대상 평일 | 17일 |
| 예상 레코드 | ~60건 |
| 예상 시간 | ~136.5h |
| 6월 보완 후 | ~172.5h |

### 4.3 스크립트

| 항목 | 내용 |
|------|------|
| **스크립트** | `scripts/supplementSMJ.js` |
| **실행** | `node scripts/supplementSMJ.js` (dry-run) → `--execute` |
| **출력** | `docs/analysis/smj/2026-07-07-supplement-plan.md` |
