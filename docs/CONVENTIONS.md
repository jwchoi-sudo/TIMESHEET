# Conventions

## 파일 배치 원칙

- 프로젝트 루트에는 실행/설정 진입점 파일만 둡니다.
- 분석 산출물은 `docs/analysis/` 하위 주제 폴더에 둡니다.
- 임시 산출물은 `data/tmp/`에 둡니다.
- 데이터 백업은 `data/backups/`에 둡니다.

## 네이밍 규칙

- 분석 보고서: `kebab-case.md` (필요 시 날짜 접두어 `YYYY-MM-DD-`)
- 임시 파일: `kebab-case.json`
- 백업 파일: `<topic>_backup_YYYYMMDD_HHmmss.json`

## Git 추적 규칙

- `data/tmp/*.json`은 기본적으로 Git에서 제외합니다.
- `data/backups/*.json`은 운영상 필요한 경우만 추적합니다.
- `node_modules/`는 추적하지 않습니다.

## 스크립트 출력 기본 경로

- 분석 보고서 생성 스크립트 출력: `docs/analysis/...`
- 임시 계산 스크립트 출력: `data/tmp/...`
- 백업 생성 스크립트 출력: `data/backups/...`
