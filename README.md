# ArcaneCasters

![Unity 2022.3](https://img.shields.io/badge/Unity%202022.3-222222?style=flat-square&logo=unity&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-5B912D?style=flat-square&logo=springboot&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-A34624?style=flat-square&logo=rust&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-D82C20?style=flat-square&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-1D63ED?style=flat-square&logo=docker&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)

**ArcaneCasters** — 마법 카드 15장으로 덱을 구성해 실시간으로 대전하는 멀티플레이어 게임

[게임 플레이](https://theevilent.itch.io/arcane-casters) · [아키텍처](#시스템-아키텍처) · [핵심 설계](#핵심-설계) · [시작하기](#시작하기) · [테스트](#테스트) · [저장소별 기술 스택](PROJECT.md#저장소-구조)

<a id="마법-카드와-조준"></a>
<a id="한-판이-진행되는-과정"></a>

## 시스템 아키텍처

![Unity 클라이언트와 계정·로비·게임·관리 서버, Redis와 PostgreSQL의 연결 구조](docs/architecture/arcane-system.svg)

- **경기 준비** — 계정 서버에서 로그인 → 로비에서 덱 선택과 매칭 → 게임 서버에 직접 접속
- **전투** — 손패에서 [마법 카드](docs/magic-card.md) 선택 → [경로와 범위](docs/magic-card.md#조준-indicator-문서) 확인 → 목표 위치에 시전
- **경기 종료** — 게임 서버에서 결과 저장 → 로비에 종료 알림

<a id="기술적-과제"></a>
<a id="서버-구현"></a>
<a id="경기-유지"></a>
<a id="배포-아키텍처"></a>

## 핵심 설계

![신규 경기는 새 서버에 배정하고 기존 경기는 이전 서버에서 마치는 과정](docs/architecture/arcane-draining.svg)

- **[경기 단위 배포](PROJECT.md#배포-아키텍처)** — 새 서버의 상태 확인 후 신규 경기만 전환, 기존 경기가 끝나면 이전 서버 종료
- **[마법 설정 캐시](PROJECT.md#설정-캐시)** — 설정값이 없는 경우도 캐시에 기록해 프레임마다 반복되던 DB 조회 제거
- **[경로 탐색](PROJECT.md#경로-탐색)** — 같은 목적지로 향하는 유닛끼리 이동 비용과 방향을 공유하고 장애물이 바뀌면 다시 계산

<a id="저장소-구조"></a>
<a id="개발-절차"></a>

## 시작하기

```bash
git clone https://github.com/Apptive-Game-Team/ArcaneCasters.git
cd ArcaneCasters
git submodule update --init client game lobby database
```

- **[개발 환경](PROJECT.md#시작하기)** — Unity 클라이언트와 Rust·Spring 서버 실행, 나머지 모듈 초기화
- **[로컬 테스트 환경](DEV_TOOL.md)** — Docker와 포트 확인, 로컬 DB 구성, 서버 실행

<a id="게임-서버-부하-테스트"></a>

## 테스트

- **[기능 검증](PROJECT.md#테스트)** — 덱 구성, 설정 캐시, 경로 탐색, 경기 배정과 게임 루프 감시
- **[로컬 부하 비교](PROJECT.md#게임-서버-부하-테스트)** — 311개 세션에서 Java와 Rust의 하위 10% FPS는 각각 17.93과 19.99, 메모리는 501 MB와 102 MB

---

**ArcaneCasters** · **Overview** · [Client](https://github.com/Apptive-Game-Team/ArcaneCastersClient) · [Game](https://github.com/Apptive-Game-Team/ArcaneCastersGameRust) · [Lobby](https://github.com/Apptive-Game-Team/ArcaneCastersLobby) · [Account](https://github.com/Apptive-Game-Team/AccountServer) · [Admin](https://github.com/Apptive-Game-Team/ArcaneCastersAdmin) · [Website](https://github.com/Apptive-Game-Team/theevilent) · [Database](https://github.com/Apptive-Game-Team/ArcaneCastersDatabase)
