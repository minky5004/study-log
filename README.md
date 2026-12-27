# study-log

📎 [Notion 정리](https://app.notion.com/p/3e47b7516d7c818f814ceeace363cee4)

![CI](https://github.com/minky5004/study-log/actions/workflows/ci.yml/badge.svg)

> 공부한 시간과 CS 노트를 기록하고, 검색과 통계로 되돌아보는 웹 애플리케이션

**[study-log-n6ez.onrender.com](https://study-log-n6ez.onrender.com)** — 로그인 없이 열람 · 무료 티어 · 첫 접속은
기동 대기 약 3분

마크다운 파일로 공부 기록을 남기다 보니 분야·기간·태그를 조합해 찾을 수 없었고, 파일 목록만으로는 얼마나 꾸준히
했는지 알 수 없었다. 그래서 기록을 DB 로 옮겨 검색과 통계를 붙이고, 언제든 **마크다운 파일로 다시 내보낼 수 있게** 했다.

![기록 검색, 상세, 통계, TCP 연결 페이지](docs/screenshots/demo.gif)

화면 속 데이터는 모두 실제 기록이다. 처음 130개는 개인 리포 8개의 커밋 이력으로 만들었고, 그 뒤로는
[daily-log-bot](https://github.com/minky5004/daily-log-bot) 이 올리는 개발 기록과 직접 쓴 기록이 쌓이고 있다.

## 주요 기능

- **기록** — 날짜·시간·분야·태그가 붙은 마크다운 노트 · 키워드·분야·태그·기간 조합 검색
- **통계** — 1년 잔디 · 주간/월간 추이 · 분야별 비중 · 시간대 분포
- **CS 노트** — 분야별 왼쪽 메뉴 · 오른쪽 글 목차 · 답을 접어 둔 면접 질문 · 글 안에서 눌러 보는
  [TCP 연결 페이지](https://study-log-n6ez.onrender.com/interactive/tcp/index.html)
- **백업** — 옵시디언에서 그대로 열리는 마크다운 ZIP 내보내기 · 같은 파일의 가져오기

## 기술 스택

| 구분 | 기술 |
|---|---|
| Language | Java 21 |
| Framework | Spring Boot 4.1 · Spring Data JPA · Spring Security · Validation |
| Database | PostgreSQL (운영 Neon · 로컬 컨테이너) · H2 (로컬 실행) · 스키마는 Flyway |
| View | Thymeleaf 서버 렌더링 · 프론트엔드 빌드 없는 바닐라 JS · Chart.js |
| Markdown | commonmark-java 렌더링 · jsoup 새니타이즈 |
| Test | JUnit 6 · DB 에 닿는 테스트는 Testcontainers 의 실제 PostgreSQL 위 |
| Build · CI | Gradle · GitHub Actions · Docker Compose |
| 배포 | Render (앱) · Neon (DB) · `main` 푸시마다 자동 배포 |

## 실행

전제 Docker · 아래 명령은 Git Bash 나 리눅스·맥 셸 기준

```bash
git clone https://github.com/minky5004/study-log.git && cd study-log
docker run --rm httpd:alpine htpasswd -bnBC 10 "" 원하는비밀번호 | tr -d ':\n'
cp .env.example .env
# 출력된 BCrypt 해시를 .env 의 APP_ADMIN_PASSWORD_HASH 에 작은따옴표째 붙여넣기
docker compose up -d        # → http://localhost:8080
```

컨테이너 없이 로컬 H2 로 띄우는 통로 · 전제 JDK 21.

```bash
export APP_ADMIN_USERNAME=admin
export APP_ADMIN_PASSWORD_HASH='$2y$10$...'
./gradlew bootRun           # → http://localhost:8080
```

두 변수 누락 · 평문 비밀번호 — 둘 다 기동 전에 걸리는 설정 오류.
**해시의 작은따옴표는 필수** — 따옴표 없는 해시는 컴포즈의 `$` 변수 해석에 잘리는 값 · 멀쩡히 뜬 앱과
영영 안 되는 로그인

조회는 공개 · 작성·수정·삭제와 내보내기·가져오기는 로그인 필요

## 구조

```
study-log/
├── .github/workflows/ci.yml        테스트 · compose 기동 후 PostgreSQL 위 응답 확인
├── compose.yaml · Dockerfile       앱 + PostgreSQL · 프로파일 바닥값 prod
└── src/main/
    ├── java/com/minky/studylog/
    │   ├── config/                 관리자 계정 · 접근 권한 · 고정 토큰 remember-me
    │   ├── domain/                 엔티티 · 자정 넘김 시간 계산 · CS 노트 분야
    │   ├── repository/             조회 · 통계 group by
    │   ├── service/                CRUD · 분야/태그 정규화 · 통계 집계 · 왼쪽 메뉴 · 마크다운 렌더링
    │   │   ├── export/             기록 → YAML 프론트매터 마크다운 ZIP
    │   │   └── importer/           마크다운 ZIP → 기록 (노트 하나가 트랜잭션 하나)
    │   └── web/                    컨트롤러 · 폼 DTO · 통계 JSON(/api/stats)
    └── resources/
        ├── db/migration/           Flyway 스크립트 · 배포한 파일은 수정 금지(이유는 NOTES.md)
        ├── static/                 CSS · JS · 글 안에서 펼쳐지는 페이지(interactive/)
        └── templates/              화면별 Thymeleaf · 공통 레이아웃
```

CS 노트는 새 테이블 아닌 `cs-note` 태그가 붙은 기록 — 공부 시간 통계와 백업을 둘로 가르지 않는 선택
