# Conventions

## 파일 배치 원칙

- 프로젝트 루트에는 실행/설정 진입점 파일만 둡니다.
- **최신** 분석 롤업(예: `overview.md`)은 `docs/analysis/<topic>/`에 둡니다.
- **시점별·과거** 분석/보완 dry-run 계획은 `docs/archive/analysis/<topic>/`에 둡니다.
- 진행 중 Superpowers design/plan은 `docs/superpowers/{specs,plans}/`에 둡니다.
- **완료된** Superpowers design/plan은 `docs/archive/superpowers/{specs,plans}/`로 옮깁니다.
- 문서 인덱스는 `docs/README.md`, 아카이브 안내는 `docs/archive/README.md`입니다.
- 임시 산출물은 `data/tmp/`에 둡니다.
- 데이터 백업은 `data/backups/`에 둡니다.
- 앱 감사 가이드 본문(`assets/markdown/`)은 프로세스 문서 정리 대상이 아닙니다.

## 완료 시 아카이브 절차

1. `git mv`로 design/plan(및 해당 dated analysis plan)을 `docs/archive/...`로 이동
2. 관련 living 가이드(예: `ANALYSIS_AND_YSS.md`)에 1단락 요약 + archive 링크 추가
3. 필요 시 `docs/README.md`의 In-progress 목록 갱신

## 네이밍 규칙

- 분석 보고서: `kebab-case.md` (필요 시 날짜 접두어 `YYYY-MM-DD-`)
- Superpowers: `YYYY-MM-DD-<topic>-design.md` / `YYYY-MM-DD-<topic>.md`
- 임시 파일: `kebab-case.json`
- 백업 파일: `<topic>_backup_YYYYMMDD_HHmmss.json`

## Git 추적 규칙

- `data/tmp/*.json`은 기본적으로 Git에서 제외합니다.
- `data/backups/*.json`은 운영상 필요한 경우만 추적합니다.
- `node_modules/`는 추적하지 않습니다.
- 문서 정리 시 파일 **삭제 금지** — `git mv`만 사용합니다.

## 스크립트 출력 기본 경로

- 최신 롤업 분석 출력: `docs/analysis/<topic>/` (예: `overview.md`)
- 시점별 supplement/dry-run 계획: `docs/archive/analysis/<topic>/`
- 임시 계산 스크립트 출력: `data/tmp/`
- 백업 생성 스크립트 출력: `data/backups/`
