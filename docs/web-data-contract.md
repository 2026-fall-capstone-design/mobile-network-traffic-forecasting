# 웹 데이터 규약

뷰어는 [실험 목록](../web/data/catalog.json)의 기본 실행을 엽니다. 각 항목의 `path`는 목록 파일을 기준으로 해석하며, 개별 실행의 데이터 경로는 그 실행의 manifest를 기준으로 해석합니다.

## 연구기록 1426

[실행 명세](../web/data/research/gecos-r30-1426/manifest.json)는 밀라노 900셀의 10분 앞 예측을 제공합니다. 배열의 기준 키는 원래 셀 ID와 타깃 구간 시작 시각(UTC 밀리초)입니다. 화면의 밀라노 시각은 `Europe/Rome`으로 변환합니다.

| 파일 | 읽는 시점과 내용 |
| --- | --- |
| `time-axis.json` | 실행을 열 때 읽는 공통 타깃 시각 1,427개. UTC 2013-11-21 01:10부터 2013-11-30 22:50까지 600,000ms 간격 |
| `metrics.json` | 전체 유효 쌍의 micro MAPE·MAE와 셀별 동일 가중 macro MAPE·MAE |
| `cells.json` | 셀 ID·행·열, 셀별 유효 수·MAE·MAPE. 이 목록 순서가 지도 파일의 셀 축 |
| `series/<id>.json` | 선택한 셀의 실제값·예측값·유효 여부. 세 배열의 같은 인덱스가 같은 타깃 시각 |
| `grid/<block>.bin` | 지도용 6개 시각 단위 블록. 마지막 블록은 남은 시각만 포함. 각 시각·셀 순으로 실제값, 예측값을 little-endian float64 두 개로 저장 |

시계열과 지도는 같은 평가 배열에서 생성합니다. JSON의 `null`과 지도 파일의 NaN이 결측을 나타냅니다. 무효 창 562개 가운데 374개는 타깃 관측이 남아 있어 실제값만 표시합니다. 나머지 188개는 관측도 비어 있습니다. 음수 예측 68개는 원래 부호를 유지합니다.

### 평가와 검산

- 유효 쌍 1,283,738개에서 원 활동량 기준 절대오차와 절대백분율오차를 계산합니다. MAPE는 양수 타깃만 사용하며 퍼센트로 표시합니다. 기록 1426에서는 유효한 타깃이 모두 양수입니다.
- micro는 유효한 셀·시점 쌍을 같은 비중으로, macro는 각 셀에서 구한 평균을 셀당 같은 비중으로 집계합니다. 검증과 평가 타깃이 겹치므로 `independent_test=false`입니다.
- `check-data --site web`은 배포 파일만으로 검산합니다. 원본 NPZ로 다시 내보내는 명령은 [데이터 준비](../data/README.md#연구기록-1426-웹-파일-생성)에 있습니다.

## 연구기록 1009와 모델 비교

같은 밀라노 실험의 `comparison_path`는 `catalog.json`을 기준으로 [비교 명세](../web/data/research/gecos-r30-1426/baseline/comparison.json)를 가리킵니다. 명세에는 모델 ID, 기록 번호, 전체·셀별 지표, 시드별 점수와 출처가 들어 있습니다. 실제값, 시각, 셀 순서, 유효 마스크는 기록 1426과 공유합니다.

| 비교 명세 기준 경로 | 내용 |
| --- | --- |
| `cells.json` | 공통 셀 ID 순서의 앙상블 MAE·MAPE와 유효 표본 수 |
| `series/{cell_id}.bin` | 셀 한 곳의 1,427개 예측을 시간 순으로 저장한 little-endian float64 배열 |
| `grid/{block}.bin` | 같은 예측을 6개 시각씩 시간·셀 순서로 저장한 float64 배열. 마지막 블록은 5개 시각 |

시드별 micro MAPE의 평균은 **11.0544%**입니다. 지도와 차트에는 각 셀·시각에서 세 시드의 예측을 평균한 값을 사용하며, 이 예측선의 micro MAPE는 **11.0196%**입니다. 무효 시각의 예측은 두 레이아웃 모두 NaN으로 저장합니다. 데이터 검사는 시계열·지도 바이트 일치, 원래 예측 배열의 SHA-256, 셀별·전체 지표를 확인합니다. 원 논문의 900셀 수치는 별도로 출처를 표시합니다. [GECOS 논문 Table IV](https://eprints.gla.ac.uk/362429/1/362429.pdf#page=11)

## Standalone TabICLv2 비교 모델

`additional_comparison_paths`는 같은 실험에 추가할 비교 명세의 목록입니다. Standalone 모델은 `standalone/comparison.json`과 기존 기준선과 같은 단일 채널 바이너리 레이아웃을 사용합니다. 실제값, 시각, 유효 마스크는 기록 1426과 공유합니다. 별도 연구기록 번호를 부여하지 않고 configuration, seed별 CSV SHA-256, ensemble NPZ SHA-256 및 예측 배열 SHA-256을 기록합니다. 세 seed의 원 단위 예측을 산술평균한 뒤 지표를 계산하며, seed 지표의 평균과 구분합니다. 차트는 선택한 비교 모델과 hybrid를 함께 표시하고 hybrid 선택 시 기존 GECOS baseline과 비교합니다. 지도와 오차 및 KPI는 선택한 모델을 따릅니다.

## 합성 데모 v1

다음 규약은 [1시간 합성 데모](demo-protocol.md)의 `schema_version: "1.0"`에 적용합니다.

### 데모 파일 구조와 읽는 순서

```text
web/data/
├── manifest.json
├── metrics/
│   └── <run_id>.json
└── predictions/
    └── <run_id>/
        └── <model_id>/
            └── <cell_id>.json
```

1. 웹이 `manifest.json`에서 데이터 설명과 실험 목록을 읽습니다.
2. 선택한 실험의 `metrics_path`에서 모델별 지표를 읽습니다.
3. 선택한 모델·셀의 `series[].path`에서 실제값과 예측값을 읽습니다.

경로는 모두 **manifest 파일이 있는 폴더 기준**입니다.
예를 들어 `metrics/synthetic-demo-v1.json`으로 기록합니다.
외부 URL, 절대 경로, 상위 폴더를 가리키는 `..`는 사용할 수 없습니다.

## 1. manifest.json

실제 예제는 [현재 manifest](../web/data/manifest.json)에서 확인할 수 있습니다.
최상위 필드는 `schema_version`, `dataset`, `runs`입니다.

### 데이터 정보: dataset

| 필드 | 내용 |
|---|---|
| `id` | 데이터 식별자 |
| `kind` | 합성 데이터는 `synthetic`, 실제 데이터는 `real` |
| `unit` | 관측값의 단위. 차트 축과 실험 정보에 표시 |
| `timezone` | `UTC` |
| `description` | 데이터와 결과를 이해하는 데 필요한 설명 |

하나의 manifest는 하나의 데이터 설명을 공유합니다.
서로 다른 데이터셋을 한 목록에서 선택하게 하려면 데이터 정보 구조와 웹 로직을 함께 확장합니다.

### 실험 정보: runs[]

| 필드 | 내용 |
|---|---|
| `id` | 실험 식별자. 지표·예측 파일의 `run_id`와 일치 |
| `label` | 웹에 표시할 실험 이름 |
| `test_start`, `test_end` | 평가 대상 시각의 시작·끝. 양 끝을 포함 |
| `generated_at` | 결과를 생성한 시각 |
| `provenance` | 실행 코드·입력·설정 정보 |
| `metrics_path` | 모델별 지표 파일 경로 |
| `models` | 비교 모델 목록 |

### 실행 정보: provenance

| 필드 | 내용 |
|---|---|
| `commit` | 생성 당시 Git 커밋 SHA. 확인할 수 없으면 `null` |
| `dirty` | 생성 당시 미커밋 변경 여부. 확인할 수 없으면 `null` |
| `python` | 실행한 Python 버전 |
| `data_sha256` | 입력 파일의 SHA-256 |
| `config_sha256` | 실행 설정 파일의 SHA-256 |

### 모델과 셀: models[]

| 필드 | 내용 |
|---|---|
| `id` | 모델 식별자. 지표·예측 파일의 `model_id`와 일치 |
| `label` | 웹에 표시할 모델 이름 |
| `series[].cell_id` | 셀 식별자 |
| `series[].path` | 해당 셀의 예측 JSON 경로 |

위 필드는 모두 필수입니다. 데이터·실험·모델·셀 식별자에는 영문, 숫자, `_`, `-`를 사용합니다.
v1 스키마는 정의되지 않은 추가 필드를 허용하지 않으므로,
새 메타데이터가 필요하면 스키마와 읽는 코드를 함께 수정합니다.

## 2. 셀별 예측 파일

다음은 형식을 설명하기 위한 2개 시점의 예시입니다.

```json
{
  "schema_version": "1.0",
  "run_id": "example-run",
  "model_id": "example-model",
  "cell_id": "1001",
  "points": [
    {
      "origin_time": "2026-01-03T23:00:00Z",
      "timestamp": "2026-01-04T00:00:00Z",
      "actual": 10,
      "predicted": 9
    },
    {
      "origin_time": "2026-01-04T00:00:00Z",
      "timestamp": "2026-01-04T01:00:00Z",
      "actual": 12,
      "predicted": 11
    }
  ]
}
```

| 필드 | 의미 |
|---|---|
| `origin_time` | 예측에 사용할 정보를 확정하는 기준 시점 |
| `timestamp` | 예측 대상 시점. 기준 시점보다 정확히 1시간 뒤 |
| `actual` | 실제 관측값. 0 이상 |
| `predicted` | 모델의 예측값 |

시각은 UTC의 ISO 8601로 기록합니다.
`points`는 테스트 시작부터 끝까지 오름차순으로, 중복이나 누락 없이 1시간 간격이어야 합니다.
수치는 유한한 JSON 숫자를 사용합니다.

## 3. 모델별 평가 파일

위 예시의 지표는 다음과 같습니다.
모델을 추가하면 같은 `rows` 배열에 해당 모델의 지표를 추가합니다.

```json
{
  "schema_version": "1.0",
  "run_id": "example-run",
  "rows": [
    {
      "model_id": "example-model",
      "n_points": 2,
      "n_cells": 1,
      "mae": 1.0,
      "rmse": 1.0,
      "macro_rmse": 1.0
    }
  ]
}
```

모델마다 전체 셀·전체 테스트 구간의 지표를 한 행으로 저장합니다.
각 지표의 계산 방법은 [합성 데모 규약](demo-protocol.md)에 정의되어 있습니다.
웹은 이 값을 읽어 표시하며, 차트 필터를 바꿀 때 지표를 다시 계산하지 않습니다.

## 결과 추가와 검증

1. 고유한 `run_id`를 정하고 모델·셀별 예측 파일을 작성합니다.
2. 같은 예측값으로 지표 파일을 생성합니다.
3. manifest의 `runs`에 실험 정보와 모델·셀 경로를 등록합니다.
4. 다음 검사와 [웹 화면 확인](../web/README.md)을 수행합니다.

```bash
uv run --locked python -m traffic_forecasting check-data --site web
```

검사는 다음 항목을 확인합니다.

| 검사 | 확인하는 내용 |
|---|---|
| 구조 | 필수 필드, 자료형, 스키마 버전 |
| 참조 | 상대 경로의 실제 파일 존재 여부 |
| 식별자 | 실험·모델·셀 ID의 중복과 파일 간 불일치 |
| 시간 | 1시간 예측 간격, 시점 정렬, 선언한 테스트 구간 전체 포함 |
| 비교 조건 | 모든 모델의 셀·예측 시점·실제값 일치 |
| 지표 | 예측값으로 재계산한 값과 저장 지표 일치. 허용 오차 `1e-6` |
| 웹 리소스 | HTML에서 참조하는 로컬 CSS·스크립트 파일 존재 여부 |

화면 상호작용과 레이아웃은 브라우저에서 별도로 확인합니다.

## 예제 재현성 검사

```bash
uv run --locked python scripts/check_reproducibility.py
```

이 검사는 기본 데모를 임시 폴더에서 다시 만들고 커밋된 예제 결과와 비교합니다.
실행마다 달라질 수 있는 `generated_at`, `provenance.commit`,
`provenance.dirty`, `provenance.python`은 비교에서 제외합니다.

검사는 현재 기본 데모를 대상으로 합니다.
연구 실행은 별도의 manifest로 등록되므로 합성 데모 파일을 독립적으로 비교할 수 있습니다.
