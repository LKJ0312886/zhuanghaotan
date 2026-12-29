'use strict';
// 从解压后的工程根目录运行 node 资料/日常承诺测试.cjs 。仅用模拟报价与自拟对照句，不采集业主数据。
// 测试覆盖文字导入、拆分、确认、核对。测试结果不能当成真实报价或照片识别准确率。
const path=require('node:path'),assert=require('node:assert/strict');
global.window=global;global.escapeHtml=String;
for(const n of ['sample','audit','assist','deal','revision','import'])require(path.join(__dirname,'../htapp/'+n+'.js'));
const msg='王哥放心，全屋地砖美缝送你了，客厅瓷砖升级 750×1500 连纹不加钱，厨房多送两个拉篮';
function collect(st,text) {
 const state={...st,deal:Deal.newDeal(Deal.defaults())};
 Deal.receive(state,text);
 assert.equal(state.deal.promises.length,0,'必须先由业主确认');
 assert.equal(!!state.deal.awaiting,false,'明确赠送、不加价的回复不应要求业主批准加钱');
 return state.deal.pending;
}
function review(st,promises,revision){
 const deal={...Deal.newDeal(Deal.defaults()),promises,reviewChosen:true};
 const result=Revision.analyze({...st,deal,revision});
 return result.checks.map(c=>c.status);
}
const p=collect(SAMPLE,msg);
assert.deepEqual(p.map(x=>x.kind),['benefit','benefit','benefit']);
assert.deepEqual(p.map(x=>x.subject),['全屋地砖美缝','客厅地砖铺贴','厨房拉篮']);
assert.deepEqual(p.map(x=>x.awaitingLine),[true,false,true]);
assert.deepEqual(p.map(x=>x.term.room),['全屋','客厅','厨房']);
assert.equal(p[1].term.size,'750x1500');assert.deepEqual(p[1].term.specs,['连纹']);
assert.deepEqual(p[2].term.qty,{value:2,unit:'个'});assert.equal(p[2].term.extra,true);
const example=structuredClone(SAMPLE.rows);
const tile=example.findIndex(x=>x.name==='客厅地砖铺贴'),kitchen=example.findIndex(x=>x.name==='厨房地柜');
example[tile].note='升级为750×1500 连纹，不加钱';
example[kitchen].note='多层板，含铰链，多送2个拉篮';
const seam=example.length;
example.push({ref:'新增!1',name:'全屋地砖美缝',unit:'项',price:0,qty:1,amount:0,note:'免费赠送'});
function run(change=()=>{}){
 const rows=structuredClone(example);change(rows);
 return review(SAMPLE,p,{rows,declaredTotal:rows.reduce((v,r)=>v+r.amount,0),pairs:[],warnings:[]});
}
const ok=['ok','ok','ok'];
assert.deepEqual(run(),ok);
assert.deepEqual(run(r=>{r[tile].note='750*1500连纹不加钱'}),ok);
assert.deepEqual(run(r=>{r[tile].note='升级为750×1500 连纹，赠送踢脚线'}),['ok','partial','ok']);
assert.deepEqual(run(r=>{r[seam].amount=r[seam].price=100;r[tile].note='升级为750×1200 连纹，不加钱';r[kitchen].note='多送1个拉篮'}),['miss','partial','partial']);
assert.deepEqual(run(r=>{r.pop();r[tile].note='750×1500不加钱';r[kitchen].note='含铰链'}),['miss','partial','miss']);
assert.deepEqual(run(r=>{r.push({...r[seam],ref:'新增!2'});r[tile].price++;r[tile].amount+=r[tile].qty;r[kitchen].note='额外赠送2个拉篮，安装另计'}),['review','miss','review']);
assert.notEqual(run(r=>{r[kitchen].note='含2个拉篮，赠送地漏'})[2],'ok');
assert.notEqual(run(r=>{r[seam].name='厨房墙砖美缝'})[0],'ok');
assert.notEqual(run(r=>{r[seam].name='地砖美缝'})[0],'ok');
assert.notEqual(run(r=>{r[kitchen].note='另送2套拉篮'})[2],'ok');
console.log('80 行模拟原单：3 条待确认。写明 3 条时均能查到；收费、错规格、少送各自拦截。');
function sheet(lines){
 return QuoteImport.text(['项目名称,单位,数量,单价,合价,规格及说明',...lines.map(([n,a,d])=>[n,'项',1,a,a,d||''].join(',')),['总计','','','',lines.reduce((v,r)=>v+r[1],0),''].join(',')].join('\r\n'));
}
const old=sheet([['阳台收纳柜',2000],['玄关吊顶',1200],['书房木地板',3200]]);
assert.deepEqual(collect(old,'阳台收纳柜里送两个花架，玄关筒灯赠三盏').map(x=>x.term.item),['花架','筒灯']);
const other=collect(old,'阳台赠送两个花架，玄关再送3盏筒灯，书房木地板免费升级900*1800哑光');
assert.deepEqual(other.map(x=>x.term.item),['花架','筒灯','木地板']);
const newer=sheet([['阳台收纳柜',2000,'免费赠送花架2个'],['玄关吊顶',1200,'加赠三盏筒灯'],['书房木地板',3200,'免费升级为900×1800哑光']]);
assert.deepEqual(review(old,other,newer),ok);
const ambiguous=structuredClone(newer);ambiguous.rows.push({...newer.rows[1],ref:'重复!1'});
assert.notEqual(review(old,other,ambiguous)[1],'ok');
for(const text of ['客厅瓷砖升级750×1500不加钱','书房木地板免费升级','厨房再送两只拉篮'])assert.deepEqual(Deal.inspect(text).hits,[]);
for(const text of ['五金升级再加2,000元','客厅瓷砖升级750×1500不加钱，另加500元做门套','免费升级五金，安装要加钱'])assert.ok(Deal.inspect(text).hits.length);
for(const text of ['不送两个拉篮','厨房拉篮赠送吗？','如果今天成交，厨房多送两个拉篮','免费送货上楼','厨房拉篮免费，安装另计','客厅瓷砖升级另加价','阳台花架可能赠送','厨房多送两个拉篮，另加500元安装费','厨房赠送2个拉篮，每个加100元','厨房送2个拉篮和3个地漏'])assert.deepEqual(Assist.extract(text,old.rows),[],text);
console.log('另两版模拟 CSV：花架、筒灯和木地板分别对应。已核对重复项目、条件句、真实加价和免费升级。');
