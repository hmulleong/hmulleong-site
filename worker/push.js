/* ---------- 새 글 알림 (웹 푸시) ----------
   - 구독자는 "공지" / "짧은 글"을 직접 골라요. 이름·연락처는 받지 않고 브라우저가 준 알림 주소만 저장해요.
   - 1분마다 data.json을 확인해서 새로 추가된 공지·짧은 글이 있으면 알림을 보내요.
     (이미 있던 글을 고치기만 한 건 보내지 않아요. 글에 "alert": false를 달면 그 글은 알림 없이 올라가요.)
   - 알림에는 내용을 싣지 않고 "새 글 있어요" 신호만 보내요. 폰이 블로그에서 제목·내용을 직접 받아와서 보여줘요.
     그래서 무료 요금제의 CPU 한도 안에서도 많은 사람에게 보낼 수 있어요(1분에 BATCH명씩 나눠서).
   - 알림용 열쇠(VAPID)는 처음 필요할 때 만들어서 데이터베이스에 보관해요. 따로 설정할 것은 없어요. */

const DAY = 864e5;
const BATCH = 30;                // 1분에 보내는 최대 인원 (무료 요금제 한 번 실행당 외부 요청 50개 제한 아래로)
const RECENT = 3 * DAY;          // 이보다 오래된 날짜의 글은 새로 추가돼도 알림을 보내지 않아요
const SUBJECT = "https://hmulleong.com";

export const PUSH_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS push_subs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    endpoint TEXT NOT NULL UNIQUE,
    notice INTEGER NOT NULL DEFAULT 1,
    notes INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    fails INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS push_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    url TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    cursor INTEGER NOT NULL DEFAULT 0,
    sent INTEGER NOT NULL DEFAULT 0,
    done INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS push_state (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
];

/* 알림 주소는 알려진 푸시 서비스만 받아요 (다른 주소로 요청을 보내게 만드는 장난 방지) */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];
export function okEndpoint(u) {
  if (typeof u !== "string" || u.length > 1000) return false;
  try { const x = new URL(u); return x.protocol === "https:" && PUSH_HOSTS.some((r) => r.test(x.hostname)); }
  catch { return false; }
}

const te = new TextEncoder();
function b64u(bytes) {
  const a = new Uint8Array(bytes); let s = "";
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function getState(env, k) {
  const r = await env.DB.prepare("SELECT v FROM push_state WHERE k = ?").bind(k).first();
  return r ? JSON.parse(r.v) : null;
}
function setState(env, k, v) {
  return env.DB.prepare("INSERT INTO push_state (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(k, JSON.stringify(v)).run();
}

/* VAPID 열쇠: 처음 한 번 만들어 보관 */
let vapidCache = null;
export async function vapid(env) {
  if (vapidCache) return vapidCache;
  let st = await getState(env, "vapid");
  if (!st) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const made = { jwk: await crypto.subtle.exportKey("jwk", kp.privateKey), pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)) };
    await env.DB.prepare("INSERT OR IGNORE INTO push_state (k, v) VALUES ('vapid', ?)").bind(JSON.stringify(made)).run();
    st = await getState(env, "vapid");
  }
  const key = await crypto.subtle.importKey("jwk", st.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  vapidCache = { key, pub: st.pub };
  return vapidCache;
}
/* 푸시 서비스별 인증 토큰: 12시간짜리를 만들어 11시간 동안 다시 써요 (애플: 1시간보다 자주 새로 만들지 말 것) */
export async function vapidJwt(env, aud) {
  const now = Math.floor(Date.now() / 1000), k = "jwt:" + aud;
  const c = await getState(env, k);
  if (c && c.exp - now > 3600) return c.t;
  const v = await vapid(env);
  const h = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const exp = now + 12 * 3600;
  const p = b64u(te.encode(JSON.stringify({ aud, exp, sub: SUBJECT })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, v.key, te.encode(h + "." + p));
  const t = h + "." + p + "." + b64u(sig);
  await setState(env, k, { t, exp });
  return t;
}

/* ---------- 사이트에서 부르는 주소 ---------- */
export async function pushKey(env, h) {
  const v = await vapid(env);
  const r = await env.DB.prepare("SELECT MAX(id) AS m FROM push_alerts").first();
  return h.json({ ok: true, key: v.pub, latest: (r && r.m) || 0 });
}
export async function pushSubscribe(request, env, h) {
  const fp = await h.fingerprint(request, env);
  if ((await h.countAttempts(env, fp, "push", 10 * 60 * 1000)) >= 20) return h.fail("잠시 후 다시 시도해 주세요.", 429, "rate");
  await h.addAttempt(env, fp, "push");
  const b = await h.readJson(request);
  if (!b || !okEndpoint(b.endpoint)) return h.fail("알림 주소가 올바르지 않아요.");
  const notice = b.notice ? 1 : 0, notes = b.notes ? 1 : 0;
  if (!notice && !notes) {
    await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(b.endpoint).run();
    return h.json({ ok: true, on: false });
  }
  await env.DB.prepare(
    "INSERT INTO push_subs (endpoint, notice, notes, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET notice = excluded.notice, notes = excluded.notes, fails = 0"
  ).bind(b.endpoint, notice, notes, Date.now()).run();
  return h.json({ ok: true, on: true });
}
export async function pushUnsubscribe(request, env, h) {
  const b = await h.readJson(request);
  if (b && typeof b.endpoint === "string") await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(b.endpoint).run();
  return h.json({ ok: true });
}
/* 알림을 받은 폰이 "무슨 글이에요?" 하고 물어보는 곳 */
export async function pushFeed(url, env, h) {
  const kinds = [];
  if (url.searchParams.get("notice") !== "0") kinds.push("notice");
  if (url.searchParams.get("notes") !== "0") kinds.push("note");
  if (!kinds.length) return h.json({ ok: true, items: [] });
  const ph = kinds.map(() => "?").join(",");
  let rows;
  if (url.searchParams.get("last") === "1") {
    rows = await env.DB.prepare(`SELECT id, kind, title, body, url FROM push_alerts WHERE kind IN (${ph}) ORDER BY id DESC LIMIT 1`).bind(...kinds).all();
  } else {
    const after = Math.max(0, parseInt(url.searchParams.get("after") || "0", 10) || 0);
    rows = await env.DB.prepare(`SELECT id, kind, title, body, url FROM push_alerts WHERE id > ? AND kind IN (${ph}) ORDER BY id ASC LIMIT 5`).bind(after, ...kinds).all();
  }
  return h.json({ ok: true, items: rows.results || [] });
}
export async function pushStats(env, h) {
  const s = await env.DB.prepare("SELECT COUNT(*) AS all_n, SUM(notice) AS notice_n, SUM(notes) AS notes_n FROM push_subs").first();
  const a = await env.DB.prepare("SELECT id, kind, title, sent, done, created_at FROM push_alerts ORDER BY id DESC LIMIT 5").all();
  return h.json({ ok: true, subs: s.all_n || 0, notice: s.notice_n || 0, notes: s.notes_n || 0, alerts: a.results || [] });
}

/* ---------- 1분마다: 새 글 찾기 → 나눠서 보내기 ---------- */
function plain(t) { return String(t || "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim(); }
function clip(t, n) { t = plain(t); return t.length > n ? t.slice(0, n - 1) + "…" : t; }
function kstDay(s) { const t = Date.parse(String(s || "").slice(0, 10) + "T00:00:00+09:00"); return isNaN(t) ? NaN : t; }
function recent(s) { const t = kstDay(s); return !isNaN(t) && Date.now() - t < RECENT; }
function notesSorted(notes) {
  return notes.map((n, i) => ({ n, i })).sort((a, b) =>
    String(b.n.date || "").localeCompare(String(a.n.date || "")) || String(b.n.time || "").localeCompare(String(a.n.time || "")) || a.i - b.i
  ).map((x) => x.n);
}

export async function detectNew(env, data) {
  let d = data;
  if (!d) {
    try {
      const r = await env.ASSETS.fetch(new Request("https://hmulleong.com/data.json"));
      if (!r.ok) return { skipped: "no data" };
      d = await r.json();
    } catch { return { skipped: "read failed" }; }
  }
  const posts = (d.posts || []).filter((p) => p && p.id);
  const notes = (d.notes || []).filter((n) => n && plain(n.text));
  const counts = {};
  notes.forEach((n) => { const k = String(n.date || ""); counts[k] = (counts[k] || 0) + 1; });
  const cur = { posts: posts.map((p) => String(p.id)), counts };
  const seen = await getState(env, "seen");
  if (!seen) { await setState(env, "seen", cur); return { seeded: true }; } // 처음엔 지금 있는 글을 "이미 본 글"로만 기록
  const fresh = [];
  posts.forEach((p) => {
    if (seen.posts.indexOf(String(p.id)) >= 0 || p.alert === false || !recent(p.date)) return;
    fresh.push({ kind: "notice", title: "새 공지 · " + clip(p.title, 60), body: clip(p.body, 110) || "블로그에서 확인해 주세요.", url: "/#p-" + encodeURIComponent(p.id) });
  });
  const sorted = notesSorted(notes);
  Object.keys(counts).sort().forEach((day) => {
    const add = counts[day] - ((seen.counts || {})[day] || 0);
    if (add <= 0 || !recent(day)) return;
    sorted.filter((n) => String(n.date || "") === day).slice(0, add).reverse().forEach((n) => {
      if (n.alert === false) return;
      fresh.push({ kind: "note", title: "새 짧은 글", body: clip(n.text, 120), url: "/#feed" });
    });
  });
  if (fresh.length) {
    const now = Date.now();
    await env.DB.batch(fresh.map((f) => env.DB.prepare("INSERT INTO push_alerts (kind, title, body, url, created_at) VALUES (?, ?, ?, ?, ?)").bind(f.kind, f.title, f.body, f.url, now)));
  }
  await setState(env, "seen", cur);
  return { added: fresh.length };
}

export async function sendBatch(env, fetcher = fetch) {
  const a = await env.DB.prepare("SELECT * FROM push_alerts WHERE done = 0 ORDER BY id ASC LIMIT 1").first();
  if (!a) return { idle: true };
  const col = a.kind === "notice" ? "notice" : "notes";
  const subs = (await env.DB.prepare(`SELECT id, endpoint FROM push_subs WHERE id > ? AND ${col} = 1 ORDER BY id ASC LIMIT ?`).bind(a.cursor, BATCH).all()).results || [];
  if (!subs.length) { await env.DB.prepare("UPDATE push_alerts SET done = 1 WHERE id = ?").bind(a.id).run(); return { alert: a.id, done: true, sent: 0 }; }
  const v = await vapid(env), jwts = {}, gone = [], bad = [];
  let ok = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      const aud = new URL(s.endpoint).origin;
      if (!jwts[aud]) jwts[aud] = vapidJwt(env, aud);
      const t = await jwts[aud];
      const r = await fetcher(s.endpoint, { method: "POST", body: "", headers: { TTL: "86400", Urgency: "normal", Topic: "hm" + a.id, Authorization: "vapid t=" + t + ", k=" + v.pub } });
      if (r.status === 404 || r.status === 410) gone.push(s.id);
      else if (r.ok) ok++;
      else { bad.push(s.id); console.log("push", r.status, (await r.text().catch(() => "")).slice(0, 200)); }
    } catch (e) { bad.push(s.id); console.log("push error", String(e)); }
  }));
  const last = subs[subs.length - 1].id, stmts = [
    env.DB.prepare("UPDATE push_alerts SET cursor = ?, sent = sent + ?, done = ? WHERE id = ?").bind(last, ok, subs.length < BATCH ? 1 : 0, a.id),
  ];
  gone.forEach((id) => stmts.push(env.DB.prepare("DELETE FROM push_subs WHERE id = ?").bind(id)));
  bad.forEach((id) => stmts.push(env.DB.prepare("UPDATE push_subs SET fails = fails + 1 WHERE id = ?").bind(id)));
  stmts.push(env.DB.prepare("DELETE FROM push_subs WHERE fails >= 20"));
  await env.DB.batch(stmts);
  return { alert: a.id, sent: ok, gone: gone.length, bad: bad.length, done: subs.length < BATCH };
}

export async function pushTick(env) {
  const found = await detectNew(env);
  const sent = await sendBatch(env);
  return { found, sent };
}

