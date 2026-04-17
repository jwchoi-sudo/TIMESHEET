# TIMESHEET

Node.js/Express 기반 타임시트 관리 웹 애플리케이션입니다. MongoDB를 사용하며 로그인, 타임시트 CRUD, 직원/고객 관리, 감사 가이드 문서 등을 제공합니다.

## 주요 기능

- **로그인** – 로컬 인증(Passport + bcrypt), CSRF·Rate Limiting 적용
- **타임시트** – 목록 조회(페이지네이션), 생성, 수정, 변경 이력(changelog)
- **Analysis** – Client별 12개월 트렌드·통계·노트 (`/analysis`)
- **관리자** – 직원(Employee)·고객(Client) CRUD, 비활성화/활성화
- **감사 가이드** – Markdown 문서 뷰어 (`/auditguide`)
- **ADP Import (MVP)** – ADP 인보이스 PDF 업로드·Job API·월별/피벗 조회 (`/adp`)
- **헬스 체크** – `/health`, `/health/detailed` (DB·메모리·CPU 상태)

## 기술 스택

- **런타임:** Node.js 20.9.0
- **프레임워크:** Express 4.x
- **템플릿:** EJS, express-ejs-layouts
- **DB:** MongoDB (Mongoose)
- **인증:** Passport (Local), bcrypt
- **보안:** Helmet, csurf, express-rate-limit
- **스타일:** Bulma CSS
- **로깅:** Winston, morgan

## 사전 요구사항

- Node.js 20.x (권장: 20.9.0)
- MongoDB (로컬 또는 Atlas 등)

## Node.js 버전 (fnm 권장)

이 프로젝트는 Node.js **20.9.0**을 사용합니다. [fnm](https://github.com/Schniz/fnm)으로 버전을 맞추면 편합니다.

**fnm 설치 (Windows):**
```bash
winget install Schniz.fnm
```

**쉘 설정 (Git Bash 등):** `~/.bashrc`에 다음을 추가한 뒤 터미널을 다시 엽니다.
```bash
eval "$(fnm env --use-on-cd --shell bash)"
```

**프로젝트에서 Node 20.9.0 사용:**
```bash
fnm install 20.9.0   # 최초 1회
fnm use 20.9.0       # 또는 .nvmrc가 있으면 디렉터리 진입 시 자동 적용
```

프로젝트 루트에 `.nvmrc`(20.9.0)가 있으므로 `fnm use`만 해도 됩니다.

## 설치 및 실행

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경 변수 설정

프로젝트 루트에 `.env` 파일을 만들고 아래 변수를 설정합니다.

| 변수 | 설명 | 필수 |
|------|------|------|
| `MONGODB_URI` | MongoDB 연결 URI | ✅ |
| `SESSION_SECRET` | 세션 암호화용 시크릿 | ✅ |
| `PASSWORD` | 로그인 비밀번호 (기본 사용자 `user`) | ✅ |
| `PORT` | 서버 포트 (기본값 없음, 미설정 시 Express 기본) | 선택 |
| `NODE_ENV` | `development` / `production` | 선택 |
| `ADP_UPLOAD_DIR` | (선택) 디스크에 ADP 업로드를 저장할 디렉터리; 설정 시 정리 스크립트 대상 | 선택 |
| `ADP_UPLOAD_MAX_AGE_DAYS` | (선택) `cleanupAdpUploads.js` 보관 일수 기본값 (기본 7) | 선택 |
| `ADP_WORKER_INTERVAL_MS` | (선택) 양수이면 주기(ms)마다 `runOneWorkerIteration` 실행 (`NODE_ENV=test`에서는 비활성) | 선택 |

**.env 예시:**

```env
MONGODB_URI=mongodb://localhost:27017/timesheet
SESSION_SECRET=your-session-secret-here
PASSWORD=your-login-password
PORT=3000
NODE_ENV=development
```

### 3. 서버 실행

```bash
npm start
```

`nodemon`으로 실행되며, 코드 변경 시 자동 재시작됩니다.  
브라우저에서 `http://localhost:3000` (또는 설정한 `PORT`)로 접속합니다.

- **기본 로그인:** 사용자명 `user`, 비밀번호는 `.env`의 `PASSWORD` 값

## 스크립트

| 명령어 | 설명 |
|--------|------|
| `npm start` | nodemon으로 앱 실행 |
| `npm test` | Jest 테스트 실행 |
| `npm run test:watch` | Jest watch 모드 |
| `npm run test:coverage` | 커버리지 포함 테스트 |
| `npm run lint` | ESLint 실행 |
| `npm run lint:fix` | ESLint 자동 수정 |
| `npm run format` | Prettier 포맷 적용 |
| `npm run format:check` | Prettier 검사만 |
| `node scripts/createAnalysisIndexes.js` | Analysis 탭용 DB 인덱스 생성 (1회) |
| `node scripts/analyzeYSS.js` | YSS(006) 타임시트 추출·분석 → `ANALYSIS_YSS.md` 생성 |
| `node scripts/supplementYSS.js` | YSS 보완 (JWC/WHJ Audit 참조·CKP\|000\|600 보충, dry-run 권장) |
| `node scripts/cleanupAdpUploads.js --dry-run` | `ADP_UPLOAD_DIR` 기준 오래된 업로드 후보 나열 (실제 삭제는 `--execute`) |

## ADP Import (MVP)

ADP 인보이스 PDF에서 월별 사용량·금액 피벗까지 조회하는 흐름입니다. UI는 `GET /adp`(로그인 필요), JSON API는 `/adp/jobs` 아래에 있습니다.

### 사전 요구

- **Python 3.10+** 및 `adp-data-processor` 파서 패키지(로컬 클론 또는 설치된 환경)가 서버에 있어야 실제 PDF 파싱이 동작합니다. 워커는 `child_process`로 파서를 호출하므로 실행 경로·`PYTHONPATH` 등은 배포 환경에 맞게 맞춥니다.
- MongoDB에 Job·월별 행 컬렉션이 쓰입니다.

### 웹 UI

- 로그인 후 **ADP** 메뉴 또는 `GET /adp` — PDF 업로드 폼(`file` 필드), Job 상태 설명, `jobId` 치환용 API 링크 안내.
- 폼은 CSRF 토큰이 있으면 `_csrf` hidden 필드를 포함합니다.

### JSON API (인증 필요, 소유자만 해당 Job 조회)

| 메서드·경로 | 설명 |
|-------------|------|
| `POST /adp/jobs` | `multipart/form-data`, 필드명 **`file`**, PDF 1개. 성공 시 `202` + `{ jobId, status }` |
| `GET /adp/jobs/:jobId` | Job 상태·메타 |
| `GET /adp/jobs/:jobId/monthly` | `succeeded` 전까지 `409` + `JOB_NOT_READY` |
| `GET /adp/jobs/:jobId/pivot/usage` | 회사×월 quantity 피벗 (`columns` + `rows[].values`) |
| `GET /adp/jobs/:jobId/pivot/amount` | 회사×월 amount 피벗 |

### 업로드·검증

- **크기:** multer 기준 단일 파일 최대 **20MB**.
- **형식:** 확장자 `.pdf`, MIME `application/pdf`, 본문 시그니처 `%PDF-` 검사. 불일치 시 `415`, 본문 `{ error: { code, message, details? } }`.

### 파서·워커

- 파서 프로세스 기본 타임아웃은 **5분**(`services/adp/adpParserRunner.js` 기준).
- **내장 주기 워커:** `.env`에 `ADP_WORKER_INTERVAL_MS`를 밀리초로 설정하면(예: `10000`) 앱 기동 시 해당 간격으로 `runOneWorkerIteration`이 실행됩니다. `NODE_ENV=test`에서는 시작하지 않습니다. 파서 CLI·Python 경로 등은 워커가 실제 PDF를 처리하도록 추후 `buildParserOptions` 연동이 필요합니다.
- 워커가 Job을 처리하면 Winston 로그에 `ADP worker tick completed`와 함께 `status`, `jobId`, `attempts`, `durationMs`, `errorCode` 등이 남습니다.
- 별도 cron에서 동일 함수를 호출해도 됩니다.

### 업로드 파일 정리

- 디스크에 저장하는 경우에만 `ADP_UPLOAD_DIR`을 설정하고, 보관 정책에 맞춰 다음을 실행합니다.

```bash
ADP_UPLOAD_DIR=/path/to/adp-uploads node scripts/cleanupAdpUploads.js --dry-run
ADP_UPLOAD_DIR=/path/to/adp-uploads node scripts/cleanupAdpUploads.js --execute
```

`ADP_UPLOAD_DIR`이 없으면 MVP는 메타데이터 위주이며 스크립트는 할 일 없음으로 종료합니다.

### 트러블슈팅

| 증상 | 확인 |
|------|------|
| `401 UNAUTHENTICATED` | 세션 로그인 후 API 호출 |
| `403 FORBIDDEN` | 해당 Job의 `requestedBy`와 로그인 사용자 일치 여부 |
| `409 JOB_NOT_READY` | Job이 `succeeded`인지, 워커가 완료까지 실행됐는지 |
| `415 UNSUPPORTED_MEDIA_TYPE` | 실제 PDF(텍스트 추출 가능)인지, 시그니처·MIME |

## 프로젝트 구조 (요약)

```
├── app.js                 # Express 앱 진입점
├── bin/www                # HTTP 서버 시작
├── config/                # env 검증, 로거 등
├── controllers/           # timesheet, admin, changelog 등
├── middleware/            # 에러 핸들러, rate limiter, validator
├── model/                 # Mongoose 스키마 (Timesheet, Employee, Client 등)
├── routes/                # index, admin, health, auditguide, adp
├── docs/                  # 문서 (Analysis·YSS 정리)
├── scripts/               # 배포·유틸 스크립트 (analyzeYSS, supplementYSS 등)
├── services/              # timesheetService, dataService, adminService, adp/
├── utils/                 # 공통 유틸
├── views/                 # EJS 템플릿
├── public/                # 정적 파일 (CSS, JS)
├── tests/                 # Jest 테스트
└── assets/                # Markdown 등 정적 리소스 (감사 가이드)
```

## 주요 라우트

| 경로 | 설명 | 인증 |
|------|------|------|
| `GET /` | 로그인 페이지 | - |
| `POST /` | 로그인 처리 | - |
| `GET /index` | 타임시트 목록 (페이지네이션) | 필요 |
| `GET /index/edit/:id` | 타임시트 수정 폼 | 필요 |
| `POST /index`, `POST /index/edit/:id` | 타임시트 생성/수정 | 필요 |
| `GET /admin/employees`, `/admin/clients` | 직원/고객 관리 | 필요 |
| `GET /analysis` | Client별 12개월 분석·통계·노트 | 필요 |
| `GET /auditguide` | 감사 가이드(문서) | 필요 |
| `GET /adp` | ADP Import UI | 필요 |
| `POST /adp/jobs`, `GET /adp/jobs/...` | ADP Job·월별·피벗 API | 필요 |
| `GET /health` | 헬스 체크 (JSON) | 불필요 |
| `GET /health/detailed` | 상세 헬스 (메모리, CPU, DB) | 불필요 |

## 문서

- **Analysis 탭·YSS 분석/보완:** [docs/ANALYSIS_AND_YSS.md](docs/ANALYSIS_AND_YSS.md) – Analysis UI, YSS 분석 스크립트, YSS 보완 규칙·스크립트 요약.

## 라이선스

Private project.
