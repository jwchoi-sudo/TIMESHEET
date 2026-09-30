# TIMESHEET

Node.js/Express 기반 타임시트 관리 웹 애플리케이션입니다. MongoDB를 사용하며 로그인, 타임시트 CRUD, 직원/고객 관리, 감사 가이드 문서 등을 제공합니다.

## 주요 기능

- **로그인** – 로컬 인증(Passport + bcrypt), CSRF·Rate Limiting 적용
- **타임시트** – 목록 조회(페이지네이션), 생성, 수정, 변경 이력(changelog)
- **Analysis** – Client별 12개월 트렌드·통계·노트 (`/analysis`)
- **관리자** – 직원(Employee)·고객(Client) CRUD, 비활성화/활성화
- **감사 가이드** – Markdown 문서 뷰어 (`/auditguide`)
- **헬스 체크** – `/health`, `/health/detailed` (DB·메모리·CPU 상태)
- **SharePoint** – Microsoft Graph 앱 권한(client credentials)으로 사이트·리스트·드라이브 조회 (`/api/sharepoint`)

## 타임시트 목록과 입력

- 검색창 아래 직원 버튼으로 해당 직원만 봅니다. 새 입력을 저장한 뒤에도 그 직원 필터가 유지됩니다.
- 화면 너비 768px 이하에서는 목록이 카드로 바뀌고, 왼쪽에 요일(`M` `T` `W` `T` `F` `S` `S`)이 표시됩니다. 그 이상에서는 표입니다.
- 직원 필터가 켜져 있으면 New Entry의 직원이 그 사람으로 선택됩니다.
- Client 목록은 위에서부터 열립니다. 직원 필터가 있으면 그 직원의 입력 건수 상위 약 20개 고객이 Recent로 먼저 나오고, 이어서 All이 나옵니다.
- Client가 CKP이면 Project는 `000`만 선택할 수 있습니다. Client가 IND이면 Project는 `201`, Activity는 `000`만 선택할 수 있습니다. 그 외 Client에서는 Project `000`이 숨겨집니다.
- Project가 `000`이면 Activity는 600 이상만, 그 외 Project이면 Activity `000`–`012`만 보입니다. IND는 이 규칙 대신 Activity `000`만 보입니다.
- 핸드폰에서 New Entry는 항목이 세로로 쌓이고, 모달은 화면 안에서 스크롤됩니다.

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
| `PORT` | 서버 포트 (기본값 `3005`) | 선택 |
| `NODE_ENV` | `development` / `production` | 선택 |
| `TENANT_ID` | Azure AD 테넌트 ID | SharePoint API만 |
| `CLIENT_ID` | Graph 앱(클라이언트) ID | SharePoint API만 |
| `CLIENT_SECRET` | Graph 앱 시크릿 | SharePoint API만 |
| `SHAREPOINT_SITE_ID` | Graph 사이트 ID | SharePoint API만 |

**.env 예시:**

```env
MONGODB_URI=mongodb://localhost:27017/timesheet
SESSION_SECRET=your-session-secret-here
PASSWORD=your-login-password
PORT=3005
NODE_ENV=development
```

### 3. 서버 실행

로컬 개발:

```bash
npm run dev
```

`nodemon`으로 실행되며, 코드 변경 시 자동 재시작됩니다.  
브라우저에서 `http://localhost:3005` (또는 설정한 `PORT`)로 접속합니다.

프로덕션과 같은 방식으로 띄울 때:

```bash
npm start
```

- **기본 로그인:** 사용자명 `user`, 비밀번호는 `.env`의 `PASSWORD` 값

## 배포

Node 호스트의 Web Service로 배포합니다. 저장소의 `Procfile`은 `web: npm start`이고, `npm start`는 `node ./bin/www`입니다. 호스트가 넣어 주는 `PORT`로 수신합니다.

### Render

운영 주소는 [https://timesheet-z58n.onrender.com](https://timesheet-z58n.onrender.com)입니다. GitHub `YSSEONG-AUBURN/TIMESHEET`의 `main`에 푸시하면 자동 배포됩니다. 런타임은 Node이고, 버전은 `package.json`의 `engines`와 같이 **20.9.0**입니다.

| 설정 | 값 |
|------|-----|
| Build Command | `yarn` |
| Start Command | `npm start` |
| 리전 | Oregon |

`GET /health`로 상태를 확인할 수 있습니다. `.env` 파일은 커밋하지 않습니다. Environment에 아래를 넣습니다.

| 변수 | 값 |
|------|-----|
| `MONGODB_URI` | MongoDB Atlas 등 외부에서 접속 가능한 URI |
| `SESSION_SECRET` | 긴 임의 문자열 |
| `PASSWORD` | 로그인 비밀번호 |
| `NODE_ENV` | `production` |
| `TEAMS_APP_ID` | 독촉을 보낼 때만. Teams 카탈로그 앱 ID |
| `TEAMS_TEAM_ID` | 17:00 공지 팀 ID |
| `TEAMS_CHANNEL_ID` | 17:00 공지 채널 ID |
| `TIMESHEET_PUBLIC_URL` | 개인 채팅에 넣을 사이트 주소. 비우면 운영 URL |

`NODE_ENV=production`이면 HTTPS 뒤에서 세션 쿠키가 Secure로 설정되고, Render 프록시를 신뢰합니다. Atlas Network Access에서 호스트가 DB에 접속할 수 있어야 합니다.

SharePoint API를 쓰는 경우에만 `TENANT_ID`, `CLIENT_ID`, `CLIENT_SECRET`, `SHAREPOINT_SITE_ID`를 추가합니다.

배포가 끝나면 [https://timesheet-z58n.onrender.com](https://timesheet-z58n.onrender.com)에서 사용자명 `user`와 `PASSWORD`로 로그인합니다.

### 타임시트 독촉 Cron

웹 서비스와 별도인 Render Cron입니다. Render Cron은 웹 서비스 환경을 상속하지 않습니다. 스케줄은 UTC `* 21-23 * * 1-5`, 명령은 `node scripts/timesheetReminder.js`입니다. 스크립트가 미국 중부시간 영업일 16:30, 16:40, 16:50, 17:00인지 스스로 판단합니다.

Cron 환경에는 `MONGODB_URI`, `TENANT_ID`, `CLIENT_ID`, `CLIENT_SECRET`, `TEAMS_APP_ID`가 필요합니다. 17:00 채널 공지에는 `TEAMS_TEAM_ID`와 `TEAMS_CHANNEL_ID`도 필요합니다. `TIMESHEET_PUBLIC_URL`과 `TEAMS_SERVICE_URL`은 선택입니다.

미리보기: `node scripts/timesheetReminder.js --dry-run`

보내기 전에 Azure 앱에 Teams 봇(표시 이름 TimeBot)을 켜고, `User.Read.All`과 `TeamsAppInstallation.ReadWriteSelfForUser.All`에 관리자 동의를 합니다. Teams 카탈로그에 앱을 올린 뒤 공지 채널이 있는 팀에 설치합니다. 봇 답장은 처리하지 않습니다.

## 스크립트

| 명령어 | 설명 |
|--------|------|
| `npm start` | `node ./bin/www`로 앱 실행 (배포용) |
| `npm run dev` | nodemon으로 로컬 개발 서버 실행 |
| `npm test` | Jest 테스트 실행 |
| `npm run test:watch` | Jest watch 모드 |
| `npm run test:coverage` | 커버리지 포함 테스트 |
| `npm run lint` | ESLint 실행 |
| `npm run lint:fix` | ESLint 자동 수정 |
| `npm run format` | Prettier 포맷 적용 |
| `npm run format:check` | Prettier 검사만 |
| `node scripts/createAnalysisIndexes.js` | Analysis 탭용 DB 인덱스 생성 (1회) |
| `node scripts/analyzeYSS.js` | YSS(006) 타임시트 추출·분석 → `docs/analysis/yss/overview.md` 생성 |
| `node scripts/supplementYSS.js` | YSS 보완 (JWC/WHJ Audit 참조·CKP\|000\|600 보충, dry-run 권장) |
| `node scripts/timesheetReminder.js` | 영업일 타임시트 독촉. `--dry-run`은 명단만 출력 |

## 산출물 저장 규칙

- 최신 분석 롤업은 `docs/analysis/`에, 시점별 보완 계획은 `docs/archive/analysis/`에 둡니다. 상세: `docs/CONVENTIONS.md`.
- 임시 계산 산출물(`temp_*`, 중간 JSON)은 `data/tmp/`에 저장합니다.
- 백업 파일(`*_backup_YYYYMMDD_HHmmss.json`)은 `data/backups/`에 저장합니다.
- 루트에는 앱 실행/설정 진입점 파일만 유지합니다.
- 상세 규칙은 `docs/CONVENTIONS.md`를 참고합니다.

## 프로젝트 구조 (요약)

```
├── app.js                 # Express 앱 진입점
├── bin/www                # HTTP 서버 시작
├── config/                # env 검증, 로거 등
├── controllers/           # timesheet, admin, changelog 등
├── middleware/            # 에러 핸들러, rate limiter, validator
├── model/                 # Mongoose 스키마 (Timesheet, Employee, Client 등)
├── routes/                # index, admin, health, auditguide, sharePointRoutes
├── docs/                  # 문서 (Analysis·YSS 정리)
├── scripts/               # 배포·유틸 스크립트 (analyzeYSS, supplementYSS 등)
├── services/              # timesheet, Graph 인증/클라이언트, SharePoint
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
| `GET /health` | 헬스 체크 (JSON) | 불필요 |
| `GET /health/detailed` | 상세 헬스 (메모리, CPU, DB) | 불필요 |
| `GET /api/sharepoint/site` | SharePoint 사이트 정보 | 필요 |
| `GET /api/sharepoint/lists/:listId/items` | 리스트 항목 (`$expand=fields`) | 필요 |
| `GET /api/sharepoint/drives/:driveId/files` | 드라이브 파일/폴더 (`folderPath` 선택) | 필요 |
| `GET /api/sharepoint/drives/:driveId/items/:itemId/download` | 파일 다운로드 URL | 필요 |

## 문서

- **문서 인덱스:** [docs/README.md](docs/README.md) – living / in-progress / archive 안내
- **Analysis 탭·YSS/SMJ:** [docs/ANALYSIS_AND_YSS.md](docs/ANALYSIS_AND_YSS.md)
- **운영 규칙:** [docs/CONVENTIONS.md](docs/CONVENTIONS.md)
- **프로젝트 개선 제안:** [docs/PROJECT_IMPROVEMENTS.md](docs/PROJECT_IMPROVEMENTS.md)
- **아카이브:** [docs/archive/README.md](docs/archive/README.md)

## 라이선스

Private project.
