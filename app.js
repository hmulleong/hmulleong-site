(function(){
"use strict";
var S=null;
var app=document.getElementById("app");
var canWrite=false,artifactNs=null,assetsNs=null;
var giftFilter="전체";
var KIND={notice:"NOTICE",update:"UPDATE",news:"NEWS"};
var KIND_KO={notice:"공지",update:"업데이트",news:"소식"};
var ARROW='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"><path d="M3 12h18M15 6l6 6-6 6"/></svg>';
var ARROW_W='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
var ARROW_L='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';

function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function safeUrl(u){u=String(u||"").trim();return /^https?:\/\//i.test(u)?u:"";}
function src(v){v=String(v||"").trim();if(!v)return"";if(/^https?:\/\//i.test(v))return v;return /^[A-Za-z0-9_\-][A-Za-z0-9_\-.\/ ]*$/.test(v)&&v.indexOf("..")<0?v:"";}
function pad(n){return n<10?"0"+n:String(n);}
function fmt(d){return (d||"").replace(/-/g,".");}
function today(){var n=new Date();return n.getFullYear()+"-"+pad(n.getMonth()+1)+"-"+pad(n.getDate());}
function prose(t){return String(t||"").split(/\n\s*\n/).map(function(p){var h=esc(p.trim()).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\n/g,"<br>");return h?"<p>"+h+"</p>":"";}).join("");}
function excerpt(t){return String(t||"").replace(/\*\*/g,"").replace(/\s+/g," ").trim();}
function clone(o){return JSON.parse(JSON.stringify(o));}
function find(list,id){for(var i=0;i<list.length;i++)if(list[i].id===id)return list[i];return null;}
function postsSorted(){return S.posts.slice().sort(function(a,b){if(!!a.pinned!==!!b.pinned)return b.pinned?1:-1;return (b.date||"").localeCompare(a.date||"")||(b.created||0)-(a.created||0);});}
function giftsSorted(){return S.gifts.slice().sort(function(a,b){return (b.date||"").localeCompare(a.date||"")||(b.created||0)-(a.created||0);});}

/* ---------- views ---------- */
function header(home){
  return '<header class="top"><div class="wrap"><a class="logo" href="#top">'+esc(S.site.name)+'</a>'+
    '<nav class="nav" aria-label="주 메뉴">'+(archiveOpen()?'<a href="#characters">Characters</a>'+((S.worlds||[]).length?'<a href="#worlds">Worlds</a>':""):"")+'<a href="#feed">Notes</a>'+(uploads().length?'<a href="#upload">Upload</a>':"")+navLinks()+'<a href="#ask" data-ask'+(askOn()?"":" hidden")+'>Ask</a><a href="#gifts">Gifts</a></nav></div></header>';
}
function heroMedia(){
  var v=src(S.site.video),p=src(S.site.poster),op=Math.max(.1,Math.min(1,(+S.site.opacity||60)/100));
  var inner=v?(/\.gif(\?|#|$)/i.test(v)?'<img src="'+esc(v)+'" alt="">':'<video src="'+esc(v)+'"'+(p?' poster="'+esc(p)+'"':"")+' autoplay muted loop playsinline aria-hidden="true"></video>'):(p?'<img src="'+esc(p)+'" alt="">':"");
  return '<div class="hero-media" style="opacity:'+op+'">'+inner+'</div>';
}
/* 첫 화면: 영상 + 왼쪽 세로 이름(아래에서 위로 써지는 애니메이션) + 늦게 뜨는 버튼 */
function hero(){
  var name=S.site.name||"Hmulleong",n=Array.from(name).length,cn=S.chars.length,wn=(S.worlds||[]).length;
  return '<section class="hero" id="top" style="--n:'+n+'">'+heroMedia()+'<div class="hero-shade" aria-hidden="true"></div>'+header(true)+
    '<h1 class="vname" aria-label="'+esc(name)+'"><svg class="vn-svg" aria-hidden="true"><text>'+esc(name.toUpperCase())+'</text></svg></h1>'+
    '<div class="wrap hero-in">'+
    (archiveOpen()?'<div class="hero-side late"><span class="hs-k">'+pad(cn)+' Characters'+(wn?' &nbsp;—&nbsp; '+pad(wn)+' Worlds':"")+'</span>'+
    '<a href="#characters" class="pill"><span class="l">캐릭터 보러가기</span></a></div></div>'+
    '<a href="#characters" class="scroll late">Scroll<i aria-hidden="true"></i></a></section>':
    '<div class="hero-side late">'+heroNote()+'<span class="hs-k">Notes &nbsp;—&nbsp; Notice</span>'+
    '<a href="#feed" class="pill"><span class="l">소식 보러가기</span></a></div></div>'+
    '<a href="#feed" class="scroll late">Scroll<i aria-hidden="true"></i></a></section>');
}
function heroNote(){
  var l=(S.notes||[]).length?notesSorted()[0]:null;if(!l)return"";
  return '<a class="hero-note" href="#feed"><span class="hn-k"><b>Latest note</b><time>'+esc(fmt(l.date))+'</time></span><span class="hn-t">'+esc(excerpt(l.text))+'</span><span class="hn-by">— '+esc(nick())+'</span></a>';
}
function secHead(t,d,right,extra){return '<div class="sec-head"><div class="sh-l"><span class="sec-idx" aria-hidden="true"></span><h2>'+t+'</h2>'+(d?'<p>'+d+'</p>':"")+(extra||"")+'</div>'+(right||"")+'</div>';}
/* 팔레트 카드처럼 칸이 나뉜 작은 정보 표 */
function spec(cells){return '<dl class="stats">'+cells.map(function(c){return '<div class="st"><dd>'+c[1]+'</dd><dt>'+c[0]+'</dt></div>';}).join("")+'</dl>';}
/* 섹션 제목: 포스터처럼 굵은 글씨 두 줄이 스크롤에 따라 서로 반대로 움직여요 */
function fxBand(t){var a="";for(var i=0;i<6;i++)a+='<span>'+esc(t)+'</span><i>—</i>';
  return '<div class="fx" aria-hidden="true"><div class="fx-row" data-dir="-1">'+a+'</div><div class="fx-row o" data-dir="1">'+a+'</div></div>';}
function secTop(t,right,extra){return fxBand(t)+'<div class="wrap"><div class="sec-top"><h2 class="sr">'+esc(t)+'</h2>'+(extra||"")+(right||"")+'</div></div>';}
function more(href,label){return '<a href="'+href+'" class="pill"><span class="l">'+(label||"전체 보기")+'</span><span class="a">'+ARROW+'</span></a>';}
/* 캐릭터 카드(3:4) — 메인 계단 배치와 전체 보기 그리드에서 같이 씀 */
function charCard(c,i){
  var im=src(c.cover),lk=c.adult&&!isAdult();
  return '<a class="ch'+(lk?" lock":"")+'" href="#c-'+esc(c.id)+'" style="--i:'+i+'">'+
    '<span class="ch-img">'+(im?'<img src="'+esc(im)+'" alt="" loading="lazy">':'<span class="ph" aria-hidden="true">'+esc((c.name||"?").charAt(0))+'</span>')+(c.adult?'<span class="b19" aria-label="성인 전용">19</span>':"")+'</span>'+
    '<span class="ch-cap"><span class="ch-no">'+pad(i+1)+'</span><span class="ch-t"><b>'+esc(c.name)+'</b>'+(c.role?'<span>'+esc(c.role)+'</span>':"")+'</span></span></a>';
}
/* 메인 캐릭터 섹션: 화면 높이를 꽉 채우는 흰 세로 제목(검정→베이지 그라데이션 위) + 그려준 배치 그대로의 사진 6장 */
/* 무대 크기(w×h)와 사진 자리 [x, y, 폭, 높이] — 데스크톱은 보내준 그림(1600×900)에서 잰 값. order = 캐릭터가 들어가는 순서 */
var CL={d:{w:1145,h:792,f:[[185,0,288,390],[487,114,287,276],[788,139,357,251],[0,404,360,252],[374,404,288,388],[676,404,288,276]],
          order:[0,4,1,5,2,3],pin:[72,70,40,30,50,78],link:[964,712]},
        m:{w:100,h:198,f:[[0,0,48,64],[52,16,48,48],[0,106,48,34],[0,68,48,34],[52,68,48,64],[52,136,48,48]],
          order:[0,4,1,5,2,3],pin:[72,70,40,30,50,78],link:[100,189]}};
var CL_SP=[.1,-.08,.12,-.1,.07,-.12];
var CL_CROP=[["50% 26%",1.7],["32% 22%",2.3],["55% 62%",1.35],["62% 30%",1.9],["45% 45%",1.15]];
function chCollage(key){
  var L=CL[key],n=S.chars.length,slots=[],frames=[];
  var covers=S.chars.filter(function(c){return src(c.cover);});
  L.order.forEach(function(fi,k){
    if(k<n)slots[fi]={c:S.chars[k],i:k,ch:true};
    else if(covers.length){var j=k-n,cv=covers[j%covers.length];slots[fi]={c:cv,i:S.chars.indexOf(cv),ch:false,crop:CL_CROP[Math.floor(j/covers.length)%CL_CROP.length]};}
  });
  var seq=0;
  L.order.forEach(function(fi){var s=slots[fi];if(!s)return;var f=L.f[fi],c=s.c,im=src(c.cover),lk=c.adult&&!isAdult(),k=seq++;
    var st='--x:'+f[0]+';--y:'+f[1]+';--w:'+f[2]+';--h:'+f[3]+';--px:'+L.pin[fi]+'%;z-index:'+(s.ch?3:2);
    var img=im?'<img src="'+esc(im)+'" alt="" loading="lazy"'+(s.crop?' style="object-position:'+s.crop[0]+';--z:'+s.crop[1]+'"':'')+'>':'<span class="ph" aria-hidden="true">'+esc((c.name||"?").charAt(0))+'</span>';
    frames[fi]='<div class="clf" style="'+st+'" data-sp="'+CL_SP[fi]+'"><div class="clf-in" style="--k:'+k+'">'+
      '<a class="clf-c'+(lk?" lock":"")+(s.ch?"":" fill")+'" href="#c-'+esc(c.id)+'"'+(s.ch?' aria-label="'+esc(c.name)+'"':' tabindex="-1" aria-hidden="true"')+'>'+
      '<span class="clf-im">'+img+'</span>'+(s.ch&&c.adult?'<span class="b19" aria-hidden="true">19</span>':"")+
      (s.ch?'<span class="clf-cap"><span class="clf-no">'+pad(s.i+1)+'</span><b>'+esc(c.name)+'</b></span>':"")+'<i class="clf-pin" aria-hidden="true"></i></a></div></div>';});
  return '<div class="clg clg-'+key+'">'+frames.join("")+
    '<a class="cl-all" href="#all-chars" style="--rx:'+L.link[0]+';--ty:'+L.link[1]+'"><span class="clf-in" style="--k:6">View All Characters</span></a></div>';
}
function charsSec(){
  var n=S.chars.length;
  return '<section class="sec @T chars" id="characters"><div class="wrap ch-full"><div class="ch-vt"><h2 class="vt vt-fit" data-max="150">Characters</h2></div>'+
    '<div class="ch-area">'+(n?chCollage("d")+chCollage("m"):'<div class="empty-g">곧 캐릭터가 올라와요.</div>')+'</div></div></section>';
}
/* 세로 제목을 화면 위에서 아래까지 맞춤 (폰에서는 글자 크기 제한 + 자간으로 채움) */
/* 첫 화면 이름: 글자 잉크 크기를 재서 화면 위·아래·왼쪽 끝에 딱 붙게 맞춰요 */
var NAME_BOX=null;
function fitName(){
  var h=document.querySelector(".hero .vname"),svg=h&&h.querySelector("svg"),tx=svg&&svg.querySelector("text");if(!tx)return;
  function go(){
    var c=document.createElement("canvas").getContext("2d");c.font="900 100px "+getComputedStyle(tx).fontFamily;
    var m=c.measureText(tx.textContent),L=m.actualBoundingBoxLeft,R=m.actualBoundingBoxRight,A=m.actualBoundingBoxAscent,D=m.actualBoundingBoxDescent;
    NAME_BOX=(A+D)/(L+R);
    tx.setAttribute("font-size","100");tx.setAttribute("transform","rotate(-90)");
    svg.setAttribute("viewBox",(-A).toFixed(2)+" "+(-R).toFixed(2)+" "+(A+D).toFixed(2)+" "+(L+R).toFixed(2));
    svg.style.aspectRatio=NAME_BOX.toFixed(5);h.classList.add("ready");nameW();
  }
  if(document.fonts&&document.fonts.load)document.fonts.load('900 100px "Saira Condensed"').then(go,go);else go();
}
function nameW(){var hero=document.querySelector(".hero");if(hero&&NAME_BOX)hero.style.setProperty("--nw",(hero.clientHeight*NAME_BOX).toFixed(1)+"px");}
function fitVT(){
  var els=document.querySelectorAll(".vt-fit");
  var tall=window.matchMedia&&window.matchMedia("(max-width:640px),(max-aspect-ratio:1/1)").matches;
  for(var i=0;i<els.length;i++){var el=els[i],H=el.parentElement.clientHeight;
    /* 세로로 긴 화면에서는 섹션 높이가 사진 높이를 따르므로, 사진 무대 높이에 맞춤 */
    if(tall){var box=el.closest(".ch-full"),st=box&&box.querySelectorAll(".clg");if(st)for(var q=0;q<st.length;q++)if(st[q].offsetParent){H=st[q].getBoundingClientRect().height;break;}}
    if(!H)continue;
    var max=window.innerWidth<640?70:+(el.dataset.max||150);
    el.style.letterSpacing="0px";el.style.fontSize="100px";
    var h=el.getBoundingClientRect().height;if(!h)continue;
    var fs=100*H/h;
    if(fs>max){el.style.fontSize=max+"px";var h2=el.getBoundingClientRect().height,cnt=Array.from(el.textContent).length;el.style.letterSpacing=Math.max(0,(H-h2)/cnt).toFixed(1)+"px";}
    else el.style.fontSize=fs.toFixed(1)+"px";
    var sec=el.closest(".chars");if(sec)sec.style.setProperty("--vtr",Math.round(el.getBoundingClientRect().right-sec.getBoundingClientRect().left)+"px");}
}
var chIO=null,chRaf=false;
function chParallax(){
  var gs=document.querySelectorAll(".clg");if(!gs.length)return;
  if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  var vh=window.innerHeight;
  for(var i=0;i<gs.length;i++){var g=gs[i];if(!g.offsetParent)continue;var r=g.getBoundingClientRect();
    if(r.bottom<-200||r.top>vh+200)continue;
    /* 섹션이 화면 가운데 오면 0 → 격자가 딱 맞고, 스크롤 중에는 카드마다 다른 속도로 떠다님 */
    var d=r.top+r.height/2-vh/2,cs=g.querySelectorAll(".clf[data-sp]");
    for(var k=0;k<cs.length;k++)cs[k].style.transform="translate3d(0,"+(d*(+cs[k].dataset.sp)*-.1).toFixed(1)+"px,0)";}
}
function bindChars(){
  fitVT();
  var gs=document.querySelectorAll(".clg");
  if(!("IntersectionObserver" in window)){for(var i=0;i<gs.length;i++)gs[i].classList.add("in");return;}
  if(chIO)chIO.disconnect();
  chIO=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");chIO.unobserve(e.target);}});},{threshold:.15});
  for(var j=0;j<gs.length;j++)chIO.observe(gs[j]);
  chParallax();
}
window.addEventListener("scroll",function(){if(chRaf)return;chRaf=true;requestAnimationFrame(function(){chRaf=false;chParallax();feedFx();barFx();});},{passive:true});
/* 위쪽 메뉴 바: 조금 내리면 유리처럼 흐려지는 배경 */
function barFx(){document.documentElement.classList.toggle("scrolled",window.scrollY>24);}
window.addEventListener("resize",function(){fitVT();chParallax();nameW();});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){fitVT();});
function allChars(){
  var n=S.chars.length;
  return '<div class="bone page">'+subHeader()+'<main class="wrap detail"><a class="back" href="#characters">← 메인으로</a>'+
    '<div class="ac-head"><h1>All Characters</h1><span class="ch-count">'+pad(n)+'<small>Characters</small></span></div>'+
    (n?'<div class="ac-grid">'+S.chars.map(charCard).join("")+'</div>':'<div class="empty-g">곧 캐릭터가 올라와요.</div>')+
    '</main></div>'+footer();
}
/* 공지: 날짜가 왼쪽에 크게 붙는 타임라인 */
function newsSec(){
  var list=postsSorted().slice(0,4);
  var rows=list.map(function(p){
    var d=String(p.date||""),md=/^\d{4}-\d{2}-\d{2}/.test(d)?d.slice(5,7)+"."+d.slice(8,10):fmt(d),yr=/^\d{4}/.test(d)?d.slice(0,4):"";
    return '<li><a class="tl-row" href="#p-'+esc(p.id)+'"><span class="tl-date"><b>'+esc(md)+'</b>'+(yr?'<small>'+esc(yr)+'</small>':"")+'</span><span class="tl-dot" aria-hidden="true"></span>'+
      '<span class="tl-body"><span class="tl-kind">( '+(KIND[p.kind]||"NOTICE")+' )'+(p.pinned?'<em>Pinned</em>':"")+'</span><h3>'+esc(p.title)+'</h3>'+(p.body?'<span class="tl-ex">'+esc(excerpt(p.body))+'</span>':"")+'</span>'+
      '<span class="tl-go" aria-hidden="true">'+ARROW+'</span></a></li>';
  }).join("");
  return '<section class="sec @T" id="news"><div class="wrap">'+secHead("Notice &amp; News","공지, 업데이트, 소소한 소식을 한곳에 모아둬요.",more("#all-news"))+
    (rows?'<ol class="tl">'+rows+'</ol>':'<div class="empty-g">아직 올라온 소식이 없어요.</div>')+'</div></section>';
}
function giftsGrid(){
  var all=giftsSorted();
  var list=all.filter(function(g){return giftFilter==="전체"||g.kind===giftFilter;});
  var items=list.map(function(g){
    var im=src(g.image);
    return '<a class="gc" href="#g-'+esc(g.id)+'">'+(im?'<img src="'+esc(im)+'" alt="'+esc(g.title||g.kind)+'" loading="lazy">':'<div class="ph">이미지 없음</div>')+
      '<span class="sh" aria-hidden="true"></span><span class="tag '+(g.kind==="축전"?"w":"g")+'">'+esc(g.kind)+'</span>'+
      '<span class="cap">'+(g.title?'<b>'+esc(g.title)+'</b>':"")+(g.from?'<span>from '+esc(g.from)+'</span>':"")+'</span></a>';
  }).join("");
  return '<div class="thanks"><span class="lbl">Thank you</span><b>From you,<br>with love.</b><small>받은 축전과 선물을 모아두는 곳이에요. 마음을 보내주신 분들께 고마워요.</small></div>'+
    (items||'<div class="empty-g">'+(all.length?"이 분류에는 아직 없어요.":"아직 올라온 축전·선물이 없어요.")+'</div>');
}
function giftChips(){
  var all=S.gifts;
  return ["전체","축전","선물"].map(function(l){
    var c=l==="전체"?all.length:all.filter(function(g){return g.kind===l;}).length;
    return '<button type="button" class="chip" data-act="gf" data-v="'+l+'" aria-pressed="'+(l===giftFilter)+'">'+l+'<span>'+c+'</span></button>';
  }).join("");
}
function giftsSec(){
  var list=giftsSorted().filter(function(g){return src(g.image);});
  var nA=S.gifts.filter(function(g){return g.kind==="축전";}).length,nB=S.gifts.filter(function(g){return g.kind==="선물";}).length;
  var head=secTop("Gift & Art",S.gifts.length?more("#all-gifts"):"",spec([["축전",nA],["선물",nB],["전체",S.gifts.length]]));
  if(!list.length)return '<section class="sec @T" id="gifts">'+head+'<div class="wrap"><div class="mason">'+giftsGrid()+'</div></div></section>';
  var base=list.slice();while(base.length<8)base=base.concat(list);
  function item(g,dup){
    var im=src(g.image);
    return '<a class="mq-item" href="#g-'+esc(g.id)+'"'+(dup?' tabindex="-1" aria-hidden="true"':"")+'><img src="'+esc(im)+'" alt="'+esc(g.title||g.kind)+'" loading="lazy">'+
      '<span class="mq-cap"><span class="tag '+(g.kind==="축전"?"w":"g")+'">'+esc(g.kind)+'</span>'+(g.from?'<span>from '+esc(g.from)+'</span>':"")+'</span></a>';
  }
  var half=base.map(function(g,i){return item(g,i>=list.length);}).join("");
  var dup=base.map(function(g){return item(g,true);}).join("");
  return '<section class="sec @T" id="gifts">'+head+'<div class="mq" aria-label="받은 축전과 선물"><div class="mq-track" style="--dur:'+(base.length*6)+'s">'+half+dup+'</div></div></section>';
}
function allGifts(){
  return subHeader()+'<main class="wrap detail"><a class="back" href="#gifts">← 메인으로</a><div class="sec-head" style="margin-top:24px"><div><h2>Gifts &amp; Art</h2><p>받은 축전과 선물</p></div>'+
    '<div class="chips" role="group" aria-label="축전 · 선물 분류">'+giftChips()+'</div></div><div class="mason" id="mason">'+giftsGrid()+'</div></main>'+footer();
}
function platforms(){return (S.site.platforms||[]).filter(function(l){return l&&l.label&&safeUrl(l.url);});}
function navLinks(){
  var pl=platforms();if(!hasLinks())return"";
  if(pl.length===1&&!safeUrl(S.site.pushoong))return '<a href="'+esc(safeUrl(pl[0].url))+'" target="_blank" rel="noopener">'+esc(pl[0].label)+' <span aria-hidden="true">↗</span></a>';
  return '<a href="#links">Links</a>';
}
function hasLinks(){return platforms().length>0||!!safeUrl(S.site.pushoong);}
function linksSec(){
  if(!hasLinks())return"";
  var pl=platforms(),pu=safeUrl(S.site.pushoong);
  function row(url,title,note){
    return '<a class="lk-r" href="'+esc(url)+'" target="_blank" rel="noopener"><span class="lk-t"><b>'+title+'</b>'+(note?'<small>'+note+'</small>':"")+'</span><span class="lk-go" aria-hidden="true">↗</span></a>';}
  return '<section class="sec @T" id="links">'+secTop("Links")+'<div class="wrap"><div class="lk">'+
    (pu?row(pu,"익명으로 말 걸기","푸슝 · 궁금한 것, 하고 싶은 말을 익명으로 남겨주세요."):"")+
    pl.map(function(l){return row(safeUrl(l.url),esc(l.label),esc(l.note||""));}).join("")+'</div></div></section>';
}
/* 업로드: 공지 바로 아래에 나오는 큰 카드. data.json의 uploads에 적은 순서대로 보여요 */
function uploads(){return (S.uploads||[]).filter(function(u){return u&&u.title&&safeUrl(u.link);});}
function uploadSec(){
  var us=uploads();if(!us.length)return"";
  return '<section class="sec @T" id="upload">'+secTop("Upload")+'<div class="wrap"><div class="ups">'+us.map(function(u){
    var url=esc(safeUrl(u.link)),w=find(S.worlds||[],u.world),m=mediaTag(u.image,"",u.poster);
    return '<article class="up'+(u.tall?" tall":"")+'">'+(m?'<a class="up-img" href="'+url+'" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">'+m+'</a>':"")+
      '<div class="up-b">'+(u.date?'<time datetime="'+esc(u.date)+'">'+esc(fmt(u.date))+'</time>':"")+'<h3>'+esc(u.title)+'</h3>'+(u.note?'<p>'+esc(u.note)+'</p>':"")+
      '<div class="up-go"><a class="pill" href="'+url+'" target="_blank" rel="noopener"><span class="l">보러가기</span><span class="a">'+ARROW+'</span></a>'+
      (w&&worldOpen(w)?'<a class="abtn" href="#w-'+esc(w.id)+'">세계관</a>':"")+'</div></div></article>';}).join("")+'</div></div></section>';
}
function charLinks(c){
  var ls=(c.links||[]).filter(function(l){return l&&safeUrl(l.url);});
  if(!ls.length&&safeUrl(c.link))ls=[{label:"",url:c.link}];
  if(!ls.length)return"";
  return '<div class="c-links">'+ls.map(function(l){return '<a class="pill" href="'+esc(safeUrl(l.url))+'" target="_blank" rel="noopener"><span class="l">'+(l.label?esc(l.label)+'에서 만나기':"캐릭터 만나러 가기")+' ↗</span></a>';}).join("")+'</div>';
}
function footer(){
  return '<footer class="foot"><div class="wrap foot-in"><a class="foot-logo" href="#top">'+esc(S.site.name)+'</a><span class="foot-r"><span>© '+new Date().getFullYear()+' '+esc(S.site.name.toLowerCase())+' · Character Archive</span>'+
    (isAdult()?'<button type="button" class="unadult" data-act="unadult">성인 인증 해제</button>':"")+'</span></div></footer>';
}
function subHeader(){return '<div style="position:relative">'+header()+'</div>';}
function adminRow(type,id,extra){
  if(!canWrite)return"";
  return '<div class="admin-row">'+(extra||"")+'<button class="abtn" data-act="edit" data-t="'+type+'" data-id="'+esc(id)+'">수정</button><button class="abtn danger" data-act="del" data-t="'+type+'" data-id="'+esc(id)+'">삭제</button><span class="status" id="row-status"></span></div>';
}
var adultMem=false;
function isAdult(){try{var v=localStorage.getItem("hm-adult");if(v&&Date.now()-(+v)<30*864e5)return true;}catch(e){}return adultMem;}
function setAdult(on){adultMem=on;try{if(on)localStorage.setItem("hm-adult",String(Date.now()));else localStorage.removeItem("hm-adult");}catch(e){}}
function isMinor(){try{return sessionStorage.getItem("hm-minor")==="1";}catch(e){return false;}}
function gateBox(msg){
  if(isMinor())return '<div class="gate"><span class="b19">19</span><h2>볼 수 없는 내용이에요</h2><p>만 19세 미만은 이 내용을 볼 수 없어요.</p><a class="back" href="#characters">← 다른 캐릭터 보기</a></div>';
  return '<form class="gate" data-gate novalidate><span class="b19">19</span><h2>성인 인증</h2><p>'+msg+'</p>'+
    '<div class="f"><label for="g-year">출생 연도</label><input type="text" id="g-year" inputmode="numeric" maxlength="4" placeholder="예: 1998" autocomplete="bday-year"></div>'+
    '<label class="chk"><input type="checkbox" id="g-agree"> 만 19세 이상이며, 성인 내용 열람에 동의해요.</label>'+
    '<div class="p-actions"><span class="status" id="g-status"></span><button type="submit" class="btn-w">확인</button></div>'+
    '<p style="font-size:12px;color:var(--dim)">확인하면 이 브라우저에서 30일 동안 다시 묻지 않아요.</p></form>';
}
document.addEventListener("submit",function(e){
  var f=e.target;if(!f.hasAttribute||!f.hasAttribute("data-gate"))return;
  e.preventDefault();
  var st=document.getElementById("g-status"),y=+document.getElementById("g-year").value.trim(),now=new Date().getFullYear();
  if(!y||y<1900||y>now){setStatus(st,"출생 연도를 네 자리로 적어주세요.",true);return;}
  if(!document.getElementById("g-agree").checked){setStatus(st,"열람 동의에 체크해 주세요.",true);return;}
  if(now-y<19){try{sessionStorage.setItem("hm-minor","1");}catch(x){}lastMode=null;route();return;}
  setAdult(true);var sy=window.scrollY;lastMode=null;route();window.scrollTo(0,sy);
});
/* ---------- 캐릭터 첫 페이지: 조각난 이미지 모자이크 ---------- */
/* I 이미지 조각 · F 흐린 조각 · J 어긋난 조각 · . 빈칸 · N 번호 · G 태그 · R 한 줄 소개 · A 이름(여러 칸) */
var MZ={d:{cols:6,map:["IIIIN.","GIIIII","AAFJIF","AAIFRR"]},m:{cols:3,map:["NII","III","IFG","JII","RRI","AAA","AAA"]}};
function enName(c){return String(c&&c.en||"").trim();}
function dispName(c){return enName(c)||c.name;}
/* 글자 폭 대략치(한글 1, 대문자 .68, 소문자 .55, 공백 .3) — 이름 크기 맞출 때 씀 */
function wlen(s,cond){var w=0;Array.from(String(s||"")).forEach(function(ch){w+=/[ᄀ-ᇿ㄰-㆏가-힯]/.test(ch)?1:/\s/.test(ch)?(cond?.22:.3):/[A-Z0-9]/.test(ch)?(cond?.5:.68):(cond?.42:.55);});return w;}
function mzText(ch,c,i,span,rows){
  if(ch==="N")return '<div class="mz-x mz-n"><span class="lt">character</span><b>No. '+pad(i+1)+'</b></div>';
  if(ch==="G"){var t=(c.tags||[]).filter(Boolean);
    return '<div class="mz-x mz-g">'+(t.length?'<span class="lt">#'+esc(t[0])+'</span>'+(t.length>1?'<b>'+t.slice(1).map(function(x){return '<span class="nw">#'+esc(x)+'</span>';}).join(" ")+'</b>':""):"")+'</div>';}
  if(ch==="R")return '<div class="mz-x mz-r">'+(c.role?'<p>'+esc(c.role)+'</p>':"")+'</div>';
  if(ch==="A"){
    var en=enName(c).toUpperCase(),words=en?en.split(/\s+/):[],lt="",b,ko="";
    if(words.length>1){lt=words[0];b=words.slice(1).join(" ");ko=c.name;}else if(words.length){b=words[0];ko=c.name;}else b=c.name;
    var longest=0;(lt+" "+b).split(/\s+/).forEach(function(x){longest=Math.max(longest,wlen(x));});
    var lines=(lt?1:0)+(en?b.split(/\s+/).length:Math.min(3,b.split(/\s+/).length));
    var fs=Math.min(.62,span*.92/Math.max(longest,1),rows*.82/Math.max(lines,1));
    return '<div class="mz-x mz-a" style="--fs:'+fs.toFixed(3)+'">'+(lt?'<span class="lt">'+esc(lt)+'</span>':"")+'<b>'+esc(b)+'</b>'+(ko?'<small>'+esc(ko)+'</small>':"")+'</div>';
  }
  return '<div class="mz-x"></div>';
}
function mosaic(c,key,i,locked){
  var M=MZ[key],rows=M.map.length,cols=M.cols,im=src(c.cover),out=[],seen={};
  for(var r=0;r<rows;r++)for(var k=0;k<cols;k++){
    var ch=M.map[r].charAt(k),ga='grid-area:'+(r+1)+'/'+(k+1);
    if(ch==="I"||ch==="F"||ch==="J"){
      out.push('<span class="mz-t'+(ch==="F"?" mz-f":ch==="J"?" mz-j":"")+'" style="'+ga+';--c:'+k+';--r:'+r+';--d:'+((k*7+r*5)%11)+'">'+(im?'<img src="'+esc(im)+'" alt="" decoding="async">':"")+'</span>');
    }else if(ch===".")out.push('<span class="mz-e" style="'+ga+'"></span>');
    else if(!seen[ch]){seen[ch]=1;var r2=r,k2=k;
      for(var rr=r;rr<rows;rr++)for(var kk=k;kk<cols;kk++)if(M.map[rr].charAt(kk)===ch){if(rr>r2)r2=rr;if(kk>k2)k2=kk;}
      out.push('<div class="mz-cell" style="grid-area:'+(r+1)+'/'+(k+1)+'/'+(r2+2)+'/'+(k2+2)+'">'+mzText(ch,c,i,k2-k+1,r2-r+1)+'</div>');}
  }
  return '<div class="mz-box mz-'+key+(locked?" lock":"")+(im?"":" noimg")+'"'+(key==="d"?' role="img" aria-label="'+esc(c.name)+' 이미지"':' aria-hidden="true"')+'><div class="mz" style="--cols:'+cols+';--rows:'+rows+'">'+
    (im?'<img class="mz-full" src="'+esc(im)+'" alt="" decoding="async">':"")+out.join("")+'</div></div>';
}
function charView(c){
  var i=S.chars.indexOf(c),n=S.chars.length;
  var prev=S.chars[(i-1+n)%n],next=S.chars[(i+1)%n],ok=isAdult(),locked=c.adult&&!ok;
  var move=canWrite&&n>1?'<button class="abtn" data-act="move" data-d="-1" data-id="'+esc(c.id)+'">← 앞으로</button><button class="abtn" data-act="move" data-d="1" data-id="'+esc(c.id)+'">뒤로 →</button>':"";
  var info=locked?'<div class="ci-gate">'+gateBox("이 캐릭터는 성인 설정과 서사가 중심이라 만 19세 이상만 볼 수 있어요.")+'</div>':
    '<div class="ci-info"><div class="ci-story"><span class="ci-k">Story</span>'+(c.body?'<div class="prose">'+prose(c.body)+'</div>':'<p class="ci-none">소개 글은 준비 중이에요.</p>')+'</div>'+
    '<div class="ci-act">'+more("#cd-"+esc(c.id),"캐릭터 상세 보러가기")+charLinks(c)+'</div></div>'+
    (c.adultBody?(ok?'<section class="adult-sec"><h2><span class="b19" style="position:static">19</span>성인 설정 · 서사</h2><div class="prose">'+prose(c.adultBody)+'</div></section>':gateBox("아래에 성인 설정과 서사가 있어요. 만 19세 이상만 볼 수 있어요.")):"");
  return '<div class="bone page cpage">'+subHeader()+'<main class="wrap detail">'+
    '<div class="ci-top"><a class="back" href="#characters">← Characters</a><span class="ci-meta">Character File &nbsp;·&nbsp; '+pad(i+1)+' / '+pad(n)+(c.adult?' &nbsp;·&nbsp; <span class="ci-19">19+</span>':"")+'</span></div>'+
    '<h1 class="sr">'+esc(c.name)+'</h1>'+
    mosaic(c,"d",i,locked)+mosaic(c,"m",i,locked)+info+
    (n>1?'<nav class="ci-nav" aria-label="다른 캐릭터"><a href="#c-'+esc(prev.id)+'"><small>Prev</small><span>← '+esc(prev.name)+'</span></a><a href="#c-'+esc(next.id)+'"><small>Next</small><span>'+esc(next.name)+' →</span></a></nav>':"")+
    adminRow("char",c.id,move)+'</main></div>'+footer();
}
function soon(t){return '<div class="soon"><span class="soon-dot" aria-hidden="true"></span>'+(t||"준비 중이에요")+'</div>';}
function block(no,title,inner){return '<section class="cd-sec"><div class="cd-h"><span class="num">'+no+'</span><h2>'+title+'</h2></div>'+inner+'</section>';}
function mediaTag(v,alt,poster){
  var u=src(v),pst=src(poster);if(!u)return"";
  if(/\.(mp4|webm|mov)(\?|#|$)/i.test(u))return '<video src="'+esc(u)+'"'+(pst?' poster="'+esc(pst)+'"':'')+' autoplay muted loop playsinline aria-label="'+esc(alt)+'"></video>';
  return '<img src="'+esc(u)+'" alt="'+esc(alt)+'">';
}
/* ---------- 캐릭터 상세: 제안서(덱) 스타일 슬라이드 ---------- */
function hd(t,cls,hs){return '<span class="hd'+(cls?" "+cls:"")+'"'+(hs?' style="--hs:'+hs+'"':"")+'>'+t+'</span>';}
/* 굵은 헤드라인 글자 크기(cqw): 주어진 폭에 들어가게 */
function fitHs(t,maxW,maxHs){return Math.min(maxHs,maxW/Math.max(wlen(String(t).toUpperCase(),true),1)).toFixed(2);}
function slFig(u,cls,pos,alt,z){
  if(!u)return '<figure class="sl-f '+(cls||"")+' sl-ph" aria-hidden="true"></figure>';
  var v=/\.(mp4|webm|mov)(\?|#|$)/i.test(u),st=' style="object-position:'+(pos||"50% 30%")+(z&&z>1?';transform:scale('+z+')':"")+'"';
  return '<figure class="sl-f mono '+(cls||"")+'">'+(v?'<video src="'+esc(u)+'" autoplay muted loop playsinline'+st+(alt?' aria-label="'+esc(alt)+'"':' aria-hidden="true"')+'></video>':'<img src="'+esc(u)+'" alt="'+esc(alt||"")+'" loading="lazy"'+st+'>')+'</figure>';
}
function charDetail(c){
  var i=S.chars.indexOf(c),n=S.chars.length,locked=c.adult&&!isAdult();
  var back='<a class="back" href="#c-'+esc(c.id)+'">← '+esc(c.name)+' 소개</a>';
  if(locked)return subHeader()+'<main class="wrap detail">'+back+'<div style="margin-top:28px">'+gateBox("이 캐릭터의 상세 설정은 만 19세 이상만 볼 수 있어요.")+'</div></main>'+footer();
  var nm=dispName(c),en=enName(c),cover=src(c.cover),media=src(c.media)||cover;
  var bcs=(c.bcuts||[]).map(function(b){return src(typeof b==="string"?b:b&&b.image);}).filter(Boolean);
  var stills=bcs.filter(function(u){return !/\.(mp4|webm|mov)/i.test(u);});
  /* 사진은 3:4 그대로 보여주고, 같은 사진을 또 쓸 때만 부분 확대 컷으로 */
  var pool=[cover].concat(stills).concat(src(c.media)&&src(c.media)!==cover?[src(c.media)]:[]).filter(Boolean);
  var ZOOM=[["50% 28%",1.55],["40% 62%",1.7],["62% 40%",1.45],["50% 80%",1.6]],used=0,zi=0,seen={};
  if(media)seen[media]=1; /* 표지에 이미 나온 움짤은 다음부터 확대 컷으로 */
  function shot(){var k=used++;if(!pool.length)return {u:""};var u=pool[k%pool.length];
    if(!seen[u]){seen[u]=1;return {u:u,pos:"50% 30%",z:1};}var zz=ZOOM[zi++%ZOOM.length];return {u:u,pos:zz[0],z:zz[1]};}
  function fig(cls){var s=shot();return slFig(s.u,cls,s.pos,"",s.z);}
  var prof=(c.profile||[]).filter(function(r){return r&&r.k;});
  var intros=(c.intros||[]).filter(function(x){return x&&(x.title||x.body);});
  var lore=(c.lore||[]).filter(function(x){return x&&x.title;});
  var cast=(c.cast||[]).filter(function(x){return x&&x.name;});
  var sec=Array.isArray(c.secret)?c.secret.filter(function(x){return x&&(x.title||x.body);}):(c.secret?[{title:"",body:c.secret}]:[]);
  var tips=(c.tips||[]).filter(Boolean);
  var wo=worldOf(c),wname=wo?wo.name:(c.world||"");
  var mates=c.world?S.chars.filter(function(x){return x!==c&&(x.world===c.world||(wo&&worldOf(x)===wo));}):[];
  var links=(c.links||[]).filter(function(l){return l&&safeUrl(l.url);});
  if(!links.length&&safeUrl(c.link))links=[{label:"",url:c.link}];
  var tags=(c.tags||[]).filter(Boolean);
  var tagHtml=tags.length?'<div class="sl-tags">'+tags.map(function(t){return '<span>#'+esc(t)+'</span>';}).join("")+'</div>':"";

  var slides=[];
  slides.push({id:"cover",en:"Cover",ko:"표지",html:function(){
    return '<div class="cv"><span class="cv-band" aria-hidden="true"></span>'+slFig(media,"cv-m","50% 25%",c.name)+
      '<div class="cv-t">'+hd("Character","k")+hd("Profile","g")+'</div>'+
      '<div class="cv-n"><b>'+esc(nm)+'</b>'+(en?'<span>'+esc(c.name)+'</span>':"")+(c.role?'<p>'+esc(c.role)+'</p>':"")+'</div></div>';}});
  slides.push({id:"contents",en:"Contents",ko:"목차",html:null});
  if(prof.length||tags.length)slides.push({id:"about",en:"Profile",ko:"프로필",html:function(){
    return '<div class="ab">'+fig("ab-f")+
      '<div class="ab-r">'+hd("About","k")+hd(esc(nm),"k",fitHs(nm,52,11.5))+'<span class="sl-k">Profile</span>'+(prof.length?'<dl class="ptable">'+prof.map(function(r){return'<div><dt>'+esc(r.k)+'</dt><dd>'+esc(r.v||"—")+'</dd></div>';}).join("")+'</dl>':"")+tagHtml+'</div></div>';}});
  if(intros.length)slides.push({id:"intro",en:"Introduction",ko:"도입부",html:function(){
    return '<div class="in"><div class="in-top">'+hd("Intro-","k")+'<p class="in-note">도입부를 골라 읽어보세요.<br>카드를 누르면 전문이 열려요.</p></div>'+
      '<div class="in-mid"><div class="in-side"><b>'+pad(intros.length)+'</b><span>Intro'+(intros.length>1?"s":"")+'</span></div>'+fig("in-f")+'<div class="in-hw">'+hd("duction","g in-h2")+'</div></div>'+
      '<div class="in-cards">'+intros.map(function(x,k){
        return '<button type="button" class="in-card" data-act="intro" data-c="'+esc(c.id)+'" data-k="'+k+'"><span class="in-n">Intro '+pad(k+1)+'.</span><b>'+esc(x.title||("도입부 "+(k+1)))+'</b>'+(x.hook?'<span class="in-hook">'+esc(x.hook)+'</span>':"")+'<span class="in-go">읽어보기 →</span></button>';}).join("")+'</div></div>';}});
  if(lore.length)slides.push({id:"world",en:"World",ko:"세계관",html:function(){
    return '<div class="wl"><div class="wl-side"><span class="sl-k">World</span>'+(wname?'<b>'+esc(wname)+'</b>':"")+(wo&&wo.sub?'<span>'+esc(wo.sub)+'</span>':"")+
      (wo?'<a class="sl-link" href="#w-'+esc(wo.id)+'">세계관 보러가기 →</a>':"")+'</div>'+fig("wl-f")+'<div class="wl-hw">'+hd("World","g wl-h")+'</div>'+
      '<div class="wl-lore">'+lore.map(function(x,k){return '<article><span class="sl-k">'+pad(k+1)+'</span><h3>'+esc(x.title)+'</h3><div class="prose">'+prose(x.body)+'</div></article>';}).join("")+'</div></div>';}});
  if(cast.length)slides.push({id:"cast",en:"Cast",ko:"등장인물",html:function(){
    return '<div class="cs"><div class="cs-l">'+hd("Cast","k")+'<div class="cs-list">'+cast.map(function(x){var im=src(x.image);
      return '<article class="cs-i">'+(im?'<img src="'+esc(im)+'" alt="" loading="lazy">':'<span class="cs-ph" aria-hidden="true">'+esc(x.name.charAt(0))+'</span>')+
        '<div><h3>'+esc(x.name)+'</h3>'+(x.meta?'<span class="cs-m">'+esc(x.meta)+'</span>':"")+(x.body?'<div class="prose">'+prose(x.body)+'</div>':"")+'</div></article>';}).join("")+'</div></div>'+
      fig("cs-f")+'</div>';}});
  if(bcs.length)slides.push({id:"bcut",en:"B-Cut",ko:"B컷",html:function(){
    function th(u,k,cls){var v=/\.(mp4|webm|mov)/i.test(u);
      return '<button type="button" class="'+cls+' mono" data-act="lb" data-c="'+esc(c.id)+'" data-k="'+k+'" aria-label="B컷 '+(k+1)+' 크게 보기">'+(v?'<video src="'+esc(u)+'" muted loop autoplay playsinline></video>':'<img src="'+esc(u)+'" alt="" loading="lazy">')+'</button>';}
    return '<div class="bk"><div class="bk-side"><span class="sl-k">B-Cut · '+pad(bcs.length)+'</span><p>이미지를 누르면 크게 볼 수 있어요.</p>'+
      (bcs.length>1?'<div class="bk-thumbs">'+bcs.slice(1).map(function(u,k){return th(u,k+1,"bk-th");}).join("")+'</div>':"")+'</div>'+
      th(bcs[0],0,"bk-main")+'<div class="bk-hw">'+hd("B-Cut 01","g bk-h")+'</div><span class="hd k bk-v" aria-hidden="true">Gallery</span></div>';}});
  if(sec.length)slides.push({id:"secret",en:"Secret",ko:"비설",html:function(){
    return '<div class="sc">'+hd("Secret","k sc-v")+'<div class="sc-r"><p class="sc-warn">⚠ 스포일러예요. 플레이 후 보는 걸 추천해요.</p><ol class="sc-l">'+
      sec.map(function(x,k){return '<li class="sc-i"><span class="sc-dot" aria-hidden="true"></span><span class="sc-k">Secret '+pad(k+1)+'.</span>'+(x.title?'<h3>'+esc(x.title)+'</h3>':"")+
        '<details class="sc-d"><summary><span class="op">펼쳐 보기</span><span class="cl">접기</span></summary><div class="prose">'+prose(x.body)+'</div></details><span class="sc-n" aria-hidden="true">'+pad(k+1)+'</span></li>';}).join("")+'</ol></div></div>';}});
  if(tips.length)slides.push({id:"tips",en:"Play Tips",ko:"플레이 팁",html:function(){
    return '<div class="tp"><div class="tp-l"><div class="tp-grid">'+tips.map(function(t,k){return '<div class="tp-i"><span class="tp-n">'+pad(k+1)+'</span><p>'+esc(t)+'</p></div>';}).join("")+'</div>'+
      hd("Tips","g tp-h")+'</div>'+fig("tp-f")+'</div>';}});
  if(c.world)slides.push({id:"same",en:"Same World",ko:"같은 세계관",html:function(){
    return '<div class="sw"><div class="sw-l">'+hd("Same","k")+hd("World","k")+
      (mates.length?'<div class="sw-mates">'+mates.map(function(x){var im=src(x.cover),lk=x.adult&&!isAdult();
        return '<a class="sw-m'+(lk?" lock":"")+'" href="#c-'+esc(x.id)+'"><span class="sw-img mono">'+(im?'<img src="'+esc(im)+'" alt="" loading="lazy">':'<span class="cs-ph">'+esc((x.name||"?").charAt(0))+'</span>')+'</span><b>'+esc(x.name)+'</b>'+(x.role?'<span class="sw-r">'+esc(x.role)+'</span>':"")+'</a>';}).join("")+'</div>'
      :'<p class="sw-none">같은 세계관 캐릭터는 준비 중이에요.</p>')+'</div>'+
      '<div class="sw-band"><span class="sl-k">World</span><b>'+esc(wname)+'</b>'+(wo&&wo.sub?'<span>'+esc(wo.sub)+'</span>':"")+(wo?'<a class="sl-link" href="#w-'+esc(wo.id)+'">세계관 보러가기 →</a>':"")+'</div></div>';}});
  slides.push({id:"play",en:"Play",ko:"만나러 가기",html:function(){
    var cols=links.map(function(l){return '<a class="pl-c" href="'+esc(safeUrl(l.url))+'" target="_blank" rel="noopener"><span class="pl-k">'+esc(l.label||"Play")+' :</span><span>만나러 가기 ↗</span></a>';});
    cols.push('<a class="pl-c" href="#c-'+esc(c.id)+'"><span class="pl-k">Intro :</span><span>← 소개로 돌아가기</span></a>');
    if(wo)cols.push('<a class="pl-c" href="#w-'+esc(wo.id)+'"><span class="pl-k">World :</span><span>'+esc(wo.name)+' →</span></a>');
    return '<div class="pl">'+hd("Play Now","g pl-h")+'<div class="pl-cols">'+cols.join("")+'</div><div class="pl-foot"><b>Hmulleong Archive</b><span>Character File '+pad(i+1)+' / '+pad(n)+'</span></div></div>';}});

  var total=slides.length,self="#cd-"+esc(c.id);
  slides[1].html=function(){
    var rows=slides.slice(2).map(function(s,k){return '<li><a href="'+self+'" data-act="jump" data-to="s-'+s.id+'"><span class="ct-t">'+esc(s.en)+' <small>'+esc(s.ko)+'</small></span><i aria-hidden="true"></i><span class="ct-p">'+pad(k+3)+'</span></a></li>';}).join("");
    var ctFig=fig("ct-f");
    return '<div class="ct"><div class="ct-l">'+hd("Contents","g ct-h")+'<ol class="ct-list">'+rows+'</ol><p class="ct-note"><b>Character File</b>흐물렁 캐릭터 아카이브 · '+esc(c.name)+'</p></div>'+
      '<div class="ct-r">'+ctFig+'<div class="ct-cap"><b>'+esc(nm)+'</b><span>'+pad(i+1)+' / '+pad(n)+'</span></div></div></div>';};
  var deck=slides.map(function(s,k){
    return '<section class="sl sl-'+s.id+'" id="s-'+s.id+'" aria-label="'+esc(s.ko)+'"><div class="sl-top"><b>'+esc(nm)+'</b><span>hmulleong archive</span><span>File '+pad(k+1)+' / '+pad(total)+'</span><span class="sl-tr">'+esc(s.ko)+(c.role?' — '+esc(c.role):"")+'</span></div>'+
      '<div class="sl-in">'+s.html()+'</div></section>';}).join("");
  var prev=S.chars[(i-1+n)%n],next=S.chars[(i+1)%n];
  return '<div class="deck-page">'+subHeader()+'<main class="wrap detail deck">'+back+'<h1 class="sr">'+esc(c.name)+' 캐릭터 상세</h1>'+deck+
    (n>1?'<nav class="ci-nav deck-nav" aria-label="다른 캐릭터 파일"><a href="#cd-'+esc(prev.id)+'"><small>Prev file</small><span>← '+esc(prev.name)+'</span></a><a href="#cd-'+esc(next.id)+'"><small>Next file</small><span>'+esc(next.name)+' →</span></a></nav>':"")+
    '</main></div>'+footer();
}
function worldOf(c){var ws=S.worlds||[];if(!c||!c.world)return null;for(var i=0;i<ws.length;i++)if(ws[i].id===c.world||ws[i].name===c.world)return ws[i];return null;}
function worldChars(w){return S.chars.filter(function(c){return worldOf(c)===w;});}
function charTile(c){var im=src(c.cover),lk=c.adult&&!isAdult();
  return '<a class="wc'+(lk?" lock":"")+'" href="#c-'+esc(c.id)+'">'+(im?'<img src="'+esc(im)+'" alt="" loading="lazy">':'<span class="ph" aria-hidden="true">'+esc((c.name||"?").charAt(0))+'</span>')+
    '<span class="sh" aria-hidden="true"></span>'+(c.adult?'<span class="b19" aria-label="성인 전용">19</span>':"")+'<span class="wc-b"><b>'+esc(c.name)+'</b>'+(c.role?'<span>'+esc(c.role)+'</span>':"")+'</span></a>';}
function personTile(p){var im=src(p.img),u=safeUrl(p.link||"");
  return (u?'<a class="wc" href="'+esc(u)+'" target="_blank" rel="noopener">':'<div class="wc">')+(im?'<img src="'+esc(im)+'" alt="" loading="lazy">':'<span class="ph" aria-hidden="true">'+esc((p.name||"?").charAt(0))+'</span>')+
    '<span class="sh" aria-hidden="true"></span><span class="wc-b"><b>'+esc(p.name)+'</b>'+(p.role?'<span>'+esc(p.role)+'</span>':"")+'</span>'+(u?'</a>':'</div>');}
function soonTile(n){return '<div class="wc wc-soon"><span class="ph" aria-hidden="true">'+esc((n||"?").charAt(0))+'</span><span class="wc-b"><b>'+esc(n)+'</b><span>준비 중</span></span></div>';}
function worldCards(ws){
  return '<div class="worlds">'+ws.map(function(w,i){var im=src(w.cover),n=worldChars(w).length;
    (w.groups||[]).forEach(function(g){n+=(g.soon||[]).length+(g.people||[]).length;});
    var vid=im&&/\.(mp4|webm|mov)(\?|#|$)/i.test(im),pst=src(w.poster);
    return '<a class="wd" href="#w-'+esc(w.id)+'"><span class="wd-img">'+(vid?'<video src="'+esc(im)+'"'+(pst?' poster="'+esc(pst)+'"':'')+' autoplay muted loop playsinline preload="metadata" aria-hidden="true"></video>':im?'<img src="'+esc(im)+'" alt="" loading="lazy">':'<span class="ph" aria-hidden="true">'+esc((w.name||"?").charAt(0))+'</span>')+'</span>'+
      '<span class="wd-cap"><span class="wd-no">'+pad(i+1)+'</span><span class="wd-b"><b>'+esc(w.name)+'</b>'+(w.sub?'<span>'+esc(w.sub)+'</span>':"")+'</span><small>캐릭터 '+n+'</small></span></a>';}).join("")+'</div>';
}
function worldsSec(){
  var ws=S.worlds||[];if(!ws.length)return"";
  return '<section class="sec @T" id="worlds-home"><div class="wrap">'+secHead("Worlds","세계관을 고르면 그 안의 캐릭터들을 만날 수 있어요.",more("#worlds"))+worldCards(ws.slice(0,3))+'</div></section>';
}
function worldsView(){
  var ws=S.worlds||[];
  return subHeader()+'<main class="wrap detail"><a class="back" href="#top">← 메인으로</a><div class="sec-head" style="margin-top:24px"><div><h2>Worlds</h2><p>세계관을 고르면 그 안의 캐릭터들을 만날 수 있어요.</p></div></div>'+
    (ws.length?worldCards(ws):soon("세계관은 준비 중이에요"))+
    '</main>'+footer();
}
function worldView(w){
  var mine=worldChars(w),used={};
  var groups=(w.groups||[]).filter(function(g){return g&&g.name;}).map(function(g){
    var list=(g.chars||[]).map(function(id){var c=find(S.chars,id);if(c)used[c.id]=1;return c;}).filter(Boolean);
    return {name:g.name,desc:g.desc||"",list:list,people:(g.people||[]).filter(function(x){return x&&x.name;}),soon:(g.soon||[]).filter(Boolean)};});
  var rest=mine.filter(function(c){return !used[c.id];});
  if(rest.length||!groups.length)groups.push({name:groups.length?"그 외":"캐릭터",desc:"",list:rest,people:[],soon:groups.length?[]:(w.soon||[])});
  var media=mediaTag(w.media||w.cover,w.name,w.poster);
  var lore=(w.lore||[]).filter(function(x){return x&&x.title;});
  var cats=groups.filter(function(g){return g.list.length||g.people.length||g.soon.length;});
  return subHeader()+'<main class="wrap detail"><a class="back" href="'+(archiveOpen()?"#worlds":"#upload")+'">← '+(archiveOpen()?"Worlds":"메인으로")+'</a>'+
    '<div class="cd-top"><div class="cd-media iri">'+(media||'<div class="ph" aria-hidden="true">'+esc((w.name||"?").charAt(0))+'</div>')+'</div>'+
    '<div class="cd-prof"><span class="d-meta">WORLD</span><h1>'+esc(w.name)+'</h1>'+(w.sub?'<p class="sub">'+esc(w.sub)+'</p>':"")+(w.body?'<div class="prose">'+prose(w.body)+'</div>':"")+
    (cats.length>1?'<nav class="chips" aria-label="캐릭터 카테고리">'+cats.map(function(g,k){return '<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="#w-'+esc(w.id)+'" data-act="jump" data-to="cat-'+k+'">'+esc(g.name)+'<span>'+(g.list.length+g.people.length+g.soon.length)+'</span></a>';}).join("")+'</nav>':"")+
    '</div></div>'+
    (cats.length?cats.map(function(g,k){return '<section class="cd-sec w-cat" id="cat-'+k+'"><div class="cd-h"><span class="num">'+pad(k+1)+'</span><h2>'+esc(g.name)+' <small>'+(g.list.length+g.people.length+g.soon.length)+'</small></h2></div>'+(g.desc?'<p class="w-desc">'+esc(g.desc)+'</p>':"")+
      '<div class="wcs">'+g.list.map(charTile).join("")+g.people.map(personTile).join("")+g.soon.map(soonTile).join("")+'</div></section>';}).join(""):'<section class="cd-sec">'+soon("이 세계관의 캐릭터는 준비 중이에요")+'</section>')+
    (lore.length?'<section class="cd-sec"><div class="cd-h"><span class="num">i</span><h2>세계관 노트</h2></div><div class="lore">'+lore.map(function(x){return '<article class="lore-card"><h3>'+esc(x.title)+'</h3><div class="prose">'+prose(x.body)+'</div></article>';}).join("")+'</div></section>':"")+
    (function(){var d=String(w.detail||"").trim(),u=safeUrl(d)||(/^#[\w-]+$/.test(d)?d:"");
      return '<div class="cd-end w-detail">'+(u?'<a class="pill" href="'+esc(u)+'"'+(u.charAt(0)==="#"?"":' target="_blank" rel="noopener"')+'><span class="l">상세 세계관 소개 페이지 가기 ↗</span></a>':'<span class="w-detail-soon">상세 세계관 소개 페이지 · 준비 중</span>')+
        (archiveOpen()?'<a class="abtn" style="display:inline-flex;align-items:center;text-decoration:none" href="#worlds">← 다른 세계관</a>':"")+'</div>';})()+
    '</main>'+footer();
}
var VOID_TAGS={area:1,base:1,br:1,col:1,embed:1,hr:1,img:1,input:1,link:1,meta:1,source:1,track:1,wbr:1};
function cleanHtml(h){
  var t=document.createElement("template");t.innerHTML=h;
  var bad=t.content.querySelectorAll("script,iframe,object,embed,link,meta,base,style,form,frame,frameset");
  for(var i=0;i<bad.length;i++)bad[i].remove();
  var all=t.content.querySelectorAll("*");
  for(var j=0;j<all.length;j++){
    var el=all[j],at=Array.prototype.slice.call(el.attributes);
    at.forEach(function(a){var n=a.name.toLowerCase(),v=String(a.value||"");
      if(n.indexOf("on")===0||((n==="href"||n==="src"||n==="xlink:href"||n==="action")&&/^\s*(javascript|data:text|vbscript)/i.test(v))||(n==="style"&&/expression\(|url\(\s*['"]?\s*javascript/i.test(v)))el.removeAttribute(a.name);});
  }
  return t.innerHTML;
}
function pullHtml(text,blocks){
  var lines=text.split("\n"),out=[],buf=null,depth=0;
  for(var i=0;i<lines.length;i++){
    var ln=lines[i],tr=ln.trim();
    if(buf===null&&/^<[a-zA-Z]/.test(tr)){buf=[];depth=0;}
    if(buf!==null){
      buf.push(ln);
      var tags=ln.match(/<\/?[a-zA-Z][\w-]*\b[^>]*>/g)||[];
      tags.forEach(function(tg){var nm=(/^<\/?([a-zA-Z][\w-]*)/.exec(tg)||[])[1];nm=(nm||"").toLowerCase();
        if(tg.charAt(1)==="/")depth--;else if(!VOID_TAGS[nm]&&!/\/>$/.test(tg))depth++;});
      if(depth<=0){blocks.push(buf.join("\n"));out.push("","@@HTMLBLOCK"+(blocks.length-1)+"@@","");buf=null;}
    }else out.push(ln);
  }
  if(buf!==null){blocks.push(buf.join("\n"));out.push("","@@HTMLBLOCK"+(blocks.length-1)+"@@","");}
  return out.join("\n");
}
function storyHtml(t,who){
  function inline(x){
    return esc(x).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/(&quot;[^\n]*?&quot;|“[^”\n]*”)/g,'<span class="q">$1</span>');
  }
  var blocks=[];
  var text=String(t||"").replace(/\r/g,"").replace(/\{\{\s*user\s*\}\}/gi,"당신");
  if(who)text=text.replace(/\{\{\s*char\s*\}\}/gi,who);
  text=pullHtml(text,blocks);
  return text.split(/\n\s*\n/).map(function(par){
    par=par.trim();if(!par)return"";
    var hb=/^@@HTMLBLOCK(\d+)@@$/.exec(par);
    if(hb)return '<div class="story-html">'+cleanHtml(blocks[+hb[1]])+'</div>';
    if(par.charAt(0)==="*"&&par.slice(0,2)!=="**"){
      var body=par.replace(/^\*+|\*+$/g,"").replace(/\*+\s*\n\s*\*+/g,"\n");
      return '<p class="nar">'+inline(body).replace(/\n/g,"<br>")+'</p>';
    }
    var q=/^["“]([^:"”\n|]{1,20}?)\s*:\s*([\s\S]*?)["”]$/.exec(par);
    if(q)return '<p class="say"><span class="who">'+esc(q[1].trim())+'</span><span class="line"><span class="q">"'+esc(q[2]).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\n/g,"<br>")+'"</span></span></p>';
    var m=/^([^|\n]{1,20}?)\s*\|\s*([\s\S]+)$/.exec(par);
    if(m)return '<p class="say"><span class="who">'+esc(m[1].trim())+'</span><span class="line">'+inline(m[2]).replace(/\n/g,"<br>")+'</span></p>';
    return '<p>'+inline(par).replace(/\n/g,"<br>")+'</p>';
  }).join("");
}
function openIntro(c,k){
  var list=(c.intros||[]).filter(function(x){return x&&(x.title||x.body);});var x=list[k];if(!x)return;
  var last=document.activeElement,link=safeUrl(x.link);
  var ov=document.createElement("div");ov.className="reader";ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");ov.setAttribute("aria-label",x.title||"도입부");
  ov.innerHTML='<article class="reader-in"><button type="button" class="reader-x" aria-label="닫기">✕</button><span class="intro-no">'+esc(c.name)+' · 도입부 '+(k+1)+'</span><h2>'+esc(x.title||("도입부 "+(k+1)))+'</h2><div class="prose story">'+(x.file?'<p class="nar">불러오는 중…</p>':storyHtml(x.body,c.name))+'</div>'+
    (link?'<a class="pill" href="'+esc(link)+'" target="_blank" rel="noopener"><span class="l">이 도입부로 시작하기 ↗</span></a>':"")+'</article>';
  function close(){ov.remove();document.removeEventListener("keydown",key);document.body.style.overflow="";if(last&&last.focus)last.focus();}
  function key(e){if(e.key==="Escape")close();}
  ov.addEventListener("click",function(e){if(e.target===ov||e.target.closest(".reader-x"))close();});
  document.addEventListener("keydown",key);document.body.appendChild(ov);document.body.style.overflow="hidden";ov.querySelector(".reader-x").focus();
  if(x.file){var fu=src(x.file),box=ov.querySelector(".story");
    if(!fu){box.innerHTML='<p class="nar">도입부 파일 이름을 확인해 주세요.</p>';return;}
    fetch(encodeURI(fu),{cache:"no-cache"}).then(function(r){if(!r.ok)throw 0;return r.text();}).then(function(t){box.innerHTML=storyHtml(t,c.name);},function(){box.innerHTML='<p class="nar">도입부 파일('+esc(x.file)+')을 찾지 못했어요.</p>';});}
}
function openLightbox(c,k){
  var list=(c.bcuts||[]).filter(function(b){return src(typeof b==="string"?b:b&&b.image);}).map(function(b){return typeof b==="string"?{image:b,caption:""}:b;});
  if(!list.length)return;
  var cur=k,last=document.activeElement;
  var ov=document.createElement("div");ov.className="lb";ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");ov.setAttribute("aria-label","B컷 보기");
  function draw(){var it=list[cur],u=src(it.image);
    ov.innerHTML='<button type="button" class="lb-x" aria-label="닫기">✕</button>'+(list.length>1?'<button type="button" class="lb-p" aria-label="이전">←</button><button type="button" class="lb-n" aria-label="다음">→</button>':"")+
      '<figure>'+(/\.(mp4|webm|mov)/i.test(u)?'<video src="'+esc(u)+'" autoplay loop muted playsinline controls></video>':'<img src="'+esc(u)+'" alt="">')+'<figcaption>'+(it.caption?esc(it.caption)+' · ':"")+(cur+1)+' / '+list.length+'</figcaption></figure>';
    ov.querySelector(".lb-x").focus();}
  function close(){ov.remove();document.removeEventListener("keydown",key);if(last&&last.focus)last.focus();}
  function go(d){cur=(cur+d+list.length)%list.length;draw();}
  function key(e){if(e.key==="Escape")close();else if(e.key==="ArrowRight")go(1);else if(e.key==="ArrowLeft")go(-1);}
  ov.addEventListener("click",function(e){var t=e.target;if(t===ov||t.closest(".lb-x"))close();else if(t.closest(".lb-n"))go(1);else if(t.closest(".lb-p"))go(-1);});
  document.addEventListener("keydown",key);document.body.appendChild(ov);draw();
}
function postView(p){
  var im=src(p.cover),link=safeUrl(p.link);
  return subHeader()+'<main class="wrap detail"><article class="post"><a class="back" href="#feed">‹ Notes</a>'+
    '<div class="d-meta" style="margin-top:20px">'+(p.pinned?'<span class="tag w">PINNED</span>':"")+(KIND[p.kind]||"NOTICE")+' · '+esc(fmt(p.date))+'</div>'+
    '<h1>'+esc(p.title)+'</h1>'+(im?'<figure><img src="'+esc(im)+'" alt=""></figure>':"")+'<div class="prose">'+prose(p.body)+'</div>'+
    (link?'<a class="pill" href="'+esc(link)+'" target="_blank" rel="noopener"><span class="l">'+esc(p.linkLabel||"링크 열기")+' ↗</span></a>':"")+
    adminRow("post",p.id)+'</article></main>'+footer();
}
function giftView(g){
  var im=src(g.image);
  return subHeader()+'<main class="wrap detail"><a class="back" href="#gifts">← Gifts &amp; Art</a><div class="d-grid">'+
    '<div class="d-media" style="max-width:680px;flex-basis:480px">'+(im?'<img src="'+esc(im)+'" alt="'+esc(g.title||g.kind)+'">':'<div class="ph" aria-hidden="true">♡</div>')+'</div>'+
    '<div class="d-body"><span class="d-meta"><span class="tag '+(g.kind==="축전"?"w":"g")+'">'+esc(g.kind)+'</span>'+esc(fmt(g.date))+'</span>'+
    '<h1 style="font-size:clamp(36px,4.6vw,64px)">'+esc(g.title||g.kind)+'</h1>'+(g.from?'<p class="sub">from '+esc(g.from)+'</p>':"")+
    (g.note?'<div class="prose">'+prose(g.note)+'</div>':"")+adminRow("gift",g.id)+'</div></div></main>'+footer();
}
function allNews(){
  var list=postsSorted();
  return subHeader()+'<main class="wrap detail"><div class="post"><a class="back" href="#feed">← 메인으로</a><h1>Notice &amp; News</h1>'+
    (list.length?'<ul class="list">'+list.map(function(p){return'<li><a href="#p-'+esc(p.id)+'"><time datetime="'+esc(p.date)+'">'+esc(fmt(p.date))+'</time><h3>'+esc(p.title)+'</h3><span class="kind">'+(p.pinned?"PINNED":(KIND[p.kind]||"NOTICE"))+'</span></a></li>';}).join("")+'</ul>':'<div class="empty-g" style="margin-top:32px">아직 올라온 소식이 없어요.</div>')+
    '</div></main>'+footer();
}
function dock(){
  if(!canWrite)return"";
  return '<div class="dock" role="toolbar" aria-label="관리"><button data-act="new" data-t="char">+ 캐릭터</button><button data-act="new" data-t="post">+ 공지·소식</button><button data-act="new" data-t="gift">+ 축전·선물</button><button class="lead" data-act="hero">첫 화면</button></div>';
}

/* ---------- Notes: 흐물렁이 올리는 짧은 글 + 당겨서 새로고침 ---------- */
/* 캐릭터·세계관 공개 스위치: data.json의 site.archiveOpen을 true로 바꾸면 다시 열려요 */
function archiveOpen(){return S.site.archiveOpen!==false;}
/* 전체가 닫혀 있어도 worlds에 "open": true라고 적은 세계관은 열려 있어요 */
function worldOpen(w){return archiveOpen()||!!(w&&w.open);}
function closedPage(){
  return subHeader()+'<main class="wrap detail"><div class="post closed"><a class="back" href="#top">← 메인으로</a>'+
    '<div class="d-meta" style="margin-top:20px">( Closed )</div><h1>잠시 닫아두었어요</h1>'+
    '<div class="prose"><p>캐릭터와 세계관 페이지는 지금 정리하는 중이라 잠시 닫아두었어요.<br>다시 열면 소식으로 알려드릴게요.</p></div>'+
    '<a class="pill" href="#feed"><span class="l">소식 보러가기</span><span class="a">'+ARROW+'</span></a></div></main>'+footer();
}
function nick(){return String(S.site.nick||"hmulleong");}
function notesSorted(){
  return (S.notes||[]).map(function(n,i){return {n:n,i:i};}).filter(function(x){return x.n&&String(x.n.text||"").trim();})
    .sort(function(a,b){return String(b.n.date||"").localeCompare(String(a.n.date||""))||String(b.n.time||"").localeCompare(String(a.n.time||""))||a.i-b.i;})
    .map(function(x){return x.n;});
}
function noteKey(n){return String(n.date||"")+"|"+String(n.time||"")+"|"+String(n.text||"").replace(/\s+/g," ").slice(0,60);}
function avatar(cls){var a=src(S.site.avatar);return '<span class="nf-av'+(cls?" "+cls:"")+'" aria-hidden="true">'+(a?'<img src="'+esc(a)+'" alt="">':esc(nick().charAt(0).toUpperCase()))+'</span>';}
/* state: "" = 스크롤하면 떠오름, "in" = 이미 보이는 상태, "fresh" = 방금 새로 올라온 글 */
function noteItem(n,state,k){
  var im=src(n.image),d=String(n.date||"");
  return '<li class="nf-it '+(state==="fresh"?"fresh":state==="in"?"rv in":"rv")+'" data-k="'+esc(noteKey(n))+'" style="--k:'+(k||0)+'">'+avatar()+
    '<div class="nf-b"><div class="nf-meta"><b>'+esc(nick())+'</b><time datetime="'+esc(d)+'">'+esc(fmt(d))+(n.time?" "+esc(n.time):"")+'</time>'+(state==="fresh"?'<i class="nf-dot" title="새 글"></i>':"")+'</div>'+
    '<div class="nf-t">'+prose(n.text)+'</div>'+(im?'<figure class="nf-img"><img src="'+esc(im)+'" alt="" loading="lazy"></figure>':"")+'</div></li>';
}
function notesHtml(state){
  var ns=notesSorted();
  return ns.length?ns.map(function(n,k){return noteItem(n,state,Math.min(k,6));}).join(""):'<li class="nf-empty">아직 올라온 글이 없어요.</li>';
}
function noticeRows(state){
  var list=postsSorted().slice(0,6);
  if(!list.length)return '<li class="nf-empty">아직 올라온 공지가 없어요.</li>';
  return list.map(function(p,k){
    var d=String(p.date||""),md=/^\d{4}-\d{2}-\d{2}/.test(d)?d.slice(5,7)+"."+d.slice(8,10):fmt(d),yr=/^\d{4}/.test(d)?d.slice(0,4):"";
    return '<li class="rv'+(state==="in"?" in":"")+'" style="--k:'+k+'"><a class="nn-r" href="#p-'+esc(p.id)+'"><span class="nn-d"><b>'+esc(md)+'</b>'+(yr?'<small>'+esc(yr)+'</small>':"")+'</span>'+
      '<span class="nn-b"><span class="tl-kind"><span class="k">'+(KIND[p.kind]||"NOTICE")+'</span>'+(p.pinned?'<em>Pinned</em>':"")+'</span><b class="nn-t">'+esc(p.title)+'</b>'+(p.body?'<span class="nn-ex">'+esc(excerpt(p.body))+'</span>':"")+'</span>'+
      '<span class="nn-go" aria-hidden="true">'+CHEV+'</span></a></li>';
  }).join("");
}
/* ---------- 새 글 알림 받기 (웹 푸시) ----------
   공지 / 짧은 글 중 받고 싶은 것을 고르면, 새 글이 올라올 때 이 기기로 알림이 가요.
   아이폰은 홈 화면에 추가한 뒤에만 알림을 받을 수 있어요(애플 정책). */
var BELL='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
var BELL_ON='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M9 9.5l2 2 4-4"/></svg>';
var SHARE='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
var PUSH={ok:false,key:null,latest:0,reg:null,sub:null,busy:false};
function isIOS(){return /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);}
function isStandalone(){return !!(navigator.standalone||(window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches));}
function pushSupported(){return "serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;}
function subOn(){return !!PUSH.sub;}
function subPrefs(){try{var p=JSON.parse(localStorage.getItem("hm-push")||"null");if(p)return {notice:!!p.notice,notes:!!p.notes};}catch(e){}return {notice:true,notes:true};}
function b64uBytes(s){s=String(s).replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";var r=atob(s),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a;}
function subBtn(){var on=subOn();return '<button type="button" class="sub-btn'+(on?" on":"")+'" data-act="sub"'+(PUSH.ok?"":" hidden")+'><span class="sub-i">'+(on?BELL_ON:BELL)+'</span><span>'+(on?"알림 받는 중":"새 글 알림 받기")+'</span></button>';}
function subRefresh(){var b=document.querySelectorAll(".sub-btn");for(var i=0;i<b.length;i++)b[i].outerHTML=subBtn();}
/* 처음 한 번: 서버에 알림 기능이 있는지 확인하고, 이미 구독 중인지 살펴봐요 */
function pushInit(){
  if(!window.fetch)return;
  fetch("/api/push/key",{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).then(function(d){
    if(!d||!d.ok||!d.key)return;
    PUSH.ok=true;PUSH.key=d.key;PUSH.latest=d.latest||0;subRefresh();
    if(!pushSupported())return;
    return navigator.serviceWorker.register("/sw.js").then(function(reg){PUSH.reg=reg;return reg.pushManager.getSubscription();})
      .then(function(sb){PUSH.sub=sb||null;subRefresh();});
  }).catch(function(){});
}
function swState(prefs,reset){
  if(!("caches" in window))return Promise.resolve();
  return caches.open("hm-push").then(function(c){
    return c.match("/__hm_push_state").then(function(r){return r?r.json():null;}).then(function(old){
      var st={last:(!reset&&old&&old.last!=null)?old.last:PUSH.latest,notice:!!prefs.notice,notes:!!prefs.notes};
      return c.put("/__hm_push_state",new Response(JSON.stringify(st),{headers:{"content-type":"application/json"}}));
    });
  }).catch(function(){});
}
function sendPrefs(sb,prefs){
  return fetch("/api/push/subscribe",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({endpoint:sb.endpoint,notice:prefs.notice,notes:prefs.notes})})
    .then(function(r){return r.json();}).then(function(d){if(!d||!d.ok)throw new Error((d&&d.error)||"서버에 저장하지 못했어요.");
      try{localStorage.setItem("hm-push",JSON.stringify(prefs));}catch(e){}});
}
function readPrefs(){var f=document.querySelector(".sheet");return {notice:!!(f&&f.querySelector("input[name=notice]:checked")),notes:!!(f&&f.querySelector("input[name=notes]:checked"))};}
function subStart(){
  if(PUSH.busy)return;var prefs=readPrefs();
  if(!prefs.notice&&!prefs.notes){toast("받을 알림을 하나 이상 골라 주세요.");return;}
  PUSH.busy=true;
  /* 알림 허용 창은 버튼을 누른 바로 그 순간에 띄워야 해요(사파리 규칙) */
  Notification.requestPermission().then(function(p){
    if(p!=="granted")throw new Error(p==="denied"?"denied":"dismissed");
    return PUSH.reg?PUSH.reg:navigator.serviceWorker.register("/sw.js");
  }).then(function(){return navigator.serviceWorker.ready;}).then(function(reg){PUSH.reg=reg;
    return reg.pushManager.getSubscription().then(function(sb){return sb||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64uBytes(PUSH.key)});});
  }).then(function(sb){PUSH.sub=sb;return sendPrefs(sb,prefs).then(function(){return swState(prefs,true);});})
  .then(function(){PUSH.busy=false;closeSheet();subRefresh();toast(prefs.notice&&prefs.notes?"알림을 켰어요. 공지와 짧은 글을 알려드릴게요.":prefs.notice?"알림을 켰어요. 새 공지를 알려드릴게요.":"알림을 켰어요. 새 짧은 글을 알려드릴게요.");})
  .catch(function(e){PUSH.busy=false;
    if(e&&e.message==="denied"){closeSheet();subSheet("denied");return;}
    if(e&&e.message==="dismissed"){toast("알림 허용을 눌러야 받을 수 있어요.");return;}
    toast("알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.");});
}
function subSave(){
  var prefs=readPrefs();if(!PUSH.sub)return subStart();
  if(!prefs.notice&&!prefs.notes)return subStop();
  sendPrefs(PUSH.sub,prefs).then(function(){return swState(prefs,false);}).then(function(){closeSheet();toast("알림 설정을 저장했어요.");}).catch(function(){toast("저장하지 못했어요. 잠시 후 다시 시도해 주세요.");});
}
function subStop(){
  var sb=PUSH.sub;if(!sb){closeSheet();return;}
  var ep=sb.endpoint;
  sb.unsubscribe().catch(function(){}).then(function(){
    return fetch("/api/push/unsubscribe",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({endpoint:ep})}).catch(function(){});
  }).then(function(){PUSH.sub=null;closeSheet();subRefresh();toast("알림을 껐어요.");});
}
function subOpen(){
  if(subOn())return subSheet("on");
  if(!pushSupported())return subSheet(isIOS()&&!isStandalone()?"ios":"unsupported");
  if(Notification.permission==="denied")return subSheet("denied");
  subSheet("std");
}
function subChoices(){var p=subOn()?subPrefs():{notice:true,notes:true};
  return '<div class="sh-opts"><label class="sh-opt"><input type="checkbox" name="notice"'+(p.notice?" checked":"")+'><span class="sh-box" aria-hidden="true"></span><span class="sh-ot"><b>공지</b><small>새 공지가 올라오면 알려드려요</small></span></label>'+
    '<label class="sh-opt"><input type="checkbox" name="notes"'+(p.notes?" checked":"")+'><span class="sh-box" aria-hidden="true"></span><span class="sh-ot"><b>짧은 글</b><small>Notes에 새 글이 올라오면 알려드려요</small></span></label></div>';}
function subSheet(kind){
  closeSheet();
  var body=kind==="ios"?
    '<div class="sh-ic">'+BELL+'</div><h3 id="sh-t">아이폰은 홈 화면에 추가하면<br>알림을 받을 수 있어요</h3>'+
    '<ol class="sh-steps"><li><span class="n">1</span><span>사파리 아래쪽 <b>공유</b> 버튼 <i class="sh-k">'+SHARE+'</i>을 눌러요</span></li><li><span class="n">2</span><span><b>홈 화면에 추가</b>를 눌러요</span></li><li><span class="n">3</span><span>홈 화면에 생긴 <b>HMULLEONG</b>을 열고<br><b>새 글 알림 받기</b>를 눌러요</span></li></ol>'+
    '<button type="button" class="sh-main" data-act="sheet-x">확인했어요</button>'
  :kind==="unsupported"?
    '<div class="sh-ic">'+BELL+'</div><h3 id="sh-t">이 브라우저에서는<br>알림을 받을 수 없어요</h3><p>크롬, 엣지, 사파리 같은 최신 브라우저에서 다시 열어 주세요.</p>'+
    '<button type="button" class="sh-main" data-act="sheet-x">확인했어요</button>'
  :kind==="denied"?
    '<div class="sh-ic">'+BELL+'</div><h3 id="sh-t">알림이 차단돼 있어요</h3><p>브라우저 설정에서 <b>hmulleong.com</b>의 알림을 <b>허용</b>으로 바꾼 뒤 다시 눌러 주세요.</p>'+
    '<button type="button" class="sh-main" data-act="sheet-x">확인했어요</button>'
  :kind==="on"?
    '<div class="sh-ic on">'+BELL_ON+'</div><h3 id="sh-t">알림을 받고 있어요</h3><p>받고 싶은 알림을 바꿀 수 있어요.</p>'+subChoices()+
    '<button type="button" class="sh-main" data-act="sub-save">저장</button><button type="button" class="sh-sub" data-act="sub-off">알림 모두 끄기</button>'
  :'<div class="sh-ic">'+BELL+'</div><h3 id="sh-t">새 글이 올라오면 알려드릴게요</h3>'+
    '<p>받고 싶은 알림을 골라 주세요.<br>이름이나 연락처는 필요 없어요.</p>'+subChoices()+
    '<button type="button" class="sh-main" data-act="sub-ok">알림 받기</button><button type="button" class="sh-sub" data-act="sheet-x">다음에 할게요</button>';
  var el=document.createElement("div");el.className="sheet-ov";
  el.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><span class="sheet-grab" aria-hidden="true"></span>'+body+'</div>';
  el.addEventListener("click",function(e){if(e.target===el)closeSheet();});
  document.body.appendChild(el);requestAnimationFrame(function(){el.classList.add("in");});
}
function closeSheet(){var o=document.querySelector(".sheet-ov");if(o)o.remove();}
function toast(t){var o=document.querySelector(".toast");if(o)o.remove();var el=document.createElement("div");el.className="toast";el.setAttribute("role","status");el.textContent=t;document.body.appendChild(el);
  requestAnimationFrame(function(){el.classList.add("in");});setTimeout(function(){el.classList.remove("in");setTimeout(function(){el.remove();},400);},2800);}
var CHEV='<svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5 7.5 7.5l-6 6"/></svg>';
var RE_ICON='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>';
var GOO_SVG='<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs><filter id="nfGoo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="6"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter></defs></svg>';
function feedSec(){
  var n=notesSorted().length;
  return '<section class="sec @T feed" id="feed">'+fxBand("Notes & Notice")+
    '<div class="wrap"><h2 class="sr">Notes &amp; Notice</h2>'+
    '<div class="sec-top feed-top">'+spec([["짧은 글",n],["공지",S.posts.length],["마지막 업데이트",(function(){var l=notesSorted()[0];return l?esc(fmt(l.date)):"—";})()],["작성",esc(nick())]])+subBtn()+'</div>'+
    '<div class="nf-tabs" role="tablist" aria-label="보기 전환" data-v="notes"><span class="seg-thumb" aria-hidden="true"></span><button type="button" role="tab" aria-selected="true" data-act="nftab" data-v="notes">Notes</button><button type="button" role="tab" aria-selected="false" data-act="nftab" data-v="notice">Notice</button></div>'+
    '<div class="nf-grid" data-tab="notes">'+
      '<div class="nf" id="notes">'+
        '<div class="nf-top">'+avatar("lg")+'<span class="nf-who"><b>'+esc(nick())+'</b><small>Notes · <span class="nf-n">'+n+'</span></small></span>'+
          '<span class="nf-state" aria-live="polite">방금 업데이트</span><button type="button" class="nf-re" data-act="nfre" aria-label="새 글 불러오기">'+RE_ICON+'</button></div>'+
        '<div class="nf-stage"><div class="nf-goo" aria-hidden="true"><i class="nf-handle"></i><i class="nf-drop"></i></div>'+
          '<div class="nf-spin" aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="16"/><path d="M16 7.5a8.5 8.5 0 0 1 8.5 8.5"/></svg></div>'+
          '<div class="nf-view" tabindex="0" aria-label="흐물렁의 짧은 글"><ol class="nf-list">'+notesHtml("")+'</ol></div></div>'+
      '</div>'+
      '<div class="nn-col" id="news"><div class="nn-head"><span class="lbl">Notice</span><a class="nn-all" href="#all-news">전체 보기 <span aria-hidden="true">›</span></a></div><ol class="nn">'+noticeRows("")+'</ol></div>'+
    '</div></div>'+GOO_SVG+'</section>';
}

/* 스프링: designbookmark Pull to refresh와 같은 값(강도/감쇠, 질량 1) */
var SPR={ret:[260,18],dropY:[380,20],dropS:[420,18],spin:[400,26]};
var PULL_TH=88,PULL_HOLD=1300,PULL_LOAD=64,DROP_Y0=4;
function Spring(p,x){this.k=p[0];this.c=p[1];this.x=x||0;this.v=0;this.t=x||0;}
Spring.prototype.step=function(dt){var n=Math.max(1,Math.ceil(dt*240)),h=dt/n;for(var i=0;i<n;i++){var a=-this.k*(this.x-this.t)-this.c*this.v;this.v+=a*h;this.x+=this.v*h;}
  if(Math.abs(this.v)<.01&&Math.abs(this.x-this.t)<.01){this.x=this.t;this.v=0;return false;}return true;};
Spring.prototype.snap=function(x){this.x=this.t=x;this.v=0;};
function reduced(){return !!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);}
/* 처음 180px은 절반 속도, 그다음은 더 무겁게 */
function rubber(dy){if(dy<=0)return 0;if(dy<180)return dy*.5;var e=dy-180;return 90+e*.22/(1+e/420);}
var NF=null,revIO=null;
function nfState(t,keep){var s=NF;if(!s)return;s.state.textContent=t;clearTimeout(s.tmr);if(keep)s.tmr=setTimeout(function(){if(NF===s)s.state.textContent="방금 업데이트";},2600);}
function bindFeed(){
  var root=document.getElementById("notes");NF=null;if(!root)return;
  var s={root:root,view:root.querySelector(".nf-view"),list:root.querySelector(".nf-list"),drop:root.querySelector(".nf-drop"),spin:root.querySelector(".nf-spin"),state:root.querySelector(".nf-state"),
    pull:new Spring(SPR.ret),dy:new Spring(SPR.dropY,DROP_Y0),ds:new Spring(SPR.dropS),sp:new Spring(SPR.spin),mode:"idle",drag:false,raf:0,last:0,tmr:0,y0:0};
  NF=s;nfPaint();
  var v=s.view;
  v.addEventListener("touchstart",function(e){if(e.touches.length!==1||!nfCanStart())return;s.y0=e.touches[0].clientY;s.drag="maybe";},{passive:true});
  v.addEventListener("touchmove",function(e){if(!s.drag)return;nfMove(e.touches[0].clientY,e);},{passive:false});
  v.addEventListener("touchend",nfEnd);v.addEventListener("touchcancel",nfEnd);
  v.addEventListener("pointerdown",function(e){if(e.pointerType!=="mouse"||e.button!==0||!nfCanStart())return;s.y0=e.clientY;s.drag="maybe";});
  v.addEventListener("click",function(e){if(s.justPulled){e.preventDefault();e.stopPropagation();}},true);
  v.addEventListener("dragstart",function(e){if(s.drag)e.preventDefault();});
  revealIn(document.getElementById("feed"));
  feedFx();
}
function nfCanStart(){var s=NF;if(!s||s.mode==="loading"||s.view.scrollTop>0)return false;var r=s.root.getBoundingClientRect();return r.top>-4&&r.top<window.innerHeight*.8;}
function nfMove(y,e){
  var s=NF;if(!s||!s.drag)return;var dy=y-s.y0;
  if(s.drag==="maybe"){
    if(s.view.scrollTop>0||dy<-6){s.drag=false;return;}
    if(dy<=6){if(dy>0&&e&&e.cancelable)e.preventDefault();return;}
    s.drag="on";s.y0=y;s.mode="pull";s.root.classList.add("pulling");
  }
  if(e&&e.cancelable)e.preventDefault();
  var d=rubber(y-s.y0);s.pull.snap(d);s.dy.t=DROP_Y0+d*.3;s.ds.t=d>3?.4+.6*Math.min(1,d/PULL_TH):0;
  var armed=d>=PULL_TH;s.root.classList.toggle("armed",armed);nfState(armed?"놓으면 새로고침":"당겨서 새로고침");nfKick();
}
function nfEnd(){
  var s=NF;if(!s||!s.drag)return;var was=s.drag==="on";s.drag=false;if(!was)return;
  s.justPulled=true;setTimeout(function(){s.justPulled=false;},60);s.root.classList.remove("pulling");
  if(s.pull.x>=PULL_TH){nfLoad();return;}
  s.mode="idle";s.root.classList.remove("armed");s.pull.t=0;s.dy.t=DROP_Y0;s.ds.t=0;nfState("방금 업데이트");nfKick();
}
function nfLoad(){
  var s=NF;if(!s||s.mode==="loading")return;
  s.mode="loading";s.root.classList.remove("armed","pulling");s.root.classList.add("loading");
  s.pull.t=PULL_LOAD;s.ds.t=0;s.sp.t=1;nfState("불러오는 중…");nfKick();
  var t0=Date.now();
  fetch("data.json",{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}).then(function(d){
    setTimeout(function(){nfSettle(d);},Math.max(0,PULL_HOLD-(Date.now()-t0)));
  });
}
function nfSettle(d){
  var s=NF;if(!s||!document.body.contains(s.root))return;
  var fresh=0;
  if(d&&typeof d==="object"){
    var had={},before=[];Array.prototype.forEach.call(s.list.querySelectorAll(".nf-it"),function(li){had[li.dataset.k]=1;before.push(li.dataset.k);});
    S.notes=Array.isArray(d.notes)?d.notes:[];if(Array.isArray(d.posts))S.posts=d.posts;
    var ns=notesSorted(),keys=ns.map(noteKey);
    if(keys.join("\n")!==before.join("\n")){
      s.list.innerHTML=ns.length?ns.map(function(n){var f=!had[noteKey(n)];if(f)fresh++;return noteItem(n,f?"fresh":"in");}).join(""):'<li class="nf-empty">아직 올라온 글이 없어요.</li>';
      var cnt=s.root.querySelector(".nf-n");if(cnt)cnt.textContent=ns.length;
    }
    var nn=document.querySelector(".feed .nn");if(nn)nn.innerHTML=noticeRows("in");
  }
  nfState(d?(fresh?"새 글 "+fresh+"개":"새 글이 없어요"):"불러오지 못했어요",true);
  setTimeout(function(){
    if(NF!==s)return;s.mode="idle";s.root.classList.remove("loading");s.pull.t=0;s.sp.t=0;s.dy.t=DROP_Y0;nfKick();
  },fresh?420:120);
}
function nfKick(){var s=NF;if(!s||s.raf)return;s.last=performance.now();s.raf=requestAnimationFrame(nfTick);}
function nfTick(now){
  var s=NF;if(!s)return;s.raf=0;var dt=Math.min(.05,Math.max(0,(now-s.last)/1000));s.last=now;var r=reduced(),busy=false;
  [["pull",s.drag!=="on"],["dy",true],["ds",true],["sp",true]].forEach(function(p){var sp=s[p[0]];if(!p[1])return;if(r)sp.snap(sp.t);else if(sp.step(dt))busy=true;});
  nfPaint();
  if(busy||s.drag==="on")s.raf=requestAnimationFrame(nfTick);
}
function nfPaint(){
  var s=NF;if(!s)return;
  s.view.style.transform=s.pull.x?"translate3d(0,"+s.pull.x.toFixed(2)+"px,0)":"";
  var sc=Math.max(0,s.ds.x),st=Math.min(.55,Math.abs(s.dy.v)*.0014);
  s.drop.style.transform="translate3d(-50%,"+s.dy.x.toFixed(2)+"px,0) scale("+(sc*(1-st*.4)).toFixed(3)+","+(sc*(1+st)).toFixed(3)+")";
  var k=Math.max(0,s.sp.x);s.spin.style.transform="translate3d(-50%,0,0) scale("+k.toFixed(3)+")";s.spin.style.opacity=Math.min(1,k).toFixed(3);
}
/* 스크롤에 따라 움직이는 글자 띠 + 공지 칸 살짝 다른 속도 */
function feedFx(){
  bandFx();
  var sec=document.getElementById("feed");if(!sec||reduced())return;
  var vh=window.innerHeight,r=sec.getBoundingClientRect();if(r.bottom<-100||r.top>vh+100)return;
  var w=window.innerWidth;
  var col=sec.querySelector(".nn-col");
  if(col){if(w>860){var c=r.top+r.height/2-vh/2;col.style.transform="translate3d(0,"+(c*-.05).toFixed(1)+"px,0)";}else col.style.transform="";}
}
function bandFx(){
  if(reduced())return;var vh=window.innerHeight,w=window.innerWidth,fx=document.querySelectorAll(".fx");
  for(var k=0;k<fx.length;k++){var r=fx[k].getBoundingClientRect();if(r.bottom<-200||r.top>vh+200)continue;
    var p=Math.max(0,Math.min(1,(vh-r.top)/(vh+r.height))),rows=fx[k].children;
    for(var i=0;i<rows.length;i++){var dir=+rows[i].dataset.dir,x=dir<0?-p*.55*w:-.55*w+p*.55*w;rows[i].style.transform="translate3d("+x.toFixed(1)+"px,0,0)";}}
}
function revealIn(box){
  if(!box)return;var els=box.querySelectorAll(".rv:not(.in)");
  if(!("IntersectionObserver" in window)||reduced()){for(var i=0;i<els.length;i++)els[i].classList.add("in");return;}
  if(!revIO)revIO=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");revIO.unobserve(e.target);}});},{threshold:.12});
  for(var j=0;j<els.length;j++)revIO.observe(els[j]);
}
window.addEventListener("pointermove",function(e){if(NF&&NF.drag&&e.pointerType==="mouse")nfMove(e.clientY,e);});
window.addEventListener("pointerup",function(e){if(e.pointerType==="mouse")nfEnd();});
document.addEventListener("keydown",function(e){
  if((e.key!=="r"&&e.key!=="R")||e.metaKey||e.ctrlKey||e.altKey||!NF)return;
  var t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;
  var r=NF.root.getBoundingClientRect();if(r.bottom<0||r.top>window.innerHeight||!NF.root.offsetParent)return;
  nfLoad();
});

/* ---------- 질문함 (Cloudflare 서버가 연결돼 있을 때만 보여요) ---------- */
var ASK={state:"wait",cfg:null},tsWidget=null;
function askOn(){return ASK.state==="on";}
function askProbe(){
  return fetch("/api/ask/config",{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json();})
    .then(function(d){if(!d||!d.ok)throw 0;ASK.state="on";ASK.cfg=d;},function(){ASK.state="off";});
}
function askApi(path,body){
  return fetch(path,{method:body?"POST":"GET",headers:body?{"content-type":"application/json"}:{},body:body?JSON.stringify(body):undefined,cache:"no-store"})
    .then(function(r){return r.json().catch(function(){return {ok:false,error:"서버 응답을 읽지 못했어요. 잠시 후 다시 시도해 주세요."};});},
          function(){return {ok:false,error:"인터넷 연결을 확인해 주세요."};});
}
function fmtTime(ms){if(!ms)return"";var d=new Date(ms);return d.getFullYear()+"."+pad(d.getMonth()+1)+"."+pad(d.getDate());}
function askNo(n){var s=String(n);while(s.length<4)s="0"+s;return "No. "+s;}
function textHtml(t){return esc(t).replace(/\n/g,"<br>");}
function mine(){try{return JSON.parse(localStorage.getItem("hm-asks")||"[]")||[];}catch(e){return [];}}
function saveMine(no,token){try{var l=mine().filter(function(x){return x.no!==no;});l.unshift({no:no,token:token,at:Date.now()});localStorage.setItem("hm-asks",JSON.stringify(l.slice(0,20)));}catch(e){}}
function qaItem(x){
  return '<article class="qa"><div class="qa-q"><span class="qa-k">Q <i>'+esc(x.category)+'</i></span><p>'+textHtml(x.body)+'</p></div>'+
    '<div class="qa-a"><span class="qa-k">A <i>'+fmtTime(x.answered_at)+'</i></span><p>'+textHtml(x.answer)+'</p></div></article>';
}
function loadQna(box,limit,paged,before){
  if(!box)return;
  askApi("/api/qna?limit="+limit+(before?"&before="+before:"")).then(function(d){
    var old=box.querySelector(".qa-more");if(old)old.remove();
    if(!d.ok){if(!before)box.innerHTML='<p class="status err">'+esc(d.error||"")+'</p>';return;}
    if(!before)box.innerHTML="";
    if(!d.items.length&&!before){box.innerHTML='<p class="hint">아직 공개된 Q&amp;A가 없어요. 공개로 답변한 질문이 여기에 모여요.</p>';return;}
    box.insertAdjacentHTML("beforeend",d.items.map(qaItem).join(""));
    if(paged&&d.more)box.insertAdjacentHTML("beforeend",'<button type="button" class="abtn qa-more" data-act="qamore" data-before="'+d.items[d.items.length-1].no+'">더 보기</button>');
  });
}
function askSec(theme){
  return '<section class="sec '+theme+' ask-sec" id="ask-home" data-ask'+(askOn()?"":" hidden")+'>'+
    secTop("Notion & Ask",'<div class="ask-btns">'+more("#ask","질문 남기기")+'<a class="abtn" href="#ask-check">내 문의 확인</a></div>',spec([["이름","없어도 돼요"],["연락처","선택"],["답변 확인","여기서"]]))+
    '<div class="wrap"><div class="qa-list" id="qa-home"></div><a class="abtn qa-all" href="#qna">Q&amp;A 전체 보기 →</a></div></section>';
}
function askShell(inner,back){
  return '<div class="bone page askpage">'+subHeader()+'<main class="wrap detail"><a class="back" href="'+(back||"#top")+'">← '+(back?"뒤로":"메인으로")+'</a>'+inner+'</main></div>'+footer();
}
function askOff(){return '<div class="ask-head"><h1 class="ask-h">Ask</h1><p>'+(ASK.state==="wait"?"불러오는 중…":"질문함은 준비 중이에요. 조금만 기다려 주세요.")+'</p></div>';}
function askPage(){
  if(!askOn())return askShell(askOff());
  var c=ASK.cfg,L=c.limits;
  var cats=(c.categories||["질문","문의","기타"]).map(function(x,i){return '<label class="seg-o"><input type="radio" name="category" value="'+esc(x)+'"'+(i===0?" checked":"")+'><span>'+esc(x)+'</span></label>';}).join("");
  return askShell(
    '<div class="ask-head"><h1 class="ask-h">Ask</h1><p>궁금한 것, 하고 싶은 말을 남겨주세요.<br>이름 없이도 보낼 수 있고, 답변은 이 사이트에서 나만 확인할 수 있어요.</p></div>'+
    '<div class="ask-grid"><div id="ask-box"><form class="ask-form" id="ask-form" data-askform novalidate>'+
      '<fieldset class="fld"><legend>분류</legend><div class="seg-r">'+cats+'</div></fieldset>'+
      '<div class="fld"><label for="a-body">내용 <em>필수</em></label><textarea id="a-body" maxlength="'+L.body+'" rows="8" placeholder="궁금한 것, 하고 싶은 말을 자유롭게 적어 주세요."></textarea><span class="cnt" id="a-cnt">0 / '+L.body+'</span></div>'+
      '<div class="fld2"><div class="fld"><label for="a-nick">닉네임 <em>선택</em></label><input id="a-nick" type="text" maxlength="'+L.nick+'" autocomplete="nickname" placeholder="비워두면 익명"></div>'+
      '<div class="fld"><label for="a-pw">확인용 비밀번호 <em>필수</em></label><input id="a-pw" type="password" maxlength="'+L.pwMax+'" autocomplete="new-password" placeholder="'+L.pwMin+'자 이상"></div></div>'+
      '<p class="hint">비밀번호는 답변을 확인할 때 써요. 잊어버리면 찾아드릴 수 없어서, 보낸 뒤 나오는 확인 링크를 저장해 두면 편해요.</p>'+
      '<div class="fld"><label for="a-contact">답장받을 연락처 <em>선택</em></label><input id="a-contact" type="text" maxlength="'+L.contact+'" placeholder="이메일 또는 카카오톡 오픈프로필 링크" autocomplete="off"></div>'+
      '<div class="consent" id="a-consent" hidden><b>개인정보 수집·이용 안내</b><ul><li>수집 항목: 연락처 (이메일 또는 오픈프로필 링크)</li><li>이용 목적: 문의에 대한 답장 연락</li><li>보관 기간: 답변 후 30일, 답변이 없으면 접수 후 90일이 지나면 자동으로 지워져요.</li><li>동의하지 않아도 연락처 없이 문의할 수 있어요.</li></ul>'+
        '<label class="chk"><input type="checkbox" id="a-agree"> 위 내용을 확인했고, 연락처 수집·이용에 동의해요.</label></div>'+
      '<div class="hp" aria-hidden="true"><label>website<input type="text" id="a-web" tabindex="-1" autocomplete="off"></label></div>'+
      (c.turnstile?'<div class="ts" id="a-ts"></div>':"")+
      '<div class="ask-actions"><button type="submit" class="pill" id="a-send">보내기</button><span class="status" id="a-status" role="status"></span></div>'+
    '</form></div>'+
    '<aside class="ask-side"><span class="lbl">How it works</span><ol class="steps"><li><b>보내기</b>문의 번호와 확인 링크가 나와요.</li><li><b>답변 기다리기</b>흐물렁이 이 사이트에 답변을 남겨요.</li><li><b>답변 확인</b>번호와 비밀번호, 또는 링크로 나만 볼 수 있어요.</li></ol>'+
      '<a class="abtn" href="#ask-check">내 문의 확인 →</a><a class="abtn" href="#qna">공개된 Q&amp;A 보기 →</a></aside></div>');
}
function askReceipt(no,token){
  var link=location.origin+location.pathname+"#a-"+token;
  return '<div class="receipt"><span class="lbl">Sent</span><h2>보냈어요</h2><div class="rc-no">'+askNo(no)+'</div>'+
    '<p>이 <b>문의 번호</b>와 <b>비밀번호</b>, 또는 아래 <b>확인 링크</b>로 답변을 볼 수 있어요. 화면을 캡처하거나 링크를 저장해 두세요.</p>'+
    '<div class="rc-link"><input type="text" readonly value="'+esc(link)+'" id="rc-url" aria-label="확인 링크"><button type="button" class="abtn" data-act="copylink">복사</button></div>'+
    '<div class="ask-actions"><a class="pill" href="#a-'+esc(token)+'">내 문의 보기</a><a class="abtn" href="#top">메인으로</a></div></div>';
}
function askCard(x){
  var done=x.status==="answered";
  return '<article class="ask-card"><div class="ac-top"><span class="lbl">'+askNo(x.no)+' · '+esc(x.category)+' · '+fmtTime(x.created_at)+'</span><span class="badge'+(done?" on":"")+'">'+(done?"답변 완료":"답변 대기 중")+'</span></div>'+
    (x.nickname?'<span class="ac-nick">'+esc(x.nickname)+'</span>':"")+'<div class="ac-q">'+textHtml(x.body)+'</div>'+
    (x.answer?'<div class="ac-a"><span class="lbl">흐물렁의 답변 · '+fmtTime(x.answered_at)+'</span><div class="ac-at">'+textHtml(x.answer)+'</div>'+
      (x.is_public?'<p class="hint">이 답변은 Q&amp;A에 공개됐어요. 닉네임과 연락처는 공개되지 않아요.</p>':"")+'</div>'
      :'<p class="hint ac-wait">아직 답변이 없어요. 답변이 달리면 이 링크에서 바로 볼 수 있어요.</p>')+'</article>';
}
function askCheckPage(){
  if(!askOn())return askShell(askOff());
  var list=mine();
  return askShell('<div class="ask-head"><h1 class="ask-h">My Ask</h1><p>문의 번호와 비밀번호를 넣으면 내 질문과 답변을 볼 수 있어요.</p></div>'+
    '<div class="ask-grid"><div><form class="ask-form" data-checkform novalidate><div class="fld2"><div class="fld"><label for="c-no">문의 번호</label><input id="c-no" type="text" inputmode="numeric" placeholder="예: 12"></div>'+
    '<div class="fld"><label for="c-pw">비밀번호</label><input id="c-pw" type="password" autocomplete="current-password"></div></div>'+
    '<div class="ask-actions"><button type="submit" class="pill">확인하기</button><span class="status" id="c-status" role="status"></span></div></form><div id="c-result" class="ask-one"></div></div>'+
    '<aside class="ask-side"><span class="lbl">On this browser</span>'+
      (list.length?'<ul class="mine">'+list.map(function(x){return '<li><a href="#a-'+esc(x.token)+'"><span>'+askNo(x.no)+'</span><small>'+fmtTime(x.at)+'</small></a></li>';}).join("")+'</ul><p class="hint">이 브라우저에서 보낸 문의예요. 다른 기기에서는 번호와 비밀번호로 확인하세요.</p>'
        :'<p class="hint">이 브라우저에서 보낸 문의가 여기에 모여요.</p>')+
      '<a class="abtn" href="#ask">새 질문 남기기 →</a></aside></div>',"#ask");
}
function askViewPage(token){
  if(!askOn())return askShell(askOff());
  setTimeout(function(){askApi("/api/ask/view",{token:token}).then(function(d){var box=document.getElementById("v-result");if(!box)return;
    box.innerHTML=d.ok?askCard(d.item):'<p class="status err">'+esc(d.error||"문의를 찾지 못했어요.")+'</p>';if(d.ok)saveMine(d.item.no,token);});},0);
  return askShell('<div class="ask-head"><h1 class="ask-h">My Ask</h1></div><div id="v-result" class="ask-one"><p class="hint">불러오는 중…</p></div>'+
    '<div class="ask-actions"><a class="abtn" href="#ask-check">← 내 문의 확인</a><a class="abtn" href="#ask">새 질문 남기기</a></div>',"#ask-check");
}
function qnaPage(){
  if(!askOn())return askShell(askOff());
  setTimeout(function(){loadQna(document.getElementById("qa-all"),20,true);},0);
  return askShell('<div class="ask-head"><h1 class="ask-h">Q&amp;A</h1><p>공개로 답변한 질문들이에요. 질문한 사람의 닉네임과 연락처는 공개되지 않아요.</p></div>'+
    '<div class="qa-list" id="qa-all"><p class="hint">불러오는 중…</p></div><div class="ask-actions"><a class="pill" href="#ask">질문 남기기</a></div>');
}
/* 항상 떠 있는 질문 버튼 (질문 페이지에서는 숨김) */
var FAB_ICON='<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.3 8.9 8.9 0 0 1-3.6-.8L3 20.5l1.6-4.6A8 8 0 0 1 3.6 11.5 8.4 8.4 0 0 1 12.1 3.2 8.4 8.4 0 0 1 21 11.5z"/><path d="M10.1 9.3a2.1 2.1 0 0 1 4.1.6c0 1.4-2.1 2-2.1 2"/><circle cx="12.1" cy="14.6" r=".4" fill="currentColor"/></svg>';
function askFab(mode){
  if(/^(ask|ask-check|qna|a-)/.test(mode||""))return"";
  return '<a class="ask-fab" href="#ask" data-ask'+(askOn()?"":" hidden")+' aria-label="질문하기"><span class="ask-fab-i">'+FAB_ICON+'</span><span class="ask-fab-t">질문하기</span></a>';
}
function bindAskForm(){
  var c=ASK.cfg;if(!c||!c.turnstile||!document.getElementById("a-ts"))return;
  function draw(){if(window.turnstile&&document.getElementById("a-ts"))tsWidget=window.turnstile.render("#a-ts",{sitekey:c.turnstile,theme:"light"});}
  if(window.turnstile)draw();
  else if(!document.getElementById("ts-js")){var s=document.createElement("script");s.id="ts-js";s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";s.async=true;s.onload=draw;document.head.appendChild(s);}
  else document.getElementById("ts-js").addEventListener("load",draw);
}
document.addEventListener("input",function(e){
  var t=e.target;if(!t||!t.id)return;
  if(t.id==="a-body"){var n=document.getElementById("a-cnt");if(n)n.textContent=t.value.length+" / "+(ASK.cfg?ASK.cfg.limits.body:2000);}
  if(t.id==="a-contact"){var cs=document.getElementById("a-consent");if(cs)cs.hidden=!t.value.trim();}
});
document.addEventListener("submit",function(e){
  var f=e.target;if(!f||!f.hasAttribute)return;
  if(f.hasAttribute("data-askform")){
    e.preventDefault();
    var st=document.getElementById("a-status"),btn=document.getElementById("a-send"),L=ASK.cfg.limits;
    var cat=f.querySelector('input[name="category"]:checked');
    var body=document.getElementById("a-body").value.trim(),pw=document.getElementById("a-pw").value,contact=document.getElementById("a-contact").value.trim();
    var agree=document.getElementById("a-agree").checked;
    if(body.length<2){setStatus(st,"내용을 두 글자 이상 적어 주세요.",true);return;}
    if(pw.length<L.pwMin){setStatus(st,"확인용 비밀번호를 "+L.pwMin+"자 이상 정해 주세요.",true);return;}
    if(contact&&!agree){setStatus(st,"연락처를 적었다면 수집·이용 동의에 체크해 주세요.",true);return;}
    var ts="";if(ASK.cfg.turnstile){ts=window.turnstile&&tsWidget!=null?window.turnstile.getResponse(tsWidget):"";if(!ts){setStatus(st,"자동 입력 방지 확인을 끝내 주세요.",true);return;}}
    btn.disabled=true;setStatus(st,"보내는 중…");
    askApi("/api/ask",{category:cat?cat.value:"질문",body:body,nickname:document.getElementById("a-nick").value.trim(),contact:contact,consent:!!(contact&&agree),password:pw,website:document.getElementById("a-web").value,turnstile:ts}).then(function(d){
      if(d.ok){saveMine(d.no,d.token);var box=document.getElementById("ask-box");if(box){box.innerHTML=askReceipt(d.no,d.token);window.scrollTo(0,box.getBoundingClientRect().top+window.scrollY-120);}return;}
      btn.disabled=false;setStatus(st,d.error||"보내지 못했어요.",true);if(window.turnstile&&tsWidget!=null)window.turnstile.reset(tsWidget);
    });
    return;
  }
  if(f.hasAttribute("data-checkform")){
    e.preventDefault();
    var cst=document.getElementById("c-status"),no=document.getElementById("c-no").value.trim(),cpw=document.getElementById("c-pw").value;
    if(!no||!cpw){setStatus(cst,"번호와 비밀번호를 모두 적어 주세요.",true);return;}
    setStatus(cst,"확인하는 중…");
    askApi("/api/ask/check",{no:no,password:cpw}).then(function(d){
      var box=document.getElementById("c-result");
      if(d.ok){setStatus(cst,"");box.innerHTML=askCard(d.item);saveMine(d.item.no,d.token);}
      else{box.innerHTML="";setStatus(cst,d.error||"확인하지 못했어요.",true);}
    });
  }
});
function setStatus(el,msg,err){if(!el)return;el.textContent=msg||"";el.classList.toggle("err",!!err);}

var lastMode=null;
function route(){
  if(!S)return;
  var rt=document.documentElement.classList,th=siteTheme();rt.toggle("t-white",th==="white");rt.toggle("t-black",th==="black");
  var ovs=document.querySelectorAll(".reader,.lb");for(var oi=0;oi<ovs.length;oi++)ovs[oi].remove();document.body.style.overflow="";
  var h=decodeURIComponent((location.hash||"").slice(1)),html,mode="home",anchor=null;
  var m=/^(c|p|g)-(.+)$/.exec(h),cd=/^cd-(.+)$/.exec(h);
  if(!archiveOpen()&&(cd||(m&&m[1]==="c")||h==="all-chars"||h==="worlds"||(/^w-/.test(h)&&!worldOpen(find(S.worlds||[],h.slice(2)))))){mode=h;html=closedPage();}
  else if(cd){var cc=find(S.chars,cd[1]);if(cc){mode=h;html=charDetail(cc);}}
  else if(m){
    var item=m[1]==="c"?find(S.chars,m[2]):m[1]==="p"?find(S.posts,m[2]):find(S.gifts,m[2]);
    if(item){mode=h;html=m[1]==="c"?charView(item):m[1]==="p"?postView(item):giftView(item);}
  }else if(h==="all-chars"){mode=h;html=allChars();}
  else if(h==="ask"){mode=h;html=askPage();}
  else if(h==="ask-check"){mode=h;html=askCheckPage();}
  else if(h==="qna"){mode=h;html=qnaPage();}
  else if(/^a-[A-Za-z0-9_-]{10,60}$/.test(h)){mode=h;html=askViewPage(h.slice(2));}
  else if(h==="all-news"){mode=h;html=allNews();}
  else if(h==="all-gifts"){mode=h;html=allGifts();}
  else if(h==="worlds"){mode=h;html=worldsView();}
  else if(/^w-/.test(h)){var ww=null;(S.worlds||[]).forEach(function(x){if("w-"+x.id===h)ww=x;});if(ww){mode=h;html=worldView(ww);}}
  if(mode==="home"){anchor=h||null;if(lastMode!=="home"){html=hero()+homeSecs()+footer();}}
  if(html!=null){app.innerHTML=html+dock()+askFab(mode);if(mode==="home"){fitName();bindChars();bindFeed();if(askOn())loadQna(document.getElementById("qa-home"),3,false);}if(mode==="ask")bindAskForm();}
  if(mode!=="home"){window.scrollTo(0,0);}
  else if(lastMode!=="home"&&anchor){var el=document.getElementById(anchor);if(el)el.scrollIntoView();}
  lastMode=mode;
}
/* 섹션 배경: data.json site.theme이 "white"면 전부 화이트, "black"이면 전부 블랙 (없으면 화이트 → 버건디 → 블랙 순서) */
function siteTheme(){var t=S&&S.site&&S.site.theme;return t==="white"||t==="black"?t:"";}
function homeSecs(){
  var list=(archiveOpen()?[charsSec(),worldsSec(),feedSec(),uploadSec(),linksSec()]:[feedSec(),uploadSec(),linksSec()]).filter(Boolean);
  var th=siteTheme(),TH=th==="white"?["bone"]:th==="black"?["dark"]:["bone","wine","dark"];
  /* 축전·선물은 항상 맨 아래 */
  return list.map(function(h,k){return h.replace("@T",TH[k%TH.length]);}).join("")+askSec(TH[list.length%TH.length])+giftsSec().replace("@T",TH[(list.length+1)%TH.length]);
}
window.addEventListener("hashchange",route);

/* ---------- actions ---------- */
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-act]");if(!b||!(app.contains(b)||b.closest(".sheet")))return;
  var act=b.dataset.act;
  if(act==="nftab"){var gr=b.closest(".feed").querySelector(".nf-grid");gr.dataset.tab=b.dataset.v;b.parentNode.dataset.v=b.dataset.v;b.parentNode.querySelectorAll("[data-act=nftab]").forEach(function(x){x.setAttribute("aria-selected",String(x===b));});if(b.dataset.v==="notice")revealIn(gr);return;}
  if(act==="nfre"){nfLoad();return;}
  if(act==="sub"){subOpen();return;}
  if(act==="sub-ok"){subStart();return;}
  if(act==="sub-save"){subSave();return;}
  if(act==="sub-off"){subStop();return;}
  if(act==="sheet-x"){closeSheet();return;}
  if(act==="jump"){e.preventDefault();var tg=document.getElementById(b.dataset.to);if(tg)tg.scrollIntoView({behavior:"smooth"});return;}
  if(act==="intro"){var ic=find(S.chars,b.dataset.c);if(ic)openIntro(ic,+b.dataset.k);return;}
  if(act==="lb"){var lc=find(S.chars,b.dataset.c);if(lc)openLightbox(lc,+b.dataset.k);return;}
  if(act==="unadult"){setAdult(false);var sy=window.scrollY;lastMode=null;route();window.scrollTo(0,sy);return;}
  if(act==="copylink"){var u=document.getElementById("rc-url");if(u){u.select();try{navigator.clipboard.writeText(u.value);}catch(x){try{document.execCommand("copy");}catch(y){}}b.textContent="복사됨";}return;}
  if(act==="qamore"){var qb=b.closest(".qa-list");loadQna(qb,20,true,b.dataset.before);b.disabled=true;return;}
  if(act==="gf"){giftFilter=b.dataset.v;document.querySelectorAll('[data-act="gf"]').forEach(function(x){x.setAttribute("aria-pressed",String(x.dataset.v===giftFilter));});var m=document.getElementById("mason");if(m)m.innerHTML=giftsGrid();return;}
});

/* ---------- 입장 코드 인트로: HMULLEONG이 한 글자씩 입력되고 블로그가 열려요 ----------
   designbookmark "OTP Code"와 같은 스프링(강도/감쇠): 글자 떨어짐 520/16 · 글자 나타남 400/28 · 현재 칸 300/26 · 칸 합치기 260/24 · 확인 색 220/28
   한 번 방문할 때(브라우저 탭 기준) 한 번만 나와요. 화면을 누르거나 Esc로 건너뛸 수 있어요. */
var OTP={code:"HMULLEONG",drop:[520,16],fade:[400,28],act:[300,26],merge:[260,24],ok:[220,28],first:.5,step:.18,mergeAt:.25,okAt:.55,hold:.8};
function introSkip(){try{return sessionStorage.getItem("hm-intro")==="1"||reduced();}catch(e){return reduced();}}
function rgbOf(h){return [0,2,4].map(function(i){return parseInt(h.substr(i,2),16);});}
function lerpRgb(a,b,t){t=Math.max(0,Math.min(1,t));return a.map(function(v,i){return v*(1-t)+b[i]*t;});}
var OTP_SURF=rgbOf("2A2323"),OTP_ACT=rgbOf("3A3131"),OTP_OK=rgbOf("EDEBDD");
function startIntro(){
  if(introSkip())return null;
  try{sessionStorage.setItem("hm-intro","1");}catch(e){}
  var C=OTP.code,N=C.length,i,bx="";
  for(i=0;i<N;i++)bx+='<span class="otp-b"><span class="otp-c">'+C.charAt(i)+'</span><i class="otp-caret"></i></span>';
  var ov=document.createElement("div");ov.className="otp-ov";ov.setAttribute("role","dialog");ov.setAttribute("aria-label","흐물렁 아카이브 입장");
  ov.innerHTML='<div class="otp-in"><p class="otp-k">Character Archive</p><p class="otp-hint"><b>hmulleong.com</b>에 들어가는 코드를 입력하고 있어요</p>'+
    '<div class="otp-wrap"><div class="otp-row">'+bx+'</div><p class="otp-ok" aria-live="polite"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>확인됐어요</p></div>'+
    '<button type="button" class="otp-skip">건너뛰기</button></div>';
  document.body.appendChild(ov);document.documentElement.classList.add("intro-on");
  var row=ov.querySelector(".otp-row"),bs=row.children,okEl=ov.querySelector(".otp-ok");
  var st=[];for(i=0;i<N;i++)st.push({c:bs[i].firstChild,k:bs[i].lastChild,y:new Spring(OTP.drop,-14),o:new Spring(OTP.fade,0),a:new Spring(OTP.act,i?0:1),on:false});
  var M=new Spring(OTP.merge,0),G=new Spring(OTP.ok,0),typed=0,t0=performance.now(),last=t0,done=false,resolveFn,timers=[];
  var P=new Promise(function(r){resolveFn=r;});
  function paint(){
    var m=Math.max(0,Math.min(1,M.x)),g=Math.max(0,G.x),gap=8*(1-m),ir=14*(1-m);
    row.style.gap=gap.toFixed(2)+"px";
    for(var j=0;j<N;j++){var s=st[j],b=bs[j];
      b.style.borderRadius=(j===0?"14px ":ir.toFixed(2)+"px ")+(j===N-1?"14px 14px ":ir.toFixed(2)+"px "+ir.toFixed(2)+"px ")+(j===0?"14px":ir.toFixed(2)+"px");
      var col=lerpRgb(lerpRgb(OTP_SURF,OTP_ACT,s.a.x),OTP_OK,g);b.style.background="rgb("+col.map(Math.round).join(",")+")";
      s.c.style.transform="translate3d(0,"+s.y.x.toFixed(2)+"px,0)";s.c.style.opacity=(Math.max(0,Math.min(1,s.o.x))*(1-Math.min(1,g))).toFixed(3);
      s.k.style.display=(!s.on&&j===typed&&m<.01)?"":"none";}
    okEl.style.opacity=Math.min(1,g).toFixed(3);okEl.style.transform="translate3d(-50%,"+(8*(1-Math.min(1,g))).toFixed(2)+"px,0)";
  }
  function tick(now){
    var dt=Math.min(.05,(now-last)/1000);last=now;
    st.forEach(function(s){s.y.step(dt);s.o.step(dt);s.a.step(dt);});M.step(dt);G.step(dt);paint();
    if(!done)requestAnimationFrame(tick);
  }
  function type(j){var s=st[j];s.on=true;s.y.t=0;s.o.t=1;s.a.t=0;typed=j+1;if(typed<N)st[typed].a.t=1;}
  for(i=0;i<N;i++)(function(j){timers.push(setTimeout(function(){type(j);},(OTP.first+j*OTP.step)*1000));})(i);
  var end=(OTP.first+(N-1)*OTP.step)*1000;
  timers.push(setTimeout(function(){M.t=1;},end+OTP.mergeAt*1000));
  timers.push(setTimeout(function(){G.t=1;},end+OTP.okAt*1000));
  timers.push(setTimeout(finish,end+(OTP.okAt+OTP.hold)*1000));
  function finish(){
    if(ov.classList.contains("out"))return;timers.forEach(clearTimeout);
    ov.classList.add("out");document.documentElement.classList.remove("intro-on");resolveFn();
    setTimeout(function(){done=true;ov.remove();},800);
  }
  ov.addEventListener("click",finish);
  document.addEventListener("keydown",function k(e){if(e.key==="Escape"||e.key==="Enter"){finish();document.removeEventListener("keydown",k);}});
  requestAnimationFrame(function(n){last=n;tick(n);});
  return P;
}
var INTRO=startIntro();

fetch("data.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(d){
  S=d||{};S.site=S.site||{};S.site.name=S.site.name||"Hmulleong";S.chars=S.chars||[];S.posts=S.posts||[];S.gifts=S.gifts||[];
  var probe=askProbe();
  pushInit();
  /* 인트로가 끝나는 순간 블로그를 그려서 첫 화면 움직임이 바로 보이게 */
  (INTRO||Promise.resolve()).then(function(){
    route();
    probe.then(function(){
      var els=document.querySelectorAll("[data-ask]");for(var i=0;i<els.length;i++)els[i].hidden=!askOn();
      if(lastMode==="home"&&askOn())loadQna(document.getElementById("qa-home"),3,false);
      if(/^(ask|ask-check|qna|a-)/.test(lastMode||"")){lastMode=null;route();}
    });
  });
}).catch(function(){app.innerHTML='<div class="wrap" style="padding-block:120px;color:#BDBDBD">data.json을 불러오지 못했어요. 파일 이름과 쉼표·따옴표를 확인해 주세요.</div>';});
})();
