# 웹 개발 안내

셀별 예측 시계열과 지도 데이터를 읽어 차트와 평가 지표를 보여 주는 정적 웹입니다.

[공개 대시보드](https://2026-fall-capstone-design.github.io/mobile-network-traffic-forecasting/) ·
[결과 JSON 규약](../docs/web-data-contract.md)

## 결과 선택과 조회

기본 화면의 밀라노 실험에서 연구기록 1426의 최종 하이브리드와 1009의 GECOS 기준선을 함께 봅니다. 밀라노 시각 11월 28일 10:50의 셀 5341은 실제값 10.728588, 하이브리드 예측 23.610369, GECOS 예측 24.506834입니다. 모델을 선택하면 같은 셀·시각에서 오차 막대, 예측 지도와 지표가 바뀝니다. 실험 선택기에서 합성 데모를 열면 직전 값·24시간 전 값을 사용하는 두 기준 모델의 1시간 예측을 볼 수 있습니다.

| 파일 | 역할 |
| --- | --- |
| `index.html`, `assets/` | 실험 선택, 시계열·오차, 전체 지표와 격자 지도 |
| `data/catalog.json` | 실험 목록과 기본 실행 |
| `data/research/gecos-r30-1426/` | 공개 평가 시계열·지도·지표 |
| `data/manifest.json`, `data/metrics/`, `data/predictions/` | 합성 예제의 실행 정보와 결과 |

## 로컬에서 실행

[개발 환경](../README.md)을 준비한 뒤 저장소 최상위 폴더에서 실행합니다.

```bash
uv run --locked python -m http.server 8000 --bind 127.0.0.1 --directory web
```

[http://localhost:8000](http://localhost:8000)을 열고,
파일을 수정한 뒤 브라우저를 새로고침합니다.
JSON을 HTTP로 읽기 때문에 `index.html` 파일을 직접 더블클릭해서 여는 방식은 사용하지 않습니다.

화면은 선택한 셀과 시간대의 결과 파일을 읽습니다.
예측 결과를 바꾸려면 [데이터 안내](../data/README.md)에 따라 결과 파일을 갱신합니다.

## 화면에서 확인할 수 있는 내용

- **실제값과 예측값**은 선택한 셀의 활동량입니다. 오차는 예측값에서 실제값을 뺀 값입니다. 연구 결과의 6시간은 36개 타깃, 24시간은 144개 타깃입니다.
- **전체 성능**은 900셀 전체의 평가 결과입니다. 전체 관측·예측 쌍으로 계산한 micro MAPE와 셀별 MAPE를 평균한 macro MAPE를 확인할 수 있습니다. 비교표에서 GECOS 세 실험의 점수와 논문의 900셀 참고값도 확인합니다. 선택한 셀의 지표와 시간 필터는 전체 집계를 바꾸지 않습니다.
- **격자 지도**는 같은 시각의 900개 셀을 보여 줍니다. 실제값과 예측값은 같은 색 범위를 사용합니다. 셀을 선택하면 해당 셀의 시계열에 연결됩니다.
- **시간대**는 연구 결과에서 밀라노 현지 시각, 합성 데모에서 UTC를 사용합니다. 연구용 원본 데이터의 시각 키는 UTC 밀리초입니다.

![밀라노 시각 2013년 11월 28일 10:50의 관측·예측 지도. 셀 5341의 실제값은 10.728588, 예측값은 23.610369입니다.](../docs/images/milan-900-evaluation-grid.png)

## 수정 후 확인

먼저 데이터와 파일 경로를 검사합니다.

```bash
uv run --locked python -m traffic_forecasting check-data --site web
```

이어서 브라우저에서 변경한 기능을 중심으로 확인합니다.

- 실험·모델·셀을 바꿀 때 차트와 수치 표가 함께 바뀌는지
- 차트 표시 구간이 선택한 범위와 맞는지
- 셀·표시 구간 변경 후에도 전체 평가 지표가 유지되는지
- 좁은 화면에서 필터·차트·표를 사용할 수 있는지
- 키보드로 선택 항목, 수치 표, 다시 불러오기 버튼을 사용할 수 있는지
- 데이터 로딩 실패 시 안내가 표시되고, 복구 후 다시 불러오기가 동작하는지

리소스 경로는 `./assets/...`처럼 현재 페이지 기준으로 작성합니다.
GitHub Pages의 프로젝트 주소는 `/mobile-network-traffic-forecasting/` 하위에 있으므로
`/assets/...`처럼 도메인 루트부터 시작하는 경로는 맞지 않습니다.

## GitHub Pages 배포

[Checks and Pages](../.github/workflows/ci.yml)가 다음 순서로 실행됩니다.

1. PR에서 `python-check`, `web-check`, `archive-check`를 실행합니다.
2. PR을 `main`에 병합하면 같은 검사를 다시 실행합니다.
3. 배포 의존 검사인 `python-check`와 `web-check`가 성공하면 `deploy-pages`가 `web/`를 배포합니다.

배포 상태는
[GitHub Actions](https://github.com/2026-fall-capstone-design/mobile-network-traffic-forecasting/actions)에서
병합 커밋에 해당하는 실행을 확인합니다.
`deploy-pages`가 성공한 뒤 공개 대시보드에서 연구기록 1426의 지표 및 셀 5341의 값과 합성 데모 전환을 확인합니다.

## 문제가 생겼을 때

| 증상 | 확인할 항목 |
|---|---|
| 로컬에서 데이터가 표시되지 않음 | HTTP 서버로 접속했는지, `web/data/catalog.json`과 선택한 실행의 manifest가 있는지 |
| 일부 모델·셀만 로딩 실패 | manifest의 파일 경로와 JSON의 실험·모델·셀 ID |
| 차트가 나오지 않음 | 브라우저 콘솔 오류, Chart.js와 `app.js`의 로딩 상태 |
| 로컬은 정상인데 배포 화면에서 파일을 못 찾음 | 도메인 루트 경로 사용 여부, 경로의 대소문자 |
| 병합 후 화면에 변경이 보이지 않음 | 해당 커밋의 검사·배포 성공 여부, 브라우저 새로고침 |
