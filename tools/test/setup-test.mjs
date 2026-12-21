// 第一次設定精靈：截圖給 AI 整理持股的讀取與對照（代號用通用標的、數字都是虛構的）：node tools/test/setup-test.mjs
// 1) 讀 ```json 區塊、合併同代號（現股＋零股）、用總成本算均價
// 2) 和截圖對照：總成本合計、總市值（股數 × 最近收盤）、單檔市值差太多標 ⚠️
// 3) 不是台股的略過、沒有股數的不放、讀不到 JSON 回錯誤
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const NAMES={'2330':'台積電','2454':'聯發科','0050':'元大台灣50'};
const ctx=vm.createContext({console,JSON,Math,Object,Set,Map,Array,String,Number,isFinite,parseFloat,window:{},S:{},TODAY:'2026-12-21',
 cU:c=>String(c??'').trim().toUpperCase(),nameOf:c=>NAMES[c]||'',esc:s=>String(s??''),toast:()=>{},$:()=>null,document:{body:null}});
vm.runInContext(fs.readFileSync(path.join(ROOT,'js/setup.js'),'utf8')+'\n;globalThis.__P={suAiParse};',ctx);const P=ctx.__P;
let bad=0,n=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('✗ '+m)}else console.log('✓ '+m)};
const PX={'2330':1000,'2454':1200,'0050':60};const px=c=>PX[c]||null;
const wrap=o=>'好的，以下是整理結果：\n```json\n'+JSON.stringify(o)+'\n```\n有問題再跟我說。';

// 1) 基本、合併、均價
{const r=P.suAiParse(wrap({kind:'tw-holdings',v:1,rows:[
  {code:'2330',name:'台積電',shares:1000,avg:500,cost:500700,mv:1000000},
  {code:'2330',name:'台積電',shares:50,avg:null,cost:30000,mv:50000},
  {code:'0050',shares:2000,avg:45.5,cost:null,mv:120000},
  {code:'2454',shares:100,avg:900,cost:90100,mv:null}],
  total:{cost:711700,mv:1290000},skipped:['AAPL'],note:''}),px);
 ok(!r.err&&r.rows.length==3,'讀 ```json 區塊，同代號合併成 3 檔');
 const a=r.rows.find(x=>x.n=='2330');
 ok(a.q==1050&&Math.abs(a.avg-(530700/1050))<0.01,'2330 現股＋零股合併：1050 股，均價＝總成本 ÷ 股數');
 ok(r.rows.find(x=>x.n=='0050').avg==45.5,'沒有總成本時用均價');
 ok(!r.rows.some(x=>x.w),'數字都對得上時沒有 ⚠️');
 ok(r.chk.cost&&r.chk.cost.ok,'總成本合計和截圖一致（711,700）');
 ok(r.chk.mv&&r.chk.mv.ok&&Math.round(r.chk.mv.sum)==1050*1000+2000*60+100*1200,'總市值用股數 × 最近收盤算，和截圖差 5% 以內');
 ok(r.chk.skip.includes('AAPL'),'不是台股的列在略過')}

// 2) 讀錯的要標出來
{const r=P.suAiParse(JSON.stringify({rows:[
  {code:'2330',shares:100,avg:500,cost:50070,mv:1000000},
  {code:'2454',shares:100,avg:900,cost:120000},
  {code:'0050',shares:1000,avg:null,cost:null,mv:60000}],total:{cost:300000,mv:null}}),px);
 const w=c=>r.rows.find(x=>x.n==c).w||'';
 ok(/股數可能讀錯/.test(w('2330')),'截圖市值 100 萬、股數 × 收盤 10 萬 → 股數可能讀錯');
 ok(/對不上/.test(w('2454')),'均價 × 股數和總成本差超過 2% → 標出來，用總成本算');
 ok(r.rows.find(x=>x.n=='2454').avg==1200,'對不上時用總成本 ÷ 股數');
 ok(/沒有讀到成本/.test(w('0050'))&&r.rows.find(x=>x.n=='0050').avg==='','沒有成本 → 均價留空、請自己填');
 ok(r.chk.cost==null,'有一檔沒有成本 → 不比總成本合計');
 ok(r.chk.rowWarn==3,'3 檔要確認')}

// 3) 例外
{const r=P.suAiParse(JSON.stringify({rows:[{code:'AAPL',shares:10},{code:'2330',shares:null,avg:500},{code:'2330.TW',shares:10,avg:500,cost:5000},{code:'9999',shares:10,avg:10,cost:100}]}),px);
 ok(r.rows.length==2&&r.rows[0].n=='2330','2330.TW 去掉 .TW；AAPL 略過；沒有股數的不放');
 ok(r.chk.warn.some(x=>/沒有讀到股數/.test(x)),'沒有股數 → 寫在提醒');
 ok(/找不到這個代號/.test(r.rows.find(x=>x.n=='9999').w||''),'找不到名稱的代號標出來');
 ok(P.suAiParse('抱歉，我看不到圖片',px).err,'沒有 JSON → 回錯誤');
 ok(P.suAiParse('{"foo":1}',px).err,'沒有 rows → 回錯誤');
 ok(P.suAiParse('[{"code":"2330","shares":10,"avg":500}]',px).rows.length==1,'直接給陣列也可以')}

console.log(bad?`✗ ${bad}／${n} 失敗`:`${n}／${n} 通過`);process.exit(bad?1:0);
