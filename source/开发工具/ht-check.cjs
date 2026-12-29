'use strict';
const assert=require('node:assert/strict');
global.window={};
require('../htapp/audit.js');
require('../htapp/sample.js');
const A=window.auditQuote;
const row=(name,extra={})=>({ref:'工作表!2',name,qty:100,unit:'㎡',price:45,amount:4500,note:'纯人工',...extra});
const inspect=(rows,c='上海')=>A.inspect(rows,c);
const cats=(res,c)=>res.issues.filter(x=>x.cat===c);
const sample=window.SAMPLE.rows, a=inspect(sample);
assert.deepEqual(Object.keys(A.labels),['单价','大额','开口','重复','漏项','规格','算术']);
assert.deepEqual([a.total,a.match,a.matchedValue,a.largeValue,a.lo,a.hi,a.issues.length],[210218,2,14376,72730,5400,9240,18]);
assert.deepEqual(Object.keys(A.labels).map(c=>cats(a,c).length),[1,5,1,1,5,4,1]);
assert.deepEqual(cats(a,'大额').map(x=>[x.kind,x.amount]),[['cabinet',24820],['service',13100],['kitchen',12400],['floor',11730],['window',10680]]);
const grouped=new Set();
for(const x of a.issues){
 for(const key of ['title','why','ask','plain','reply','follow'])assert.ok(x[key]&&!/undefined|NaN|\u200b/.test(x[key]),key+' '+x.title);
 if(x.cat==='大额'){
  assert.equal(x.lo+x.hi,0);assert.equal([x.i,...x.links].reduce((s,i)=>s+sample[i].amount,0),x.amount);
  for(const i of [x.i,...x.links]){assert(!grouped.has(i));grouped.add(i)}
 }
}
assert.equal(grouped.size,12);
assert.equal(cats(a,'算术')[0].quantity,36);
assert.equal(A.budget({audit:a}).need,6);
assert.deepEqual(A.waterproof({floor:8,walls:[{length:12,height:1.5},{length:'5',height:'2'}],deduct:1,extra:0.5,quoted:36}),{area:35.5,difference:0.5});
assert.deepEqual(A.waterproof({floor:'10',quoted:8}),{area:10,difference:-2});
for(const v of [null,{}, {floor:'',quoted:0}, {floor:1,walls:[{length:2,height:-1}],quoted:0}, {floor:1,quoted:0,deduct:3}])assert.equal(A.waterproof(v),null);
const base=row('铲除墙面抹灰层');
for(const x of [row('铲墙皮'),row('普通美缝'),{...base,note:'人工费，材料费120'},{...base,note:'含工料'},{...base,amount:120}])assert.equal(inspect([x]).matchedValue,0);
assert.equal(inspect([base],'其他城市').matchedValue,0);
assert.equal(inspect([{...base,amount:null}]).matchedValue,4500);
assert.equal(inspect([base,base]).matchedValue,4500);
assert.equal(inspect([{...base,price:-5,amount:-500}]).matchedValue,0);
assert.equal(cats(inspect(['墙固','挂网','批腻子','刷乳胶漆'].map(s=>row(s))),'重复').length,0);
assert.equal(cats(inspect([row('按实，最高6300元')]),'开口').length,0);
assert.equal(cats(inspect([row('按实，无上限')]),'开口').length,1);
assert.equal(cats(inspect([row('阳台洗衣柜'),row('卧室木地板拆除'),row('防水插座')]),'大额').length,0);
assert.equal(cats(inspect([row('防水插座')]),'算术').length,0);
const other=inspect([row('中央空调',{amount:50000,price:500})]);
assert.equal(cats(other,'大额')[0].kind,'large');assert.equal(other.hi,0);
const win=inspect([row('阳台封窗',{note:'断桥铝，原价包含4扇开启扇'})]);
assert.ok(!cats(win,'大额')[0].checks.includes('可打开的窗扇数量'));
assert.equal(inspect([]).matchedValue,0);
console.log('PASS 80 rows / 18 prompts / 12 unique grouped rows / 2 comparable rows / 6 unpriced questions / 5 large groups. Checked amounts, wording, cap, duplicates, manual corrections and waterproof area.');
