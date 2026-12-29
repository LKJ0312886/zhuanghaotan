'use strict';
// 在源码包或完整工程目录运行。独立读取磁盘文件，核对内置副本、逐行复算、费用和票面。
const a=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path');
const root=p.basename(__dirname)==='开发工具'?p.dirname(__dirname):__dirname;
global.window=global;global.escapeHtml=String;
for(const n of ['public-quotes','sample','import','audit','intake','revision'])require(p.join(root,'htapp',n+'.js'));
const expected={sh:[139,9447850,9447870,1],gs:[19,15000824,15000824,0],ny:[9,19478640,19478640,0]};
const cents=x=>Math.round(x*100);
(async()=>{
 const files=fs.readdirSync(p.join(root,'示例报价')).filter(n=>n.endsWith('.csv'));
 a.deepEqual(files.sort(),PUBLIC_QUOTES.map(v=>v.file).sort());
 a.deepEqual(Object.keys(expected).sort(),PUBLIC_QUOTES.map(v=>v.id).sort());
 for(const item of PUBLIC_QUOTES){
  const b=fs.readFileSync(p.join(root,'示例报价',item.file));
  a.equal(b.toString(),'\uFEFF'+item.csv);
  const d=await QuoteImport.parse(new File([b],item.file));
  const result=auditQuote.inspect(d.rows,item.city),diag=Intake.diagnose(d);
  a.deepEqual([d.rows.length,cents(d.declaredTotal),cents(result.total),diag.flags.length],expected[item.id]);
  a.equal(d.rows.length,item.n);
  a.equal(d.declaredTotal,Number(item.amount.replaceAll(',','')));
  a.equal(Revision.allowedSample({sample:true,rows:d.rows}),false);
  a.equal(cents(diag.total),cents(result.total));
  const bad=d.rows.filter(r=>cents(QuoteImport.lineProduct(r))!==cents(r.amount));
  if(item.id==='sh'){
   a.equal(bad.length,1);
   a.match(bad[0].name,/PVC/);a.equal(bad[0].ref,'CSV!108');
   a.deepEqual([bad[0].qty,bad[0].price,bad[0].amount],[1,345,600]);
   a.equal(diag.diffs.length,1);
   a.equal(result.issues.find(x=>x.cat==='算术').i,d.rows.indexOf(bad[0]));
   a.equal(d.rows.filter(r=>r.amountDigits===1).length,134);
   for(const r of d.rows.slice(0,134)){
    const x=r.raw.split(',');
    const rate=(Number(x[6])+Number(x[7]))*(1+parseFloat(x[9])/100)+Number(x[8]);
    a.ok(Math.abs(rate-r.price)<0.00001);
   }
  }else{a.equal(bad.length,0);a.equal(diag.diffs.length,0)}
  console.log(item.file,d.rows.length,d.declaredTotal,diag.total,diag.flags.length);
 }
 const loose=QuoteImport.text('项目名称,数量,单位,单价,合价\n墙砖,1,项,100.04,100');
 a.equal(Intake.diagnose(loose).flags.length,1,'普通表仍按分核对');
})().catch(e=>{console.error(e);process.exitCode=1});
