# 흐물렁 질문함 설치 안내

사이트를 Cloudflare로 옮기고, 질문함(Ask)과 나만 보는 관리 페이지를 켜는 순서예요.
전부 브라우저에서 할 수 있고, 명령어는 칠 일이 없어요.

> Cloudflare 화면의 메뉴 이름은 가끔 바뀌어요. 아래 이름과 조금 달라도 비슷한 메뉴를 찾으면 돼요.
> 이 파일(`.md`)은 사이트에 공개되지 않아요.

---

## 0. GitHub에 파일 올리기

zip을 풀면 아래 파일들이 나와요. 저장소(hmulleong-site)에 **Add file → Upload files**로 올려요. 폴더는 폴더째 끌어다 놓으면 돼요.

| 파일 | 하는 일 |
|---|---|
| `index.html` `style.css` `app.js` | 사이트 (질문함 화면 추가) |
| `worker/index.js` | 질문함 서버 |
| `admin/` 폴더 (3개 파일) | 나만 보는 관리 페이지 |
| `wrangler.jsonc` | Cloudflare 설정 (나중에 3군데 고쳐요) |
| `.assetsignore` | 서버 코드·설정이 공개되지 않게 막는 목록 |
| `_headers` | 보안 설정 |
| `ASK-SETUP.md` | 이 안내서 |

**`.assetsignore`가 안 보이면:** 이름이 점(.)으로 시작해서 Mac에서는 숨김 파일이에요. Finder에서 `Cmd + Shift + .`을 누르면 보여요.
그래도 어려우면 GitHub에서 **Add file → Create new file**로 이름을 `.assetsignore`로 하고, 아래 내용을 그대로 붙여넣어 저장하세요.

```
worker/
wrangler.jsonc
.assetsignore
*.md
.git/
.github/
.wrangler/
node_modules/
package.json
package-lock.json
.dev.vars
```

`data.json`, `assets/`, `intros/`는 그대로 두면 돼요.

---

## 1. 도메인 사기

1. Cloudflare에 가입하고 로그인해요.
2. 왼쪽 메뉴 **Domain Registration → Register Domains**로 가요.
3. 원하는 주소(예: `hmulleong.com`)를 검색해서 결제해요.

---

## 2. 데이터베이스 만들기 (질문이 저장되는 곳)

1. 왼쪽 메뉴 **Storage & Databases → D1 SQL Database → Create**를 눌러요.
2. 이름은 `hmulleong-ask`로 하고 만들어요.
3. 만들어진 화면에 나오는 **Database ID**(긴 영문·숫자)를 복사해요.
4. GitHub에서 `wrangler.jsonc` 파일을 열고 연필(수정)을 눌러요.
   `"★1-D1-데이터베이스-ID-붙여넣기"`의 따옴표 안을 복사한 ID로 바꿔요.
   ```
   "database_id": "1a2b3c4d-....-...."
   ```
5. **Commit changes**를 눌러 저장해요.

질문함에 필요한 표(목록)는 처음 질문이 들어올 때 자동으로 만들어져서, 따로 할 일은 없어요.

---

## 3. 사이트를 Cloudflare에 연결하기

1. 왼쪽 메뉴 **Workers & Pages → Create**를 눌러요.
2. **Import a repository**(GitHub 연결)를 골라요. 처음이면 GitHub 계정 연결을 허락해 줘요.
3. 저장소 `hmulleong-site`를 골라요.
4. 설정 화면에서는 이렇게 맞춰요.
   - **Project name(Worker 이름): `hmulleong-site`**. `wrangler.jsonc`의 `"name"`과 똑같아야 해요.
   - Build command: 비워 둬요.
   - Deploy command: `npx wrangler deploy` (기본값 그대로)
5. **Deploy**를 눌러요. 1~2분 뒤 `hmulleong-site.(계정이름).workers.dev` 주소가 생겨요.
6. 그 주소로 들어가서 사이트가 보이는지, 맨 아래에 **ASK** 섹션이 있는지 확인해요.

앞으로 GitHub에서 파일을 고치면 Vercel처럼 자동으로 반영돼요.

---

## 4. 산 도메인 연결하기

1. **Workers & Pages → hmulleong-site → Settings → Domains & Routes → Add**를 눌러요.
2. **Custom domain**을 고르고 `hmulleong.com`을 넣어요. `www`도 쓰고 싶으면 `www.hmulleong.com`도 하나 더 추가해요.
3. 몇 분 뒤 `https://hmulleong.com`으로 사이트가 열려요.

---

## 5. 관리 페이지 잠그기 (나만 들어가게)

관리 페이지 주소는 `https://hmulleong.com/admin`이에요. Cloudflare Access로 잠그면 **내 이메일로 받은 인증 코드**를 넣어야만 들어갈 수 있어요.

### 5-1. Zero Trust 시작하기 (처음 한 번)

1. 왼쪽 메뉴 **Zero Trust**를 눌러요. 화면에 따라 **Cloudflare One**이라고 나올 수도 있어요.
2. 팀 이름을 정해요. 예: `hmulleong`
   → 이 팀 이름이 아래 ★2에 들어가요.
3. **Free 플랜**을 골라요. 결제수단 입력을 요구할 수 있지만 무료 플랜은 청구되지 않아요.

### 5-2. 관리 페이지에 잠금 걸기

1. **Access → Applications → Add an application → Self-hosted**를 골라요.
2. 기본 정보를 입력해요.
   - Application name: `Ask Inbox`
   - Session duration: 원하는 만큼 (예: `24 hours`). 이 시간 동안은 다시 로그인하지 않아도 돼요.
   - 주소(Public hostname): Domain `hmulleong.com`, **Path `admin`**
3. 정책(Policy)을 만들어요.
   - Policy name: `나만`
   - Action: **Allow**
   - Include → **Emails** → 내 이메일 주소
4. 로그인 방법은 **One-time PIN**(이메일로 코드 받기)을 써요. 기본으로 켜져 있어요.
5. 저장해요.

### 5-3. 설정 파일에 두 값 넣기

1. 방금 만든 애플리케이션을 열고 **Application Audience (AUD) Tag**(긴 영문·숫자)를 복사해요.
2. GitHub `wrangler.jsonc`를 열고 연필을 눌러 두 군데를 바꿔요.
   ```
   "ACCESS_TEAM": "hmulleong",          ← ★2 자리에 5-1에서 정한 팀 이름
   "ACCESS_AUD": "복사한 AUD 태그"        ← ★3 자리
   ```
3. **Commit changes** → 1~2분 뒤 자동 반영돼요.

### 5-4. 확인하기

1. `https://hmulleong.com/admin`으로 들어가요.
2. 이메일을 넣고, 받은 코드를 입력해요.
3. **INBOX** 화면이 나오면 끝이에요.

관리 페이지는 서버에서도 한 번 더 로그인 정보를 확인해요. 그래서 잠금 설정이 빠져도 다른 사람에게 문의 내용이 보이지 않아요.

---

## 6. (선택) 자동 입력 방지 켜기

광고·도배가 많아지면 켜 주세요. 지금도 같은 사람이 10분에 3개, 하루 15개까지만 보낼 수 있게 막혀 있어요.

1. 왼쪽 메뉴 **Turnstile → Add widget**에서 도메인 `hmulleong.com`을 넣고 만들어요.
2. 나오는 **Site Key**와 **Secret Key**를 복사해요.
3. **Workers & Pages → hmulleong-site → Settings → Variables and Secrets → Add**에서 두 개를 추가해요.
   - `TURNSTILE_SITEKEY`: Site Key (Type: **Text**)
   - `TURNSTILE_SECRET`: Secret Key (Type: **Secret**)
4. Deploy를 누르면, 질문 쓰는 칸에 확인 상자가 생겨요.

---

## 7. 정리

- 새 주소가 잘 되면 Vercel 프로젝트는 지워도 돼요. 지우기 전까지는 예전 주소도 열려요. 단, 예전 주소에서는 질문함이 자동으로 숨겨져요.
- 오픈채팅 공지 같은 곳의 링크를 새 주소로 바꿔 주세요.

---

## 평소에 쓰는 법

| 하고 싶은 것 | 방법 |
|---|---|
| 공지·캐릭터·축전 수정 | 지금처럼 GitHub에서 `data.json` 수정 |
| 들어온 질문 보기 | `hmulleong.com/admin` |
| 답변 달기 | 문의를 눌러 펼친 뒤 답변 쓰고 **답변 저장** |
| Q&A에 공개 | **Q&A에 공개** 체크 후 저장 (닉네임·연락처는 공개 안 됨) |
| 악성 문의 | **이 사람 차단** 또는 **삭제** |
| 답장 연락 | 연락처를 남긴 사람에게는 직접 연락. 연락처는 답변 후 30일 뒤 자동 삭제 |

질문한 사람은 문의 번호 + 비밀번호(`#ask-check`)나 보낼 때 받은 링크로 자기 문의와 답변만 볼 수 있어요.

---

## 막힐 때

| 증상 | 해결 |
|---|---|
| 배포 실패: `name ... must match` | Worker 이름이 `hmulleong-site`인지 확인 (3단계) |
| 배포 실패: `database_id` 관련 | `wrangler.jsonc`의 ★1을 D1 ID로 바꿨는지 확인 (2단계) |
| 배포 실패: 파일 크기 | 한 파일이 25MB를 넘으면 안 올라가요. 영상은 압축해서 올려요 |
| 사이트 맨 아래 ASK가 안 보임 | 아직 Vercel 주소로 보고 있거나 배포가 덜 끝났어요 |
| `/admin`에서 "잠금이 아직 없어요" | 5-3단계(★2, ★3)를 아직 안 했어요 |
| `/admin`에서 계속 "다시 로그인" | Access의 Path가 `admin`인지, 이메일이 맞는지 확인 |
