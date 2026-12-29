# Hmulleong

흐물렁 캐릭터 아카이브 사이트예요. 내용은 전부 `data.json` 한 파일에 있어요.

## 파일 구성

| 파일 | 하는 일 | 고칠 일 |
|---|---|---|
| `data.json` | 캐릭터, 공지·소식, 축전·선물, 첫 화면 설정 | **자주** |
| `assets/` | 영상, 캐릭터 이미지, 축전 사진 | 이미지 추가할 때 |
| `index.html`, `style.css`, `app.js` | 디자인과 동작 | 거의 안 건드려요 |

## 수정하는 법 (GitHub 웹에서)

1. 저장소에서 `data.json`을 누르고, 오른쪽 위 **연필 아이콘**을 눌러요.
2. 내용을 고치고 **Commit changes**를 눌러요.
3. 1분쯤 뒤 사이트에 반영돼요. (안 바뀌면 새로고침)

### 이미지 올리기

1. `assets` 폴더로 들어가서 **Add file → Upload files**로 사진을 올려요.
2. `data.json`에 `"assets/올린파일이름.jpg"`처럼 적어요.
   - 파일 이름은 **영어·숫자·`-`·`_`** 로만 지어주세요. (예: `dotaeho-cover.jpg`)
   - 한 장에 2~3MB 이하가 좋아요.

## data.json 칸 설명

### 첫 화면 (`site`)
```json
"site": {
  "name": "Hmulleong",              ← 필기체로 써지는 이름
  "video": "assets/hero.mp4",        ← 배경 영상 (MP4 또는 GIF)
  "poster": "assets/hero-poster.jpg",← 영상이 뜨기 전 보이는 사진
  "opacity": 60,                     ← 영상 진하기 (10~100)
  "outro": "《얕은 캐릭 없음. 빠져나갈 수 없음 주의》",
  "pushoong": "https://푸슝-주소",       ← 비워두면 푸슝 칸이 안 보여요
  "platforms": [                     ← 아래 Links 칸에 나오는 앱 링크
    { "label": "Caveduck", "url": "https://...", "note": "한 줄 설명(선택)" },
    { "label": "Bloom",    "url": "", "note": "" }
  ]
}
```

- `url`이 빈 항목은 사이트에 안 보여요. 주소만 채우면 나타나요.
- 앱을 더 넣으려면 `{ "label": "앱 이름", "url": "https://...", "note": "" }`를 쉼표로 이어 붙이면 돼요.
- 푸슝이나 앱 링크가 하나라도 있으면 메뉴에 **Links**가 생기고, 축전·선물 아래에 Links 칸이 나와요.

### 캐릭터 (`chars`) — 적은 순서대로 카드가 나와요
```json
{
  "id": "dotaeho",                   ← 영어로, 겹치지 않게 (주소에 쓰여요)
  "name": "도태호",
  "role": "한 줄 소개",
  "tags": ["소꿉친구", "순애"],
  "cover": "assets/dotaeho.jpg",     ← 세로 3:4 이미지 추천
  "links": [                         ← 몇 개든 OK. 적은 순서대로 버튼이 나와요
    { "label": "Caveduck", "url": "https://..." },
    { "label": "Bloom",    "url": "https://..." }
  ],
  "body": "소개글.\n\n빈 줄(\\n\\n)로 문단을 나눠요. **이렇게** 감싸면 굵게.",
  "adult": false,                    ← true면 19 표시 + 인증 전 잠김
  "adultBody": ""                    ← 성인 인증한 사람에게만 보이는 설정
}
```

### 캐릭터 상세 페이지 칸 (전부 선택, 비우면 "준비 중이에요"로 보여요)
캐릭터 소개 아래 **캐릭터 상세 보러가기** 버튼을 누르면 나오는 페이지예요. 위 캐릭터 칸 안에 이어서 적어요.
```json
  "media": "assets/linwei.mp4",      ← 상세 페이지 왼쪽 큰 영상/GIF/사진 (없으면 cover)
  "world": "느와르",                  ← 같은 world끼리 '같은 세계관'에 서로 떠요
  "profile": [                       ← 오른쪽 프로필 표. 원하는 항목을 원하는 만큼
    { "k": "나이", "v": "42" },
    { "k": "직업", "v": "..." }
  ],
  "intros": [                        ← 도입부 카드. 누르면 읽기 창이 열려요
    { "title": "마지막 골목", "hook": "카드에 보이는 한두 줄", "body": "읽기 창 본문", "link": "https://이 도입부로 시작하는 주소(선택)" }
  ],
  "lore": [                          ← 세계관 카드 (비우면 칸이 아예 안 보여요)
    { "title": "부에노스아이레스", "body": "..." }
  ],
  "bcuts": [                         ← B컷. 누르면 크게 보여요
    { "image": "assets/linwei_b1.jpg", "caption": "표정 차분" },
    "assets/linwei_b2.jpg"
  ],
  "secret": [                        ← 비설. 장마다 따로 접혀 있다가 눌러야 펼쳐져요
    { "title": "어린 시절", "body": "..." }
  ],
  "tips": ["추천 시작 상황", "공략 포인트"]
```

### 공지·소식 (`posts`)
```json
{
  "id": "update-1031",
  "kind": "notice",                  ← notice(공지) / update(업데이트) / news(소식)
  "title": "제목",
  "date": "2026-10-31",
  "pinned": false,                   ← true면 맨 앞 흰 칸에 고정
  "cover": "",
  "link": "",
  "body": "본문"
}
```

### 축전·선물 (`gifts`)
```json
{
  "id": "gift-1",
  "kind": "축전",                    ← 축전 / 선물
  "image": "assets/gift-1.jpg",
  "title": "작품 제목",
  "from": "보내주신 분",
  "date": "2026-10-31",
  "note": "메모 (없으면 빈칸)"
}
```

### 업로드 (`uploads`)
공지 바로 아래 **UPLOAD** 칸에 큰 카드로 나와요. 적은 순서대로 보이고, 하나도 없으면 칸이 사라져요.
```json
{
  "id": "diary",
  "title": "퇴역 센티넬의 어부일지",
  "date": "2026-12-30",
  "image": "assets/diary/main.mp4",  ← 가로 16:9 추천. 움직이는 webp나 mp4도 돼요
  "poster": "assets/diary/main.jpg", ← mp4일 때 뜨기 전에 보이는 사진 (선택)
  "tall": true,                      ← 세로 3:4 영상·그림이면 true (선택)
  "link": "https://hmulleong.com/diary/",
  "world": "ballast",                ← 세계관 id. 적으면 세계관 버튼이 생겨요 (선택)
  "note": "한 줄 설명"
}
```
- 어부일지 페이지 파일은 `diary/` 폴더에 있어요. 크랙 배너 그림은 `assets/diary/banner.webp`예요. 같은 이름으로 덮어쓰면 바뀌어요.
- `archiveOpen`이 false여도 세계관에 `"open": true`를 적으면 그 세계관만 열려요.

## 실수했을 때

- 사이트에 "data.json을 불러오지 못했어요"가 뜨면 **쉼표나 따옴표**가 빠진 거예요.
  - 항목과 항목 사이에는 쉼표 `,`가 있어야 하고, 마지막 항목 뒤에는 쉼표가 없어야 해요.
  - 글 안에 큰따옴표를 쓰려면 `\"`로 적어요.
- 이전 상태로 되돌리려면: 저장소의 **History(시계 아이콘)** 에서 이전 버전을 볼 수 있어요.

## 성인 인증에 대해

출생 연도를 스스로 입력하는 안내형 인증이에요. 본인확인은 아니고, 잠긴 내용도 페이지 파일에는 들어 있어요. 수위 높은 상세 서사는 자체 인증이 있는 플랫폼에 두고 `link`로 연결하는 걸 추천해요.

## 도입부 글을 파일로 올리기 (추천)

긴 도입부는 `data.json`에 넣지 말고 **메모장 파일(.txt)** 로 올려요. 줄바꿈과 따옴표를 그대로 써도 돼요.

1. 메모장에 도입부를 그대로 붙여 넣고 **UTF-8**로 저장해요. (예: `linwei_2.txt`)
2. GitHub `intros` 폴더에 올려요.
3. 캐릭터의 `intros`에 `"file": "intros/linwei_2.txt"`를 적어요.

글쓰기 규칙
- `*이렇게 감싼 문단*` → 회색 서술
- `이름 | "대사"` → 위에 이름이 작게, 아래 대사
- `"큰따옴표"`나 `“둥근 따옴표”` 안의 글 → 노란색
- 빈 줄 하나 = 문단 나눔

## 세계관 (Worlds)

`data.json` 맨 아래 `"gifts"` 뒤에 쉼표를 찍고 `"worlds": [ ... ]`를 넣어요. 하나라도 있으면 메뉴에 **Worlds**가 생겨요.

```json
"worlds": [
  {
    "id": "elmuelle",                 ← 영어로, 겹치지 않게
    "name": "엘 무에예",
    "sub": "한 줄 소개",
    "cover": "assets/worlds/elmuelle.jpg",   ← 세계관 카드 사진 (세로 4:5 추천)
    "media": "",                      ← 세계관 페이지 큰 영상/사진 (없으면 cover)
    "body": "세계관 소개글",
    "groups": [                       ← 캐릭터 카테고리 (없어도 돼요)
      { "name": "퇴역 센티넬 어부아저씨들", "desc": "", "chars": ["dogyeom"], "soon": ["은결", "하진"] }
    ],
    "lore": [ { "title": "노트 제목", "body": "..." } ],
    "detail": ""                      ← 상세 세계관 소개 페이지 주소. 비우면 "준비 중"
  }
]
```

- 캐릭터를 세계관에 넣으려면 캐릭터의 `"world"`에 세계관 `id`(또는 `name`)를 적어요.
- `groups`의 `chars`에는 캐릭터 `id`를, `soon`에는 아직 안 올린 캐릭터 이름을 적으면 "준비 중" 카드로 보여요.
- 카테고리에 안 들어간 캐릭터는 자동으로 "그 외"에 모여요. `groups`가 없으면 전부 "캐릭터" 한 칸에 보여요.
