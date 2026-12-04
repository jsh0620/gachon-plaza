# 가천프라자 (GachonPlaza)

가천대 공지·학사 검색 + 자주 쓰는 사이트 바로가기(Dock) + 알고리즘 시각화 사이트 (알고리즘 기말 프로젝트 프로토타입)

## 실행 환경
- 외부 라이브러리 없음 (순수 HTML/CSS/JavaScript). 브라우저만 있으면 됩니다.
- 로컬 실행: 이 폴더에서 `python -m http.server 8000` 또는 `npx serve` 후 http://localhost:8000 접속
- 배포: GitHub Pages / Vercel 정적 배포 (빌드 불필요)

## 폴더 구조
- `index.html`: 틀, `css/style.css`: 디자인(가천 교색, Noto Sans KR 고정, 다크/라이트 토글)
- `js/algorithms.js`: **자료구조·알고리즘 구현** (주석에 이름 표시)
- `js/viz.js`: "알고리즘 보기" 시각화 (algorithms.js의 같은 코드를 단계별로 실행)
- `js/app.js`: 화면, 라우터, 검색창, Dock / `js/links.js`: **바로가기·학과 주소 설정**
- `data/docs.js`: 공지 데이터 (현재 샘플 30건)

## 사용한 자료구조·알고리즘 (algorithms.js)
| 기능 | 자료구조 | 알고리즘 |
|---|---|---|
| 키워드 검색, 인기 검색어, 학과 주소 | 해시 테이블, 연결 리스트(포스팅 리스트) | 해시 검색 |
| 결과·인기 검색어 정렬 | 배열 | 병합 정렬 (분할 정복) |
| 자동완성, 학과 바로 이동 | 정렬된 배열 | 이진 검색 (lower bound) |
| 오타 교정 | 2차원 배열(DP 표) | LCS (동적 계획법) |
| 관련 문서 | 그래프(인접 리스트), 큐 | BFS |

## 데이터 출처
- 현재: 기획용 샘플 데이터 (실제 공지 아님)
- 교체 방법: 가천대학교 홈페이지(https://www.gachon.ac.kr) 공지를 수집해 `data/docs.js` 형식(`id,title,cat,date,body,tags,url`)으로 저장하고 수집일을 적습니다.

## 실시간 공지 (크롤링)
- `lib/crawler.js`가 가천대 전체공지 게시판(https://www.gachon.ac.kr/kor/7986/subview.do)을 서버에서 읽어 `/api/notices`로 돌려줍니다. 브라우저는 다른 사이트를 직접 읽을 수 없어서 서버가 필요해요.
- 로컬: `node server.js` → http://localhost:8000 (정적 파일 + API를 함께 제공)
- 배포: Vercel에 올리면 `api/notices.js`가 같은 일을 합니다. (GitHub Pages는 서버가 없어 실시간 수집이 안 돼요)
- 같은 요청은 5분간 재사용하고, 본문 요약은 최신 글 일부만 읽어 학교 서버 부담을 줄였어요. `data/docs.js`는 서버에 연결하지 못할 때 쓰는 샘플입니다.

## 서버 배포 (AWS EC2, Ubuntu)
```
git clone https://github.com/jsh0620/gachon-plaza.git && cd gachon-plaza && bash deploy.sh
```
- `deploy.sh`: Node 22, pm2 설치 후 80번 포트로 서버를 실행하고 재부팅 때 자동 시작되게 합니다.
- 인기 검색어는 `/api/hit`, `/api/popular`로 `data/plaza.db`(SQLite, Node 내장)에 모든 사용자 기록을 저장합니다. Vercel 배포에서는 이 API가 없어 브라우저별 기록으로 대체됩니다.
- 코드 수정 후: `git pull && pm2 restart gachon-plaza`

## 학과 · 학식
- 학과 탭: 가천대 홈페이지 대학별 학과 87개 (js/links.js). 학과명 정렬 배열 + 이진 검색(접두어), 학과→주소는 해시 테이블.
- 학식 탭: 글로벌캠퍼스 비전타워·학생생활관·교육대학원 식당의 오늘 식단 (/api/diet, lib/crawler.js getDiet).

## Vercel 연결 (화면은 Vercel, API는 EC2)
- vercel.json이 `/api/*` 요청을 EC2(`15.164.216.244`)로 넘깁니다. EC2 주소가 바뀌면 vercel.json의 destination만 고치세요.
- 서버리스 버전(EC2 없이 Vercel만 쓰는 방식)은 `_vercel_functions/`에 보관했습니다. 쓰려면 폴더 이름을 `api/`로 바꾸고 rewrites를 지우세요.
