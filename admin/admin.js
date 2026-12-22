(function(){
"use strict";
var TABS=[["new","새 문의"],["waiting","답변 대기"],["answered","답변 완료"],["public","공개 Q&A"],["all","전체"],["blocked","차단"]];
var state={filter:"new",q:"",items:[],counts:{},open:{}};
var $=function(id){return document.getElementById(id);};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function pad(n){return n<10?"0"+n:String(n);}
function when(ms){if(!ms)return"";var d=new Date(ms);return d.getFullYear()+"."+pad(d.getMonth()+1)+"."+pad(d.getDate())+" "+pad(d.getHours())+":"+pad(d.getMinutes());}
function no(n){var s=String(n);while(s.length<4)s="0"+s;return "No. "+s;}
function toast(t){var el=$("toast");el.textContent=t;el.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){el.classList.remove("on");},1800);}

/* 로그인이 풀리면 Cloudflare 로그인 화면으로 넘어가야 해서, 응답이 이상하면 다시 로그인 안내 */
function api(path,body){
  return fetch(path,{method:body?"POST":"GET",headers:body?{"content-type":"application/json"}:{},body:body?JSON.stringify(body):undefined,credentials:"same-origin",cache:"no-store",redirect:"manual"})
    .then(function(r){
      if(r.type==="opaqueredirect"||r.status===0)return {ok:false,code:"login",error:"로그인이 필요해요."};
      return r.json().catch(function(){return {ok:false,code:r.status===404?"no_api":"login",error:r.status===404?"질문함 서버가 연결되지 않았어요.":"로그인이 필요해요."};});
    },function(){return {ok:false,code:"login",error:"로그인이 필요해요."};});
}
function showMsg(d){
  var m=$("msg");m.hidden=false;
  var title={login:"다시 로그인해 주세요",access_not_configured:"관리 페이지 잠금이 아직 없어요",forbidden:"권한이 없어요",no_api:"서버가 연결되지 않았어요",no_db:"데이터베이스가 연결되지 않았어요"}[d.code]||"문제가 생겼어요";
  m.innerHTML='<b>'+esc(title)+'</b>'+esc(d.error||"")+(d.code==="login"?'<br><button class="btn pri" type="button" onclick="location.reload()">다시 로그인</button>':"");
  $("list").innerHTML="";
}
function drawTabs(){
  $("tabs").innerHTML=TABS.map(function(t){var c=state.counts[t[0]==="all"?"total":t[0]];
    return '<button type="button" data-f="'+t[0]+'" aria-pressed="'+(state.filter===t[0])+'">'+t[1]+'<span>'+(c||0)+'</span></button>';}).join("");
}
function contactHtml(c){
  if(!c)return"";
  var v=c.trim(),link="";
  if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))link="mailto:"+v;
  else if(/^https?:\/\//i.test(v))link=v;
  return '<div class="contact"><span class="k">답장 연락처</span>'+(link?'<a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">'+esc(v)+'</a>':'<span>'+esc(v)+'</span>')+
    '<small>답변 후 30일(답변이 없으면 접수 후 90일)이 지나면 자동으로 지워져요.</small></div>';
}
function itemHtml(x){
  var open=!!state.open[x.id],tags=[];
  if(x.status==="new")tags.push('<span class="tag new">NEW</span>');
  if(x.answer)tags.push('<span class="tag done">답변 완료</span>');
  if(x.answer&&x.is_public)tags.push('<span class="tag pub">공개</span>');
  if(x.contact)tags.push('<span class="tag">연락처 있음</span>');
  if(x.blocked)tags.push('<span class="tag blk">차단됨</span>');
  return '<article class="item'+(open?" open":"")+(x.status==="new"?" is-new":"")+'" data-id="'+x.id+'">'+
    '<button type="button" class="sum" data-act="toggle" aria-expanded="'+open+'"><span class="no">'+no(x.id)+'</span>'+
      '<span class="meta"><b>'+esc(x.nickname||"익명")+'</b>'+esc(x.category)+' · '+when(x.created_at)+'</span><span class="tags">'+tags.join("")+'</span>'+
      '<span class="pre">'+esc(x.body)+'</span></button>'+
    '<div class="detail"><div class="body">'+esc(x.body)+'</div>'+contactHtml(x.contact)+
      '<label class="k" for="ans-'+x.id+'">답변</label><textarea id="ans-'+x.id+'" placeholder="여기에 답변을 쓰면 질문한 사람이 확인 페이지에서 볼 수 있어요.">'+esc(x.answer||"")+'</textarea>'+
      '<div class="opts"><label class="chk"><input type="checkbox" id="pub-'+x.id+'"'+(x.is_public?" checked":"")+'> Q&amp;A에 공개 (닉네임·연락처는 공개되지 않아요)</label>'+
        '<button type="button" class="btn pri" data-act="save">답변 저장</button></div>'+
      '<div class="acts">'+(x.answer?"":'<button type="button" class="btn" data-act="mark" data-s="'+(x.status==="new"?"read":"new")+'">'+(x.status==="new"?"읽음으로 표시":"새 문의로 표시")+'</button>')+
        (x.blocked?'<button type="button" class="btn" data-act="unblock">차단 해제</button>':'<button type="button" class="btn warn" data-act="block">이 사람 차단</button>')+
        '<span class="sp"></span><span class="fp" title="같은 사람인지 구분하는 값">ID '+esc(String(x.fp||"").slice(0,8))+'</span>'+
        '<button type="button" class="btn warn" data-act="del">삭제</button></div></div></article>';
}
function drawList(){
  var L=$("list");
  if(!state.items.length){L.innerHTML='<p class="empty">'+(state.q?"검색 결과가 없어요.":"여기에 해당하는 문의가 없어요.")+'</p>';return;}
  L.innerHTML=state.items.map(itemHtml).join("");
}
function load(){
  var u="/admin/api/list?filter="+encodeURIComponent(state.filter)+(state.q?"&q="+encodeURIComponent(state.q):"");
  return api(u).then(function(d){
    if(!d.ok){showMsg(d);return;}
    $("msg").hidden=true;state.items=d.items;state.counts=d.counts||{};drawTabs();drawList();
  });
}
function find(id){for(var i=0;i<state.items.length;i++)if(state.items[i].id===id)return state.items[i];return null;}
document.addEventListener("click",function(e){
  var t=e.target.closest("[data-f]");
  if(t){state.filter=t.dataset.f;state.open={};load();return;}
  var b=e.target.closest("[data-act]");if(!b)return;
  var art=b.closest(".item"),id=art?+art.dataset.id:0,x=find(id);if(!x)return;
  var act=b.dataset.act;
  if(act==="toggle"){
    state.open[id]=!state.open[id];art.classList.toggle("open",state.open[id]);b.setAttribute("aria-expanded",String(state.open[id]));
    if(state.open[id]&&x.status==="new"&&!x.answer){api("/admin/api/mark",{id:id,status:"read"}).then(function(d){if(d.ok){var keep=$("ans-"+id).value,pub=$("pub-"+id).checked;x.status="read";if(state.counts.new)state.counts.new--;drawTabs();
      var tmp=document.createElement("div");tmp.innerHTML=itemHtml(x);var fresh=tmp.firstChild;art.replaceWith(fresh);$("ans-"+id).value=keep;$("pub-"+id).checked=pub;}});}
    return;
  }
  if(act==="save"){
    var ans=$("ans-"+id).value,pub=$("pub-"+id).checked;b.disabled=true;
    api("/admin/api/answer",{id:id,answer:ans,is_public:pub}).then(function(d){b.disabled=false;if(!d.ok){toast(d.error||"저장하지 못했어요.");if(d.code==="login")showMsg(d);return;}
      toast(ans.trim()?(pub?"답변 저장 · Q&A에 공개됐어요":"답변 저장 · 질문한 사람만 볼 수 있어요"):"답변을 지웠어요");load();});
    return;
  }
  if(act==="mark"){api("/admin/api/mark",{id:id,status:b.dataset.s}).then(function(d){if(d.ok){toast("바꿨어요");load();}else toast(d.error||"");});return;}
  if(act==="block"){if(!confirm("이 사람이 앞으로 문의를 보내지 못하게 막을까요?\n(이미 보낸 문의는 그대로 남아요)"))return;
    api("/admin/api/block",{id:id}).then(function(d){if(d.ok){toast("차단했어요");load();}else toast(d.error||"");});return;}
  if(act==="unblock"){api("/admin/api/unblock",{id:id}).then(function(d){if(d.ok){toast("차단을 풀었어요");load();}else toast(d.error||"");});return;}
  if(act==="del"){if(!confirm(no(id)+" 문의를 완전히 삭제할까요? 되돌릴 수 없어요."))return;
    api("/admin/api/delete",{id:id}).then(function(d){if(d.ok){toast("삭제했어요");delete state.open[id];load();}else toast(d.error||"");});return;}
});
$("search").addEventListener("submit",function(e){e.preventDefault();state.q=$("q").value.trim();if(state.q)state.filter="all";load();});
drawTabs();
/* 새 글 알림 구독자 수 */
function pushInfo(){api("/admin/api/push").then(function(d){var el=$("push");if(!el||!d.ok)return;
  var last=d.alerts&&d.alerts[0];
  el.innerHTML='<b>새 글 알림 구독</b><span>전체 <em>'+d.subs+'</em>명</span><span>공지 <em>'+d.notice+'</em></span><span>짧은 글 <em>'+d.notes+'</em></span>'+
    (last?'<span class="pl">최근 보낸 알림: '+esc(last.title)+' · '+(last.done?last.sent+'명에게 보냄':'보내는 중')+'</span>':'');
  el.hidden=false;});}
api("/admin/api/me").then(function(d){if(d.ok){$("me").textContent=d.email||"";load();pushInfo();}else showMsg(d);});
})();
