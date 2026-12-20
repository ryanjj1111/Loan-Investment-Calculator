// ☁️ 雲端備份（2026-11-30）：整份資料加密後存到你自己的私人 repo，換手機輸入密碼就能還原
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
// 依賴 ui.js（ls、save、sig、impApply、bkUpd、toast）、asset-ui.js（asOvOpen、asClose）、ai-import.js（rpSave、aiT）、brief-sync.js（bsCfg、bsPut、bsErrTxt）
// 加密：密碼 → PBKDF2-SHA256（60 萬次）→ AES-GCM 256。repo 裡只有亂碼，沒有密碼解不開；只有備份時間是明碼。
// 密碼本身不存；這個瀏覽器只存由密碼推導出來的鑰匙（localStorage 的 lccb，和資料本身放在同一個地方），不在設定檔裡，匯出也不會帶出去。
// repo 與 GitHub 金鑰沿用「📡 晨報同步」的設定（同一個私人 repo、同一把金鑰）。
// 存在 repo 的 app-backup 分支（不動 main、不會觸發排程）；內容有變才傳：停手 20 秒後上傳、兩次至少隔 10 分鐘。
// 2026-12-04：打開 App（或切回 App）時有還沒備份的修改就在前景馬上傳；離開 App 時的補傳如果被手機暫停（背景連不上網路），不算失敗，回到 App 再傳。
// 兩台裝置：上傳時比對雲端版本，被另一台更新過就不覆蓋，改成提醒你選「還原雲端那份」或「用這台覆蓋」。
// 2026-12-08：每個瀏覽器有隨機的裝置編號（明碼放在備份檔的 dev）。版本對不上、但雲端那份是這台自己傳的
// （上傳成功了，App 切到背景沒收到回覆），就接上雲端版本再傳一次，不算衝突。
const CB_KEY='lccb',CB_BR='app-backup',CB_PATH='backup/settings.enc.json',CB_IT=600000,CB_WAIT=20000,CB_GAP=10*60e3;

// ---- 1) 加密、解密（純函式，測試用）
const cbB64=u8=>{let b='';for(let i=0;i<u8.length;i+=8192)b+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(b)};
const cbU8=s=>Uint8Array.from(atob(String(s||'').replace(/\s/g,'')),c=>c.charCodeAt(0));
async function cbZip(u8,inv){if(typeof CompressionStream=='undefined')return null;const cs=inv?new DecompressionStream('gzip'):new CompressionStream('gzip');return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer())}
async function cbDerive(pw,salt,it){const b=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:it},b,256))}
const cbAes=(raw,use)=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,[use]);
// 加密：回傳要存進 repo 的檔案內容（meta 只放時間）
async function cbSeal(text,raw,salt,it,meta){let u=new TextEncoder().encode(text),z=0;const g=await cbZip(u);if(g){u=g;z=1}const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await cbAes(raw,'encrypt'),u));
 return JSON.stringify(Object.assign({app:'投資帳本 雲端備份（加密）',v:1},meta||{},{kdf:'PBKDF2-SHA256',it,salt:cbB64(salt),z,iv:cbB64(iv),ct:cbB64(ct)}))+'\n'}
// 解密：給密碼（文字）或已推導的鑰匙；密碼不對 → 丟出錯誤
async function cbUnseal(file,pwOrRaw){const f=typeof file=='string'?JSON.parse(file):file;if(!f||f.v!=1||!f.ct||!f.salt||!f.iv)throw new Error('不是投資帳本的雲端備份檔');
 const salt=cbU8(f.salt),raw=typeof pwOrRaw=='string'?await cbDerive(pwOrRaw,salt,+f.it||CB_IT):pwOrRaw;let u;
 try{u=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:cbU8(f.iv)},await cbAes(raw,'decrypt'),cbU8(f.ct)))}catch(e){throw new Error('密碼不對')}
 if(f.z){const g=await cbZip(u,1);if(!g)throw new Error('這個瀏覽器不能解壓縮，請更新瀏覽器');u=g}
 return{text:new TextDecoder().decode(u),raw,salt}}

// ---- 2) 設定（只存在這個瀏覽器）
function cbCfg(){try{return JSON.parse(ls(CB_KEY)||'{}')||{}}catch(e){return{}}}
function cbPut(o){ls(CB_KEY,JSON.stringify(Object.assign(cbCfg(),o)))}
const cbGh=()=>{const b=typeof bsCfg=='function'?bsCfg():{};return b.tok&&b.repo?{tok:b.tok,repo:b.repo}:null};
const cbOn=()=>{const c=cbCfg();return!!(c.on&&c.k&&cbGh())};
const cbNow=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`};
const cbT=x=>x?(typeof aiT=='function'?aiT(x):x):'—';
// 這個瀏覽器的裝置編號：隨機產生，只用來分辨雲端那份是不是這台傳的
function cbDev(){let d=cbCfg().dev;if(!d){d=cbB64(crypto.getRandomValues(new Uint8Array(9))).replace(/[^\w]/g,'x');cbPut({dev:d})}return d}

// ---- 3) GitHub（contents API，app-backup 分支）
async function cbApi(g,path,init){const r=await fetch(`https://api.github.com/repos/${g.repo}${path?'/'+path:''}`,Object.assign({cache:'no-store'},init||{},{headers:{Authorization:'Bearer '+g.tok,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'}}));
 let j=null;try{j=await r.json()}catch(e){}return{s:r.status,ok:r.ok,j}}
function cbErr(r){const m=(r.j&&r.j.message)||'';return r.s==409||r.s==422&&/sha/i.test(m)?'雲端備份被另一台裝置更新過':typeof bsErrTxt=='function'?bsErrTxt(r.s,m):'GitHub 回應 '+r.s+(m?'｜'+m:'')}
// 沒有 app-backup 分支就從預設分支開一個
async function cbBranch(g){const r=await cbApi(g,'git/ref/heads/'+CB_BR);if(r.ok)return;if(r.s!=404)throw new Error(cbErr(r));
 const rp=await cbApi(g,'');if(!rp.ok)throw new Error(cbErr(rp));const b=await cbApi(g,'git/ref/heads/'+encodeURIComponent(rp.j.default_branch));if(!b.ok)throw new Error(cbErr(b));
 const c=await cbApi(g,'git/refs',{method:'POST',body:JSON.stringify({ref:'refs/heads/'+CB_BR,sha:b.j.object.sha})});if(!c.ok&&c.s!=422)throw new Error(cbErr(c))}
// 雲端那份：沒有 → null
async function cbGet(g,ref){const r=await cbApi(g,`contents/${CB_PATH}?ref=${encodeURIComponent(ref||CB_BR)}`);if(r.s==404)return null;if(!r.ok)throw new Error(cbErr(r));
 let t=r.j.content&&r.j.encoding=='base64'?new TextDecoder().decode(cbU8(r.j.content)):'';
 if(!t){const b=await cbApi(g,'git/blobs/'+r.j.sha);if(!b.ok)throw new Error(cbErr(b));t=new TextDecoder().decode(cbU8(b.j.content))}   // 超過 1 MB 的檔案要另外讀
 let f=null;try{f=JSON.parse(t)}catch(e){}return{sha:r.j.sha,f}}
async function cbSend(g,text,sha){const r=await cbApi(g,'contents/'+CB_PATH,{method:'PUT',body:JSON.stringify({message:`投資帳本雲端備份（${cbNow()}）`,content:cbB64(new TextEncoder().encode(text)),branch:CB_BR,sha:sha||undefined})});
 if(!r.ok){const e=new Error(cbErr(r));e.cf=/另一台/.test(e.message);throw e}return r.j.content.sha}

// 舊版本（2026-12-02）：app-backup 分支裡這個檔案的提交紀錄，近 14 天每天留最後一份
const CB_VDAYS=14;
async function cbVers(g){const since=new Date(Date.now()-CB_VDAYS*864e5).toISOString(),L=[];
 for(let p=1;p<=3;p++){const r=await cbApi(g,`commits?sha=${CB_BR}&path=${encodeURIComponent(CB_PATH)}&since=${since}&per_page=100&page=${p}`);if(r.s==404||r.s==409)break;if(!r.ok)throw new Error(cbErr(r));const a=r.j||[];L.push(...a);if(a.length<100)break}
 const day={};for(const x of L){const t=(x.commit&&(x.commit.committer||x.commit.author)||{}).date;if(!t)continue;const d=new Date(t),k=d.toLocaleDateString('sv-SE');if(!day[k]||day[k].t<t)day[k]={sha:x.sha,t}}
 return Object.keys(day).sort().reverse().map(k=>({d:k,...day[k]}))}

// ---- 4) 自動備份
let cbBusy=false,cbTm=null;
// force：手動按；over：雲端被另一台更新過時，確定用這台覆蓋
async function cbRun(force,over){const c=cbCfg(),g=cbGh();if(!c.on||!c.k||!g||cbBusy)return 0;const h=sig();
 if(!over&&h===c.hash&&c.ok&&!c.err){if(force)toast('✅ 雲端備份已經是最新的',0);return 0}if(!force&&!over&&c.cf)return 0;
 cbBusy=true;clearTimeout(cbTm);cbTm=null;cbPaint('上傳中…');
 try{let sha=c.sha;if(over){const cur=await cbGet(g);sha=cur?cur.sha:''}if(!sha)await cbBranch(g);
  const dev=cbDev(),text=await cbSeal(JSON.stringify(S),cbU8(c.k),cbU8(c.salt),c.it||CB_IT,{at:new Date().toISOString(),edited:S.edited||'',dev});
  let ns;try{ns=await cbSend(g,text,sha)}catch(e){
   // 版本對不上：雲端那份是這台自己傳的 → 接上它的版本再傳；別台傳的才是衝突（記下那份的時間給畫面用）
   if(!e.cf||over)throw e;let cur=null;try{cur=await cbGet(g)}catch(x){throw e}const f=cur&&cur.f||{};
   if(!cur||!f.dev||f.dev!==dev){cbPut({cfAt:f.at||'',cfEd:f.edited||'',cfOwn:0});throw e}
   ns=await cbSend(g,text,cur.sha)}
  const now=new Date().toISOString();cbPut({sha:ns,hash:h,ok:now,err:'',cf:0,pend:0,cfAt:'',cfEd:''});
  ls('lcx',now);ls('lch',h);ls('lcxk','cloud');if(force||over)toast('✅ 已加密備份到雲端',0);return 1}
 catch(e){const net=cbNet(e);
  if(net&&document.visibilityState=='hidden'&&!force&&!over){cbPut({pend:1});return 0}   // 切到背景被手機暫停：不算失敗，回到 App 再傳
  const m=net?'連不上 GitHub（網路斷線，或 App 切到背景時被手機暫停）；回到 App 會自動再傳':String(e.message||e);
  cbPut({err:m,errAt:new Date().toISOString(),cf:e.cf?1:0,pend:net?1:0});if(force||over)toast('⚠️ 雲端備份失敗：'+m);return 0}
 finally{cbBusy=false;cbPaint();if(typeof bkUpd=='function')bkUpd()}}
// save() 每次存檔都會呼叫
function cbQueue(){if(!cbOn()||cbBusy)return;const c=cbCfg();if(c.cf||(sig()===c.hash&&!c.err))return;clearTimeout(cbTm);const last=c.ok?Date.parse(c.ok):0;cbTm=setTimeout(()=>{cbTm=null;cbRun(0)},Math.max(CB_WAIT,last+CB_GAP-Date.now()))}
// fetch 本身失敗（不是 GitHub 回錯誤）：網路斷線，或 App 在背景被手機暫停
const cbNet=e=>e instanceof TypeError||/Failed to fetch|Load failed|NetworkError|network/i.test(String(e&&e.message||e));
// 打開 App、切回 App：有還沒備份的修改（或上次沒傳成功），3 秒後在前景上傳，不等 10 分鐘間隔
function cbSoon(){if(!cbOn()||cbBusy)return;const c=cbCfg();if(c.cf||sig()===c.hash&&!c.err&&!c.pend)return;clearTimeout(cbTm);cbTm=setTimeout(()=>{cbTm=null;cbRun(0)},3000)}
// 離開 App（切到別的 App、關掉分頁）：還沒傳的先試著傳；被暫停的話，回到 App 再傳
document.addEventListener('visibilitychange',()=>{if(!cbOn())return;if(document.visibilityState=='hidden'){if(cbTm)cbRun(0)}else cbSoon()});
setTimeout(()=>{if(cbOn()){cbSoon();cbPaint()}},4000);

// ---- 5) 畫面
// 頁面下方備份狀態用
function cbLine(){if(!cbOn())return'';const c=cbCfg(),pend=sig()!==c.hash;
 if(c.cf)return`<span class=wn>☁️ 雲端那份和這台記得的版本不一樣，這台的修改還沒備份</span> <button class=lk onclick="cbOpen()">處理 ›</button>`;
 if(c.err&&pend)return`<span class=wn>☁️ 雲端備份失敗：${esc(c.err)}</span> <button class=lk onclick="cbOpen()">設定 ›</button>`;
 return pend?`<span class=h>☁️ 有新的修改，稍後自動加密備份</span>`:`<span class=ok>☁️ 已加密備份到雲端</span>（${cbT(c.ok)}）`}
// 衝突時雲端那份的上傳時間（舊版本沒記的，打開設定時補讀）
async function cbCfInfo(){const g=cbGh();if(!g)return;try{const cur=await cbGet(g),f=cur&&cur.f||{};const own=!!(f.dev&&f.dev===cbCfg().dev);cbPut({cfAt:f.at||'',cfEd:f.edited||'',cfOwn:own?1:0});cbPaint();if(own)await cbRun(0,1)}catch(e){}}
function cbCfTxt(c){const own=c.cfOwn?'雲端那份是這台傳的。':'';return`<span class=wn>雲端那份和這台記得的版本不一樣（${cbT(c.errAt)} 發現）。這台的修改還沒備份。</span><div class=h>雲端那份：${cbT(c.cfAt)} 上傳${c.cfEd?`，資料最後修改 ${cbT(c.cfEd)}`:''}｜這台：最後備份 ${cbT(c.ok)}，資料最後修改 ${cbT(S.edited)}。${own}${tipI('最常見的原因：這台上傳成功了，但 App 剛好切到背景，沒收到 GitHub 的回覆，所以以為雲端被別人改過。那段時間只用這台的話，按「用這台覆蓋雲端」。在另一台（或另一個瀏覽器、主畫面捷徑）改過資料，才用雲端那份；不確定就先看「還原到之前的版本」裡每天的時間。不管選哪個，雲端舊版本都還留著，14 天內可以還原。','怎麼選')}</div>`}
function cbStat(){const c=cbCfg();if(!c.k)return'<span class=h>還沒啟用</span>';if(!cbGh())return'<span class=wn>缺 repo 或金鑰</span>';
 let s=c.on?'':'<span class=wn>自動備份已關閉</span><br>';
 if(c.cf)s+=`${cbCfTxt(c)}<div class=asbtn style="margin-top:4px"><button onclick="cbRestore()">用雲端那份（還原到這台）</button><button onclick="cbOver()">用這台覆蓋雲端</button></div>`;
 else if(c.err)s+=`<span class=wn>上次失敗（${cbT(c.errAt)}）：${esc(c.err)}</span><br>`;
 return s+`<span class=${c.ok?'ok':'h'}>最後備份：${cbT(c.ok)}</span>${c.ok&&sig()!==c.hash&&!c.cf?'<span class=h>｜有新的修改，稍後自動備份</span>':''}`}
function cbPaint(t){const e=$('cbSt');if(e)e.innerHTML=t?`<span class=h>${t}</span>`:cbStat();const b=$('cbBtn');if(b){const c=cbCfg();b.textContent=cbOn()?(c.cf||c.err&&sig()!==c.hash?'☁️ 雲端備份 ⚠️':'☁️ 雲端備份 ✓'):'☁️ 雲端備份'}}
window.cbOpen=()=>{const c=cbCfg(),b=typeof bsCfg=='function'?bsCfg():{},hasK=!!c.k;
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>☁️ 雲端備份</b></div>
 <div class=h>整份資料用<b>只有你知道的密碼</b>加密，存到你自己的私人 repo（repo 裡只有亂碼）。內容有變就自動備份，不用再手動匯出；換手機時填 repo、金鑰、密碼，按「從雲端還原」。</div>
 <label>私人 repo（帳號/名稱）<input id=cbRepo value="${esc(b.repo||'')}" placeholder="例如 yourname/my-private-repo" autocomplete=off></label>
 <label>GitHub 金鑰（fine-grained token）<input id=cbTok type=password value="${b.tok?'••••••••':''}" placeholder="github_pat_…" autocomplete=off></label>
 ${typeof bsExpIn=='function'?bsExpIn('cbExp'):''}
 <div class=h>和「🔗 連接私人 repo」共用同一個 repo 與金鑰，在這裡改兩邊都會改。${tipI('金鑰的權限和「連接私人 repo」一樣：Repository access 只選這個私人 repo，Permissions 只開 Contents：Read and write。備份檔存在 repo 的 app-backup 分支（backup/settings.enc.json），不動 main，也不會觸發排程。','GitHub 金鑰')}</div>
 ${hasK?`<label class=ck style="margin-top:8px"><input type=checkbox id=cbAuto ${c.on?'checked':''} onchange="cbAutoSet(this.checked)">自動備份</label>`:`<label>備份密碼（至少 8 個字）<input id=cbPw type=password autocomplete=new-password></label>
 <label>再輸入一次<input id=cbPw2 type=password autocomplete=new-password></label>
 <div class=h><b class=wn>密碼忘了就打不開雲端備份</b>，請記在密碼管理工具；「⬇️ 匯出設定檔」還是可以用。換手機還原時用同一個密碼。</div>`}
 <div class=asbtn style="margin-top:8px">${hasK?'<button class=pri onclick="cbRun(1)">立即備份</button>':'<button class=pri onclick="cbEnable()">啟用並備份</button>'}<button onclick="cbRestore()">從雲端還原</button>${hasK?'<button onclick="cbForget()">這台不再備份</button>':''}</div>
 ${hasK?`<details class=cbvd style="margin-top:6px" ontoggle="if(this.open)cbVerList()"><summary class=h>還原到之前的版本（近 ${CB_VDAYS} 天）</summary><div id=cbVer></div></details>`:''}
 <div id=cbSt style="margin-top:8px">${cbStat()}</div>
 <div class=h style="margin-top:12px;border-top:1px solid var(--line);padding-top:8px">這台裝置：舊月份的收盤價存了 <span id=pxcN>…</span> 個月，打開時不用重新下載。<button class=lk onclick="pxcRe()">重新下載</button>${tipI('月底過 7 天以上的月份收盤價不會再變，下載一次就存在這台；換手機或清掉瀏覽器資料只是重新下載一次，資產曲線不受影響。網站修正過舊資料時，按「重新下載」。','舊月份收盤價')}</div>`);
 if(typeof pxcN=='function')pxcN().then(n=>{const e=$('pxcN');if(e)e.textContent=n});if(c.cf&&!c.cfAt)cbCfInfo()};
window.pxcRe=async()=>{const e=$('pxcN');if(e)e.textContent='下載中…';const n=await pxcClear();if($('pxcN'))$('pxcN').textContent=n;toast('已重新下載舊月份收盤價',0)};
// 先存 repo、金鑰（和晨報同步共用；不會打開晨報的自動上傳）
function cbSaveGh(){const t=$('cbTok').value.trim(),repo=$('cbRepo').value.trim().replace(/^https?:\/\/github\.com\//,'').replace(/\.git$|\/+$/g,'');
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo)){toast('repo 名稱要是「帳號/名稱」');return null}const o={repo},nt=t&&!/^•+$/.test(t);if(nt)o.tok=t;if(repo!==bsCfg().repo)o.hash='';if($('cbExp')&&typeof bsExpPut=='function')bsExpPut(o,nt,$('cbExp').value);bsPut(o);if(typeof bsPaint=='function')bsPaint();
 const g=cbGh();if(!g)toast('還缺 GitHub 金鑰');return g}
window.cbEnable=async()=>{const g=cbSaveGh();if(!g)return;const pw=$('cbPw').value,pw2=$('cbPw2').value;
 if(pw.length<8){toast('密碼至少 8 個字');return}if(pw!==pw2){toast('兩次輸入的密碼不一樣');return}
 cbPaint('檢查雲端…');let cur,salt,raw;try{cur=await cbGet(g)}catch(e){cbPaint();toast('⚠️ '+(e.message||e));return}
 if(cur){let same=false;if(cur.f)try{const o=await cbUnseal(cur.f,pw);salt=o.salt;raw=o.raw;same=true}catch(e){}
  const empty=!(S.trades||[]).length&&!(S.snaps||[]).length,f=cur.f||{};
  if(!confirm(`${empty?'⚠️ 這台目前沒有交易和結算紀錄。\n':''}雲端已經有一份備份（${cbT(f.at)} 備份${f.edited?'，資料最後修改 '+cbT(f.edited):''}）${same?'':'，密碼和這次輸入的不一樣'}。\n\n按「確定」：用這台的資料覆蓋雲端${same?'':'，之後用這次的密碼'}。\n按「取消」：先不覆蓋；要把雲端那份拿到這台，請按「從雲端還原」。`)){cbPaint();return}}
 cbPaint('產生鑰匙…');if(!raw){salt=crypto.getRandomValues(new Uint8Array(16));raw=await cbDerive(pw,salt,CB_IT)}
 cbPut({on:true,k:cbB64(raw),salt:cbB64(salt),it:CB_IT,sha:cur?cur.sha:'',hash:'',ok:'',err:'',cf:0});await cbRun(1);cbOpen();cbPaint()};
window.cbOver=async()=>{if(!confirm('用這台的資料覆蓋雲端那份？雲端那份如果有別台的修改，會被這份取代（雲端舊版本仍留在 repo 的紀錄裡，14 天內可以還原）。'))return;await cbRun(0,1);cbOpen()};
// ref：舊版本的提交（空白＝最新一份）
window.cbRestore=async ref=>{const g=$('cbRepo')?cbSaveGh():cbGh();if(!g)return;cbPaint('讀取雲端…');let cur,head;try{head=await cbGet(g);cur=ref?await cbGet(g,ref):head}catch(e){cbPaint();toast('⚠️ '+(e.message||e));return}
 if(!cur||!cur.f){cbPaint();toast(cur?'雲端的檔案不是投資帳本的備份':'雲端還沒有備份');return}
 let o=null;const c=cbCfg();if(c.k)try{o=await cbUnseal(cur.f,cbU8(c.k))}catch(e){}
 if(!o){const pw=($('cbPw')&&$('cbPw').value)||prompt('輸入雲端備份的密碼');if(!pw){cbPaint();return}cbPaint('解密中…');try{o=await cbUnseal(cur.f,pw)}catch(e){cbPaint();toast('⚠️ '+(e.message||e));return}}
 let raw;try{raw=JSON.parse(o.text)}catch(e){cbPaint();toast('⚠️ 雲端備份內容壞掉了');return}
 const f=cur.f,older=f.edited&&S.edited&&f.edited<S.edited;
 if(!confirm(`還原${ref?'舊版本的':''}雲端備份（${cbT(f.at)} 備份，${(raw.trades||[]).length} 筆交易）？\n${older?`⚠️ 雲端這份的最後修改（${cbT(f.edited)}）比這台的資料（${cbT(S.edited)}）舊。\n`:''}這台的資料會整份取代，取代前會自動存還原點（可以在「🤖 AI 討論 → 📥 貼上回覆 → 還原點」復原）。`)){cbPaint();return}
 if(typeof rpSave=='function')await rpSave('雲端還原前');impApply(raw,'cloud');
 // 還原舊版本：雲端最新一份還是之後的資料，所以記成「有新的修改」，稍後自動把這份備份成最新
 const now=new Date().toISOString();cbPut({on:true,k:cbB64(o.raw),salt:cbB64(o.salt),it:+f.it||CB_IT,sha:head?head.sha:cur.sha,hash:ref?'':sig(),ok:now,err:'',cf:0});if(!ref){ls('lch',sig());ls('lcx',now);ls('lcxk','cloud')}
 asClose();cbPaint();bkUpd();if(ref)cbQueue();toast(ref?'✅ 已還原到 '+cbT(f.at)+' 的版本，稍後會備份成雲端最新一份':'✅ 已從雲端還原',0)};
window.cbVerList=async()=>{const e=$('cbVer');if(!e)return;const g=$('cbRepo')?cbSaveGh():cbGh();if(!g)return;e.innerHTML='<span class=h>讀取中…</span>';let V;try{V=await cbVers(g)}catch(x){e.innerHTML=`<span class=wn>${esc(x.message||x)}</span>`;return}
 if(!V.length){e.innerHTML=`<span class=h>近 ${CB_VDAYS} 天沒有備份</span>`;return}
 e.innerHTML=`<div class=h>近 ${CB_VDAYS} 天每天最後一份；還原前會先存還原點，還原後這份會變成雲端最新的。</div>`+V.map((v,i)=>`<div class=cbvr><span>${esc(v.d)} ${new Date(v.t).toLocaleTimeString('zh-TW',{hour12:false,hour:'2-digit',minute:'2-digit'})}${i==0?' <span class=h>（最新）</span>':''}</span><button class=lk onclick="cbRestore(${i==0?'':`'${v.sha}'`})">還原</button></div>`).join('')};
window.cbAutoSet=v=>{cbPut({on:!!v});cbPaint();if(v)cbQueue();toast(v?'已開啟自動備份':'已關閉自動備份',0)};
window.cbForget=()=>{if(!confirm('這台不再雲端備份？會清掉這台存的鑰匙；雲端那份不會刪掉，之後要還原或重新啟用都要再輸入密碼。'))return;ls(CB_KEY,null);clearTimeout(cbTm);cbTm=null;cbOpen();cbPaint();bkUpd();toast('這台已停止雲端備份',0)};
window.cbRun=cbRun;
document.addEventListener('DOMContentLoaded',()=>cbPaint());setTimeout(()=>cbPaint(),0);
