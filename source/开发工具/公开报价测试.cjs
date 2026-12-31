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
   const prompts=(row,cat)=>result.issues.filter(x=>d.rows[x.i].ref==='CSV!'+row&&x.cat===cat);
   // 仅核对有原件依据的断言，不把全部提示数当作命中率。
   a.match(d.rows[119].note,/公牛\s*G25/);
   a.match(d.rows[120].note,/公牛\s*G25/);
   for(const row of [108,120])a.match(d.rows[row-2].note,/中财/);
   for(const row of [104,105,108,120,121,122,131])a.equal(prompts(row,'规格').length,0,'不应误报缺规格 CSV!'+row);
   a.ok(!result.issues.some(x=>x.kind==='floor'),'拆地板、砂浆找平不属于购买地板');
   const wrap=prompts(131,'漏项').find(x=>x.title.includes('立管'));
   a.match(wrap.why,/落水管包砌/);
   a.ok(wrap.links.some(i=>/卫生间/.test(d.rows[i].name)&&!/拆除/.test(d.rows[i].name)));
   a.ok(!result.issues.some(x=>x.why.includes('未见包立管')));
   const owner=prompts(79,'规格').find(x=>x.title.includes('主材'));
   a.match(owner.why,/80/);a.equal(owner.hi,0);
   for(const row of [38,79])a.match(prompts(row,'规格').find(x=>x.title.includes('尺寸')).why,/2400.*1800/);
   a.equal(prompts(6,'开口')[0].title,'哪些做法要另收费？');
   a.equal(prompts(120,'开口').length,1,'已知品牌与管径，按实结算仍要核对');
   a.match(prompts(140,'开口')[0].ask,/含税总价/);
   for(const r of d.rows.slice(0,134)){
    const x=r.raw.split(',');
    const rate=(Number(x[6])+Number(x[7]))*(1+parseFloat(x[9])/100)+Number(x[8]);
    a.ok(Math.abs(rate-r.price)<0.00001);
   }
  }else{a.equal(bad.length,0);a.equal(diag.diffs.length,0)}
  if(item.id==='gs'){
   const drawer=result.issues.find(x=>x.kind==='kitchen');
   a.ok(drawer&&!drawer.checks.includes('柜体板材')&&!drawer.checks.includes('门板材料'));
  }
  if(item.id==='ny'){
   const tax=d.rows.findIndex(r=>r.name==='增值税');
   a.equal(d.rows[tax].amount,16083.28);
   a.ok(!result.issues.some(x=>x.i===tax&&x.cat==='大额'));
   for(const x of result.issues.filter(x=>/脚手架|屋面防水/.test(d.rows[x.i].name))){
    a.doesNotMatch(x.ask,/房间|门洞/);
   }
  }
  console.log(item.file,d.rows.length,d.declaredTotal,diag.total,diag.flags.length);
 }
 // 同时覆盖独立输入，避免只在三份公开表里修复。
 const row=(name,note='',amount=800)=>({name,note,amount,unit:'项',qty:1,price:amount});
 const audit=(...rows)=>auditQuote.inspect(rows,'未选').issues;
 const flooring=audit(row('拆复合地板'),row('木地板基层找平'),row('卧室实木地板','含安装',9000));
 a.equal(flooring.find(x=>x.kind==='floor').amount,9000);
 for(const n of ['电线保护管','电线套管','电工套管','配电线管']){
  const prompt=audit(row(n)).find(x=>x.cat==='规格');
  a.match(prompt.ask,/管径/);a.doesNotMatch(JSON.stringify(prompt),/线芯/);
  a.equal(audit(row(n,'中财 φ25')).length,0);
 }
 a.match(audit(row('国标电线'))[0].ask,/线芯/);
 a.equal(audit(row('电线','熊猫 ZR-BV 2.5mm²')).length,0);
 a.equal(audit(row('强电开关插座','公牛 G25，白色')).length,0);
 a.equal(audit(row('铺墙砖','主材甲供，主材单价 0，辅材单价 90')).filter(x=>x.title.includes('主材')).length,0);
 a.equal(audit(row('卫生间墙地面防水'),row('卫生间立管包砌')).filter(x=>x.title.includes('立管')).length,0);
 a.equal(audit(row('卫生间拆除墙砖')).filter(x=>x.title.includes('立管')).length,0);
 a.equal(audit(row('卫生间防水')).filter(x=>x.title.includes('立管')).length,1);
 a.equal(audit(row('增值税','',18000)).length,0);
 a.equal(audit(row('其他设备','含增值税',18000))[0].cat,'大额');
 a.equal(audit(row('铺地砖','按实结算，砖长不超过800mm')).filter(x=>x.cat==='开口').length,1);
 a.equal(audit(row('铺地砖','拼花不另计人工')).filter(x=>x.cat==='开口').length,0);
 const loose=QuoteImport.text('项目名称,数量,单位,单价,合价\n墙砖,1,项,100.04,100');
 a.equal(Intake.diagnose(loose).flags.length,1,'普通表仍按分核对');
})().catch(e=>{console.error(e);process.exitCode=1});
