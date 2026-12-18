# ArcaneCasters

![Unity 2022.3](https://img.shields.io/badge/Unity%202022.3-222222?style=flat-square&logo=unity&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-5B912D?style=flat-square&logo=springboot&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-A34624?style=flat-square&logo=rust&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-D82C20?style=flat-square&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-1D63ED?style=flat-square&logo=docker&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)

## 프로젝트 개요

**ArcaneCasters** — 마법 카드로 덱을 구성해 실시간으로 대전하는 멀티플레이어 게임

[게임 플레이](https://theevilent.itch.io/arcane-casters) · [시스템 구성](#한-판이-진행되는-과정) · [배포](#배포-아키텍처) · [기술 스택](#저장소-구조) · [서버 구현](#서버-구현) · [기술적 과제](#기술적-과제) · [테스트](#테스트) · [개발 환경](#시작하기)

### 핵심 특징

- **이전 카드 시스템의 일괄 지급** — PostgreSQL 쿼리 한 번으로 신규 사용자에게 카드 지급
- **실시간 전투 처리** — Java 서버에서 전투 설정을 미리 읽어 게임 루프의 DB 대기 감소
- **경기 단위 배포** — 구버전은 진행 중인 경기를 유지하고 신버전은 신규 경기를 처리

<a id="마법-카드와-조준"></a>

[마법 카드 설계](docs/magic-card.md) · [조준 표시의 모양과 크기](docs/magic-card.md#조준-indicator-문서)

<a id="한-판이-진행되는-과정"></a>

## 시스템 아키텍처

- **로비 서버** — 덱 선택과 매칭 요청을 받아 경기 접속 정보 전달
- **게임 서버** — 클라이언트와 직접 연결해 마법 시전 요청을 처리하고 전투 상태 전송

![Unity 클라이언트가 로비에서 경기 접속 정보를 받아 게임 서버와 직접 전투 정보를 주고받습니다.](docs/architecture/arcane-system.svg)

<a id="배포-아키텍처"></a>

## 배포 아키텍처

- **빌드 단위** — 로비와 Java 게임 서버를 독립된 Docker 이미지로 관리
- **배포 단위** — GitHub Actions에서 게시한 이미지 중 서비스별로 버전을 선택해 실행

![GitHub Actions가 로비와 Java 게임 서버 이미지를 각각 검증해 GHCR에 게시합니다. 실행 환경에서 서비스별 버전을 선택합니다.](docs/architecture/arcane-deploy.svg)

| 모듈 | 이미지 구성 | 빌드 및 검증 |
| --- | --- | --- |
| 로비 서버 | [Gradle JDK 21 → Temurin JRE 21](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/Dockerfile) | [Gradle 테스트와 이미지 빌드](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/.github/workflows/docker-ci.yml) |
| Java 게임 서버 | [Gradle JDK 21 → Temurin JRE 21](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/Dockerfile) | [테스트와 부팅 검사](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/.github/workflows/docker-ci.yml) |

- **PR 검증** — `dev`, `deploy` 대상 PR에서 이미지 빌드
- **게시** — `dev` 또는 `v*` 태그 푸시 시 검증을 거쳐 `linux/amd64`, `linux/arm64` 이미지 게시
- **Java 서버 기동 검사** — [기동 검사 스크립트](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/scripts/ci/boot-check.sh)에서 PostgreSQL에 Flyway 마이그레이션 적용 후 AMD64 이미지 실행. `/actuator/health`의 `UP` 응답 확인
- **버전 전환** — [기존 경기를 유지하는 배포 절차](#경기-유지)에 따라 신규 경기만 새 컨테이너로 배정

<a id="저장소-구조"></a>

## 기술 스택과 저장소 구조

- **Git 서브모듈** — 클라이언트와 서버별로 변경 이력과 빌드 설정 관리

| 경로 | 역할 | 기술 및 참고 자료 |
| --- | --- | --- |
| [`client/`](client/) | 게임 클라이언트, UI, 씬 흐름, WebGL 빌드 | Unity 2022.3.34f1, C# |
| [`game/`](game/) | 실시간 게임 세션, 게임 규칙, WebSocket 통신 | Java 21, Spring Boot, PostgreSQL |
| [`game-rust/`](game-rust/) | 실시간 게임 서버의 Rust 구현 (비공개) | Rust |
| [`bot/`](bot/) | 자동 플레이와 부하 테스트 | [테스트 안내](.agents/skills/game-capacity-test/SKILL.md) |
| [`lobby/`](lobby/) | 매칭, 로비 상태, 덱, 퀘스트, 진행도 API | Java/Kotlin, Spring WebFlux, PostgreSQL, Redis |
| [`account/`](account/) | 인증, 인가, Key-Value 서비스 | Java 21, Spring WebFlux, PostgreSQL |
| [`admin/`](admin/) | 내부 관리 화면과 콘텐츠 관리 | Java 21, Spring Boot, Thymeleaf, PostgreSQL |
| [`website/`](website/) | 프로젝트 공개 웹사이트 | React, TypeScript, Vite |
| [`database/`](database/) | 공통 데이터베이스 스키마 마이그레이션 | Flyway, PostgreSQL |

<details>
<summary>이전 버전과 개발 이력</summary>

- **카드 개편** — 여러 원소 조합에서 마법 카드 한 장을 시전하는 방식으로 변경
- **스키마와 API 변경 이력** — [개편 계획](.plan/issues/2026-09-08-issue-23-magic-card-redesign.md) · [전환 이슈](https://github.com/Apptive-Game-Team/WordOnline/issues/25)
- **Windows 로컬 복원본과 이전 Git 이력** — [복원 안내](MONOREPO-WINDOWS.md)

</details>

<a id="서버-구현"></a>

## 서버 주요 기능

| 기능 | 담당 서버 | 처리 방식 |
| --- | --- | --- |
| 경기 배정 | 로비 서버 | 상태 검사에 통과한 서버 중 새 경기를 받을 수 있는 서버 선택 |
| 전투 진행 | 게임 서버 | 시전 요청을 처리하고 경기 상태를 메모리에서 갱신 |
| 전투 설정 관리 | 게임 서버 | 전투에 필요한 마법별 설정값 조회 및 갱신 |

- **서버 전환** — 기존 Java 서버(`game/`)의 통신 규약을 유지하며 Rust 서버(`game-rust/`)로 이식
- **구현 예시** — 아래 카드 지급과 전투 설정 캐싱은 공개된 Java 서버 코드 기준

<a id="기술적-과제"></a>

## 기술적 도전과 해결

### 1. 신규 사용자 카드 지급을 SQL 한 번으로 처리

- **기존 [카드 초기화 코드](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/90dd225f5b25c11aeec23d0d00d3f1c4a7247814/src/main/java/com/wordonline/server/deck/service/DeckService.java#L28-L43)** — 카드 ID 1~10을 직접 지정해 종류별로 3장씩 지급
- **문제** — 새 카드마다 코드 변경 필요. 카드 종류만큼 DB 요청 발생
- **[카드 지급 쿼리](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/90dd225f5b25c11aeec23d0d00d3f1c4a7247814/src/main/java/com/wordonline/server/deck/repository/DeckRepository.java#L153-L159)** — `INSERT SELECT`로 `cards` 전체를 읽어 일괄 지급. 보유 카드에는 `ON CONFLICT`로 수량 합산

```sql
INSERT INTO user_cards(user_id, card_id, count)
SELECT :userId, id, :count
FROM cards c
ON CONFLICT (card_id, user_id)
DO UPDATE SET count = user_cards.count + EXCLUDED.count;
```

- **로컬 PostgreSQL 실험** — 동일한 JDBC 환경에서 카드 10종을 3장씩 지급
- **측정 방식** — 방식별 100회 예열 후 순서를 번갈아 500회씩 실행
- **검증 결과** — 모든 실행에서 사용자 ID, 카드 ID, 수량과 행 수 일치

| 카드 지급 SQL | 실행 횟수 / 사용자 | 중앙값 | 95백분위 |
| --- | ---: | ---: | ---: |
| 카드별 INSERT | 10회 | 2.769 ms | 4.700 ms |
| INSERT SELECT | 1회 | 0.733 ms | 1.420 ms |

- **측정 범위** — 카드 지급 SQL만 포함. 가입 처리와 기본 덱 생성 시간 제외

### 2. 게임 루프에서 전투 설정 조회 대기 제거

- **갱신 주기** — Java 서버가 50ms마다 전투 상태 갱신
- **원인** — 반경처럼 일부 마법에만 있는 설정을 찾을 때 캐시에 값이 없으면 매번 JDBC 응답 대기
- **[ParameterService](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/src/main/java/com/wordonline/server/game/service/ParameterService.java#L49-L82)** — 서버 시작 시 전체 설정을 한 번에 로드
- **누락된 설정 처리** — 전체 목록을 읽었다면 키가 없어도 추가 DB 조회 생략

```java
Map<String, Double> loaded = loadedParameters;
if (loaded != null) {
    return Optional.ofNullable(loaded.get(objectKey + "." + parameterName));
}
```

- **최초 로딩 실패** — 개별 조회로 전환하고 값이 없는 결과도 캐싱
- **설정 갱신 실패** — 새 목록을 읽을 때까지 이전 설정 유지
- **미국 서버 측정** — 캐싱 적용 후 시전 응답은 단축됐으나 재시작 직후 첫 경기 준비 시간은 증가
- **추가 변경** — 경기 준비 중 DB 조회를 기다리는 코드 제거

| 측정 항목 | 변경 전 | 캐싱 적용 | 캐싱과 조회 블로킹 제거 |
| --- | ---: | ---: | ---: |
| 시전 응답 중앙값 | 816 ms | 50 ms | 50 ms |
| 재시작 직후 첫 경기 준비 | 7.1초 | 7.9초 | 3.3초 |
| 프레임 사이 최대 간격 | 16.0초 | 97 ms | 98 ms |

- **측정 범위** — 여러 변경을 함께 적용한 서버 비교. 시전 응답은 요청부터 응답까지 걸린 시간

<a id="경기-유지"></a>

### 3. 배포 중 기존 경기 유지

- **중단 위험** — 경기 상태를 메모리에 저장하므로 컨테이너를 종료하면 진행 중인 경기도 중단
- **전환 방식** — AWS 로드 밸런서의 연결 드레이닝을 경기 단위로 적용해 신규 배정과 구버전 종료 시점 분리

![신버전이 상태 검사를 통과하면 신규 경기를 맡습니다. 구버전은 DRAINING으로 전환하고 마지막 경기가 끝나면 종료합니다.](docs/architecture/arcane-draining.svg)

- **[ServerHealthRegistry](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/src/main/kotlin/com/wordonline/matching/server/service/ServerHealthRegistry.kt#L99-L101)** — 상태 검사를 통과해도 `DRAINING` 서버는 신규 배정 후보에서 제외

```kotlin
fun availableServers(): List<Server> =
    snapshot.filter { !it.isDraining && isHealthy(it.id) }
```

### 4. 같은 목적지로 이동하는 유닛의 경로 계산 공유

- **기존 방식** — 같은 목적지로 가는 유닛마다 A* 탐색 반복
- **[Flow Field](https://github.com/Apptive-Game-Team/ArcaneCastersGame/pull/91)** — 목적지에서 다익스트라로 각 칸의 이동 비용을 계산하고 목적지 칸별로 캐싱. 장애물 배치가 바뀌면 캐시 무효화
- **224세션 부하 비교** — 직선 이동과 바위 8개를 배치한 Flow Field 환경에서 하위 10% FPS는 각각 19.57과 18.84, 메모리는 396 MiB와 412 MiB

### 5. Java 게임 서버의 Rust 전환

- **호환성** — HTTP·STOMP 메시지 형식과 DB 구조를 유지하고 Java 테스트를 Rust로 이식
- **로컬 교차 비교** — 동일한 311세션에서 Java와 Rust를 번갈아 실행. 두 구현의 하위 10% FPS는 각각 17.93과 19.99
- **메모리 사용량** — Java 501 MB, Rust 102 MB. 동일 세션 수에서 두 구현을 비교한 값

<a id="테스트"></a>

## 테스트 전략

| 테스트 | 확인하는 동작 |
| --- | --- |
| [설정 캐시 테스트](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/src/test/java/com/wordonline/server/game/service/ParameterServiceTest.java#L87-L132) | 일괄 로딩 후 개별 조회를 생략하는지, 최초 로딩과 갱신 실패 시 각각 올바른 값을 반환하는지 확인합니다. |
| [신규 경기 배정 테스트](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/src/test/kotlin/com/wordonline/matching/server/service/GameServerManagementServiceTest.kt#L90-L101) | 두 서버가 모두 상태 검사에 통과해도 `DRAINING` 서버를 제외하고 `ACTIVE` 서버에만 배정하는지 확인합니다. |

<a id="게임-서버-부하-테스트"></a>

### Java 서버 부하 테스트

- **부하 생성** — CPU와 메모리 한도를 고정하고 봇이 동시에 진행하는 경기 수 증가
- **수용량 탐색** — 마지막 성공과 첫 실패 사이를 이분 탐색해 통과 가능한 최대 경기 수 확인
- **[프레임 처리 개선](.agents/skills/game-capacity-test/SKILL.md#L172-L193)** — 충돌 후보를 프레임마다 한 번만 찾고 관전자나 구독자가 있을 때만 전송 데이터 생성. 동일 환경에서 부하 기준을 통과한 동시 경기 수가 104개에서 약 230개로 증가
- **정지 감지** — 게임 루프와 별도 스레드에서 프레임 간격과 갱신 시간 감시

| 검사 항목 | [Java 서버 부하 테스트](.agents/skills/game-capacity-test/SKILL.md)의 기본 통과 조건 |
| --- | --- |
| 세션별 프레임 속도 | 하위 10% 경계값이 15 FPS 이상 |
| 게임 루프 | 10초를 넘는 정지나 감시기에 의한 종료가 없음 |
| 메모리 | 메모리 부족에 따른 컨테이너 종료나 JVM 오류가 없음 |

<a id="시작하기"></a>

## 시작하기

### 저장소 복제

- **전체 복제** — 비공개 모듈 접근 권한 필요

```bash
git clone --recursive https://github.com/Apptive-Game-Team/ArcaneCasters.git
cd ArcaneCasters
```

- **선택 복제** — 공개된 클라이언트, 로비, DB 구조만 확인 가능. 전투 서버 실행에는 추가 모듈 필요

```bash
git clone https://github.com/Apptive-Game-Team/ArcaneCasters.git
cd ArcaneCasters
git submodule update --init client lobby database
```

- **루트만 복제한 경우** — 전체 저장소 권한 확인 후 서브모듈 초기화

```bash
git submodule update --init --recursive
```

- **로컬 서버 실행** — 루트의 [`./dev`](DEV_TOOL.md)로 테스트 환경 구성
- **빌드** — 각 모듈 디렉터리에서 개별 실행

### 주요 명령

- **Spring 백엔드** — 모듈에 포함된 Gradle Wrapper 사용

```bash
cd game        # 또는 lobby, account, admin
./gradlew test
./gradlew bootRun
```

- **웹사이트** — 로컬 개발 서버 실행

```bash
cd website
npm ci
npm run dev
```

- **Unity 프로젝트** — `client/`를 Unity `2022.3.34f1`에서 열기
- **WebGL** — Unity Editor 또는 모듈 빌드 스크립트 사용

### 로컬 테스트 환경

- **DB 복제** — `./dev`로 공유 개발 DB를 로컬 Docker의 PostgreSQL에 복제
- **초기화** — `database/migration`의 Flyway 마이그레이션 적용 후 서버를 복제본에 연결

```bash
./dev setup env     # game/.env에서 값을 가져와 .db.env를 만듭니다
./dev setup check   # Docker, 서브모듈, 포트 상태를 점검합니다
./dev db clone      # 데이터베이스를 로컬로 복제합니다
./dev server up     # game과 lobby를 복제본에 붙여 실행합니다
```

- **명령 확인** — `./dev`로 전체 목록, `./dev <명령>`으로 하위 명령 조회
- **브랜치 동기화** — `./dev branch`로 여러 서브모듈의 브랜치 일괄 변경
- **준비물과 문제 해결** — [`DEV_TOOL.md`](DEV_TOOL.md)
- **복제 주의** — `./dev db clone` 실행 전 `.db.env`와 화면에 나온 실제 DB 대상 확인. 복제본은 로컬에만 보관

### 환경 설정

- **설정 파일** — 각 모듈의 `src/main/resources/application.yml`과 선택 사항인 로컬 `.env`
- **주요 항목** — 포트, DB 접속 정보, 서비스 URL, Redis 설정, 인증 키
- **보안** — `.env`와 인증 정보 커밋 금지
- **스키마 변경** — [`database`](database/)의 `migration/`에 추가. 서비스 내부 테스트·초기화 SQL과 공통 마이그레이션 이력 분리

<a id="개발-절차"></a>

## 개발 절차

1. 변경 대상 모듈 확인
2. 해당 모듈의 `AGENTS.md`와 관련 문서 확인
3. 서브모듈 내부에서 구현 및 검증
4. 서브모듈 변경 커밋 및 푸시
5. 상위 저장소에서 변경된 서브모듈 포인터 커밋

- **서비스 간 변경** — 프로토콜과 스키마 호환성 확인 후 새 스키마에 의존하는 코드보다 먼저 DB 마이그레이션 적용

### 저장소 지침

- **모듈 소유권, Graphify, 보안과 변경 절차** — [`AGENTS.md`](AGENTS.md)
- **로컬 개발 명령** — [`DEV_TOOL.md`](DEV_TOOL.md)
