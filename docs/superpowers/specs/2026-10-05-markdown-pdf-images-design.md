# Audit Guide Markdown PDF 그림 포함 설계

- **작성일:** 2026-10-05
- **상태:** Approved
- **관련 화면:** Audit Guide (`/auditguide`)
- **관련 파일 (예정):** `assets/markdown/documentation.md`, `utils/markdownImagePaths.js`, `routes/auditguide.js`, `tests/utils/markdownImagePaths.test.js`

## 1. 배경

`assets/markdown/documentation.md`는 `/auditguide`에서 markdown-it으로 렌더되고, 같은 파일을 Cursor의 Markdown PDF 2.2.0으로 PDF로 뽑는다. 그림 두 장은 HTML로 사이트 루트 주소를 쓴다.

- `public/images/auditmethodology/inventory_example.png`
- `public/images/auditmethodology/book_closing_procedures.png`

웹에서는 Express가 `public`을 사이트 루트로 주므로 `/images/...`가 맞다. Markdown PDF는 마크다운 파일 위치에서 상대 경로만 실제 파일로 푼다. `/images/...`는 Windows 절대 경로로 처리되어 `C:\images\...`를 찾는다. 2026-10-05에 뽑은 `assets/markdown/documentation.pdf`에는 alt 텍스트 "그림"만 있고, 링크는 `file:///images/auditmethodology/...`이다.

## 2. 목표

Markdown PDF로 `documentation.md`를 내보내면 두 그림이 PDF에 들어간다. `/auditguide`가 받는 그림 주소는 `/images/auditmethodology/...`로 유지된다.

### 성공 기준

- 마크다운의 `href`와 `src`는 `../../public/images/auditmethodology/`로 시작한다
- Markdown PDF가 그 상대 경로를 `public/images/auditmethodology/`의 실제 PNG로 푼다
- documentation 라우트는 렌더 전에 `../../public/images/`를 `/images/`로 바꾼다
- `/caseware`와 `caseware.md`의 그림 주소는 바꾸지 않는다
- 파일이 없을 때 추가 예외 처리는 없다. PDF는 alt, 웹은 깨진 그림이다

## 3. 결정 사항

| 항목 | 결정 |
|------|------|
| 방식 | 마크다운은 PDF용 상대 경로. 웹 렌더만 `/images/`로 되돌린다 |
| 접두사 | `../../public/images/` → `/images/` |
| 적용 범위 | `documentation.md`와 documentation 라우트(`GET /`)만 |
| 제외 | caseware, `<details>` 본문, 넓은 표, Dillinger 잔여 링크, 본문 오타 |
| 마크업 | HTML `<a>`와 `<img>`를 유지한다. `href`도 같은 상대 경로로 둔다 |
| PDF 링크 | Markdown PDF 2.2는 `src`만 고친다. PDF 안 클릭 링크는 동작하지 않는다. 그림 표시는 `src`로 한다 |
| 크기 | `width="500px"` 대신 `style="max-width:100%;height:auto;width:500px"` |
| alt | `재고실사 예시`, `장부 마감 절차` |
| 치환 위치 | 렌더 전 원문 문자열. 다른 접두사는 치환하지 않는다 |

## 4. 구성

`utils/markdownImagePaths.js`의 `rewritePdfImagePathsForWeb(markdown)`이 `../../public/images/`를 `/images/`로 바꾼 문자열을 반환한다. `routes/auditguide.js`의 `GET /`만 이 함수를 `markdownIt.render` 앞에 둔다. `GET /caseware`는 원문을 그대로 렌더한다.

## 5. 확인

- 단위 테스트: 접두사 치환, 다른 경로 유지
- `documentation.md`에 상대 경로가 있고, 치환 결과가 `/images/auditmethodology/`이며, 두 PNG가 그 상대 경로로 디스크에 있다
- documentation 라우트가 렌더하는 HTML의 그림 주소는 `/images/...`이다
- 앱을 띄워 `/auditguide`에서 두 그림이 보이는지 확인한다
