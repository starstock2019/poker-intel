const DB_KEY="poker-intel-v1";
let db={players:[],observations:[]}, currentId=null, photoData=null;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gradeClass=g=>g==="高"?"high":g==="低"?"low":"mid";
function toast(msg){const t=$("toast");t.textContent=msg;t.style.display="block";setTimeout(()=>t.style.display="none",2200)}
function load(){try{const x=JSON.parse(localStorage.getItem(DB_KEY)||"{}");db={players:Array.isArray(x.players)?x.players:[],observations:Array.isArray(x.observations)?x.observations:[]}}catch(e){db={players:[],observations:[]}}}
function save(){localStorage.setItem(DB_KEY,JSON.stringify(db));renderAll()}
function show(tab){document.querySelectorAll(".section").forEach(x=>x.classList.remove("active"));$(tab).classList.add("active");document.querySelectorAll(".tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));if(tab!=="profile"&&tab!=="editor")currentId=null;renderAll()}
function avatar(p){return p.photo?`<img src="${p.photo}" alt="">`:(esc((p.nickname||"?").slice(0,1)))}
function renderPlayers(){
 const q=$("search").value.toLowerCase(),g=$("gradeFilter").value;
 const arr=db.players.filter(p=>(!g||p.grade===g)&&[p.nickname,p.style,p.venues,p.traits].join(" ").toLowerCase().includes(q));
 $("countAll").textContent=db.players.length;$("countHigh").textContent=db.players.filter(p=>p.grade==="高").length;$("countOther").textContent=db.players.filter(p=>p.grade!=="高").length;
 $("players").innerHTML=arr.length?arr.map(p=>`<button class="player" data-open="${p.id}"><span class="avatar">${avatar(p)}</span><span class="player-main"><strong>${esc(p.nickname)}</strong><span class="muted">${esc(p.style||"未分類")} · ${esc(p.venues||"未設定牌室")}</span></span><span class="grade ${gradeClass(p.grade)}">${esc(p.grade||"中")}</span></button>`).join(""):`<div class="empty">尚無符合條件的玩家<br><br>點選「＋ 新增」建立第一位玩家。</div>`;
 document.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>openProfile(b.dataset.open));
}
function metric(label,val){return `<div class="metric"><small>${label}</small><strong>${val===""||val==null?"—":esc(val)+(label==="AF"?"":"%")}</strong></div>`}
function openProfile(id){currentId=id;const p=db.players.find(x=>x.id===id);if(!p)return;show("profile");$("profileContent").innerHTML=`
 <div class="profile-top"><div class="avatar">${avatar(p)}</div><div style="flex:1"><h1>${esc(p.nickname)}</h1><div class="muted">${esc(p.style||"未分類")} · ${esc(p.venues||"未設定牌室")}</div></div><span class="grade ${gradeClass(p.grade)}">${esc(p.grade||"中")}</span></div>
 <div class="sub">HUD · MANUAL OBSERVATIONS</div><div class="metrics" style="margin-top:9px">${metric("VPIP",p.vpip)}${metric("PFR",p.pfr)}${metric("3-BET",p.threeBet)}${metric("FOLD 3-BET",p.fold3)}${metric("C-BET",p.cbet)}${metric("FOLD C-BET",p.foldCbet)}${metric("AF",p.af)}${metric("HANDS",p.hands)}</div>
 <div class="block"><h3>PLAYER READ</h3><div class="note">${esc(p.traits||"尚無特徵紀錄")}</div></div>
 <div class="block"><h3>EXPLOIT STRATEGY</h3>${["preflop","flop","turn","river"].map(k=>`<div class="note"><b>${k.toUpperCase()}</b><br>${esc(p[k]||"尚未設定策略")}</div>`).join("")}</div>
 <div class="block"><h3>OBSERVATION HISTORY</h3>${db.observations.filter(o=>o.playerId===id).sort((a,b)=>b.date-a.date).map(o=>`<div class="obs"><small>${new Date(o.date).toLocaleString("zh-TW")}</small><div>${esc(o.text)}</div></div>`).join("")||'<div class="muted">尚無觀察紀錄</div>'}</div>
 <div class="form-actions"><button class="btn" id="profileObs">新增觀察</button><button class="btn danger" id="deletePlayer">刪除玩家</button></div>`;
 $("editBtn").onclick=()=>editPlayer(id);$("profileObs").onclick=()=>{show("observations");$("obsPlayer").value=id};$("deletePlayer").onclick=()=>{if(confirm("確定刪除此玩家及其觀察紀錄？")){db.players=db.players.filter(x=>x.id!==id);db.observations=db.observations.filter(x=>x.playerId!==id);save();show("home")}};
}
const fields=["nickname","grade","style","venues","vpip","pfr","threeBet","fold3","cbet","foldCbet","af","hands","traits","preflop","flop","turn","river"];
function blankForm(){ $("playerForm").reset();$("playerId").value="";photoData=null;$("editorTitle").textContent="新增玩家"}
function editPlayer(id){const p=db.players.find(x=>x.id===id);if(!p)return;blankForm();$("editorTitle").textContent="編輯玩家";$("playerId").value=id;fields.forEach(k=>$(k).value=p[k]??"");photoData=p.photo||null;show("editor")}
function newPlayer(){blankForm();show("editor")}
$("playerForm").addEventListener("submit",e=>{e.preventDefault();const id=$("playerId").value||crypto.randomUUID();const old=db.players.find(p=>p.id===id)||{};const p={...old,id};fields.forEach(k=>p[k]=$(k).value.trim());p.photo=photoData;const i=db.players.findIndex(x=>x.id===id);if(i>=0)db.players[i]=p;else db.players.push(p);save();toast("玩家資料已儲存");openProfile(id)});
$("photo").addEventListener("change",e=>{const f=e.target.files[0];if(!f)return;if(f.size>2*1024*1024){toast("頭貼請選擇 2MB 以下圖片");e.target.value="";return}const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement("canvas"),max=320,scale=Math.min(1,max/Math.max(im.width,im.height));c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale);c.getContext("2d").drawImage(im,0,0,c.width,c.height);photoData=c.toDataURL("image/jpeg",.78)};im.src=r.result};r.readAsDataURL(f)});
function renderObservations(){const s=$("obsPlayer");const old=s.value;s.innerHTML=db.players.map(p=>`<option value="${p.id}">${esc(p.nickname)}</option>`).join("");if(db.players.some(p=>p.id===old))s.value=old;$("addObservation").disabled=!db.players.length;$("allObservations").innerHTML=db.observations.slice().sort((a,b)=>b.date-a.date).map(o=>{const p=db.players.find(x=>x.id===o.playerId);return `<div class="panel" style="margin-bottom:8px"><div class="topline"><b>${esc(p?.nickname||"已刪除玩家")}</b><small class="muted">${new Date(o.date).toLocaleDateString("zh-TW")}</small></div><div style="margin-top:8px;line-height:1.45">${esc(o.text)}</div></div>`}).join("")||'<div class="empty">尚無觀察紀錄</div>'}
$("addObservation").onclick=()=>{const playerId=$("obsPlayer").value,text=$("obsText").value.trim();if(!playerId||!text){toast("請選擇玩家並輸入觀察內容");return}db.observations.push({id:crypto.randomUUID(),playerId,text,date:Date.now()});$("obsText").value="";save();toast("觀察紀錄已新增")};
$("exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify({...db,exportedAt:new Date().toISOString(),format:"poker-intel-v1"},null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`poker-intel-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href);toast("備份已匯出")};
$("importBtn").onclick=()=>{const f=$("importFile").files[0];if(!f){toast("請先選擇 JSON 檔");return}if(!confirm("匯入會取代目前全部資料，確定繼續？"))return;const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(r.result);if(!Array.isArray(x.players)||!Array.isArray(x.observations))throw Error();db={players:x.players,observations:x.observations};save();toast("資料還原完成")}catch(e){toast("檔案格式不正確")}};r.readAsText(f)};
$("clearBtn").onclick=()=>{if(confirm("確定永久清除這台裝置上的全部 Poker Intel 資料？請先確認已備份。")){db={players:[],observations:[]};save();toast("資料已清除")}};
$("search").oninput=renderPlayers;$("gradeFilter").onchange=renderPlayers;
$("addBtn").onclick=newPlayer;$("backBtn").onclick=()=>show("home");$("cancelEdit").onclick=()=>show(currentId?"profile":"home");$("cancelEdit2").onclick=()=>show(currentId?"profile":"home");
document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>show(b.dataset.tab));
$("dialogClose").onclick=()=>$("confirmDialog").close();
function renderAll(){renderPlayers();renderObservations()}
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
load();renderAll();
