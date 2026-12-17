# ArcaneCasters

![Unity 2022.3](https://img.shields.io/badge/Unity%202022.3-222222?style=flat-square&logo=unity&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-5B912D?style=flat-square&logo=springboot&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-A34624?style=flat-square&logo=rust&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-D82C20?style=flat-square&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-1D63ED?style=flat-square&logo=docker&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)

## 프로젝트 개요

**ArcaneCasters**는 마법 카드로 덱을 구성하고 실시간으로 대전하는 멀티플레이어 게임입니다.<br>
로비 서버가 경기를 배정하고 게임 서버가 경기별 전투 상태를 관리합니다.

[게임 플레이](https://theevilent.itch.io/arcane-casters) · [시스템 구성](#한-판이-진행되는-과정) · [배포](#배포-아키텍처) · [기술 스택](#저장소-구조) · [서버 구현](#서버-구현) · [기술적 과제](#기술적-과제) · [테스트](#테스트) · [개발 환경](#시작하기)

### 핵심 특징

- **이전 카드 시스템의 일괄 지급** — PostgreSQL 쿼리 한 번으로 신규 사용자에게 카드 지급
- **실시간 전투 처리** — Java 서버에서 전투 설정을 미리 읽어 게임 루프의 DB 대기 감소
- **경기 단위 배포** — 구버전은 진행 중인 경기를 유지하고 신버전은 신규 경기를 처리

<a id="마법-카드와-조준"></a>

[마법 카드 설계](docs/magic-card.md) · [조준 표시의 모양과 크기](docs/magic-card.md#조준-indicator-문서)

<a id="한-판이-진행되는-과정"></a>

## 시스템 아키텍처

로비 서버가 매칭을 마치면 클라이언트는 배정된 게임 서버에 접속합니다.<br>
전투 중에는 게임 서버와 직접 시전 요청과 전투 상태를 주고받습니다.

```mermaid
sequenceDiagram
    participant C as Unity 클라이언트
    participant L as 로비 서버
    participant G as 게임 서버
    C->>L: 덱 선택 및 매칭 요청
    L-->>C: 경기 접속 정보
    C->>G: 경기 참가
    loop 전투
        C->>G: 마법 카드와 조준 정보 전송
        G-->>C: 전투 상태 갱신
    end
```

<a id="배포-아키텍처"></a>

## 배포 아키텍처

로비와 Java 게임 서버는 각각 독립된 Docker 이미지를 사용합니다.<br>
GitHub Actions가 테스트와 이미지 게시를 담당하고, 배포 단계에서는 서비스별로 사용할 버전을 선택해 컨테이너를 실행합니다.

```mermaid
flowchart TB
    subgraph CI["GitHub Actions · 모듈별 실행"]
        A["Gradle 테스트"] --> B["Docker 멀티 스테이지 빌드"]
        B -->|Java 게임 서버| C["PostgreSQL 마이그레이션 후 기동 검사"]
        B -->|로비 서버| D["로비 이미지"]
    end
    subgraph GHCR["GitHub Container Registry"]
        G["ac-game"]
        L["ac-lobby"]
    end
    C -->|게시| G
    D -->|게시| L
    subgraph Runtime["Docker 실행 환경"]
        R["로비 컨테이너"] -->|상태 확인 · 경기 배정| S["게임 서버 컨테이너"]
    end
    G -->|버전 선택| S
    L -->|버전 선택| R
```

| 모듈 | 이미지 구성 | 빌드 및 검증 |
| --- | --- | --- |
| 로비 서버 | [Gradle JDK 21 → Temurin JRE 21](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/Dockerfile) | [Gradle 테스트와 이미지 빌드](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/.github/workflows/docker-ci.yml) |
| Java 게임 서버 | [Gradle JDK 21 → Temurin JRE 21](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/Dockerfile) | [테스트와 부팅 검사](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/.github/workflows/docker-ci.yml) |

- **빌드와 게시** — `dev` 또는 `deploy`를 대상으로 하는 PR에서는 이미지를 빌드해 검증합니다.<br>
  `dev` 브랜치나 `v*` 태그를 푸시하면 검증을 거쳐 `linux/amd64`와 `linux/arm64` 이미지를 게시합니다.
- **실행 환경 검증** — Java 게임 서버는 [기동 검사 스크립트](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/scripts/ci/boot-check.sh)로 PostgreSQL에 Flyway 마이그레이션을 적용하고, AMD64 이미지를 실행해 `/actuator/health`가 `UP`을 반환하는지 확인합니다.
- **버전 전환** — 게임 서버를 교체할 때는 [기존 경기를 유지하는 배포 절차](#경기-유지)에 따라 새 컨테이너로 신규 경기 배정을 전환합니다.


<a id="저장소-구조"></a>

## 기술 스택과 저장소 구조

이 저장소는 클라이언트와 서버를 Git 서브모듈로 묶어 관리합니다. 각 모듈은 자체 변경 이력과 빌드 설정을 갖습니다.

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

원소 카드를 조합하던 방식에서 마법 카드 한 장을 시전하는 방식으로 변경했습니다.<br>
당시 여러 저장소의 스키마와 API 변경을 함께 관리한 과정은 [개편 계획](.plan/issues/2026-09-08-issue-23-magic-card-redesign.md)과 [전환 이슈](https://github.com/Apptive-Game-Team/WordOnline/issues/25)에 남아 있습니다.

Windows 로컬 복원본과 이전 Git 이력은 [복원 안내](MONOREPO-WINDOWS.md)를 참고하세요.

</details>

<a id="서버-구현"></a>

## 서버 주요 기능

| 기능 | 담당 모듈 | 처리 방식 |
| --- | --- | --- |
| 경기 배정 | 로비 서버 | 상태 검사에 통과한 서버 중 새 경기를 받을 수 있는 서버 선택 |
| 전투 진행 | 게임 서버 | 시전 요청을 처리하고 경기 상태를 메모리에서 갱신 |
| 전투 설정 관리 | Java 게임 서버 | 시작할 때 설정을 한 번에 읽고 변경 시 새 값으로 교체 |

`game/`은 기존 Java 서버이고 `game-rust/`는 이를 대체하기 위해 개발한 Rust 서버입니다.<br>
아래 SQL과 Java 코드는 공개된 Java 서버의 구현 이력을 기준으로 설명합니다.

<a id="기술적-과제"></a>

## 기술적 도전과 해결

### 1. 신규 사용자 카드 지급을 SQL 한 번으로 처리

[카드 초기화 코드](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/90dd225f5b25c11aeec23d0d00d3f1c4a7247814/src/main/java/com/wordonline/server/deck/service/DeckService.java#L28-L43)의 이전 버전은 카드 ID 1부터 10까지 하나씩 지정해 각 카드를 3장씩 지급했습니다.<br>
카드 종류가 늘면 지급 코드도 바꿔야 했고, 카드 수만큼 DB에 요청을 보냈습니다.

[카드 지급 쿼리](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/90dd225f5b25c11aeec23d0d00d3f1c4a7247814/src/main/java/com/wordonline/server/deck/repository/DeckRepository.java#L153-L159)에서 `cards` 테이블 전체를 지급 대상으로 선택하도록 바꿨습니다. 이미 보유한 카드는 기존 수량에 지급량을 더합니다.

```sql
INSERT INTO user_cards(user_id, card_id, count)
SELECT :userId, id, :count
FROM cards c
ON CONFLICT (card_id, user_id)
DO UPDATE SET count = user_cards.count + EXCLUDED.count;
```

**로컬 PostgreSQL 재현 실험**에서는 동일한 JDBC 환경에서 카드 10종을 3장씩 지급했습니다.<br>
각 방식으로 100회 예열한 뒤 순서를 번갈아 500회씩 실행했습니다.<br>
매번 사용자 ID, 카드 ID, 카드 수량과 행 수가 일치했습니다.

| 카드 지급 SQL | 실행 횟수 / 사용자 | 중앙값 | 95백분위 |
| --- | ---: | ---: | ---: |
| 카드별 INSERT | 10회 | 2.769 ms | 4.700 ms |
| INSERT SELECT | 1회 | 0.733 ms | 1.420 ms |

측정 범위는 카드 지급 SQL입니다. 가입 처리와 기본 덱 생성 시간은 제외했습니다.

### 2. 게임 루프에서 전투 설정 조회 대기 제거

Java 게임 서버는 50ms마다 전투 상태를 갱신합니다.<br>
일부 마법에는 반경처럼 선택적인 설정이 없습니다.<br>
조회에 성공한 값만 저장하면 누락된 설정을 찾을 때마다 게임 루프가 JDBC 응답을 기다립니다.

[ParameterService](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/src/main/java/com/wordonline/server/game/service/ParameterService.java#L49-L82)는 서버 시작 시 전체 설정을 한 번에 읽습니다.<br>
메모리에 설정 목록이 있으면 키가 없어도 DB를 다시 조회하지 않습니다.

```java
Map<String, Double> loaded = loadedParameters;
if (loaded != null) {
    return Optional.ofNullable(loaded.get(objectKey + "." + parameterName));
}
```

- **최초 로딩 실패** — 개별 조회로 전환하고 값이 없는 결과까지 캐시에 저장합니다.
- **설정 갱신 실패** — 새 목록을 읽을 때까지 기존 설정을 유지해 경기 중 빈 목록을 읽는 일을 막습니다.

**미국 서버의 단계별 측정 결과**에서 캐싱 후 시전 응답은 빨라졌지만 재시작 직후 첫 경기 준비 시간은 길어졌습니다.<br>
경기 준비 중 DB 조회가 끝날 때까지 기다리던 구간도 개선한 뒤 두 지표를 다시 비교했습니다.

| 측정 항목 | 변경 전 | 캐싱 적용 | 캐싱과 조회 블로킹 제거 |
| --- | ---: | ---: | ---: |
| 시전 응답 중앙값 | 816 ms | 50 ms | 50 ms |
| 재시작 직후 첫 경기 준비 | 7.1초 | 7.9초 | 3.3초 |
| 프레임 사이 최대 간격 | 16.0초 | 97 ms | 98 ms |

이 표는 여러 변경을 함께 적용한 서버 비교 결과입니다. 시전 응답은 요청부터 응답까지의 시간이며, 단일 SQL 실행 시간과 구분합니다.

<a id="경기-유지"></a>

### 3. 배포 중 기존 경기 유지

게임 상태는 서버 메모리에 있으므로 컨테이너를 즉시 종료하면 진행 중인 경기도 끊깁니다.<br>
AWS 로드 밸런서의 연결 드레이닝 원리를 경기 단위로 적용해 **신규 경기 배정 시점과 기존 서버 종료 시점**을 분리했습니다.

```mermaid
flowchart LR
    A["신버전 Docker 컨테이너 시작"] --> B["상태 검사 통과"]
    B --> C["신버전에 신규 경기 배정"]
    B --> D["구버전 DRAINING 전환"]
    D --> E["기존 경기만 유지"]
    E -->|남은 경기 0개| F["구버전 종료"]
```

이 배포 설계에서 로비가 맡는 역할은 구버전을 신규 배정 후보에서 제외하는 것입니다.<br>
[ServerHealthRegistry](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/src/main/kotlin/com/wordonline/matching/server/service/ServerHealthRegistry.kt#L99-L101)는 상태 검사에 성공한 서버도 `DRAINING`이면 제외합니다.

```kotlin
fun availableServers(): List<Server> =
    snapshot.filter { !it.isDraining && isHealthy(it.id) }
```

<a id="테스트"></a>

## 테스트 전략

| 테스트 | 확인하는 동작 |
| --- | --- |
| [설정 캐시 테스트](https://github.com/Apptive-Game-Team/ArcaneCastersGame/blob/293c0bbf20c721932191a93e8762824944cf630a/src/test/java/com/wordonline/server/game/service/ParameterServiceTest.java#L87-L132) | 일괄 로딩 후 개별 조회를 생략하는지, 최초 로딩과 갱신 실패 시 각각 올바른 값을 반환하는지 확인합니다. |
| [신규 경기 배정 테스트](https://github.com/Apptive-Game-Team/ArcaneCastersLobby/blob/0c9cc297481d2a8d4fa9c23a5343f72b4fe2c7cd/src/test/kotlin/com/wordonline/matching/server/service/GameServerManagementServiceTest.kt#L90-L101) | 두 서버가 모두 상태 검사에 통과해도 `DRAINING` 서버를 제외하고 `ACTIVE` 서버에만 배정하는지 확인합니다. |

<a id="게임-서버-부하-테스트"></a>

### Java 서버 부하 테스트


봇이 여러 경기를 동시에 진행하도록 하고, CPU와 메모리 제한을 고정한 상태에서 경기 수를 늘립니다.<br>
처음 실패한 뒤에는 마지막 성공과 첫 실패 사이에서 경기 수를 조정합니다.

| 검사 항목 | [Java 서버 부하 테스트](.agents/skills/game-capacity-test/SKILL.md)의 기본 통과 조건 |
| --- | --- |
| 세션별 프레임 속도 | 하위 10% 경계값이 15 FPS 이상 |
| 게임 루프 | 10초를 넘는 정지나 감시기에 의한 종료가 없음 |
| 메모리 | 메모리 부족에 따른 컨테이너 종료나 JVM 오류가 없음 |

<a id="시작하기"></a>

## 시작하기

### 저장소 복제

서브모듈을 포함해 저장소를 복제합니다. 비공개 모듈에 접근할 수 없다면 아래의 선택 복제 명령을 사용하세요.

```bash
git clone --recursive https://github.com/Apptive-Game-Team/ArcaneCasters.git
cd ArcaneCasters
```

클라이언트와 로비, 데이터베이스 구조만 살펴보려면 공개 모듈 세 개를 선택해 복제합니다. 이 구성만으로는 전투 서버를 실행할 수 없습니다.

```bash
git clone https://github.com/Apptive-Game-Team/ArcaneCasters.git
cd ArcaneCasters
git submodule update --init client lobby database
```

모든 저장소에 접근할 수 있고 루트만 복제한 상태라면 전체 서브모듈을 초기화합니다.

```bash
git submodule update --init --recursive
```

루트의 [`./dev`](DEV_TOOL.md)로 로컬 테스트 환경을 세우고 서버를 실행합니다.<br>
전체 시스템을 한 번에 빌드하는 도구는 없으며, 각 구성 요소는 해당 모듈 디렉터리에서 개별적으로 빌드합니다.

### 주요 명령

Spring 기반 백엔드 서비스는 각 모듈에 포함된 Gradle Wrapper를 사용합니다.

```bash
cd game        # 또는 lobby, account, admin
./gradlew test
./gradlew bootRun
```

웹사이트를 로컬에서 실행합니다.

```bash
cd website
npm ci
npm run dev
```

`client/`는 Unity `2022.3.34f1`에서 엽니다.<br>
WebGL 빌드는 Unity Editor 또는 모듈에 정의된 빌드 스크립트를 사용합니다.

### 로컬 테스트 환경

`./dev`는 공유 개발 데이터베이스를 로컬 Docker의 PostgreSQL로 복제합니다.<br>
이어서 `database/migration`의 Flyway 마이그레이션을 적용한 뒤 서버를 복제본에 연결합니다.

```bash
./dev setup env     # game/.env에서 값을 가져와 .db.env를 만듭니다
./dev setup check   # Docker, 서브모듈, 포트 상태를 점검합니다
./dev db clone      # 데이터베이스를 로컬로 복제합니다
./dev server up     # game과 lobby를 복제본에 붙여 실행합니다
```

`./dev`를 실행하면 사용할 수 있는 명령이 나오고, `./dev <명령>`은 그 명령의 하위 명령을 보여줍니다.<br>
여러 서브모듈에 걸친 브랜치를 한 번에 맞추는 `./dev branch`도 있습니다.

전체 사용법, 준비물, 문제 해결은 [`DEV_TOOL.md`](DEV_TOOL.md)를 참고합니다.

`./dev db clone`은 `.db.env`가 가리키는 실제 데이터베이스를 복제합니다.<br>
실행 전에 화면에 뜨는 대상을 확인하고, 복제본은 로컬에만 둡니다.

### 환경 설정

Spring 기반 백엔드 서비스는 각 모듈의 `src/main/resources/application.yml`과 선택적인 로컬 `.env` 파일에서 실행 설정을 읽습니다.<br>
서비스 포트, 데이터베이스 접속 정보, 서비스 URL, Redis 설정, 인증 키 등이 필요할 수 있습니다.

`.env` 파일과 인증 정보는 커밋하지 않습니다. 구체적인 설정은 각 모듈의 문서와 `application.yml`을 기준으로 확인합니다.

데이터베이스 스키마 변경은 [`database`](database/) 서브모듈의 `migration/`에 추가합니다.<br>
서비스 내부의 SQL 파일은 테스트, 초기 데이터, 개발 작업을 지원할 수 있지만 공통 마이그레이션 이력을 대체하지 않습니다.

<a id="개발-절차"></a>

## 개발 절차

1. 수정할 기능을 담당하는 모듈을 확인합니다.
2. 해당 모듈의 `AGENTS.md`와 관련 문서를 읽습니다.
3. 서브모듈 내부에서 구현하고 검증합니다.
4. 서브모듈 변경을 커밋하고 푸시합니다.
5. 이 저장소에서 변경된 서브모듈 포인터를 커밋합니다.

여러 서비스에 걸친 변경은 프로토콜, 스키마, 배포 호환성을 명시적으로 관리해야 합니다.<br>
새 스키마에 의존하는 코드를 배포하기 전에 데이터베이스 마이그레이션 순서를 조율합니다.

### 저장소 지침

저장소 공통 에이전트 지침, 모듈 소유권, Graphify 사용법, 보안 규칙, 서브모듈 변경 절차는 [`AGENTS.md`](AGENTS.md)를 참고합니다.<br>
루트 `./dev` 명령의 사용법은 [`DEV_TOOL.md`](DEV_TOOL.md)에 있습니다.
