# ArcaneCasters

![Unity 2022.3](https://img.shields.io/badge/Unity%202022.3-222222?style=flat-square&logo=unity&logoColor=white)
![C#](https://img.shields.io/badge/C%23-512BD4?style=flat-square&logo=dotnet&logoColor=white)
![WebGL](https://img.shields.io/badge/WebGL-990000?style=flat-square&logo=webgl&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Thymeleaf](https://img.shields.io/badge/Thymeleaf-005F0F?style=flat-square&logo=thymeleaf&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![Lua](https://img.shields.io/badge/Lua-2C2D72?style=flat-square&logo=lua&logoColor=white)

![Rust](https://img.shields.io/badge/Rust-A34624?style=flat-square&logo=rust&logoColor=white)
![Tokio](https://img.shields.io/badge/Tokio-222222?style=flat-square)
![Axum](https://img.shields.io/badge/Axum-314856?style=flat-square)
![SQLx](https://img.shields.io/badge/SQLx-784823?style=flat-square)
![WebSocket](https://img.shields.io/badge/WebSocket-35495E?style=flat-square)
![STOMP](https://img.shields.io/badge/STOMP-475569?style=flat-square)

![Java 21](https://img.shields.io/badge/Java%2021-BA5315?style=flat-square&logo=openjdk&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-7F52FF?style=flat-square&logo=kotlin&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-5B912D?style=flat-square&logo=springboot&logoColor=white)
![Spring WebFlux](https://img.shields.io/badge/Spring%20WebFlux-327446?style=flat-square&logo=spring&logoColor=white)
![Spring Security](https://img.shields.io/badge/Spring%20Security-528321?style=flat-square&logo=springsecurity&logoColor=white)
![Gradle](https://img.shields.io/badge/Gradle-02303A?style=flat-square&logo=gradle&logoColor=white)

![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-D82C20?style=flat-square&logo=redis&logoColor=white)
![R2DBC](https://img.shields.io/badge/R2DBC-27796B?style=flat-square)
![Spring Data JPA](https://img.shields.io/badge/Spring%20Data%20JPA-528321?style=flat-square&logo=spring&logoColor=white)
![Flyway](https://img.shields.io/badge/Flyway-CC0200?style=flat-square&logo=flyway&logoColor=white)
![Prometheus](https://img.shields.io/badge/Prometheus-C44324?style=flat-square&logo=prometheus&logoColor=white)

![Docker](https://img.shields.io/badge/Docker-1D63ED?style=flat-square&logo=docker&logoColor=white)
![NGINX](https://img.shields.io/badge/NGINX-009639?style=flat-square&logo=nginx&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)
![GHCR](https://img.shields.io/badge/GHCR-24292F?style=flat-square&logo=github&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

## 프로젝트 개요

**ArcaneCasters** — 마법 카드로 덱을 구성해 실시간으로 대전하는 멀티플레이어 게임

[게임 플레이](https://theevilent.itch.io/arcane-casters) · [시스템 구성](#한-판이-진행되는-과정) · [배포](#배포-아키텍처) · [기술 스택](#저장소-구조) · [핵심 설계](#핵심-설계) · [테스트](#테스트) · [개발 환경](#시작하기)

### 핵심 특징

- **덱 구성** — 전투에서 사용할 마법 카드 15장 선택
- **마법 시전** — 손패에서 마법을 고르고 전장에서 목표 위치를 지정해 시전
- **조준 표시** — 마법에 따라 투사체의 경로나 효과가 닿는 범위를 미리 표시

<a id="마법-카드와-조준"></a>

[마법 카드 설계](docs/magic-card.md) · [조준 표시의 모양과 크기](docs/magic-card.md#조준-indicator-문서)

<a id="한-판이-진행되는-과정"></a>

## 시스템 아키텍처

![Unity 클라이언트와 계정·로비·게임·관리 서버, Redis, 계정 전용 DB와 공용 게임 DB의 연결 구조](docs/architecture/arcane-system.svg)

- **인증** — 계정 서버에서 로그인과 토큰 갱신 처리. 계정 정보는 전용 PostgreSQL에 저장
- **매칭** — 로비 서버가 Redis에서 대기열과 매칭 티켓을 관리하고 [경기 생성](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/src/main/kotlin/com/wordonline/matching/session/service/LegacyGameMatchService.kt#L175-L193) 후 접속 주소 전달
- **전투** — Unity가 Rust 게임 서버와 WebSocket으로 직접 통신. [경기 종료 시 로비에 알림](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/src/lobby/client/lobby_session_client.rs#L53-L80)
- **운영** — 로비·게임·관리 서버가 게임 DB를 공유하고, 관리 서버에서 설정 변경 후 게임 서버에 캐시 무효화 요청

<a id="배포-아키텍처"></a>

## 배포 아키텍처

![공식 웹사이트와 Unity 빌드의 배포 채널, GHCR을 통한 WebGL 및 서버별 이미지 게시, Redis 실행과 두 PostgreSQL DB의 마이그레이션](docs/architecture/arcane-deploy.svg)

- **공식 웹사이트** — React·Vite 빌드 결과물(`dist`)을 배포하는 [Vercel 설정](https://github.com/Apptive-Game-Team/theevilent/blob/7964b52121852624a5cc959369c34983275966cb/vercel.json)
- **Unity 클라이언트** — WebGL·데스크톱 빌드를 [itch.io](https://github.com/Apptive-Game-Team/ArcaneCastersClient/blob/7e46127850c08e7319a2f11fea5f95c5668834a4/.github/workflows/deploy-itch.yml)와 [GitHub Releases](https://github.com/Apptive-Game-Team/ArcaneCastersClient/blob/7e46127850c08e7319a2f11fea5f95c5668834a4/.github/workflows/release.yml)에 게시. Android는 배포 조건 충족 시 [Google Play 내부 테스트](https://github.com/Apptive-Game-Team/ArcaneCastersClient/blob/7e46127850c08e7319a2f11fea5f95c5668834a4/.github/workflows/release-android.yml)에 등록
- **컨테이너** — GitHub Actions에서 서비스별 이미지를 GHCR에 게시한 뒤 실행 환경에서 버전을 선택

### 게임 서버의 경기 단위 블루·그린 배포

게임 서버가 경기 상태를 메모리에 보관하므로 배포 중에도 기존 경기의 연결을 유지해야 합니다.

![신버전이 상태 검사를 통과하면 로비에서 신규 경기를 배정하고, 구버전은 DRAINING 상태로 기존 경기를 마친 뒤 종료하는 과정](docs/architecture/arcane-draining.svg)

- **[신버전 기동](https://github.com/Apptive-Game-Team/ArcaneCastersInfra/blob/14afa5e6f2a08f82978b09c34ddf9653d4b37500/swap.sh#L365-L384)** — 빈 슬롯에 새 컨테이너를 실행하고 상태 검사에 실패하면 기존 서버 유지
- **[배정 전환](#경기-유지)** — 로비에서 신규 경기만 신버전에 배정
- **[구버전 종료](https://github.com/Apptive-Game-Team/ArcaneCastersInfra/blob/14afa5e6f2a08f82978b09c34ddf9653d4b37500/swap.sh#L247-L275)** — 마지막 경기가 끝나면 종료. 일반 배포에서는 대기 시간 초과 시 남은 경기도 중단될 수 있음
- **예외** — [Rust 전용 개발 환경](https://github.com/Apptive-Game-Team/ArcaneCastersInfra/blob/14afa5e6f2a08f82978b09c34ddf9653d4b37500/slots/dev-game-rust.yml)은 단일 컨테이너로 실행

<details>
<summary>서비스별 Docker 이미지와 DB 배포 설정</summary>

| 모듈 | 이미지 구성 | 게시 워크플로 |
| --- | --- | --- |
| WebGL | [NGINX · Unity WebGL 정적 파일](https://github.com/Apptive-Game-Team/ArcaneCastersClient/blob/7e46127850c08e7319a2f11fea5f95c5668834a4/deploy/web/Dockerfile) | [`arcanecasters-play`](https://github.com/Apptive-Game-Team/ArcaneCastersClient/blob/7e46127850c08e7319a2f11fea5f95c5668834a4/.github/workflows/deploy-test.yml) |
| 로비 서버 | [Gradle · JDK 21 → JRE 21](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/Dockerfile) | [`ac-lobby`](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/.github/workflows/docker-ci.yml) |
| 게임 서버 | [cargo-chef → Distroless (nonroot)](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/Dockerfile) | [`ac-game-rust`](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/.github/workflows/docker-ci.yml) |
| 관리 서버 | [Gradle · JDK 21 → JRE 21](https://github.com/Apptive-Game-Team/ArcaneCastersAdmin/blob/341b5cf35db10ec27acf6d4a1ff68da87d32221d/Dockerfile) | [`ac-admin`](https://github.com/Apptive-Game-Team/ArcaneCastersAdmin/blob/341b5cf35db10ec27acf6d4a1ff68da87d32221d/.github/workflows/docker-ci.yml) |
| 계정 서버 | [JDK 21 → JRE 21](https://github.com/Apptive-Game-Team/AccountServer/blob/c8b57867c3e9e613f557e80dc8becff8db6c051a/Dockerfile) | [`account-server`](https://github.com/Apptive-Game-Team/AccountServer/blob/c8b57867c3e9e613f557e80dc8becff8db6c051a/.github/workflows/docker-ci.yml) |

- **게임 DB** — [`dev`](https://github.com/Apptive-Game-Team/ArcaneCastersDatabase/blob/ec94f7d1884fe2aaf4c6047aa08693dc1e2495e2/.github/workflows/dev_migration.yml)와 [`deploy`](https://github.com/Apptive-Game-Team/ArcaneCastersDatabase/blob/ec94f7d1884fe2aaf4c6047aa08693dc1e2495e2/.github/workflows/migration.yml) 브랜치에 푸시할 때 GitHub Actions가 환경별 Flyway 마이그레이션 실행
- **계정 DB** — 계정 서버 기동 시 [`AccountFlywayConfig`](https://github.com/Apptive-Game-Team/AccountServer/blob/c8b57867c3e9e613f557e80dc8becff8db6c051a/src/main/java/com/wordonline/account/config/database/AccountFlywayConfig.java)에서 전용 스키마 갱신
- **Redis** — 로비 서버의 매칭 대기열과 티켓 저장용 [Docker Compose 구성](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/docker-compose-redis.yml)

**Rust 게임 서버 빌드**

- **PR 검증** — `cargo test --workspace --locked` 실행 후 AMD64 이미지 빌드
- **태그** — `dev` 브랜치는 `dev`, `deploy` 브랜치는 `latest`, 릴리스 태그는 버전 번호로 AMD64·ARM64 이미지 게시

</details>

<a id="저장소-구조"></a>

## 기술 스택과 저장소 구조

- **Git 서브모듈** — 클라이언트와 서버별로 변경 이력과 빌드 설정 관리

| 경로 | 역할 | 기술 및 참고 자료 |
| --- | --- | --- |
| [`client/`](client/) | 게임 클라이언트, UI, 씬 흐름, WebGL 빌드 | Unity 2022.3.34f1, C# |
| [`game/`](game/) | 경기 생성, 실시간 전투 처리, WebSocket 통신 | Rust, Tokio, SQLx, PostgreSQL |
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

<a id="기술적-과제"></a>

## 핵심 설계

<a id="경기-유지"></a>

### 1. 신규 경기 배정 중단과 서버 종료 분리

- **[드레이닝 요청](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/src/server/controller/server_state_controller.rs#L56-L70)** — AWS의 연결 드레이닝을 경기 단위로 적용해 구버전을 `DRAINING`으로 전환
- **[ServerHealthRegistry](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/src/main/kotlin/com/wordonline/matching/server/service/ServerHealthRegistry.kt#L99-L101)** — 기존 경기를 처리하는 서버도 상태 검사에 통과하므로 신규 배정 시 드레이닝 여부를 별도로 확인

```kotlin
fun availableServers(): List<Server> =
    snapshot.filter { !it.isDraining && isHealthy(it.id) }
```

- **[Rust 서버 종료 조건](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/src/server/service/server_status_tracker.rs#L55-L68)** — 진행 중인 경기가 0개이고 서버가 `DRAINING`일 때만 종료
- **[상태 전환 테스트](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/tests/server_status_tracker.rs#L87-L109)** — 빈 `ACTIVE` 서버는 유지하고, 종료한 서버는 `INACTIVE`로 기록하는지 검증

### 2. 값이 없는 마법 설정의 반복 조회 방지

![반경 설정이 없는 마법을 매 프레임 조회할 때의 DB 접근 비교](docs/architecture/arcane-cache.svg)

- **원인** — 일부 마법은 반경 설정이 없어 조회에 성공한 값만 캐싱하면 매 프레임 같은 쿼리 실행
- **[설정 캐시](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/data/src/game/parameter_service.rs#L71-L81)** — 시작할 때 전체 설정을 읽고, 목록에 없는 키는 추가 쿼리 없이 `Some(None)` 반환
- **[갱신 실패 처리](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/data/src/game/parameter_service.rs#L38-L61)** — 최초 로딩 실패 시 개별 조회 결과와 누락 여부를 캐싱. 갱신 실패 시 기존 목록 유지

```rust
let key = game_object.to_lowercase();
if let Some(loaded) = self.loaded_map() {
    return Some(loaded.get(&format!("{key}.{parameter}")).copied());
}
```

### 3. 같은 목적지로 이동하는 유닛의 경로 계산 공유

![두 유닛이 목적지 G까지의 이동 비용과 방향을 공유하는 예시](docs/architecture/arcane-field.svg)

- **[Flow Field](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/sim/src/game/domain/object/component/mob/pathfinder/flow_field.rs#L92-L128)** — 유닛마다 경로를 탐색하는 비용을 줄이기 위해 목적지에서 다익스트라 알고리즘으로 각 칸의 이동 비용을 한 번에 계산
- **[캐시 재사용](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/sim/src/game/domain/object/component/mob/pathfinder/flow_field_navigation.rs#L276-L282)** — 같은 칸으로 이동하는 유닛이 계산 결과를 공유하고 [장애물 배치가 바뀌면](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/sim/src/game/domain/object/component/mob/pathfinder/flow_field_navigation.rs#L172-L203) 캐시 초기화

```rust
fn field_for(&self, grid: &NavigationGrid, goal_cell: i32) -> Rc<FlowField> {
    self.fields_by_goal_cell
        .borrow_mut()
        .entry(goal_cell)
        .or_insert_with(|| Rc::new(FlowField::toward(grid, goal_cell)))
        .clone()
}
```

<a id="테스트"></a>

## 테스트 전략

| 테스트 | 확인하는 동작 |
| --- | --- |
| [덱 검증](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/tests/session_creation_reads.rs#L104-L149) | [로비 덱 우선 적용](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/src/deck/service/deck_service.rs#L50-L61), [카드 수와 마법 ID 검증](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/src/deck/service/deck_service.rs#L63-L97) |
| [설정 캐시](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/data/src/game/parameter_service.rs#L207-L250) | 일괄 조회와 개별 조회 전환, 갱신 실패 시 기존 값 유지 |
| [경로 탐색](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/sim/tests/flow_field_navigation.rs#L388-L455) | 다리 경유, 지형 변경, 공중 유닛의 직선 이동 |
| [게임 루프 감시](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/tests/game_loop_watchdog.rs#L54-L99) | 멈춘 경기만 종료하고 정상 경기의 프레임 속도 보고 |
| [신규 경기 배정](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/src/test/kotlin/com/wordonline/matching/server/service/GameServerManagementServiceTest.kt#L90-L101) | 두 서버 모두 정상일 때 `DRAINING`을 제외하고 `ACTIVE`에만 배정 |

<a id="게임-서버-부하-테스트"></a>

### Java·Rust 게임 서버 부하 비교

- **게임 서버** — [Rust 구현](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust) · [이전 Java 구현](https://github.com/Apptive-Game-Team/ArcaneCastersGame)
- **호환성** — HTTP·STOMP 메시지 형식과 DB 구조를 유지하고 Java 테스트를 Rust로 이식
- **로컬 부하 테스트** — 311세션에서 Java와 Rust를 번갈아 실행

| 측정 항목 | Java | Rust |
| --- | ---: | ---: |
| 하위 10% FPS | 17.93 | 19.99 |
| 메모리 사용량 | 501 MB | 102 MB |

### 이전 구현의 성능 측정 기록

<details>
<summary>이전 Java 서버의 카드 일괄 지급과 SQL 측정 결과</summary>

- **개편 전 [카드 초기화 코드](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/90dd225f5b25c11aeec23d0d00d3f1c4a7247814/src/main/java/com/wordonline/server/deck/service/DeckService.java#L28-L43)** — 카드 ID 1부터 10까지 직접 지정해 종류별로 3장씩 지급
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

</details>

<details>
<summary>Java 서버의 설정 캐싱과 부하 테스트</summary>

- **미국 서버** — 캐싱 적용 후 첫 경기 준비가 늦어져 경기 준비 중 DB 응답을 기다리는 코드 제거

| 측정 항목 | 변경 전 | 캐싱 적용 | 캐싱과 조회 블로킹 제거 |
| --- | ---: | ---: | ---: |
| 시전 응답 중앙값 | 816 ms | 50 ms | 50 ms |
| 재시작 직후 첫 경기 준비 | 7.1초 | 7.9초 | 3.3초 |
| 프레임 사이 최대 간격 | 16.0초 | 97 ms | 98 ms |

- **측정 범위** — 여러 변경을 함께 적용해 각 변경의 효과는 분리하지 않음

### Java 서버 부하 테스트

- **부하 생성** — CPU와 메모리 한도를 고정하고 봇이 동시에 진행하는 경기 수 증가
- **수용량 탐색** — 마지막 성공과 첫 실패 사이를 이분 탐색해 통과 가능한 최대 경기 수 확인
- **[프레임 처리 개선](.agents/skills/game-capacity-test/SKILL.md#L172-L193)** — 충돌 후보를 프레임마다 한 번만 찾고 관전자나 구독자가 있을 때만 전송 데이터 생성. 동일 환경에서 부하 기준을 통과한 동시 경기 수가 104개에서 약 230개로 증가
- **정지 감지** — 게임 루프와 별도 스레드에서 프레임 간격과 갱신 시간 감시

| 검사 항목 | [기본 통과 조건](.agents/skills/game-capacity-test/SKILL.md) |
| --- | --- |
| 세션별 프레임 속도 | 하위 10% 경계값이 15 FPS 이상 |
| 게임 루프 | 10초를 넘는 정지나 감시기에 의한 종료가 없음 |
| 메모리 | 메모리 부족에 따른 컨테이너 종료나 JVM 오류가 없음 |

- **[경로 탐색 비교](https://github.com/Apptive-Game-Team/ArcaneCastersGame/pull/91)** — 224세션에서 직선 이동과 바위 8개를 배치한 Flow Field 비교. 하위 10% FPS는 각각 19.57과 18.84, 메모리는 396 MiB와 412 MiB

</details>

<a id="시작하기"></a>

## 시작하기

### 저장소 복제

- **전체 복제** — 비공개 모듈 접근 권한 필요

```bash
git clone --recursive https://github.com/Apptive-Game-Team/ArcaneCasters.git
cd ArcaneCasters
```

- **선택 복제** — 클라이언트, 게임 서버, 로비, DB 모듈만 초기화

```bash
git clone https://github.com/Apptive-Game-Team/ArcaneCasters.git
cd ArcaneCasters
git submodule update --init client game lobby database
```

- **루트만 복제한 경우** — 전체 저장소 권한 확인 후 서브모듈 초기화

```bash
git submodule update --init --recursive
```

- **빌드** — 각 모듈 디렉터리에서 개별 실행

### 주요 명령

- **게임 서버** — Rust stable과 Cargo 사용. 실행 전 `game/.env`에 로컬 DB와 서비스 설정 준비

```bash
cd game
cargo test --workspace --locked
cargo run --locked -p ac-game-server --bin ac-game
```

- **Spring 백엔드** — 모듈에 포함된 Gradle Wrapper 사용

```bash
cd lobby       # 또는 account, admin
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

- **게임 서버** — [프로세스 환경 변수와 로컬 설정](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust/blob/03ece89ac7f6021458ac94eeb1dcaf254d0e956f/crates/server/src/config/property_source.rs#L35-L48) 중 환경 변수 우선 적용
- **Spring 서비스** — 각 모듈의 `src/main/resources/application.yml`과 선택 사항인 로컬 `.env`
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
