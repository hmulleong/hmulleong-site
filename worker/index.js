/* 흐물렁 질문함 서버 (Cloudflare Worker)
 * - 사이트 파일은 Cloudflare가 그대로 내보내고, /api/ 로 시작하는 요청만 여기서 처리해요.
 * - 데이터는 D1 데이터베이스(DB)에 저장돼요. 표는 처음 요청 때 자동으로 만들어져요.
 * - /admin/api/ 은 Cloudflare Access 로그인을 거친 요청만 통과해요. (ACCESS_TEAM, ACCESS_AUD 필요)
 * - 새 글 알림(웹 푸시)은 push.js에 있어요. 1분마다 실행되는 예약 작업(scheduled)이 새 글을 찾아 보내요.
 */
import { PUSH_SCHEMA, pushKey, pushSubscribe, pushUnsubscribe, pushFeed, pushStats, pushTick } from "./push.js";

const LIMITS = { body: 2000, nick: 20, contact: 200, pwMin: 4, pwMax: 40, answer: 5000 };
const CATS = ["질문", "문의", "기타"];
const DAY = 864e5;
const CONTACT_KEEP_AFTER_ANSWER = 30 * DAY; // 답변 후 30일 뒤 연락처 삭제
const CONTACT_KEEP_UNANSWERED = 90 * DAY;   // 답변이 없으면 접수 후 90일 뒤 삭제
const PBKDF2_ITER = 10000;                  // 무료 요금제 CPU 한도(요청당 10ms) 안에서 동작하게

const BASE_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};

function json(data, status = 200, cache = "no-store") {
  return new Response(JSON.stringify(data), { status, headers: { ...BASE_HEADERS, "cache-control": cache } });
}
function fail(message, status = 400, code = "bad_request") {
  return json({ ok: false, error: message, code }, status);
}

/* ---------- 데이터베이스 표 (없으면 만들기) ---------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS inquiries (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     token TEXT NOT NULL UNIQUE,
     pw_hash TEXT NOT NULL,
     pw_salt TEXT NOT NULL,
     category TEXT NOT NULL,
     nickname TEXT,
     contact TEXT,
     contact_consent INTEGER NOT NULL DEFAULT 0,
     body TEXT NOT NULL,
     fp TEXT,
     status TEXT NOT NULL DEFAULT 'new',
     answer TEXT,
     answered_at INTEGER,
     is_public INTEGER NOT NULL DEFAULT 0,
     fail_count INTEGER NOT NULL DEFAULT 0,
     fail_since INTEGER,
     created_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_inq_fp ON inquiries (fp, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_inq_pub ON inquiries (is_public, answered_at)`,
  `CREATE TABLE IF NOT EXISTS blocks (fp TEXT PRIMARY KEY, note TEXT, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS attempts (fp TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_att ON attempts (fp, kind, at)`,
];
let schemaReady = null;
function ensureSchema(env) {
  if (!schemaReady) {
    schemaReady = env.DB.batch(SCHEMA.concat(PUSH_SCHEMA).map((s) => env.DB.prepare(s))).catch((e) => { schemaReady = null; throw e; });
  }
  return schemaReady;
}

/* ---------- 작은 도구들 ---------- */
const enc = new TextEncoder();
function hex(buf) { return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
function randomHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); }
function randomToken() {
  const a = new Uint8Array(18); crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function sameText(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
async function sha256(text) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(text))); }
async function hashPassword(pw, saltHex) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITER }, key, 256));
}
function clean(v, max) {
  return String(v == null ? "" : v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}
async function readJson(request, maxBytes = 20000) {
  const ct = request.headers.get("content-type") || "";
  if (!ct.includes("application/json")) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try { return JSON.parse(text); } catch { return null; }
}

/* 사람 구분값: 접속 주소를 그대로 저장하지 않고, 이 사이트만의 비밀 소금을 섞어 되돌릴 수 없게 바꾼 값 */
let saltCache = null;
async function fpSalt(env) {
  if (saltCache) return saltCache;
  await env.DB.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('fp_salt', ?)").bind(randomHex(32)).run();
  const row = await env.DB.prepare("SELECT v FROM settings WHERE k = 'fp_salt'").first();
  saltCache = row.v;
  return saltCache;
}
async function fingerprint(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  return (await sha256((await fpSalt(env)) + "|" + ip)).slice(0, 32);
}

async function countAttempts(env, fp, kind, sinceMs) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM attempts WHERE fp = ? AND kind = ? AND at > ?").bind(fp, kind, Date.now() - sinceMs).first();
  return r ? r.n : 0;
}
function addAttempt(env, fp, kind) {
  return env.DB.prepare("INSERT INTO attempts (fp, kind, at) VALUES (?, ?, ?)").bind(fp, kind, Date.now()).run();
}

/* 오래된 연락처·기록 정리 (요청이 올 때 가끔 실행) */
async function housekeeping(env) {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("UPDATE inquiries SET contact = NULL WHERE contact IS NOT NULL AND ((answered_at IS NOT NULL AND answered_at < ?) OR (answered_at IS NULL AND created_at < ?))")
      .bind(now - CONTACT_KEEP_AFTER_ANSWER, now - CONTACT_KEEP_UNANSWERED),
    env.DB.prepare("DELETE FROM attempts WHERE at < ?").bind(now - DAY),
  ]);
}

async function verifyTurnstile(env, token, request) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET);
  form.append("response", token);
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) form.append("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const d = await r.json();
    return !!d.success;
  } catch { return false; }
}

function publicView(row) {
  return {
    no: row.id,
    category: row.category,
    body: row.body,
    nickname: row.nickname || "",
    created_at: row.created_at,
    status: row.answer ? "answered" : "waiting",
    answer: row.answer || "",
    answered_at: row.answered_at || null,
    is_public: !!row.is_public,
  };
}

/* ---------- 공개 API ---------- */
async function askConfig(env) {
  return json({ ok: true, turnstile: env.TURNSTILE_SITEKEY || "", limits: LIMITS, categories: CATS });
}

async function askCreate(request, env, ctx) {
  const d = await readJson(request);
  if (!d) return fail("보낸 내용을 읽지 못했어요. 다시 시도해 주세요.");
  if (d.website) return fail("보내지 못했어요. 새로고침 후 다시 시도해 주세요.", 400, "spam");

  const fp = await fingerprint(request, env);
  const blocked = await env.DB.prepare("SELECT 1 FROM blocks WHERE fp = ?").bind(fp).first();
  if (blocked) return fail("지금은 문의를 보낼 수 없어요.", 403, "blocked");

  const now = Date.now();
  const recent = await env.DB.prepare("SELECT SUM(created_at > ?) AS m10, COUNT(*) AS d1 FROM inquiries WHERE fp = ? AND created_at > ?")
    .bind(now - 10 * 60e3, fp, now - DAY).first();
  if ((recent.m10 || 0) >= 3) return fail("짧은 시간에 너무 많이 보냈어요. 10분 뒤에 다시 보내 주세요.", 429, "rate");
  if ((recent.d1 || 0) >= 15) return fail("오늘은 더 보낼 수 없어요. 내일 다시 보내 주세요.", 429, "rate");

  if (!(await verifyTurnstile(env, d.turnstile, request))) return fail("자동 입력 방지 확인에 실패했어요. 다시 시도해 주세요.", 400, "turnstile");

  const body = clean(d.body, LIMITS.body + 1);
  if (body.length < 2) return fail("내용을 두 글자 이상 적어 주세요.");
  if (body.length > LIMITS.body) return fail(`내용은 ${LIMITS.body}자까지 적을 수 있어요.`);
  const category = CATS.includes(d.category) ? d.category : "기타";
  const nickname = clean(d.nickname, LIMITS.nick) || null;
  const contact = clean(d.contact, LIMITS.contact) || null;
  if (contact && d.consent !== true) return fail("연락처를 적었다면 개인정보 수집·이용에 동의해 주세요.", 400, "consent");
  const pw = String(d.password == null ? "" : d.password);
  if (pw.length < LIMITS.pwMin || pw.length > LIMITS.pwMax) return fail(`확인용 비밀번호는 ${LIMITS.pwMin}~${LIMITS.pwMax}자로 정해 주세요.`);

  const salt = randomHex(16);
  const pwHash = await hashPassword(pw, salt);
  let token = randomToken();
  let res;
  for (let tries = 0; tries < 3; tries++) {
    try {
      res = await env.DB.prepare(
        "INSERT INTO inquiries (token, pw_hash, pw_salt, category, nickname, contact, contact_consent, body, fp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(token, pwHash, salt, category, nickname, contact, contact ? 1 : 0, body, fp, now).run();
      break;
    } catch (e) {
      if (!/UNIQUE/i.test(String(e && e.message))) throw e;
      token = randomToken();
    }
  }
  ctx.waitUntil(housekeeping(env).catch(() => {}));
  return json({ ok: true, no: res.meta.last_row_id, token });
}

async function askCheck(request, env) {
  const d = await readJson(request);
  if (!d) return fail("보낸 내용을 읽지 못했어요.");
  const fp = await fingerprint(request, env);
  if ((await countAttempts(env, fp, "check", 15 * 60e3)) >= 10) return fail("확인 시도가 너무 많아요. 15분 뒤에 다시 해 주세요.", 429, "rate");
  const no = parseInt(String(d.no || "").replace(/[^0-9]/g, ""), 10);
  const pw = String(d.password == null ? "" : d.password);
  const wrong = () => fail("번호나 비밀번호가 맞지 않아요.", 404, "not_found");
  if (!no || !pw) { await addAttempt(env, fp, "check"); return wrong(); }
  const row = await env.DB.prepare("SELECT * FROM inquiries WHERE id = ?").bind(no).first();
  if (!row) { await addAttempt(env, fp, "check"); return wrong(); }
  const now = Date.now();
  if (row.fail_count >= 10 && row.fail_since && now - row.fail_since < 60 * 60e3) {
    return fail("이 문의는 비밀번호가 여러 번 틀려서 잠시 잠겼어요. 1시간 뒤에 다시 해 주세요.", 429, "locked");
  }
  const ok = sameText(await hashPassword(pw, row.pw_salt), row.pw_hash);
  if (!ok) {
    const fresh = !row.fail_since || now - row.fail_since >= 60 * 60e3;
    await env.DB.batch([
      env.DB.prepare("UPDATE inquiries SET fail_count = ?, fail_since = ? WHERE id = ?").bind(fresh ? 1 : row.fail_count + 1, fresh ? now : row.fail_since, row.id),
      env.DB.prepare("INSERT INTO attempts (fp, kind, at) VALUES (?, 'check', ?)").bind(fp, now),
    ]);
    return wrong();
  }
  if (row.fail_count) await env.DB.prepare("UPDATE inquiries SET fail_count = 0, fail_since = NULL WHERE id = ?").bind(row.id).run();
  return json({ ok: true, item: publicView(row), token: row.token });
}

async function askView(request, env) {
  const d = await readJson(request);
  if (!d) return fail("보낸 내용을 읽지 못했어요.");
  const fp = await fingerprint(request, env);
  if ((await countAttempts(env, fp, "view", 15 * 60e3)) >= 20) return fail("확인 시도가 너무 많아요. 15분 뒤에 다시 해 주세요.", 429, "rate");
  const token = String(d.token || "");
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) { await addAttempt(env, fp, "view"); return fail("링크가 올바르지 않아요.", 404, "not_found"); }
  const row = await env.DB.prepare("SELECT * FROM inquiries WHERE token = ?").bind(token).first();
  if (!row) { await addAttempt(env, fp, "view"); return fail("문의를 찾지 못했어요. 삭제됐을 수도 있어요.", 404, "not_found"); }
  return json({ ok: true, item: publicView(row) });
}

async function qnaList(url, env) {
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10) || 20));
  const before = parseInt(url.searchParams.get("before") || "0", 10) || 0;
  const q = before
    ? env.DB.prepare("SELECT id, category, body, answer, answered_at, created_at FROM inquiries WHERE is_public = 1 AND answer IS NOT NULL AND id < ? ORDER BY id DESC LIMIT ?").bind(before, limit + 1)
    : env.DB.prepare("SELECT id, category, body, answer, answered_at, created_at FROM inquiries WHERE is_public = 1 AND answer IS NOT NULL ORDER BY id DESC LIMIT ?").bind(limit + 1);
  const { results } = await q.all();
  const more = results.length > limit;
  return json({ ok: true, items: results.slice(0, limit).map((r) => ({ no: r.id, category: r.category, body: r.body, answer: r.answer, answered_at: r.answered_at, created_at: r.created_at })), more }, 200, "public, max-age=30");
}

/* ---------- 관리자 확인 (Cloudflare Access) ---------- */
let jwksCache = { at: 0, url: "", keys: [] };
function teamDomain(env) {
  let t = String(env.ACCESS_TEAM || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (t && !t.includes(".")) t += ".cloudflareaccess.com";
  return t;
}
function b64urlBytes(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64urlJson(s) { return JSON.parse(new TextDecoder().decode(b64urlBytes(s))); }
async function accessKeys(env, force) {
  const url = env.ACCESS_CERTS_URL || `https://${teamDomain(env)}/cdn-cgi/access/certs`;
  if (!force && jwksCache.url === url && Date.now() - jwksCache.at < 60 * 60e3 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch(url);
  if (!r.ok) throw new Error("certs " + r.status);
  const d = await r.json();
  jwksCache = { at: Date.now(), url, keys: d.keys || [] };
  return jwksCache.keys;
}
async function verifyAccessJwt(token, env) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  let header, payload;
  try { header = b64urlJson(parts[0]); payload = b64urlJson(parts[1]); } catch { return null; }
  if (header.alg !== "RS256") return null;
  let keys = await accessKeys(env, false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) { keys = await accessKeys(env, true); jwk = keys.find((k) => k.kid === header.kid); }
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(parts[2]), enc.encode(parts[0] + "." + parts[1]));
  if (!ok) return null;
  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp < now) return null;
  if (typeof payload.nbf === "number" && payload.nbf > now + 60) return null;
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes(String(env.ACCESS_AUD).trim())) return null;
  if (payload.iss !== `https://${teamDomain(env)}`) return null;
  return payload;
}
async function requireAdmin(request, env) {
  const unset = (v) => !v || String(v).trim().startsWith("★");
  if (unset(env.ACCESS_TEAM) || unset(env.ACCESS_AUD)) {
    return { error: fail("관리 페이지 잠금(Cloudflare Access)이 아직 설정되지 않았어요. 안내서의 5단계를 진행해 주세요.", 503, "access_not_configured") };
  }
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return { error: fail("로그인이 필요해요.", 401, "login") };
  let payload = null;
  try { payload = await verifyAccessJwt(token, env); } catch { payload = null; }
  if (!payload) return { error: fail("로그인 정보를 확인하지 못했어요. 새로고침해 주세요.", 401, "login") };
  const email = String(payload.email || "").toLowerCase();
  const allow = String(env.ADMIN_EMAILS || "").toLowerCase().split(/[,\s]+/).filter(Boolean);
  if (allow.length && !allow.includes(email)) return { error: fail("이 계정은 관리 권한이 없어요.", 403, "forbidden") };
  if (request.method !== "GET") {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) return { error: fail("잘못된 요청이에요.", 403, "origin") };
  }
  return { email };
}

/* ---------- 관리자 API ---------- */
async function adminList(url, env) {
  await housekeeping(env);
  const filter = url.searchParams.get("filter") || "new";
  const q = clean(url.searchParams.get("q"), 100);
  let where = "1=1";
  if (filter === "new") where = "i.status = 'new'";
  else if (filter === "waiting") where = "i.answer IS NULL";
  else if (filter === "answered") where = "i.answer IS NOT NULL";
  else if (filter === "public") where = "i.is_public = 1 AND i.answer IS NOT NULL";
  else if (filter === "blocked") where = "b.fp IS NOT NULL";
  const binds = [];
  if (q) { where += " AND (i.body LIKE ? OR i.nickname LIKE ? OR i.answer LIKE ? OR CAST(i.id AS TEXT) = ?)"; binds.push(`%${q}%`, `%${q}%`, `%${q}%`, q.replace(/[^0-9]/g, "")); }
  const { results } = await env.DB.prepare(
    `SELECT i.id, i.category, i.nickname, i.contact, i.contact_consent, i.body, i.fp, i.status, i.answer, i.answered_at, i.is_public, i.created_at,
            CASE WHEN b.fp IS NULL THEN 0 ELSE 1 END AS blocked
       FROM inquiries i LEFT JOIN blocks b ON b.fp = i.fp
      WHERE ${where} ORDER BY i.id DESC LIMIT 200`
  ).bind(...binds).all();
  const c = await env.DB.prepare(
    `SELECT COUNT(*) AS total, SUM(status = 'new') AS new, SUM(answer IS NULL) AS waiting, SUM(answer IS NOT NULL) AS answered,
            SUM(is_public = 1 AND answer IS NOT NULL) AS public FROM inquiries`
  ).first();
  const b = await env.DB.prepare("SELECT COUNT(*) AS n FROM blocks").first();
  return json({ ok: true, items: results, counts: { ...c, blocked: b.n } });
}
async function adminAnswer(request, env) {
  const d = await readJson(request, 40000);
  if (!d || !d.id) return fail("잘못된 요청이에요.");
  const row = await env.DB.prepare("SELECT id, answered_at FROM inquiries WHERE id = ?").bind(d.id).first();
  if (!row) return fail("문의를 찾지 못했어요.", 404);
  const answer = clean(d.answer, LIMITS.answer + 1);
  if (answer.length > LIMITS.answer) return fail(`답변은 ${LIMITS.answer}자까지 쓸 수 있어요.`);
  if (!answer) {
    await env.DB.prepare("UPDATE inquiries SET answer = NULL, answered_at = NULL, is_public = 0, status = 'read' WHERE id = ?").bind(d.id).run();
  } else {
    await env.DB.prepare("UPDATE inquiries SET answer = ?, answered_at = ?, is_public = ?, status = 'answered' WHERE id = ?")
      .bind(answer, row.answered_at || Date.now(), d.is_public ? 1 : 0, d.id).run();
  }
  return json({ ok: true });
}
async function adminMark(request, env) {
  const d = await readJson(request);
  if (!d || !d.id || !["new", "read"].includes(d.status)) return fail("잘못된 요청이에요.");
  await env.DB.prepare("UPDATE inquiries SET status = ? WHERE id = ? AND answer IS NULL").bind(d.status, d.id).run();
  return json({ ok: true });
}
async function adminDelete(request, env) {
  const d = await readJson(request);
  if (!d || !d.id) return fail("잘못된 요청이에요.");
  await env.DB.prepare("DELETE FROM inquiries WHERE id = ?").bind(d.id).run();
  return json({ ok: true });
}
async function adminBlock(request, env, on) {
  const d = await readJson(request);
  if (!d || !d.id) return fail("잘못된 요청이에요.");
  const row = await env.DB.prepare("SELECT fp FROM inquiries WHERE id = ?").bind(d.id).first();
  if (!row || !row.fp) return fail("이 문의는 차단할 수 있는 정보가 없어요.", 404);
  if (on) await env.DB.prepare("INSERT OR IGNORE INTO blocks (fp, note, created_at) VALUES (?, ?, ?)").bind(row.fp, "No. " + d.id, Date.now()).run();
  else await env.DB.prepare("DELETE FROM blocks WHERE fp = ?").bind(row.fp).run();
  return json({ ok: true });
}

/* ---------- 연결 ---------- */
const H = { json, fail, readJson, fingerprint, countAttempts, addAttempt };
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (!p.startsWith("/api/") && !p.startsWith("/admin/api/")) return env.ASSETS.fetch(request);
    if (!env.DB) return fail("데이터베이스가 연결되지 않았어요.", 503, "no_db");
    try {
      await ensureSchema(env);
      const m = request.method;
      if (p === "/api/ask/config" && m === "GET") return askConfig(env);
      if (p === "/api/ask" && m === "POST") return await askCreate(request, env, ctx);
      if (p === "/api/ask/check" && m === "POST") return await askCheck(request, env);
      if (p === "/api/ask/view" && m === "POST") return await askView(request, env);
      if (p === "/api/qna" && m === "GET") return await qnaList(url, env);
      if (p === "/api/push/key" && m === "GET") return await pushKey(env, H);
      if (p === "/api/push/subscribe" && m === "POST") return await pushSubscribe(request, env, H);
      if (p === "/api/push/unsubscribe" && m === "POST") return await pushUnsubscribe(request, env, H);
      if (p === "/api/push/feed" && m === "GET") return await pushFeed(url, env, H);
      if (p.startsWith("/admin/api/")) {
        const a = await requireAdmin(request, env);
        if (a.error) return a.error;
        if (p === "/admin/api/me" && m === "GET") return json({ ok: true, email: a.email });
        if (p === "/admin/api/list" && m === "GET") return await adminList(url, env);
        if (p === "/admin/api/answer" && m === "POST") return await adminAnswer(request, env);
        if (p === "/admin/api/mark" && m === "POST") return await adminMark(request, env);
        if (p === "/admin/api/delete" && m === "POST") return await adminDelete(request, env);
        if (p === "/admin/api/block" && m === "POST") return await adminBlock(request, env, true);
        if (p === "/admin/api/unblock" && m === "POST") return await adminBlock(request, env, false);
        if (p === "/admin/api/push" && m === "GET") return await pushStats(env, H);
      }
      return fail("없는 주소예요.", 404, "not_found");
    } catch (e) {
      console.error(e && e.stack || e);
      return fail("서버에서 문제가 생겼어요. 잠시 후 다시 시도해 주세요.", 500, "server");
    }
  },
  /* 1분마다: 새 글이 있으면 알림 보내기 */
  async scheduled(event, env, ctx) {
    if (!env.DB) return;
    ctx.waitUntil((async () => {
      try { await ensureSchema(env); const r = await pushTick(env); if (r.found.added || !r.sent.idle) console.log("push tick", JSON.stringify(r)); }
      catch (e) { console.error("push tick failed", e && e.stack || e); }
    })());
  },
};
