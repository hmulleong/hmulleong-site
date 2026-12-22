/* 흐물렁 새 글 알림 (서비스 워커)
   서버는 "새 글 있어요" 신호만 보내고, 여기서 블로그에 무슨 글인지 물어본 뒤 알림을 띄워요.
   구독자가 고른 종류(공지/짧은 글)와 마지막으로 본 알림 번호는 이 기기 안에만 저장돼요. */
const STATE = "/__hm_push_state";
const ICON = "/assets/push/icon-192.png";
const BADGE = "/assets/push/badge-96.png";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function readState() {
  try { const r = await (await caches.open("hm-push")).match(STATE); if (r) return await r.json(); } catch (e) {}
  return { last: 0, notice: true, notes: true };
}
async function saveState(s) {
  try { await (await caches.open("hm-push")).put(STATE, new Response(JSON.stringify(s), { headers: { "content-type": "application/json" } })); } catch (e) {}
}
async function feed(q) {
  try { const r = await fetch("/api/push/feed?" + q, { cache: "no-store" }); const d = await r.json(); return (d && d.items) || []; } catch (e) { return []; }
}

self.addEventListener("push", (e) => e.waitUntil((async () => {
  const s = await readState();
  const kinds = "notice=" + (s.notice ? 1 : 0) + "&notes=" + (s.notes ? 1 : 0);
  let items = await feed("after=" + (s.last || 0) + "&" + kinds);
  if (!items.length) items = await feed("last=1&" + kinds); // 같은 알림이 두 번 와도 같은 표시라 겹치지 않아요
  if (!items.length) items = [{ id: 0, title: "HMULLEONG", body: "블로그에 새 소식이 있어요.", url: "/#feed" }];
  for (const it of items.slice(-3)) {
    await self.registration.showNotification(it.title, { body: it.body, icon: ICON, badge: BADGE, tag: "hm-" + it.id, data: { url: it.url || "/" } });
  }
  s.last = Math.max(s.last || 0, ...items.map((i) => i.id || 0));
  await saveState(s);
})()));

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(self.location.origin) && "focus" in w) {
        try { await w.navigate(url); } catch (err) {}
        return w.focus();
      }
    }
    return self.clients.openWindow(url);
  })());
});

/* 브라우저가 알림 주소를 바꾸면 새 주소로 다시 등록 */
self.addEventListener("pushsubscriptionchange", (e) => e.waitUntil((async () => {
  try {
    const s = await readState();
    let opts = e.oldSubscription && e.oldSubscription.options;
    if (!opts || !opts.applicationServerKey) {
      const k = await (await fetch("/api/push/key", { cache: "no-store" })).json();
      let b = k.key.replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
      opts = { userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(b), (c) => c.charCodeAt(0)) };
    }
    const sub = e.newSubscription || await self.registration.pushManager.subscribe(opts);
    await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, notice: !!s.notice, notes: !!s.notes }) });
  } catch (err) {}
})()));
