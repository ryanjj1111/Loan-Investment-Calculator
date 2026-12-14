// 配置圓餅圖測試（代號與數字都是虛構的）：node tools/test/pie-test.mjs
// 1) 有顏色的最多 6 項，其餘合成「其他 N 項」；現金（gray）固定灰、不占 6 項
// 2) 顏色跟著項目走：排名變動、項目增減都不換已經用過的顏色；同一次畫面不重複
// 3) 畫出來：分頁、占比、金額預設隱藏、只有一項時也畫得出圓環
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const LS=new Map();
const ctx=vm.createContext({console,JSON,Math,Object,Set,
 ls:(k,v)=>v===undefined?(LS.has(k)?LS.get(k):null):(v===null?LS.delete(k):LS.set(k,String(v))),
 window:{},W2:v=>(v/1e4).toFixed(2),esc:s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),$:()=>null,S:{}});
vm.runInContext(fs.readFileSync(path.join(ROOT,'js/pie.js'),'utf8')+'\n;globalThis.__P={piePrep,pieHtml,pieBody,setAmt:v=>{PIE_AMT=v}};',ctx);const P=ctx.__P;
let bad=0,n=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('✗ '+m)}else console.log('✓ '+m)};
const it=(k,v,o)=>Object.assign({k,l:k,v},o||{});

// 1) 前 6 項＋其他＋現金
{const L=[it('A',50),it('B',40),it('C',30),it('D',20),it('E',10),it('F',9),it('G',8),it('H',7),it('cash',100,{gray:1})];
 const R=P.piePrep('t','個股',L);
 ok(R.L.length==8,'6 項有顏色＋其他＋現金＝8 列');
 ok(R.L[6].other&&R.L[6].l=='其他 2 項'&&R.L[6].v==15,'第 7 名以後合成「其他 2 項」（8＋7）');
 ok(R.L[7].k=='cash'&&R.L[7].c=='var(--pcg)','現金固定灰色、排在最後');
 ok(R.tot==274,'分母含現金（這個分頁的全部）');
 ok(new Set(R.L.slice(0,6).map(x=>x.c)).size==6,'6 項顏色不重複')}

// 2) 顏色跟著項目走
{const a=P.piePrep('c','個股',[it('X',30),it('Y',20),it('Z',10)]),col=k=>a.L.find(x=>x.k==k).c;
 const b=P.piePrep('c','個股',[it('Z',50),it('X',30),it('Y',20)]);
 ok(['X','Y','Z'].every(k=>b.L.find(x=>x.k==k).c==col(k)),'排名變動：X、Y、Z 的顏色都沒變');
 const c=P.piePrep('c','個股',[it('W',60),it('Z',50),it('Y',20)]);
 ok(c.L.find(x=>x.k=='Z').c==col('Z')&&c.L.find(x=>x.k=='Y').c==col('Y'),'有新項目時，舊的照用原本的顏色');
 ok(new Set(c.L.map(x=>x.c)).size==3,'新項目 W 用沒被占用的顏色');
 const d=P.piePrep('c','族群',[it('X',30)]);ok(d.L[0].c=='var(--pc1)','每個分頁各記一份顏色')}

// 3) 畫出來
{P.setAmt(false);const h=P.pieHtml('h',[{t:'個股',base:'持股市值',items:[it('2330 台積電',600000),it('2454 聯發科',400000)]},{t:'部位',base:'帳戶總值',items:[it('主動',1e6),it('現金',0,{gray:1})]}]);
 ok(h.includes('>個股</button>')&&h.includes('>部位</button>'),'兩個分頁');
 ok(h.includes('60.0%')&&h.includes('40.0%'),'占比 60.0%／40.0%');
 ok(!h.includes('100.00 萬')&&h.includes('••••')&&h.includes('顯示金額'),'金額預設隱藏');
 P.setAmt(true);const h2=P.pieBody('h');ok(h2.includes('100.00 萬')&&h2.includes('60.00 萬'),'按顯示金額後：圓心總額、每列金額');
 const one=P.pieHtml('o',[{t:'部位',base:'帳戶總值',items:[it('主動',1e6),it('現金',0,{gray:1})]}]);ok((one.match(/<path /g)||[]).length==1&&(one.match(/A64 64/g)||[]).length==2&&one.includes('100.0%'),'只有一項（現金 0 不畫）：畫成整個圓環');
 ok(P.pieHtml('e',[{t:'個股',base:'持股市值',items:[]}])==='','全部是 0 時不畫');
 P.setAmt(false);const u=P.pieHtml('u',[{t:'帳戶',base:'帳戶總值',items:[it('嘉信',1234.4)]}],'usd');P.setAmt(true);ok(P.pieBody('u').includes('US$ 1,234'),'美股用美元')}

console.log(bad?`${bad}／${n} 項不通過`:`${n}／${n} 通過`);process.exit(bad?1:0);
