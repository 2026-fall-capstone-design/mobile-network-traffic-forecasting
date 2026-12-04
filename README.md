# 모바일 네트워크 트래픽 예측 연구

모바일 네트워크 트래픽 데이터를 이용해 미래 트래픽을 예측하고,
모델과 입력 구성에 따른 성능을 비교하는 4인 캡스톤 연구 프로젝트입니다.
동일한 데이터와 평가 조건에서 예측 정확도와 계산 비용을 분석합니다.

Python으로 데이터를 처리하고 예측·평가한 결과를 JSON으로 저장합니다.
정적 웹은 이 결과를 읽어 시계열 차트와 모델별 지표를 보여 줍니다.

[연구 대시보드 보기](https://2026-fall-capstone-design.github.io/mobile-network-traffic-forecasting/) ·
[팀 작업 보드](https://github.com/orgs/2026-fall-capstone-design/projects/1) ·
[협업 안내](CONTRIBUTING.md)

## 공통 연구 기준

연구 비교는 2026-10-23 개정된 **Milan-900-10min v1.2**를 사용합니다.

| 항목 | 기준 |
| --- | --- |
| 데이터 | 밀라노 중심 900셀의 Internet activity, 현지 2013년 11월, 10분 간격 |
| 예측 | 대상 셀의 직전 8개 관측으로 다음 10분 값 1개 |
| 분할 | 첫 20일 영역 학습, 뒤 10일 영역을 검증·평가에 재사용; 실제 타깃 경계는 공통 규약 적용 |
| 전처리 | 전체 30일 셀별 min-max, 보간 없이 공통 유효 창 사용, 원 배열·계수·지표는 float64 |
| 평가 | 원 척도 micro MAPE(%)·micro MAE 우선, macro MAPE(%)·macro MAE도 필수, 시드 53·54·55 |

평가 타깃은 검증 타깃의 부분집합이며 `independent_test=false`로 기록합니다.
제공 절차에 맞춘 재현 비교로 해석하고, 기존 20/5/5 조건의 점수는 당시 기준과 함께 보존합니다.

[공통 실험 규약](docs/research-protocol.md) → [데이터 준비](data/README.md) →
[결과 교환 형식](docs/experiment-results.md) → [실험 기록 양식](docs/progress/README.md) 순서로 확인합니다.
새 실험 전에 [과거 시도 색인](docs/research/prior-attempts.md),
[연구기록 안내](docs/research/README.md)와
[643–773번 GECOS 후속 연구 요약](docs/research/gecos-0643-0773-summary.md)을 확인합니다.

## 밀라노 900셀 연구 대시보드

밀라노 900셀의 10분 뒤 통신 활동량을 연구기록 1426의 최종 하이브리드와 기록 1009의 GECOS 기준선으로 비교합니다. 두 모델은 같은 1,427개 시각, 유효 관측·예측 1,283,738쌍을 사용합니다.

| 모델 | micro MAPE | micro MAE | macro MAPE | macro MAE |
| --- | ---: | ---: | ---: | ---: |
| 최종 하이브리드 | 8.9497% | 27.8014 | 8.9540% | 27.7958 |
| GECOS 기준선 · 세 예측값의 평균 | 11.0196% | 29.6401 | 11.0244% | 29.6336 |

셀을 고르면 실제값·예측값·오차가 나타납니다. 격자 지도에서는 같은 시각의 여러 셀을 비교할 수 있습니다. 밀라노 시각 11월 28일 10:50의 셀 5341은 실제 10.73, 하이브리드 예측 23.61, GECOS 예측 24.51입니다.
전체 지표의 평가 범위는 셀이나 표시 구간을 변경해도 유지됩니다. 실험 선택기에서 [기존 합성 예제](docs/demo-protocol.md)도 열 수 있습니다.

[모델과 실험 경과](docs/research/gecos-0975-1439-summary.md) · [데이터 형식과 검산 방법](docs/web-data-contract.md)

## 빠른 시작

Git과 [uv](https://docs.astral.sh/uv/getting-started/installation/)를 준비합니다.
프로젝트 Python 버전은 [.python-version](.python-version)의 **3.12.13**이며,
CI는 uv **0.11.28**을 사용합니다.

### 1. 저장소와 실행 환경 준비

```bash
git clone https://github.com/2026-fall-capstone-design/mobile-network-traffic-forecasting.git
cd mobile-network-traffic-forecasting
uv sync --locked
```

`uv sync --locked`는 `uv.lock`에 기록된 의존성으로 `.venv`를 구성합니다.
아래 명령도 저장소 최상위 폴더에서 실행합니다.

### 2. 대시보드 열기

```bash
uv run --locked python -m http.server 8000 --bind 127.0.0.1 --directory web
```

[http://localhost:8000](http://localhost:8000)에서 확인합니다.
저장소에 예측 결과가 포함되어 있어 바로 화면을 열 수 있습니다.
서버를 종료할 때는 터미널에서 `Ctrl+C`를 누릅니다.

### 3. 예측·평가 과정 실행하기

```bash
uv run --locked python -m traffic_forecasting demo --config configs/demo.yaml --output artifacts/demo-preview
uv run --locked python -m traffic_forecasting check-data --directory artifacts/demo-preview
```

`artifacts/demo-preview/`에 결과 목록, 평가 지표, 셀별 예측 JSON이 생성됩니다.
웹에 표시할 결과를 갱신하는 방법은 [데이터 안내](data/README.md)에 있습니다.

## 저장소 구조

```text
src/traffic_forecasting/
├── data/          # 관측 데이터 읽기와 시간 검증
├── forecasting/   # 예측값 생성
├── evaluation/    # 평가 지표 계산
└── export/        # JSON 내보내기와 검증
configs/           # 실행 설정
data/              # 입력 데이터와 준비 안내
schemas/           # 웹 결과의 JSON Schema
scripts/           # 예제 생성과 재현성 검사
tests/             # 자동 테스트
web/               # 정적 웹과 표시할 결과
docs/              # 실험 규약과 팀 기록
.github/           # CI·배포, 이슈·PR 템플릿
```

## 작업별 안내

| 하려는 작업 | 문서 |
|---|---|
| 브랜치 생성, 검사, PR 작성·병합 | [협업 안내](CONTRIBUTING.md) |
| 입력 데이터 준비, 예제 재생성 | [데이터 안내](data/README.md) |
| 연구용 실험 조건 설정, 모델 비교, 지표 해석 | [공통 실험 규약](docs/research-protocol.md) |
| TabICL의 과거 시도·실패·정정과 재사용 근거 확인 | [연구기록 아카이브](docs/research/README.md) |
| 팀 간 연구 결과 전달 | [결과 교환 형식](docs/experiment-results.md) |
| 문서 제목·표·근거 표기 통일 | [문서 작성 기준](docs/document-style.md) |
| 연구·합성 예측 결과를 웹에 연결 | [웹 데이터 규약](docs/web-data-contract.md) |
| 화면 수정, 로컬 확인, 배포 | [웹 개발 안내](web/README.md) |
| 역할 분담, 실험·회의 결과 기록 | [진행 기록 안내](docs/progress/README.md) |
| 프로젝트 구성의 결정 배경 확인 | [주요 결정](docs/decisions.md) |
