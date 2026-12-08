// 雲端備份測試（資料與密碼都是虛構的）：node tools/test/cloud-test.mjs
// 1) 加密、解密：密碼對才解得開、檔案裡看不到原文、只有時間是明碼、被改過會發現
// 2) 用假的 GitHub：第一次自動開 app-backup 分支；內容沒變不重傳
// 3) 兩台裝置：另一台更新過就不覆蓋（標記衝突、不再自動重試），確定覆蓋才蓋；另一台用密碼解得開
// 5) 這台上傳成功但沒收到回覆（版本號沒更新）：雲端那份是這台傳的 → 接上再傳，不算衝突（2026-12-08）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const src=fs.readFileSync(path.join(ROOT,'js/cloud.js'),'utf8');
let bad=0,n=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('✗ '+m)}else console.log('✓ '+m)};

// ---- 假的 GitHub（只做 cloud.js 用到的幾個 API）
const GH={refs:{main:'c0'},files:{},calls:[],k:0};
const res=(s,j)=>({status:s,ok:s>=200&&s<300,json:async()=>j});
async function fakeFetch(url,init={}){const u=new URL(url),m=(init.method||'GET'),p=u.pathname.replace(/^\/repos\/[^/]+\/[^/]+/,'');GH.calls.push(m+' '+p);
 if(init.headers.Authorization!=='Bearer tok-test')return res(401,{message:'Bad credentials'});
 if(p===''&&m=='GET')return res(200,{default_branch:'main'});
 let r=p.match(/^\/git\/ref\/heads\/(.+)$/);if(r&&m=='GET')return GH.refs[r[1]]?res(200,{object:{sha:GH.refs[r[1]]}}):res(404,{message:'Not Found'});
 if(p=='/git/refs'&&m=='POST'){const b=JSON.parse(init.body),br=b.ref.replace('refs/heads/','');if(GH.refs[br])return res(422,{message:'Reference already exists'});GH.refs[br]=b.sha;return res(201,{})}
 r=p.match(/^\/contents\/(.+)$/);if(r){const fp=decodeURIComponent(r[1]);
  if(m=='GET'){const br=u.searchParams.get('ref')||'main',f=(GH.files[br]||{})[fp];return f?res(200,{sha:f.sha,content:f.content,encoding:'base64'}):res(404,{message:'Not Found'})}
  if(m=='PUT'){const b=JSON.parse(init.body),br=b.branch||'main';if(!GH.refs[br])return res(404,{message:'Branch not found'});const D=GH.files[br]||(GH.files[br]={}),f=D[fp];
   if(f&&!b.sha)return res(422,{message:'Invalid request.\n\n"sha" wasn\'t supplied.'});if(f&&b.sha!==f.sha)return res(409,{message:`${fp} does not match ${b.sha}`});
   const sha='s'+(++GH.k);D[fp]={sha,content:b.content};return res(200,{content:{sha}})}}
 return res(404,{message:'Not Found'})}

// ---- 一台裝置＝一個獨立的環境（各自的 localStorage、資料）
function device(data){const L=new Map(),noop=()=>{};const h=s=>{let x=0;for(let i=0;i<s.length;i++)x=(x*31+s.charCodeAt(i))|0;return String(x)};
 const ctx=vm.createContext({console,crypto:globalThis.crypto,CompressionStream,DecompressionStream,Response,Blob,TextEncoder,TextDecoder,btoa,atob,URL,fetch:fakeFetch,
  document:{addEventListener:noop,getElementById:()=>null,visibilityState:'visible'},setTimeout:()=>0,clearTimeout:noop,
  ls:(k,v)=>{if(v===undefined)return L.has(k)?L.get(k):null;v===null?L.delete(k):L.set(k,String(v))},$:()=>null,esc:s=>String(s),toast:noop,bkUpd:noop,tipI:()=>'',
  window:{},bsCfg:()=>({repo:'tester/private-repo',tok:'tok-test'}),bsErrTxt:(s,m)=>`錯誤 ${s}｜${m}`,S:data});
 ctx.sig=()=>h(JSON.stringify(ctx.S));vm.runInContext(src+'\n;globalThis.__E={cbSeal,cbUnseal,cbDerive,cbRun,cbCfg,cbPut,cbGet,cbGh,cbB64,cbU8,CB_PATH,CB_BR};',ctx);return{ctx,E:ctx.__E,L}}

const PW='測試用密碼 correct horse',S0={edited:'2026-11-30T01:00:00.000Z',trades:[{dt:'2026-11-01',n:'2330',k:'buy',q:1000,px:500,note:'MARKER-原文-不該出現'}],snaps:[]};
const A=device(JSON.parse(JSON.stringify(S0))),E=A.E;

// 1) 加密、解密
const salt=new Uint8Array(16).fill(7),raw=await E.cbDerive(PW,salt,1000);
const file=await E.cbSeal(JSON.stringify(S0),raw,salt,1000,{at:'2026-11-30T02:00:00.000Z',edited:S0.edited}),F=JSON.parse(file);
ok(!/MARKER|2330|trades/.test(file),'檔案裡看不到原文（代號、欄位名、備註都沒有）');
ok(JSON.stringify(Object.keys(F).sort())==JSON.stringify(['app','at','ct','edited','it','iv','kdf','salt','v','z']),'檔案只有加密參數和時間：'+Object.keys(F).join(','));
ok((await E.cbUnseal(file,PW)).text===JSON.stringify(S0),'用密碼解得開，內容一字不差');
ok((await E.cbUnseal(F,raw)).text===JSON.stringify(S0),'用這台存的鑰匙也解得開');
let er='';try{await E.cbUnseal(file,'錯的密碼')}catch(e){er=e.message}ok(er=='密碼不對','密碼錯 → 「密碼不對」');
const T=JSON.parse(file);const c=E.cbU8(T.ct);c[5]^=1;T.ct=E.cbB64(c);er='';try{await E.cbUnseal(T,PW)}catch(e){er=e.message}ok(er=='密碼不對','內容被改過 → 解不開（AES-GCM 驗證）');
const f2=JSON.parse(await E.cbSeal(JSON.stringify(S0),raw,salt,1000,{}));ok(f2.iv!==F.iv&&f2.ct!==F.ct,'每次加密用新的 iv，同樣內容密文也不同');
ok(F.z===1,'有壓縮（z=1）');

// 2) 第一次備份：自動開分支、上傳；內容沒變不重傳
E.cbPut({on:true,k:E.cbB64(raw),salt:E.cbB64(salt),it:1000,sha:'',hash:'',ok:'',err:'',cf:0});
ok(await E.cbRun(0)===1,'A 第一次備份成功');ok(GH.refs[E.CB_BR]==='c0','從 main 開出 app-backup 分支');ok(!(GH.files.main||{})[E.CB_PATH],'main 沒有備份檔');
const cfg=E.cbCfg();ok(cfg.sha==='s1'&&cfg.hash===A.ctx.sig()&&!cfg.err,'記下雲端版本與內容指紋');ok(A.L.get('lcxk')==='cloud'&&A.L.get('lch')===A.ctx.sig(),'頁面下方的備份狀態算成已備份');
let k0=GH.calls.length;ok(await E.cbRun(0)===0&&GH.calls.length===k0,'內容沒變：不呼叫 GitHub');

// 3) 第二台：用密碼還原、修改後上傳
const B=device({}),cur=await B.E.cbGet(B.E.cbGh()),o=await B.E.cbUnseal(cur.f,PW);ok(o.text===JSON.stringify(S0),'B 用密碼還原得到 A 的資料');
B.ctx.S=JSON.parse(o.text);B.E.cbPut({on:true,k:B.E.cbB64(o.raw),salt:B.E.cbB64(o.salt),it:cur.f.it,sha:cur.sha,hash:B.ctx.sig()});
B.ctx.S.trades.push({dt:'2026-11-30',n:'2454',k:'buy',q:100,px:1000});ok(await B.E.cbRun(0)===1,'B 修改後備份成功');

// A 不知道 B 改過：不覆蓋、標記衝突、之後不自動重試
A.ctx.S.trades.push({dt:'2026-11-30',n:'0050',k:'buy',q:10,px:200});const before=GH.files[E.CB_BR][E.CB_PATH].sha;
ok(await E.cbRun(0)===0,'A 備份被擋下');ok(GH.files[E.CB_BR][E.CB_PATH].sha===before,'雲端仍是 B 的版本');ok(E.cbCfg().cf===1&&/另一台/.test(E.cbCfg().err),'A 標記「被另一台裝置更新過」');
k0=GH.calls.length;ok(await E.cbRun(0)===0&&GH.calls.length===k0,'衝突中：自動備份不再重試');
ok(await E.cbRun(0,1)===1&&!E.cbCfg().cf,'A 確定覆蓋 → 成功、解除衝突');
const fin=await B.E.cbUnseal((await B.E.cbGet(B.E.cbGh())).f,PW);ok(JSON.parse(fin.text).trades.length===2&&/0050/.test(fin.text),'雲端現在是 A 的資料');

// 第一次在新裝置啟用（不知道雲端版本）：PUT 沒帶 sha → 視為衝突，不會蓋掉
const C=device({trades:[]});C.E.cbPut({on:true,k:E.cbB64(raw),salt:E.cbB64(salt),it:1000,sha:'',hash:''});const s2=GH.files[E.CB_BR][E.CB_PATH].sha;
ok(await C.E.cbRun(0)===0&&GH.files[E.CB_BR][E.CB_PATH].sha===s2&&C.E.cbCfg().cf===1,'新裝置沒還原就自動備份：不會蓋掉雲端那份');

// 4) 網路斷線（fetch 本身失敗）：在背景不算失敗、記成待傳；在前景顯示中文原因；之後成功會清掉（2026-12-04）
const N=device(JSON.parse(JSON.stringify(S0)));N.E.cbPut({on:true,k:E.cbB64(raw),salt:E.cbB64(salt),it:1000,sha:GH.files[E.CB_BR][E.CB_PATH].sha,hash:''});
N.ctx.fetch=async()=>{throw new TypeError('Failed to fetch')};vm.runInContext('fetch=globalThis.fetch',N.ctx);
N.ctx.document.visibilityState='hidden';ok(await N.E.cbRun(0)===0&&!N.E.cbCfg().err&&N.E.cbCfg().pend===1,'背景連不上：不記錯誤、記成待傳');
N.ctx.document.visibilityState='visible';ok(await N.E.cbRun(0)===0&&/連不上 GitHub/.test(N.E.cbCfg().err),'前景連不上：錯誤改成中文說明');
N.ctx.fetch=fakeFetch;vm.runInContext('fetch=globalThis.fetch',N.ctx);ok(await N.E.cbRun(0)===1&&!N.E.cbCfg().err&&!N.E.cbCfg().pend,'恢復連線：備份成功、清掉錯誤與待傳');

// 5) 這台自己上傳成功、但沒收到回覆：下次版本號對不上，雲端那份的裝置編號是這台 → 接上再傳，不標衝突
const O=device(JSON.parse(JSON.stringify(S0)));O.E.cbPut({on:true,k:E.cbB64(raw),salt:E.cbB64(salt),it:1000,sha:GH.files[E.CB_BR][E.CB_PATH].sha,hash:''});
ok(await O.E.cbRun(0)===1,'O 備份成功');const oldSha=O.E.cbCfg().sha;
O.ctx.S.trades.push({dt:'2026-12-01',n:'2454',k:'sell',q:50,px:1100});ok(await O.E.cbRun(0)===1,'O 再備份一次（雲端版本號往前了）');
O.E.cbPut({sha:oldSha});O.ctx.S.trades.push({dt:'2026-12-02',n:'0050',k:'buy',q:5,px:210});   // 模擬：上一次的回覆沒收到，這台還記著舊版本號
ok(!!(await O.E.cbGet(O.E.cbGh())).f.dev,'備份檔有裝置編號（明碼，隨機）');
ok(await O.E.cbRun(0)===1&&!O.E.cbCfg().cf&&!O.E.cbCfg().err,'版本號對不上，但雲端那份是這台傳的 → 自動接上再傳，不算衝突');
const fo=JSON.parse((await O.E.cbUnseal((await O.E.cbGet(O.E.cbGh())).f,PW)).text);ok(fo.trades.length===3,'雲端是這台最新的資料');
// 別台傳的：照樣標衝突，記下雲端那份的上傳時間
const P2=device(JSON.parse(JSON.stringify(S0)));P2.E.cbPut({on:true,k:E.cbB64(raw),salt:E.cbB64(salt),it:1000,sha:oldSha,hash:''});
ok(await P2.E.cbRun(0)===0&&P2.E.cbCfg().cf===1&&!!P2.E.cbCfg().cfAt,'別台傳的 → 仍是衝突，記下雲端那份的上傳時間');
// 舊版本的備份檔沒有裝置編號 → 不能確定是誰傳的，照樣標衝突
const sNow=GH.files[E.CB_BR][E.CB_PATH].sha,leg=JSON.parse(await E.cbSeal(JSON.stringify(S0),raw,salt,1000,{at:'2026-12-06T07:00:00.000Z',edited:''}));
GH.files[E.CB_BR][E.CB_PATH]={sha:'legacy1',content:E.cbB64(new TextEncoder().encode(JSON.stringify(leg)))};O.E.cbPut({sha:sNow});O.ctx.S.trades.push({dt:'2026-12-03',n:'2330',k:'buy',q:1,px:1000});
ok(await O.E.cbRun(0)===0&&O.E.cbCfg().cf===1,'雲端那份沒有裝置編號（舊版）→ 標衝突，讓你選');

console.log(`\n${n-bad}/${n} 通過`);process.exit(bad?1:0);
