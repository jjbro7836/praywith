# PrayWith

함께 기도하는 크리스천 SNS 앱. Expo(React Native) + Supabase.

## 지금 되는 것
1주차
- 가입 없이 익명 계정으로 바로 시작 (나중에 애플·구글 로그인과 합침)
- 기도제목 올리기 (이름 숨기기 선택)
- 최신 기도제목 목록 보기, 당겨서 새로고침
- "기도할게요" 누르기와 기도한 사람 수
- 한국어/영어 자동 전환 (기기 언어 기준), 작성 언어·사용자 지역·시간대 저장

2주차 (기도 루프)
- 아래 탭: 기도 | ＋ | 내 기도 | 나
- 기도제목 상세 화면 (`/prayer/<id>` 주소, 나중에 카톡 링크로 바로 열기용)
- "기도했어요" 뒤에 한마디 남기기·수정·지우기
- 글쓴이: 근황 덧붙이기(길게 눌러 삭제), '응답됨' 표시와 날짜, 기도제목 수정·삭제
- 내 기도 탭: 내가 올린 기도제목(새로 기도해준 사람 수), 내가 기도한 기도제목(새 근황 표시)
- 푸시 알림 대신 앱을 다시 열면 "새로 3명이 기도했어요"가 보이고 내 기도 탭에 숫자 배지
- 나 탭: 닉네임 설정

3주차 (그룹)
- 그룹 만들기, 6자리 초대 코드로 참여, 카톡 등으로 초대 메시지 공유 (`praywith://join?code=코드` 링크도 지원)
- 기도제목을 그룹에만 공개 / 전체 공개 중 골라 올리기 (그룹이 있으면 기본값은 첫 그룹)
- 기도 탭에서 그룹별로 모아 보기, 그룹 화면, 그룹 나가기

말씀 (베타)
- 첫 탭. 개역한글 전체를 한 화면에 한 절씩 위로 넘기며 읽기, 책·장 고르기, 읽던 위치 기억
- 본문 대조 결과: `docs/bible-crosscheck.md`, 데이터 만들기: `scripts/build_bible.py`

프로필·교회·연결 (베타)
- 나 탭: 프로필(닉네임, 한 줄 소개), 교회·선교회 이력(부서, 다닌 해, 항목별 공개 범위)
- 교회 목록은 사용자들이 함께 만들어 감: 이름으로 찾고, 없으면 지역과 함께 새로 등록 (띄어쓰기 무시하고 같은 이름·지역은 하나로)
- 함께했던 사람 추천: 같은 교회에 1년 이상 겹쳐 다닌 사람 (둘 다 '전체 공개'인 이력만 비교, 같은 부서 먼저)
- 프로필 사진: 정사각형으로 골라 512px로 줄여 Supabase Storage 'avatars'에 저장 (6번 SQL). 사진 없으면 쓰레드처럼 회색 실루엣
- 연결하기: 요청 → 수락. 받은 요청은 나 탭에 배지. 기도제목·한마디의 이름을 누르면 그 사람 프로필

## 처음 한 번 설정
1. Supabase 대시보드 > **SQL Editor**에 `supabase/migrations/` 안의 SQL 파일을 **날짜 순서대로** 하나씩 붙여넣고 **Run** (이미 실행한 파일은 건너뛰어도 되고, 다시 실행해도 안전)
2. Supabase 대시보드 > **Authentication > Sign In / Providers**에서 **Allow anonymous sign-ins** 켜기
3. `.env.example`을 복사해 `.env`를 만들고 Project URL과 publishable key 입력

## 폰에서 실행하기
컴퓨터(맥)에 [Node.js LTS](https://nodejs.org)가 설치돼 있어야 해요.

```bash
git clone https://github.com/jjbro7836/praywith.git
cd praywith
npm install
npx expo start
```

화면에 QR 코드가 나오면,
- 아이폰: 기본 카메라 앱으로 QR을 비추면 Expo Go에서 열려요
- 안드로이드: Expo Go 앱의 "Scan QR code"로 찍어요

폰과 컴퓨터가 같은 와이파이에 있어야 해요. 안 되면 `npx expo start --tunnel`로 실행해보세요.

## 스토어 테스트용 빌드 (EAS)
`eas.json`에 설정이 있어요. `preview`는 안드로이드 설치 파일(APK)로 바로 나눠주는 용도, `production`은 TestFlight·구글 플레이 비공개 테스트에 올리는 용도예요.

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # 처음 한 번, Expo 프로젝트와 연결
npx eas-cli@latest build --platform all --profile production
npx eas-cli@latest submit --platform ios --latest
```

개인정보처리방침 원문은 `docs/privacy-policy.md`. 공개한 주소를 `src/lib/links.ts`에 넣으면 앱의 나 탭에 링크가 보여요.

## 폴더 구조
- `src/app/` 화면 (파일 하나가 화면 하나, Expo Router). `(tabs)/` 아래가 탭 화면
- `src/components/` 여러 화면에서 같이 쓰는 카드·버튼
- `src/lib/` Supabase 연결, 다국어 문구, 익명 로그인, 새 소식 계산
- `supabase/migrations/` 데이터베이스 구조와 보안 규칙(SQL)

## 앱 정보
- 번들 ID: `com.praywith.app` (iOS, Android 동일)
