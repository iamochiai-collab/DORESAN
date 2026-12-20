// =====================================================
//  ドレサン  — 人気ランキングの3位、どれだ？
//  ・1台を回して遊ぶモード
//  ・みんなのスマホで遊ぶモード（Firebase Realtime Database）
// =====================================================
// ---- 名前（名前が変わったら、ここと index.html・manifest.json・README.md・sw.js の CACHE を直す）----
const GAME = "ドレサン";
const GAME_LOGO = `ドレ<span>サン</span>`;   // ロゴの絵がないときの文字
const GAME_TAG = "人気ランキングの3位、どれだ？";
const GAME_KEY = "doresan";                    // おためしモードの通信の名前
const LS = "dr_";                               // 保存するときの頭文字
const $ = id => document.getElementById(id);
const app = $("app");
const THEMES = window.THEMES || [];
// お題の種類（ぜんぶ・こどもと・分野ごと）
const CATS = [["menu","お店のメニュー","🍜"],["sales","お店の売れすじ","🛍️"],["snack","おかし・コンビニ","🍫"],["chara","キャラ・おもちゃ","🧸"],["food","食べもの","🍙"],["school","こども・学校","🎒"],["life","くらし・どうぶつ","🐶"],["play","あそび・旅行","🎡"],["event","行事・買いもの","🎁"],["monoshiri","ものしり","📚"]];
const catOfKind = k => (CATS.find(c=>c[0]===k)||[])[1];
const themeIds = kind => THEMES.map((t,i)=>({t,id:"t"+i})).filter(({t})=>
  kind==="kids" ? t.kids!==false : catOfKind(kind) ? t.cat===catOfKind(kind) : true).map(x=>x.id);
const KINDS = [["all","ぜんぶ"],["kids","こどもと"]].concat(CATS.filter(c=>themeIds(c[0]).length>0).map(c=>[c[0],c[2]+" "+c[1]]));
const themeById = id => { const t=THEMES[+String(id).slice(1)]||THEMES[0]; return {...t,id}; };
const kindLabel = k => (KINDS.find(x=>x[0]===k)||KINDS[0])[1];
function kindSegHTML(cur){
  const n=themeIds(cur).length;
  const desc = cur==="kids" ? `子どもといっしょに遊べるお題だけ出ます（${n}題）`
    : catOfKind(cur) ? `「${catOfKind(cur)}」のお題だけ出ます（${n}題）`
    : `ぜんぶのお題がまざって出ます（${n}題）`;
  return `<div class="seg kind wrap">${KINDS.map(([k,l])=>`<button data-k="${k}" class="${cur===k?"on":""}">${l}</button>`).join("")}</div>
  <p class="muted" style="margin:8px 0 0">${desc}</p>`;
}
const MIN_PLAYERS = 2;
const MAX_ONLINE = 10;
const MAX_PASS = 8;
// 何回あそぶ？（0 ＝ 全員が1回ずつお題係）
const ROUND_OPTS = [5,10,0];
const roundsLabel = r => r ? `${r}回` : "全員1回ずつ";
const totalOf = (r,n) => r || n;
function roundSegHTML(cur,n){
  return `<div class="seg">${ROUND_OPTS.map(r=>`<button data-r="${r}" class="${cur===r?"on":""}">${roundsLabel(r)}</button>`).join("")}</div>
  <p class="muted" style="margin:8px 0 0">お題係は1回ごとに交代します（${totalOf(cur,n)}回あそびます）</p>`;
}
// 点数
const HIT = 2;          // 3位は items の2番目（0から数えて）
const HIT_PTS = 3;      // 3位ぴったり
const HINTS = [1,3];    // 2位と4位は最初から見せる（ヒント）
const SOLO_PTS = 1;     // 3位を当てたのが1人だけ（3人以上のとき）
const SOLO_MIN = 3;
const RANK_NAME = i => `${i+1}位`;

// ---- プレイヤーのアイコン（顔＋色）----
const ART = window.ART || {};
const EMOJI_ICONS = ["🐶","🐱","🐰","🐻","🐼","🦊","🐯","🦁","🐸","🐵","🐨","🐷","🐮","🐔","🐧","🐙","🦄","🐳","🐢","🦉","🐝","🦖","🐹","🐞"];
const ICONS = (ART.avatars && ART.avatars.length) ? ART.avatars.slice() : EMOJI_ICONS;
const icHTML = ic => /^img\//.test(String(ic||"")) ? `<img src="${esc(ic)}" alt="">` : esc(ic||"🐶");
const PIN_WORD = (ART.avatars&&ART.avatars.length) ? "顔" : "どうぶつ";
const COLS = ["#e63946","#1d6fd8","#2a9d55","#f08c00","#8e44ad","#e84393","#0a9396","#7a4e2d","#b08900","#34495e","#ff7a59","#5c7cfa"];
const colOf = c => COLS[(+c||0)%COLS.length];
const pickFree = (all,used) => { const u=new Set(used); const f=all.filter(a=>!u.has(a)); return shuffle(f.length?f:all)[0]; };
const avaHTML = (p,cls="") => `<span class="ava ${cls}" style="--c:${colOf(p.col)}">${icHTML(p.ic)}</span>`;

function showIconPicker(cur, usedIc, usedCol, onPick){
  const bg=document.createElement("div"); bg.className="modal-bg";
  let ic=cur.ic, col=+cur.col||0;
  const draw=()=>{
    bg.innerHTML=`<div class="modal"><h2>アイコンをえらぶ</h2>
      <div class="pickprev">${avaHTML({ic,col},"big")}</div>
      <p class="muted" style="margin:4px 0 6px">${PIN_WORD}</p>
      <div class="icgrid">${ICONS.map(a=>`<button data-ic="${esc(a)}" class="${a===ic?"on":""}" ${usedIc.includes(a)&&a!==cur.ic?"disabled":""}>${icHTML(a)}</button>`).join("")}</div>
      <p class="muted" style="margin:10px 0 6px">色</p>
      <div class="colgrid">${COLS.map((c,i)=>`<button data-col="${i}" class="${i===col?"on":""}" style="background:${c}" ${usedCol.includes(i)&&i!==+cur.col?"disabled":""}></button>`).join("")}</div>
      <div class="gap"></div><button class="btn" id="okIc">これにする</button>
      <div class="gap"></div><button class="btn ghost small" id="closeIc">やめる</button></div>`;
  };
  draw(); document.body.appendChild(bg);
  bg.addEventListener("click",e=>{
    const a=e.target.closest("[data-ic]"), c=e.target.closest("[data-col]");
    if(a && !a.disabled){ ic=a.dataset.ic; draw(); return; }
    if(c && !c.disabled){ col=+c.dataset.col; draw(); return; }
    if(e.target.id==="okIc"){ bg.remove(); onPick({ic,col}); return; }
    if(e.target===bg||e.target.id==="closeIc") bg.remove();
  });
}

// ===================== 共通 =====================
// Firebase は配列をオブジェクトで返すことがあるので、どちらでも配列にする
const arr = v => Array.isArray(v) ? v : Object.values(v||{});
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const store = {
  get(k,d){ try{ const v=localStorage.getItem(LS+k); return v===null?d:JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem(LS+k,JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem(LS+k); }catch(e){} }
};
function toast(msg){ const t=document.createElement("div"); t.className="toast"; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),2200); }
function scrollTop(){ window.scrollTo(0,0); }

function showRules(){
  const bg=document.createElement("div"); bg.className="modal-bg";
  bg.innerHTML=`<div class="modal">
    <h2>🥉 あそびかた</h2>
    <ol>
      <li><b>お題係</b>がお題を引く。<br><span class="muted">例：好きなおにぎりの具ランキング</span></li>
      <li>ランキング表の<b>2位と4位</b>は、はじめから見えています（ヒント）。</li>
      <li>のこりの<b>3つ</b>（1位・3位・5位のどれか）が、順番をまぜて出ます。</li>
      <li>全員が、こっそり<b>「3位はこれ！」</b>を1つえらんで、表の3位に当てはめる。</li>
      <li>みんながえらんだものを見たあと、<b>3位</b>を発表！ そのあと1位から5位まで全部と、どこの調べか（出どころ）も出ます。</li>
      <li>決めた回数あそんだら、合計点で勝負！</li>
    </ol>
    <h2>🎯 得点</h2>
    <table class="pt-table">
      <tr><td>ぴったり！</td><td>3位を当てた</td><td>${HIT_PTS}点</td></tr>
      <tr><td>ひとりだけ！</td><td>3位を当てたのが1人だけ（${SOLO_MIN}人以上のとき）</td><td>おまけ ${SOLO_PTS}点</td></tr>
    </table>
    <p class="muted">ランキングは、会社や団体・国などの調べで、1位から5位を確かめたものです。</p>
    <p class="muted">2位と4位のあいだに入るのはどれ？「1位はさすがにこれでしょ」と、まず1位と5位から考えると当てやすいかも！</p>
    <button class="btn ghost" id="closeR">とじる</button>
  </div>`;
  document.body.appendChild(bg);
  bg.addEventListener("click",e=>{ if(e.target===bg||e.target.id==="closeR") bg.remove(); });
}

// ---- お題のあつかい ----
// まぜた順（mix）：items の番号を並べたもの。そのままの順や、さかさまの順にはしない
function makeMix(){
  let m;
  for(let i=0;i<20;i++){ m=shuffle([0,1,2,3,4]); const s=m.join(""); if(s!=="01234" && s!=="43210") break; }  // 候補（1位・3位・5位）の並びは candOf でこの順から取る
  return m;
}
const cleanTheme = t => { const o={t:t.t,who:t.who||"",items:itemsOf(t).slice(0,5),src:t.src||"",year:t.year||"",cat:t.cat||"",mix:t.mix?mixOf(t):makeMix()}; const v=valsOf(t); if(v&&v.length===5) o.vals=v.slice(); return o; };
const withMix = t => ({...t,mix:makeMix()});
const mixOf = th => (Array.isArray(th.mix)?th.mix:Object.values(th.mix||{})).map(Number);
const itemsOf = th => Array.isArray(th.items)?th.items:Object.values(th.items||{});
const valsOf = th => th.vals ? (Array.isArray(th.vals)?th.vals:Object.values(th.vals)) : null;
const candOf = th => mixOf(th).filter(i=>!HINTS.includes(i));   // えらべる3つ（1位・3位・5位）
const srcText = th => `${th.src}${th.year&&!/\d{4}年/.test(th.src)?`（${th.year}年）`:""}`;

// =====================================================
//  画面のパーツ
// =====================================================
function themeHeadHTML(th,tag){
  return `<div class="thead">
    <span class="theme-tag">${esc(th.cat||tag||"お題")}</span>
    <div class="theme-t">${esc(th.t)}<span class="rkw">ランキング</span></div>
    ${th.who?`<div class="theme-who">${esc(th.who)}に聞きました</div>`:""}
    <div class="theme-q">3位は どれ？</div>
  </div>`;
}
function bannerHTML(top, name, sub, p){
  return `<div class="qbanner"><small>${top}</small>${p?avaHTML(p,"bav"):""}<div class="qn">${esc(name)}<span>さん</span></div>${sub?`<div class="sub">${sub}</div>`:""}</div>`;
}
// お題を決めるときに見せる5つ（順番なし）
function previewHTML(th){
  return `${slotsHTML(th,null)}<div class="chlist mini">${candOf(th).map(i=>`<div class="ch static"><span class="chn">${esc(itemsOf(th)[i])}</span></div>`).join("")}</div>`;
}
// ランキング表（2位と4位はヒントで見える。3位の枠に、えらんだものが入る）
function slotsHTML(th, sel){
  const items=itemsOf(th);
  return `<div class="rklist slots">${[0,1,2,3,4].map(i=>{
    const b=`<span class="rkb ${i<3?"g"+(i+1):""}">${i+1}</span>`;
    if(HINTS.includes(i)) return `<div class="rk hint">${b}<span class="rkn">${esc(items[i])}</span><span class="hintb">ヒント</span></div>`;
    if(i===HIT) return `<div class="rk r3 slot ${sel!=null?"filled":""}">${b}<span class="rkn">${sel!=null?esc(items[sel]):"？ ここに入るのは…"}</span></div>`;
    return `<div class="rk q">${b}<span class="rkn">？</span></div>`;
  }).join("")}</div>`;
}

// ---- 3位をえらぶ ----
function pickHTML(th, sel){
  return `<div class="card">${themeHeadHTML(th)}
    ${slotsHTML(th,sel)}
    <p class="pickq">のこりの3つ。3位に入るのはどれ？</p>
    <div class="chlist">${candOf(th).map(i=>`<button class="ch ${sel===i?"on":""}" data-c="${i}"><span class="chn">${esc(itemsOf(th)[i])}</span>${sel===i?`<span class="chm">3位！</span>`:""}</button>`).join("")}</div>
  </div>
  <div class="sticky-btn"><button class="btn" id="ok" ${sel==null?"disabled":""}>これが3位！</button></div>`;
}
function bindPick(getSel,onSel,onSubmit){
  app.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>onSel(+b.dataset.c));
  $("ok").onclick=()=>{ const v=getSel(); if(v==null){ toast("1つえらんでね"); return; } onSubmit(v); };
}

// ---- 結果の計算 ----
// keys:えらんだ人  answers:{キー:えらんだ番号(0=1位…4=5位)}  → [{k,g,hit,near,solo,pt}]
function roundResult(keys, answers){
  const ans=answers||{};
  const ok=v=>v!==undefined && v!==null && v!=="" && Number.isInteger(+v) && +v>=0 && +v<5 && !HINTS.includes(+v);
  const list=(keys||[]).filter(k=>ok(ans[k])).map(k=>({k,g:+ans[k]}));
  const hits=list.filter(e=>e.g===HIT).length;
  list.forEach(e=>{
    e.hit=e.g===HIT;
    e.solo=e.hit && hits===1 && list.length>=SOLO_MIN;
    e.pt=(e.hit?HIT_PTS:0)+(e.solo?SOLO_PTS:0);
  });
  // ならび：当てた人 → ほか
  list.sort((x,y)=>y.pt-x.pt || Math.abs(x.g-HIT)-Math.abs(y.g-HIT) || x.g-y.g);
  return list;
}
function pointsOf(res){ const p={}; res.forEach(e=>{ if(e.pt) p[e.k]=e.pt; }); return p; }
const REVEAL_LEN = 2;   // 0=みんながえらんだもの → 1=3位の発表 → 2=1位〜5位ぜんぶ
function nextLabel(step){ return step>=REVEAL_LEN ? "得点を見る" : step===0 ? "3位は…？" : "1位から5位まで見る"; }
const bingoMark = () => ART.bingo ? `<img class="bingoimg" src="${esc(ART.bingo)}" alt="ぴったり！">` : `<span class="tagx full">ぴったり！</span>`;
const resTag = e => e.hit ? bingoMark()+(e.solo?`<span class="tagx solo">ひとりだけ！</span>`:"") : "";

// えらんだ人のアイコン
function pickersHTML(res, i, who, hideNone){
  const ps=res.filter(e=>e.g===i);
  if(!ps.length) return hideNone ? "" : `<span class="pkby none">だれもいない</span>`;
  return `<span class="pkby">${ps.map(e=>avaHTML(who(e.k).p,"sm")).join("")}<b>${ps.length}</b></span>`;
}
// 結果発表（step 0：みんながえらんだもの、1：3位、2：1位〜5位）
function revealHTML(th, res, step, who){
  const items=itemsOf(th), vals=valsOf(th), mix=mixOf(th);
  const head=`<div class="card slim">${themeHeadHTML(th)}</div>`;
  if(step===0){
    return head+`<div class="card"><h2>みんながえらんだ「3位」</h2>
      ${slotsHTML(th,null)}
      <div class="chlist">${candOf(th).map(i=>`<div class="ch static res"><span class="chn">${esc(items[i])}</span>${pickersHTML(res,i,who)}</div>`).join("")}</div></div>`;
  }
  if(step===1){
    const hits=res.filter(e=>e.hit);
    return `<div class="card topcard center" id="rfocus"><small class="muted">${esc(th.t)}ランキング</small>
      <div class="three"><span class="threen">3位</span><b>${esc(items[HIT])}</b>${vals?`<small>${esc(vals[HIT])}</small>`:""}</div>
      ${hits.length?`<div class="hitters">${hits.map(e=>{ const w=who(e.k); return `<span class="hitter">${avaHTML(w.p,"sm")}${esc(w.name)}</span>`; }).join("")}<span class="hitw">ぴったり！</span></div>`:`<p class="nohit">だれも当てられなかった…！</p>`}
    </div>
    <div class="card">${slotsHTML(th,HIT)}<div class="chlist">${candOf(th).map(i=>`<div class="ch static res ${i===HIT?"hit":"dim"}"><span class="chn">${esc(items[i])}</span>${i===HIT?`<span class="chm">3位</span>`:""}${pickersHTML(res,i,who,true)}</div>`).join("")}</div></div>`;
  }
  return `<div class="card topcard" id="rfocus"><h2 class="center">${esc(th.t)}ランキング</h2>${rankListHTML(th,res,who,true)}
    <div class="srcbox">出どころ：${esc(srcText(th))}${th.who?`<br>${esc(th.who)}に聞いた結果`:""}</div></div>
    <div class="card"><h2>得点</h2>${res.length?res.map(e=>{ const w=who(e.k); return `<div class="rrow ${e.hit?"first":""}">${avaHTML(w.p,"sm")}
      <div class="rmain"><b>${esc(w.name)}</b><span>${esc(items[e.g])}<em>（${RANK_NAME(e.g)}）</em></span></div>
      ${resTag(e)}<span class="rpt">${e.pt?`+${e.pt}`:"0"}<small>点</small></span></div>`; }).join(""):`<p class="muted">だれもえらびませんでした</p>`}</div>`;
}
// 1位〜5位のならび（anim：5位から順に出てくる）
function rankListHTML(th,res,who,anim){
  const items=itemsOf(th), vals=valsOf(th);
  return `<div class="rklist">${items.map((it,i)=>`<div class="rk ${i===HIT?"r3":""} ${anim?"anim":""}" ${anim?`style="animation-delay:${((4-i)*0.45).toFixed(2)}s"`:""}>
    <span class="rkb ${i<3?"g"+(i+1):""}">${i+1}</span><span class="rkn">${esc(it)}</span>${vals?`<span class="rkv">${esc(vals[i])}</span>`:""}${res?pickersHTML(res,i,who,true):""}</div>`).join("")}</div>`;
}
// 1回分のまとめ（得点画面で使う）
function roundTotalsHTML(th, res, who){
  return `<div class="card"><h2>この回のお題</h2><p class="alb-q" style="margin:0 0 6px">${esc(th.t)}ランキング</p>${rankListHTML(th,res,who,false)}<div class="srcbox">出どころ：${esc(srcText(th))}</div></div>`;
}
function confetti(){
  const colors=["#ffc43d","#e63946","#7b3fe4","#ffffff","#2a9d55","#ff8fab"];
  for(let i=0;i<70;i++){
    const c=document.createElement("div"); c.className="confetti";
    c.style.left=Math.random()*100+"vw"; c.style.background=colors[i%colors.length];
    c.style.animationDuration=(2+Math.random()*2)+"s"; c.style.animationDelay=(Math.random()*.6)+"s";
    c.style.borderRadius=Math.random()<.4?"50%":"2px";
    document.body.appendChild(c); setTimeout(()=>c.remove(),5000);
  }
}
function askYesNo(html,yes,no){
  return new Promise(res=>{
    const bg=document.createElement("div"); bg.className="modal-bg";
    bg.innerHTML=`<div class="modal"><p style="font-weight:900;font-size:17px;line-height:1.6;margin:0 0 14px">${html}</p>
      <button class="btn" id="ynYes">${yes}</button><div class="gap"></div><button class="btn ghost" id="ynNo">${no}</button></div>`;
    document.body.appendChild(bg);
    bg.querySelector("#ynYes").onclick=()=>{ bg.remove(); res(true); };
    bg.querySelector("#ynNo").onclick=()=>{ bg.remove(); res(false); };
  });
}

function ranked(list){
  const arr=list.slice().sort((a,b)=>b.score-a.score);
  let rank=0,prev=null; arr.forEach((p,k)=>{ if(p.score!==prev){rank=k+1;prev=p.score;} p.rank=rank; });
  return arr;
}
function scoreTableHTML(r){
  return `<table class="sc">${r.map(p=>`<tr class="${p.rank===1?"lead":""}"><td><span class="rkb ${p.rank<=3?"g"+p.rank:""}">${p.rank}</span>${avaHTML(p.p)}${esc(p.name)}${p.note?` <span class="muted">${p.note}</span>`:""}</td><td class="p">${p.score}<span style="font-size:13px">点</span> ${p.plus?`<small>+${p.plus}</small>`:""}</td></tr>`).join("")}</table>`;
}
function podiumHTML(r){
  const top=[1,0,2].map(k=>r[k]).filter(Boolean);
  return `<div class="hero" style="padding:16px 0 4px"><div class="logo" style="font-size:34px">🏆 最終結果</div></div>
  <div class="podium">${top.map(p=>`<div class="pod p${Math.min(p.rank,3)}"><div class="nm">${p.rank===1?"👑":""}${avaHTML(p.p,"pav")}<br>${esc(p.name)}</div><div class="blk">${p.rank}<small>${p.score}点</small></div></div>`).join("")}</div>
  <div class="card">${scoreTableHTML(r)}</div>`;
}
// 賞とアルバム
// hist:[{th, res}]  who(k)=>{name,p}
function awardsHTML(hist, who){
  const st={}; const S=k=>st[k]=st[k]||{hit:0,low:0,solo:0,top:0,n:0};
  hist.forEach(h=>(h.res||[]).forEach(e=>{ const s=S(e.k); s.n++; if(e.hit) s.hit++; if(+e.g===4) s.low++; if(e.solo) s.solo++; if(+e.g===0) s.top++; }));
  const keys=Object.keys(st).filter(k=>st[k].n);
  if(!keys.length) return "";
  const aw=[], used=new Set();
  const best=(f,tie)=>keys.slice().sort((x,y)=>f(st[y])-f(st[x])||(tie?tie(st[y])-tie(st[x]):0))[0];
  const m=best(s=>s.hit,s=>s.solo);
  if(st[m].hit>0){ aw.push([m,"🥉 3位名人","3位を当てた回数",`${st[m].hit}回`]); used.add(m); }
  const so=best(s=>s.solo);
  if(st[so].solo>0 && !used.has(so)){ aw.push([so,"💡 ひらめき賞","ひとりだけ当てた回数",`${st[so].solo}回`]); used.add(so); }
  const lw=best(s=>s.low);
  if(st[lw].low>=2 && !used.has(lw)){ aw.push([lw,"🐢 5位にひっぱられ賞","5位をえらんだ回数",`${st[lw].low}回`]); used.add(lw); }
  const tp=best(s=>s.top);
  if(st[tp].top>=2 && !used.has(tp)){ aw.push([tp,"🥇 1位にひっぱられ賞","1位をえらんだ回数",`${st[tp].top}回`]); used.add(tp); }
  if(!aw.length) return "";
  return `<div class="card awards">${aw.map(([k,t,d,n])=>{ const w=who(k); return `<div class="aw">${avaHTML(w.p)}<div><small>${t}</small><b>${esc(w.name)}</b><span class="muted">${d} ${n}</span></div></div>`; }).join("")}</div>`;
}
function albumHTML(hist, who){
  if(!hist || !hist.length) return "";
  return `<div class="card"><h2>📒 ランキングアルバム</h2>${hist.map((h,r)=>{ const th=h.th, res=h.res||[];
    return `<div class="alb">
    <div class="alb-q"><span>第${r+1}回</span>${esc(th.t)}ランキング</div>
    ${rankListHTML(th,res,who,false)}
    <div class="alb-ans"><small>${esc(srcText(th))}</small></div>
  </div>`; }).join("")}</div>`;
}
function noThemes(){ if(THEMES.length) return false; toast("お題がまだありません"); return true; }

// ===================== ホーム =====================
function viewHome(){
  scrollTop();
  const sample=[["？",""],["？","3位！"],["？",""]];
  app.innerHTML=`
  <div class="hero">
    ${ART.hero?`<img class="hero-img" src="${esc(ART.hero)}" alt="">`:`<div class="hero-q">人気ランキングの3位はどれ？</div><div class="hero-cards">${sample.map(([s,m],i)=>`<div class="hc c${i}">${s}${m?`<span class="hv">${m}</span>`:""}</div>`).join("")}</div>`}
    ${ART.logo?`<img class="logo-img" src="${esc(ART.logo)}" alt="${GAME}">`:`<div class="logo">${GAME_LOGO}</div>`}
    <div class="tag">${GAME_TAG}</div>
  </div>
  <button class="mode" id="mOnline"><span class="ic">${ART.online?`<img src="${esc(ART.online)}" alt="">`:"📱"}</span><div><b>みんなのスマホで</b><span>部屋を作って、URLを送って集まる（${MIN_PLAYERS}〜${MAX_ONLINE}人）</span></div></button>
  <button class="mode" id="mPass"><span class="ic">${ART.pass?`<img src="${esc(ART.pass)}" alt="">`:"🤝"}</span><div><b>1台を回して遊ぶ</b><span>スマホ1台を手わたしで（${MIN_PLAYERS}〜${MAX_PASS}人）</span></div></button>
  <button class="btn ghost" id="rules">あそびかた</button>`;
  $("mOnline").onclick=()=>viewOnlineEntry("");
  $("mPass").onclick=P.viewSetup;
  $("rules").onclick=showRules;
}
// =====================================================
//  1台を回して遊ぶモード
// =====================================================
const P = (()=>{
  const S = { names: store.get("names",["",""]), pins: store.get("pins",[]), kind: store.get("kind","all"), rounds: store.get("rounds",5),
    players:[], round:0, total:0, deck:[], theme:null, answers:{}, seq:[], si:0, step:0, last:{}, hist:[], sel:null };
  if(!Array.isArray(S.names)) S.names=[];
  while(S.names.length<MIN_PLAYERS) S.names.push("");
  if(!Array.isArray(S.pins)) S.pins=[];
  if(!ROUND_OPTS.includes(S.rounds)) S.rounds=5;
  if(!KINDS.some(k=>k[0]===S.kind)) S.kind="all";
  const K=i=>String(i);
  const fixPins=()=>{
    S.pins.length=Math.min(S.pins.length,S.names.length);
    for(let i=0;i<S.names.length;i++){
      const others=S.pins.filter((_,k)=>k!==i);
      const p=S.pins[i];
      if(!p || !ICONS.includes(p.ic) || others.some(o=>o&&o.ic===p.ic)) S.pins[i]={ic:pickFree(ICONS,others.map(o=>o&&o.ic)),col:(p&&p.col!=null)?p.col:i%COLS.length};
    }
  };
  const pk=()=>S.round % S.players.length;          // お題係
  const who=k=>S.players[+k];
  const header=()=>`<div class="bar"><span class="race">第${S.round+1}回 / 全${S.total}回</span><button class="iconbtn" id="hrules">ルール</button></div>`;
  const bindHeader=()=>{ const h=$("hrules"); if(h) h.onclick=showRules; };

  function viewSetup(){
    scrollTop();
    fixPins();
    const rows=S.names.map((n,i)=>`
      <div class="player-row"><button class="avbtn" data-pi="${i}">${avaHTML(S.pins[i])}</button>
        <input data-i="${i}" maxlength="8" placeholder="プレイヤー${i+1}" value="${esc(n)}">
        ${S.names.length>MIN_PLAYERS?`<button class="del" data-del="${i}">×</button>`:""}</div>`).join("");
    app.innerHTML=`
    <div class="bar"><span class="race">1台モード</span><button class="iconbtn" id="back">← もどる</button></div>
    <div class="card"><h2>プレイヤー</h2>${rows}
      <p class="muted" style="margin:0 0 8px">左のアイコンをタップすると、${PIN_WORD}と色を変えられます</p>
      ${S.names.length<MAX_PASS?`<button class="btn ghost small" id="add">＋ プレイヤーを追加</button>`:`<p class="muted center">最大${MAX_PASS}人です</p>`}</div>
    <div class="card"><h2>お題の種類</h2>${kindSegHTML(S.kind)}</div>
    <div class="card"><h2>何回あそぶ？</h2>${roundSegHTML(S.rounds,S.names.length)}</div>
    <button class="btn" id="start">スタート！</button>`;
    $("back").onclick=viewHome;
    app.querySelectorAll("input[data-i]").forEach(inp=>inp.oninput=()=>{S.names[+inp.dataset.i]=inp.value;});
    app.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{S.names.splice(+b.dataset.del,1);S.pins.splice(+b.dataset.del,1);viewSetup();});
    app.querySelectorAll("[data-pi]").forEach(b=>b.onclick=()=>{
      const i=+b.dataset.pi, others=S.pins.filter((_,k)=>k!==i);
      showIconPicker(S.pins[i],others.map(o=>o.ic),others.map(o=>o.col),v=>{ S.pins[i]=v; store.set("pins",S.pins); viewSetup(); });
    });
    const add=$("add"); if(add) add.onclick=()=>{S.names.push("");viewSetup(); const ins=app.querySelectorAll("input[data-i]"); ins[ins.length-1].focus();};
    app.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{S.rounds=+b.dataset.r;store.set("rounds",S.rounds);viewSetup();});
    app.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{S.kind=b.dataset.k;store.set("kind",S.kind);viewSetup();});
    $("start").onclick=()=>{
      if(noThemes()) return;
      const names=S.names.map((n,i)=>n.trim()||`プレイヤー${i+1}`);
      if(new Set(names).size!==names.length){ toast("同じ名前があります"); return; }
      S.names=names; store.set("names",names); store.set("pins",S.pins);
      S.players=names.map((n,i)=>({name:n,score:0,p:S.pins[i]}));
      S.round=0; S.total=totalOf(S.rounds,names.length); S.deck=shuffle(themeIds(S.kind)); S.hist=[];
      startRound();
    };
  }
  function drawTheme(){
    if(!S.deck.length) S.deck=shuffle(themeIds(S.kind));
    S.theme=withMix(themeById(S.deck.pop()));
  }
  function startRound(){
    S.answers={}; S.step=0; S.last={};
    const q=pk(), n=S.players.length;
    S.seq=[]; for(let k=0;k<n;k++) S.seq.push((q+k)%n);
    S.si=0; drawTheme();
    viewCover(q,"今回のお題係です。スマホを受け取ってね",viewTheme);
  }
  function viewCover(pi, msg, next){
    scrollTop();
    const pl=S.players[pi];
    app.innerHTML=`${header()}
    <div class="cover">${avaHTML(pl.p,"huge")}
      <div class="who"><b>${esc(pl.name)}</b> さん</div>
      <p>${msg}<br>（ほかの人は画面を見ないでね）</p>
      <div class="gap"></div>
      <button class="btn gold" id="open">${esc(pl.name)}さんです　ひらく</button></div>`;
    bindHeader(); $("open").onclick=next;
  }
  function viewTheme(){
    scrollTop();
    const q=S.players[pk()];
    app.innerHTML=`${header()}${bannerHTML("今回のお題係",q.name,"お題を決めてね",q.p)}
    <div class="card">${themeHeadHTML(S.theme,"今回のお題")}${previewHTML(S.theme)}</div>
    <button class="btn" id="ok">このお題にする</button><div class="gap"></div>
    <button class="btn ghost small" id="redraw">🔄 引き直す</button>`;
    bindHeader();
    $("ok").onclick=()=>{ S.si=0; S.sel=null; viewWrite(S.seq[0]); };
    $("redraw").onclick=()=>{ drawTheme(); viewTheme(); };
  }
  function viewWrite(pi){
    scrollTop();
    const pl=S.players[pi];
    const draw=()=>{
      const y=window.scrollY;
      app.innerHTML=`${header()}${bannerHTML("えらぶ人",pl.name,`${S.si+1}人目 / ${S.seq.length}人`,pl.p)}${pickHTML(S.theme,S.sel)}`;
      window.scrollTo(0,y);
      bindHeader();
      bindPick(()=>S.sel,v=>{ S.sel=v; draw(); },v=>{
        S.answers[K(pi)]=v; S.sel=null; S.si++;
        if(S.si<S.seq.length) viewHandoff(S.seq[S.si]);
        else { S.step=0; viewRevealCover(); }
      });
    };
    draw();
  }
  function viewHandoff(pi){
    scrollTop();
    const pl=S.players[pi];
    app.innerHTML=`${header()}
    <div class="cover"><div class="who">決まりました！</div>
      ${avaHTML(pl.p,"huge")}
      <p>画面をかくして、<br><b style="font-size:20px">${esc(pl.name)}</b> さんにわたしてね</p>
      <div class="cover-theme">${esc(S.theme.t)}ランキング　3位はどれ？</div>
      <div class="gap"></div><button class="btn gold" id="open">わたした！</button></div>`;
    bindHeader();
    $("open").onclick=()=>viewCover(pi,"えらぶ番です",()=>{ S.sel=null; viewWrite(pi); });
  }
  function viewRevealCover(){
    scrollTop();
    app.innerHTML=`${header()}
    <div class="cover"><div class="who">全員えらびました！</div>
      <p>スマホをまん中に置いて、<br>みんなで画面を見てね</p>
      <div class="cover-theme">${esc(S.theme.t)}ランキング　3位はどれ？</div>
      <div class="gap"></div><button class="btn gold" id="open">結果発表！</button></div>`;
    bindHeader(); $("open").onclick=()=>{ scrollTop(); viewReveal(); };
  }
  function viewReveal(){
    const res=roundResult(S.seq.map(K),S.answers), step=S.step, done=step>=REVEAL_LEN;
    app.innerHTML=`${header()}
    ${step===0?`<div class="qbanner"><small>結果発表！</small><div class="qt">みんながえらんだのは…</div><div class="sub">まずは読みあげてね</div></div>`:""}
    ${revealHTML(S.theme,res,step,who)}
    <div class="sticky-btn"><button class="btn ${!done?"gold":""}" id="next">${nextLabel(step)}</button></div>`;
    bindHeader();
    if(step===1 && res.some(e=>e.hit)) confetti();
    if(done){
      $("next").onclick=()=>{
        const pts=pointsOf(res);
        S.last=pts;
        Object.entries(pts).forEach(([k,pt])=>S.players[+k].score+=pt);
        S.hist.push({th:cleanTheme(S.theme),res});
        viewScore(res);
      };
    } else {
      $("next").onclick=()=>{ S.step++; scrollTop(); viewReveal(); };
    }
  }
  function viewScore(res){
    scrollTop();
    const last=S.round+1>=S.total;
    const nx=S.players[(S.round+1)%S.players.length];
    const r=ranked(S.players.map((p,i)=>({name:p.name,p:p.p,score:p.score,plus:S.last[K(i)],note:res.some(e=>e.k===K(i)&&e.hit)?"ぴったり！":""})));
    app.innerHTML=`${header()}
    <div class="card"><h2>📋 第${S.round+1}回 終了</h2>${scoreTableHTML(r)}</div>
    ${roundTotalsHTML(S.theme,res,who)}
    ${last?`<button class="btn gold" id="next">🏆 最終結果へ</button>`:
      `<p class="center nextq">次のお題係は <span>${avaHTML(nx.p)}${esc(nx.name)}</span> さん</p>
       <button class="btn" id="next">次の回へ</button>`}`;
    bindHeader();
    $("next").onclick=()=>{ if(last) viewFinal(); else { S.round++; startRound(); } };
  }
  function viewFinal(){
    scrollTop();
    app.innerHTML=`${podiumHTML(ranked(S.players.map(p=>({name:p.name,p:p.p,score:p.score}))))}
    ${awardsHTML(S.hist,who)}
    ${albumHTML(S.hist,who)}
    <button class="btn" id="again">同じメンバーでもう一回</button><div class="gap"></div>
    <button class="btn ghost" id="home">タイトルへ</button>`;
    confetti();
    $("again").onclick=()=>{ S.players.forEach(p=>p.score=0); S.round=0; S.hist=[]; S.deck=shuffle(themeIds(S.kind)); startRound(); };
    $("home").onclick=viewHome;
  }
  return { viewSetup };
})();

// =====================================================
//  みんなのスマホで遊ぶモード
// =====================================================
function setPath(o,path,v){
  const ks=path.split("/"); let cur=o;
  for(let i=0;i<ks.length-1;i++){ if(cur[ks[i]]==null||typeof cur[ks[i]]!=="object") cur[ks[i]]={}; cur=cur[ks[i]]; }
  const last=ks[ks.length-1];
  if(v===null||v===undefined) delete cur[last]; else cur[last]=JSON.parse(JSON.stringify(v));
}
function makeBackend(){
  const c=window.FIREBASE_CONFIG||{};
  if(c.databaseURL && window.firebase){
    try{
      firebase.initializeApp(c);
      const db=firebase.database();
      return {
        demo:false,
        async get(id){ const s=await db.ref("rooms/"+id).get(); return s.val(); },
        set(id,v){ return db.ref("rooms/"+id).set(v); },
        update(id,p){ return db.ref("rooms/"+id).update(p); },
        listen(id,cb){ const r=db.ref("rooms/"+id); const h=s=>cb(s.val()); r.on("value",h); return ()=>r.off("value",h); },
        presence(id,pid){
          const con=db.ref(".info/connected"); const me=db.ref(`rooms/${id}/players/${pid}/online`);
          const h=s=>{ if(s.val()===true){ me.onDisconnect().set(false); me.set(true); } };
          con.on("value",h);
          return ()=>{ con.off("value",h); me.onDisconnect().cancel(); };
        }
      };
    }catch(e){ console.error(e); }
  }
  // ---- おためしモード（同じブラウザのタブ同士） ----
  const subs={}; const key=id=>"room_"+id;
  const read=id=>store.get(key(id),null);
  const fire=id=>(subs[id]||[]).forEach(cb=>cb(read(id)));
  const bc=("BroadcastChannel" in window)?new BroadcastChannel(GAME_KEY):null;
  if(bc) bc.onmessage=e=>fire(e.data);
  else window.addEventListener("storage",e=>{ const p=LS+"room_"; if(e.key&&e.key.startsWith(p)) fire(e.key.slice(p.length)); });
  const write=(id,v)=>{ if(v===null) store.del(key(id)); else store.set(key(id),v); if(bc) bc.postMessage(id); fire(id); };
  return {
    demo:true,
    async get(id){ return read(id); },
    async set(id,v){ write(id,v); },
    async update(id,p){ const o=read(id); if(!o) return; for(const [k,v] of Object.entries(p)) setPath(o,k,v); write(id,o); },
    listen(id,cb){ (subs[id]=subs[id]||[]).push(cb); setTimeout(()=>cb(read(id)),0); return ()=>{ subs[id]=(subs[id]||[]).filter(x=>x!==cb); }; },
    presence(id,pid){
      const mark=v=>{ const o=read(id); if(o&&o.players&&o.players[pid]){ o.players[pid].online=v; write(id,o); } };
      mark(true); const off=()=>mark(false);
      window.addEventListener("pagehide",off);
      return ()=>window.removeEventListener("pagehide",off);
    }
  };
}

const O = { be:null, id:null, pid:null, room:null, unsub:null, unpres:null, lastHTML:"", lastKey:"",
  L:{ roundKey:"", draft:null, sel:null, selKey:"", editing:false, light:null, advKey:"", confKey:"" } };

const genId = (n,chars) => Array.from({length:n},()=>chars[Math.floor(Math.random()*chars.length)]).join("");
const CODE_CHARS="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function viewOnlineEntry(prefill){
  scrollTop();
  if(!O.be) O.be=makeBackend();
  const name=store.get("name","");
  app.innerHTML=`
  <div class="bar"><span class="race">みんなのスマホで</span><button class="iconbtn" id="back">← もどる</button></div>
  ${navigator.onLine===false?`<div class="demo-note">📵 いまはネットにつながっていません。みんなのスマホで遊ぶにはネットが必要です。電波がないときは「1台を回して遊ぶ」で遊べます。</div>`:""}
  ${O.be.demo?`<div class="demo-note">⚠️ いまは<b>おためしモード</b>です（オンラインの設定がまだです）。同じブラウザの別タブ同士でだけ遊べます。</div>`:""}
  <div class="card">
    <h2>あなたの名前</h2>
    <input class="field" id="nm" maxlength="8" placeholder="なまえ" value="${esc(name)}" style="font-size:20px;font-weight:900">
  </div>
  ${prefill?`
  <div class="card center">
    <p class="muted" style="margin:0">招待された部屋</p>
    <div class="code-big">${esc(prefill)}</div>
    <button class="btn" id="join">この部屋に入る</button>
  </div>
  <button class="btn ghost small" id="other">べつの部屋にする</button>`:`
  <button class="btn" id="create">🏠 部屋を作る</button>
  <div class="gap"></div>
  <div class="card">
    <h2>部屋に入る</h2>
    <input class="field code-input" id="code" maxlength="4" placeholder="ABCD" autocomplete="off">
    <button class="btn gold" id="join">入る</button>
  </div>`}`;
  $("back").onclick=()=>{ history.replaceState(null,"",location.pathname); viewHome(); };
  const getName=()=>{ const n=$("nm").value.trim(); if(!n){ toast("名前を入れてね"); $("nm").focus(); return null; } store.set("name",n); return n; };
  const offline=()=>{ if(navigator.onLine===false && !O.be.demo){ toast("ネットにつながっていません"); return true; } return false; };
  if(prefill){
    $("join").onclick=()=>{ const n=getName(); if(n && !offline()) joinRoom(prefill,n); };
    $("other").onclick=()=>{ history.replaceState(null,"",location.pathname); viewOnlineEntry(""); };
  } else {
    $("create").onclick=()=>{ const n=getName(); if(n && !offline()) createRoom(n); };
    $("join").onclick=()=>{ const n=getName(); if(!n||offline()) return; const c=$("code").value.trim().toUpperCase(); if(c.length<4){ toast("4文字の部屋番号を入れてね"); return; } joinRoom(c,n); };
  }
}

function myPid(id){
  const k=LS+"pid_"+id;
  try{ let v=sessionStorage.getItem(k); if(!v){ v=genId(10,"abcdefghijkmnopqrstuvwxyz23456789"); sessionStorage.setItem(k,v); } return v; }
  catch(e){ O._pids=O._pids||{}; return O._pids[id]=O._pids[id]||genId(10,"abcdefghijkmnopqrstuvwxyz23456789"); }
}
function setPid(id,pid){ try{ sessionStorage.setItem(LS+"pid_"+id,pid); }catch(e){ O._pids=O._pids||{}; O._pids[id]=pid; } }
const myPin = () => store.get("pin",null);
function freshPin(ps,excludePid){
  const others=Object.entries(ps||{}).filter(([k,p])=>k!==excludePid&&p.online!==false).map(([k,p])=>p);
  const usedIc=others.map(p=>p.ic), usedCol=others.map(p=>+p.col);
  const saved=myPin();
  const ic = saved && ICONS.includes(saved.ic) && !usedIc.includes(saved.ic) ? saved.ic : pickFree(ICONS,usedIc);
  const col = saved && !usedCol.includes(+saved.col) ? +saved.col : pickFree(COLS.map((_,i)=>i),usedCol);
  return {ic,col};
}

async function createRoom(name){
  try{
    let id=""; for(let i=0;i<6;i++){ id=genId(4,CODE_CHARS); if(!(await O.be.get(id))) break; }
    const pid=myPid(id);
    await O.be.set(id,{
      createdAt:Date.now(), host:pid, settings:{rounds:store.get("rounds",5),kind:store.get("kind","all")},
      players:{[pid]:{name,...freshPin({},pid),joinedAt:Date.now(),online:true}},
      state:{phase:"lobby"}
    });
    enterRoom(id);
  }catch(e){ console.error(e); toast("部屋を作れませんでした"); }
}
async function joinRoom(id,name){
  try{
    const room=await O.be.get(id);
    if(!room){ toast("部屋が見つかりません"); return; }
    let pid=myPid(id);
    const ps=room.players||{};
    const same=Object.entries(ps).find(([k,p])=>k!==pid&&p.name===name);
    if(same){
      if(same[1].online===false || await askYesNo(`「${esc(name)}」さんは、もう部屋にいることになっています。<br>あなたですか？`,"はい、入りなおす","いいえ、名前を変える")){
        pid=same[0]; setPid(id,pid);
      } else return;
    }
    if(!ps[pid] && Object.keys(ps).length>=MAX_ONLINE){ toast(`満員です（${MAX_ONLINE}人まで）`); return; }
    const patch={};
    if(ps[pid]){ patch[`players/${pid}/name`]=name; patch[`players/${pid}/online`]=true; if(!ps[pid].ic){ const f=freshPin(ps,pid); patch[`players/${pid}/ic`]=f.ic; patch[`players/${pid}/col`]=f.col; } }
    else patch[`players/${pid}`]={name,...freshPin(ps,pid),joinedAt:Date.now(),online:true};
    await O.be.update(id,patch);
    enterRoom(id);
    if(inGame(room)) await joinGame();
  }catch(e){ console.error(e); toast("部屋に入れませんでした"); }
}
// とちゅうから参加
async function joinGame(){
  const R=await O.be.get(O.id); if(!R) return;
  const s=ST(R), pid=O.pid;
  if(!inGame(R) || arr(s.order).includes(pid)) return;
  const order=arr(s.order).concat(pid);
  const patch={"state/order":order};
  if(!((R.settings&&R.settings.rounds)||0)){ const pl=pkListOf(s).concat(pid); patch["state/pkList"]=pl; patch["state/total"]=pl.length; }
  if(!(R.scores&&R.scores[pid])) patch[`scores/${pid}`]=0;
  await O.be.update(O.id,patch);
  toast("ゲームに参加しました！");
}
function enterRoom(id){
  O.id=id; O.pid=myPid(id); O.lastHTML=""; O.lastKey=""; O.L.editing=false; O.L.light=null;
  history.replaceState(null,"","?room="+id);
  if(O.unsub) O.unsub(); if(O.unpres) O.unpres();
  O.unsub=O.be.listen(id,room=>{ O.room=room; renderOnline(); });
  O.unpres=O.be.presence(id,O.pid);
}
function leaveRoom(){
  const R=O.room, id=O.id, pid=O.pid;
  if(O.unsub) O.unsub(); if(O.unpres) O.unpres(); O.unsub=O.unpres=null;
  if(R && R.players){
    const patch={[`players/${pid}`]:null};
    if(R.host===pid){
      const next=onlinePlayers(R).find(p=>p.id!==pid);
      if(next) patch.host=next.id;
    }
    const others=Object.keys(R.players).filter(k=>k!==pid);
    if(others.length===0) O.be.set(id,null); else O.be.update(id,patch);
  }
  O.id=null; O.room=null; O.L.editing=false; O.L.light=null;
  history.replaceState(null,"",location.pathname);
  viewOnlineEntry("");
}

// ---- 部屋データのヘルパー ----
const allPlayers = R => Object.entries(R.players||{}).map(([id,p])=>({id,...p})).sort((a,b)=>a.joinedAt-b.joinedAt);
const onlinePlayers = R => allPlayers(R).filter(p=>p.online!==false);
const nameOf = (R,pid) => (R.players&&R.players[pid]&&R.players[pid].name) || "（退出した人）";
const pinOf = (R,pid) => { const p=R.players&&R.players[pid]; return p?{ic:p.ic||"🐶",col:+p.col||0}:{ic:"👤",col:9}; };
const isOnline = (R,pid) => !!(R.players&&R.players[pid]&&R.players[pid].online!==false);
const ST = R => R.state||{phase:"lobby"};
const pkListOf = s => arr(s.pkList);
const pickerOf = R => { const s=ST(R); return pkListOf(s)[s.round] || null; };
const inGame = R => { const p=ST(R).phase; return p && p!=="lobby" && p!=="final"; };
const histOf = s => arr(s.hist);
// お題係がいなければホストが進める
const controllerOf = R => { const q=pickerOf(R); return isOnline(R,q)?q:R.host; };
const whoOf = R => k => ({name:nameOf(R,k)+(k===O.pid?"（あなた）":""),p:pinOf(R,k)});

function onlineHeader(R){
  const s=ST(R);
  const left = s.phase==="lobby" ? "ロビー" : s.phase==="final" ? "最終結果" : `第${s.round+1}回 / 全${s.total}回`;
  return `<div class="bar"><span class="race">${left}<span class="online-badge">部屋 ${esc(O.id)}</span></span><button class="iconbtn" id="hrules">ルール</button></div>`;
}
function scoreList(R, withPlus){
  const s=ST(R), sc=R.scores||{}, last=s.last||{};
  return ranked(arr(s.order).map(pid=>({id:pid,name:nameOf(R,pid),p:pinOf(R,pid),score:sc[pid]||0,plus:withPlus?last[pid]:0,note:!isOnline(R,pid)?"(おやすみ)":""})));
}
function statusListHTML(R, list, has, doneTag, waitTag){
  return `<ul class="plist">${list.map(p=>`<li class="${isOnline(R,p)?"":"off"}"><span class="dot"></span>${avaHTML(pinOf(R,p))}${esc(nameOf(R,p))}${p===O.pid?`<span class="tag me">あなた</span>`:""}${has(p)?`<span class="tag ok">${doneTag}</span>`:isOnline(R,p)?`<span class="tag">${waitTag}</span>`:`<span class="tag">おやすみ</span>`}</li>`).join("")}</ul>`;
}

function renderOnline(){
  const R=O.room;
  if(!R){ O.L.editing=false; app.innerHTML=`<div class="card center"><h2>部屋がなくなりました</h2><button class="btn" id="bk">もどる</button></div>`; $("bk").onclick=()=>{ if(O.unsub) O.unsub(); O.unsub=null; history.replaceState(null,"",location.pathname); viewOnlineEntry(""); }; return; }
  if(!R.players||!R.players[O.pid]){ O.L.editing=false; if(O.unsub) O.unsub(); if(O.unpres) O.unpres(); O.unsub=O.unpres=null; toast("部屋から出ました"); history.replaceState(null,"",location.pathname); viewOnlineEntry(""); return; }
  const s=ST(R);
  const key=`${s.phase}|${s.round??""}|${s.gameId??""}`;
  autoAdvance(R);
  if(key!==O.lastKey){ O.L.editing=false; O.L.light=null; }
  if(O.L.editing){ if(O.L.light) O.L.light(R); return; } // えらんでいる間は書きかえない
  let v;
  switch(s.phase){
    case "theme":  v=vTheme(R); break;
    case "write":  v=vWrite(R); break;
    case "reveal": v=vReveal(R); break;
    case "score":  v=vScore(R); break;
    case "final":  v=vFinal(R); break;
    default:       v=vLobby(R);
  }
  const outside = inGame(R) && !arr(s.order).includes(O.pid);
  const html=onlineHeader(R)+(outside?`<div class="card center" style="border:3px solid var(--gold)"><p style="margin:0 0 10px;font-weight:900">いまは見ているだけになっています</p><button class="btn gold" id="joinGame">このゲームに参加する</button></div>`:"")+v.html;
  if(html===O.lastHTML && key===O.lastKey) return;
  const sameScreen = key===O.lastKey;
  const y=window.scrollY;
  app.innerHTML=html; O.lastHTML=html; O.lastKey=key;
  if(sameScreen) window.scrollTo(0,y); else scrollTop();
  const h=$("hrules"); if(h) h.onclick=showRules;
  const jg=$("joinGame"); if(jg) jg.onclick=()=>{ jg.disabled=true; joinGame(); };
  if(v.bind) v.bind();
}
function rerender(){ O.lastHTML=""; O.L.editing=false; renderOnline(); }

// 全員そろったら結果発表へ（お題係かホストの端末が進める）
function autoAdvance(R){
  const s=ST(R);
  if(controllerOf(R)!==O.pid || s.phase!=="write") return;
  const ans=R.answers||{}, ord=arr(s.order);
  const has=p=>ans[p]!==undefined && ans[p]!==null;
  const need=ord.filter(p=>isOnline(R,p));
  const k=`${s.gameId}-${s.round}-w`;
  if(need.length && need.every(has) && O.L.advKey!==k){
    O.L.advKey=k; setTimeout(()=>O.be.update(O.id,{"state/phase":"reveal","state/step":0}),0);
  }
}

// ---- ロビー ----
function vLobby(R){
  const ps=allPlayers(R), host=R.host===O.pid, rounds=(R.settings&&R.settings.rounds)||0;
  let kind=(R.settings&&R.settings.kind)||"all"; if(!KINDS.some(k=>k[0]===kind)) kind="all";
  const url=location.origin+location.pathname+"?room="+O.id;
  const hostOff=!isOnline(R,R.host);
  const few=ps.length<MIN_PLAYERS;
  return { html:`
  <div class="card center">
    <p class="muted" style="margin:0">部屋番号</p>
    <div class="code-big">${esc(O.id)}</div>
    <div class="share"><input id="url" readonly value="${esc(url)}"><button class="btn small gold" id="copy">コピー</button></div>
    <p class="muted" style="margin:8px 0 0">このURLをみんなに送ってね</p>
  </div>
  <div class="card">
    <h2>参加者（${ps.length}人）</h2>
    <ul class="plist">${ps.map(p=>`<li class="${p.online===false?"off":""}"><span class="dot"></span>${p.id===O.pid?`<button class="avbtn" id="mypin">${avaHTML(pinOf(R,p.id))}</button>`:avaHTML(pinOf(R,p.id))}${R.host===p.id?"👑":""}${esc(p.name)}${p.id===O.pid?`<span class="tag me">あなた</span>`:p.online===false?`<span class="tag">おやすみ</span>${host?`<button class="kick" data-kick="${p.id}">外す</button>`:""}`:""}</li>`).join("")}</ul>
    <p class="muted" style="margin:8px 0 0">自分のアイコンをタップすると、${PIN_WORD}と色を変えられます</p>
  </div>
  ${host?`
  <div class="card"><h2>お題の種類</h2>${kindSegHTML(kind)}</div>
  <div class="card"><h2>何回あそぶ？</h2>${roundSegHTML(rounds,ps.length)}</div>
  <button class="btn" id="start" ${few?"disabled":""}>${few?`あと${MIN_PLAYERS-ps.length}人まってね（${MIN_PLAYERS}人から）`:"スタート！"}</button>`:`
  <div class="ctrl-wait">👑 ${esc(nameOf(R,R.host))}さんがスタートするのを待ってね<br>（お題：${kindLabel(kind)}・${roundsLabel(rounds)}）</div>
  ${hostOff?`<div class="gap"></div><button class="btn gold small" id="takeover">ホストを引きつぐ</button>`:""}`}
  <div class="gap"></div><button class="btn ghost small" id="leave">部屋を出る</button>`,
  bind(){
    $("copy").onclick=async()=>{ try{ await navigator.clipboard.writeText(url); toast("コピーしました"); }catch(e){ $("url").select(); toast("長押しでコピーしてね"); } };
    $("leave").onclick=leaveRoom;
    $("mypin").onclick=()=>{
      const others=onlinePlayers(R).filter(p=>p.id!==O.pid);
      showIconPicker(pinOf(R,O.pid),others.map(p=>p.ic),others.map(p=>+p.col),v=>{ store.set("pin",v); O.be.update(O.id,{[`players/${O.pid}/ic`]:v.ic,[`players/${O.pid}/col`]:v.col}); });
    };
    const t=$("takeover"); if(t) t.onclick=()=>O.be.update(O.id,{host:O.pid});
    if(host){
      app.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{ store.set("rounds",+b.dataset.r); O.be.update(O.id,{"settings/rounds":+b.dataset.r}); });
      app.querySelectorAll("[data-kick]").forEach(b=>b.onclick=()=>O.be.update(O.id,{[`players/${b.dataset.kick}`]:null}));
      app.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{ store.set("kind",b.dataset.k); O.be.update(O.id,{"settings/kind":b.dataset.k}); });
      $("start").onclick=()=>{
        if(noThemes()) return;
        const order=allPlayers(R).map(p=>p.id);
        if(order.length<MIN_PLAYERS) return;
        const scores={}; order.forEach(p=>scores[p]=0);
        const total=totalOf(rounds,order.length);
        const pkList=Array.from({length:total},(_,r)=>order[r%order.length]);
        O.be.update(O.id,{
          state:{phase:"theme",round:0,total,order,pkList,used:[],kind,gameId:Date.now()},
          scores, answers:null
        });
      };
    }
  }};
}

function drawOnlineTheme(R){
  const s=ST(R), used=arr(s.used), all=themeIds(s.kind||"all");
  let pool=all.filter(i=>!used.includes(i));
  if(O.L.draft) pool=pool.filter(i=>i!==O.L.draft.id);
  if(!pool.length) pool=all.length?all:themeIds("all");
  return withMix(themeById(pool[Math.floor(Math.random()*pool.length)]));
}
function nextRound(R){
  const s=ST(R), r=s.round+1;
  if(r>=s.total) O.be.update(O.id,{"state/phase":"final"});
  else O.be.update(O.id,{"state/phase":"theme","state/round":r,"state/theme":null,"state/step":null,"state/last":null,answers:null});
}

// ---- お題係がお題を決める ----
function vTheme(R){
  const s=ST(R), q=pickerOf(R), qn=nameOf(R,q);
  if(controllerOf(R)!==O.pid){
    return { html:`
    ${bannerHTML("今回のお題係",qn,"お題を選んでいます",pinOf(R,q))}
    <div class="card wait"><span class="em">🎲</span><p>${esc(qn)}さんがお題を決めるのを待ってね</p></div>
    <div class="card"><h2>いまの得点</h2>${scoreTableHTML(scoreList(R,false))}</div>` };
  }
  const rk=`${s.gameId}-${s.round}`;
  if(O.L.roundKey!==rk){ O.L.roundKey=rk; O.L.draft=drawOnlineTheme(R); }
  const L=O.L;
  return { html:`
  ${bannerHTML(q===O.pid?"今回のお題係はあなた":"お題係のかわりに決めてね",q===O.pid?nameOf(R,O.pid):qn,"お題を決めてね",pinOf(R,q))}
  <div class="card">${themeHeadHTML(L.draft,"今回のお題")}${previewHTML(L.draft)}</div>
  <button class="btn" id="ok">このお題にする</button><div class="gap"></div>
  <button class="btn ghost small" id="redraw">🔄 引き直す</button>`,
  bind(){
    $("ok").onclick=()=>{
      const used=arr(s.used).slice(); used.push(L.draft.id);
      O.be.update(O.id,{"state/theme":cleanTheme(L.draft),"state/used":used,"state/phase":"write","state/step":null,"state/last":null,answers:null});
    };
    $("redraw").onclick=()=>{ L.draft=drawOnlineTheme(R); rerender(); };
  }};
}

// ---- 全員が3位をえらぶ ----
function vWrite(R){
  const s=ST(R), ans=R.answers||{}, me=O.pid, order=arr(s.order);
  const rk=`${s.gameId}-${s.round}`;
  if(O.L.selKey!==rk){ O.L.selKey=rk; O.L.sel=null; }
  const has=p=>ans[p]!==undefined && ans[p]!==null;
  const doneN=order.filter(has).length;
  const th=s.theme, items=itemsOf(th);
  if(order.includes(me) && !has(me)){
    const countText=R2=>{ const a=R2.answers||{}, o=arr(ST(R2).order); return `${o.filter(p=>a[p]!==undefined&&a[p]!==null).length} / ${o.length} 人がえらびおわった`; };
    return { html:`
    <div class="qbanner"><small>えらぶ番</small><div class="qt">こっそりえらんでね</div><div class="sub" id="wcount">${countText(R)}</div></div>
    <div id="pickwrap">${pickHTML(th,O.L.sel)}</div>`,
    bind(){
      O.L.editing=true;
      O.L.light=R2=>{ const c=$("wcount"); if(c) c.textContent=countText(R2); autoAdvance(R2); };
      const draw=()=>{
        $("pickwrap").innerHTML=pickHTML(th,O.L.sel);
        bindPick(()=>O.L.sel,v=>{ O.L.sel=v; draw(); },v=>{
          O.L.editing=false; O.L.light=null;
          O.be.update(O.id,{[`answers/${me}`]:v});
        });
      };
      draw();
    }};
  }
  const canForce=controllerOf(R)===me && doneN>=1 && doneN<order.length;
  return { html:`
  <div class="card slim">${themeHeadHTML(th)}</div>
  ${has(me)?`<div class="card"><div class="mine"><small>あなたがえらんだ「3位」</small><span>${esc(items[+ans[me]])}</span></div><div class="gap"></div><button class="btn ghost small" id="rewrite">えらびなおす</button></div>`:""}
  <div class="card wait"><span class="em">🤔</span><p>${has(me)?"みんながえらびおわるのを待ってね":"観戦中です"}</p><p class="muted">${doneN} / ${order.length} 人がえらびおわった</p></div>
  <div class="card">${statusListHTML(R,order,has,"✅ えらんだ","⏳ 考え中")}</div>
  ${canForce?`<button class="btn ghost small" id="force">待たずに結果発表へ</button>`:""}`,
  bind(){
    const rw=$("rewrite"); if(rw) rw.onclick=()=>{ O.L.sel=+ans[me]; O.be.update(O.id,{[`answers/${me}`]:null}); };
    const f=$("force"); if(f) f.onclick=()=>{ f.disabled=true; O.be.update(O.id,{"state/phase":"reveal","state/step":0}); };
  }};
}

// ---- 結果発表 ----
const resOf = R => { const s=ST(R), ans=R.answers||{}; const keys=arr(s.order).concat(Object.keys(ans).filter(k=>!arr(s.order).includes(k))); return roundResult(keys,ans); };
function vReveal(R){
  const s=ST(R), res=resOf(R), who=whoOf(R);
  const step=s.step||0, done=step>=REVEAL_LEN;
  const ctrl=controllerOf(R)===O.pid;
  if(step===1){
    const ck=`${s.gameId}-${s.round}`;
    if(res.some(e=>e.hit) && O.L.confKey!==ck){ O.L.confKey=ck; setTimeout(confetti,100); }
  }
  let btn;
  if(ctrl) btn=`<button class="btn ${!done?"gold":""}" id="next">${nextLabel(step)}</button>`;
  else btn=`<div class="ctrl-wait">⏳ ${esc(nameOf(R,controllerOf(R)))}さんが${done?"得点を出すのを":"開くのを"}待ってね</div>`;
  return { html:`
  ${step===0?`<div class="qbanner"><small>結果発表！</small><div class="qt">みんながえらんだのは…</div><div class="sub">3位はどれかな？</div></div>`:""}
  ${revealHTML(s.theme,res,step,who)}
  <div class="sticky-btn">${btn}</div>`,
  bind(){
    const b=$("next"); if(!b) return;
    b.onclick=()=>{
      if(!done){ O.be.update(O.id,{"state/step":step+1}); return; }
      const sc=R.scores||{}, pts=pointsOf(res), patch={}, last={};
      arr(s.order).concat(Object.keys(pts)).forEach(p=>{ if(p in last) return; last[p]=pts[p]||0; patch[`scores/${p}`]=(sc[p]||0)+(pts[p]||0); });
      const hist=histOf(s).concat([{th:cleanTheme(s.theme),res}]);
      patch["state/hist"]=hist; patch["state/last"]=last; patch["state/phase"]="score";
      O.be.update(O.id,patch);
    };
  }};
}

// ---- 1回おわり ----
function vScore(R){
  const s=ST(R), host=R.host===O.pid, last=s.round+1>=s.total;
  const nextQ=pkListOf(s)[s.round+1];
  const h=histOf(s), lh=h.length?h[h.length-1]:null;
  return { html:`
  <div class="card"><h2>📋 第${s.round+1}回 終了</h2>${scoreTableHTML(scoreList(R,true))}</div>
  ${lh?roundTotalsHTML(lh.th,Array.isArray(lh.res)?lh.res:Object.values(lh.res||{}),whoOf(R)):""}
  ${!last&&nextQ?`<p class="center nextq">次のお題係は <span>${avaHTML(pinOf(R,nextQ))}${esc(nameOf(R,nextQ))}</span> さん</p>`:""}
  ${host?`<button class="btn ${last?"gold":""}" id="next">${last?"🏆 最終結果へ":"次の回へ"}</button>`:
    `<div class="ctrl-wait">⏳ 👑${esc(nameOf(R,R.host))}さんが進めるのを待ってね</div>
     ${!isOnline(R,R.host)?`<div class="gap"></div><button class="btn gold small" id="takeover">ホストを引きつぐ</button>`:""}`}`,
  bind(){
    const b=$("next"); if(b) b.onclick=()=>nextRound(R);
    const t=$("takeover"); if(t) t.onclick=()=>O.be.update(O.id,{host:O.pid});
  }};
}

// ---- 最終結果 ----
function vFinal(R){
  const s=ST(R), host=R.host===O.pid;
  const fk="final-"+s.gameId;
  if(O.L.confKey!==fk){ O.L.confKey=fk; setTimeout(confetti,100); }
  const hist=histOf(s).map(h=>({th:h.th,res:Array.isArray(h.res)?h.res:Object.values(h.res||{})})), who=k=>({name:nameOf(R,k),p:pinOf(R,k)});
  return { html:`
  ${podiumHTML(scoreList(R,false))}
  ${awardsHTML(hist,who)}
  ${albumHTML(hist,who)}
  ${host?`<button class="btn" id="again">もう一回あそぶ（ロビーへ）</button>`:`<div class="ctrl-wait">👑${esc(nameOf(R,R.host))}さんが「もう一回」を押すと、ロビーにもどります</div>`}
  <div class="gap"></div><button class="btn ghost small" id="leave">部屋を出る</button>`,
  bind(){
    const a=$("again"); if(a) a.onclick=()=>{ O.be.update(O.id,{state:{phase:"lobby"},scores:null,answers:null}); };
    $("leave").onclick=leaveRoom;
  }};
}

// ===================== スタート =====================
// 電波がなくても遊べるように（ホーム画面に追加したときも）
if("serviceWorker" in navigator && location.protocol==="https:"){
  window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
}
(function boot(){
  const m=location.search.match(/[?&]room=([A-Za-z0-9]{4,8})/);
  if(m) viewOnlineEntry(m[1].toUpperCase());
  else viewHome();
})();
