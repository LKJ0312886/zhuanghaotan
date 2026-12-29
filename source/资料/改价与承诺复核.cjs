'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
global.window=global;global.escapeHtml=String;
for(const k of ['sample','import','audit','revision','assist','deal'])require(path.join(root,'htapp',k+'.js'));
const {SAMPLE:S,QuoteImport:I,Revision:R,auditQuote:A,Assist:B,Deal:D}=global;
function sheet(lines,total) {
 const csv=['项目名称,单位,数量,单价,合价,规格及说明',...lines.map(([n,a,note])=>[n,'项',1,a,a,note||''].join(',')),['总计','','','',total,''].join(',')].join('\r\n');
 return I.text(csv);
}
function read(st,text){
 const state={...st,deal:D.newDeal(D.defaults())};
 D.receive(state,text);
 return state.deal;
}

// 完整解压后，在工程根目录执行 node 资料/改价与承诺复核.cjs 。只读，不联网。
// 使用交付版的本地导入、识别、初审、改价复审逻辑。未测图像识别或服务器。
// 公开报道没有附完整报价及微信导出件。sheet 只转录公开金额，统一记作 1 项，合计只针对转录范围。
// 模拟材料与真实报道分开。ok 表示查到对应文字；miss、partial 或 review 均要回看原文。
console.log('一、两版模拟报价及销售答复');
const first='取消单列腻子 3,840 元，封窗原价含 4 扇开启扇，水电含税封顶 6,300 元，主卧衣柜补齐板材品牌、基材和五金。';
const reply=read(S,first);
assert.equal(reply.promises.length,0);
assert.equal(reply.pending.length,4);
// 模拟业主逐条勾选，停用内置承诺回填。
const deal={...reply,promises:[...reply.pending],pending:[],reviewChosen:true};
const base=I.text(fs.readFileSync(path.join(root,fs.existsSync(path.join(root,'示例报价'))?'示例报价':'','装好谈-模拟改价单.csv'),'utf8'));
const run=revision=>R.analyze({...S,deal,revision});
const parsed=run(base);
assert.equal(parsed.valid,true);
assert.deepEqual([parsed.orig,parsed.latest,parsed.delta],[210218,208378,-1840]);
assert.deepEqual(parsed.checks.map(x=>x.status),['ok','ok','miss','partial']);
console.log(parsed.summary,parsed.checks.map(x=>[x.subject,x.status,x.why]));
const renamed=structuredClone(base);
const i=S.rows.findIndex(x=>x.name==='工程管理'),j=renamed.rows.findIndex(x=>x.name==='工程管理');
renamed.rows[j].name='施工管理费';
renamed.rows[j].raw=renamed.rows[j].raw.replace('工程管理','施工管理费');
const before=run(renamed);
assert.equal(before.delta,-1840);
assert(!before.m.links.has(i));
assert(before.m.candidates.has(i));
renamed.pairs=[{i,j,left:'工程管理|项',right:'施工管理费|项'}];
const paired=run(renamed);
assert.equal(paired.m.links.get(i),j);
assert(paired.changes.some(x=>x.a?.name==='工程管理'&&x.b?.name==='施工管理费'&&x.delta===2000));
console.log('改名后需要人工配对。确认后管理费增加 2,000 元。');
console.log('二、公开报道原话与金额，按单项重建，不作为拟合或准确率统计');
// 《今晚报》2026-10-12 第10版。前者为书面报价，后者是施工方施工期间的主张，不代表已付。
// https://jinwanbaoepaper.enorth.com.cn/jwb/html/2026-10/12/content_87653_3907773.htm
const a=sheet([['水电改造',5000]],5000),b=sheet([['水电改造',37000]],37000);
const tj=read(a,'13万是全包');
const diff=R.analyze({...a,deal:tj,revision:b});
assert(diff.valid && diff.delta===32000 && diff.changes.length===1 && diff.changes[0].delta===32000);
assert(tj.messages.some(m=>m.text==='13万是全包'));
console.log('天津案，水电差额',diff.delta,'元。微信原话有记录，自动提取的候选约定数',tj.pending.length);
// 《法治日报》公开报道的另一起纠纷，2025-11-22。按报道转录水电一行及答复。
// https://www.peopleapp.com/column/30050815041-500007216811
const d=sheet([['水电改造',9900,'预收，超出部分按实际结算']],9900);
const open=A.inspect(d.rows,'other').issues.filter(t=>t.cat==='开口');
assert.equal(open.length,1);
console.log('另案预收 9900 元，初审提示',open[0].title,'工长回复自动提取的候选约定数',read(d,'没问题，全包范围内').pending.length);
console.log('三、套餐与明细重建，非签约后的改价，也不是不同业主的样本');
// 北京商报 2022年同一住房询价，载新湖南。依报道列项转录，未推断未列明的费用。
// https://m.voc.com.cn/xhn/news/202203/15297979.html
for(const [basecost,extras,total,expected]of [
 [84896,[['上楼费',900],['老房改造',20460],['管理费',15938],['设计费',4000],['拆除优惠',-1860]],124334,39438],
 [50132,[['成品保护',930],['升级',9100],['跟单',3000],['管理费',6015.84],['个性化需求',20030]],89207.84,39075.84],
 [59155.2,[['拆除',3642.4],['修复',4270.4],['搬运',300],['清运',300],['管理费',7098.62],['水电',8048.4]],82804.02,null]
]){
 const pre=sheet([['基础套餐',basecost]],basecost),post=sheet([['基础套餐',basecost],...extras],total);
 const result=R.analyze({...pre,revision:post});
 if(expected!=null){assert(result.valid);assert.equal(result.delta,expected)}
 else{assert(!result.valid);assert.equal(Math.round((result.latest-total)*100),1100)}
 console.log('套餐价',basecost,'列项合计',result.latest,'报道总价',total,result.summary);
}
console.log('四、模拟水电条款。以下只变更新单备注，观察边界，不计入真实业主样本。');
const cases=[
 ['预收，按实结算','miss'],['含税封顶6300元','ok'],['含税封顶7000元','miss'],['含税封顶6300元，仅供参考','review'],
 ['水电含税封顶六千三百元','ok'],['水电含税封顶六千三元','review'],['水电含税封顶六千七百元','miss'],
 ['水电含税封顶6,300元，不另收开槽费','ok'],['含税上限6300元，开槽不另计','ok'],['封顶6300元','partial'],
 ['水电含税封顶6300元，开槽费已含','ok'],['水电含税封顶0.63万元','ok'],['水电含税上限5%','miss'],
 ['水电每米含税封顶6300元','review'],['含税封顶6300元，封顶7000元','review']
];
const limited=['但不含开槽费','开槽另计','开槽费另行结算','开槽另收','仅含人工','仅限人工','未含税费','开槽除外','材料另付','打孔自费','不包括开槽','含税但不包开槽','开槽另算','不计入开槽费','开槽单独计费','材料另行报价','开槽费不在上限内'];
for(const extra of limited)cases.push(['水电含税封顶6,300元，'+extra,'review']);
for(const [clause,expected] of cases){
 const rev=structuredClone(base);
 const row=rev.rows.find(x=>x.name==='水电改造');
 row.note=clause;row.raw=[row.name,row.unit,row.qty,row.price,row.amount,row.note].join(' ');
 const analysis=run(rev),x=analysis.checks.find(t=>t.kind==='cap');
 assert.equal(x.status,expected,clause+' → '+x.why);
 const flag=A.inspect([row],'other').issues.some(x=>x.title==='封顶范围待确认');
 if(x.status==='ok')assert(!flag,clause);
 if(limited.some(extra=>clause.endsWith('，'+extra))){
  assert(flag,clause);
  assert(x.limitNote && analysis.follow.includes(x.limitNote) && analysis.follow.includes('含税最多收多少'),clause);
  assert(!analysis.checks.some(t=>t.kind==='cap'&&t.status==='ok'),clause);
 }
 if(/不含开槽费/.test(clause))console.log(clause,'→',x.status,x.why);
}
for(const split of ['，','。','；','\n',' ']){
 for(const extra of limited){
  const phrase='水电含税封顶6,300元'+split+extra;
  const record=read(S,phrase);
  assert(!record.pending.some(t=>t.kind==='cap'),phrase);
  assert(record.notice.includes('上限'),phrase);
  if(record.awaiting)D.decide({deal:record},1);
  assert.match(record.draft,/最多收多少/,phrase);
 }
}
assert.equal(read(S,'水电含税封顶6300元，开槽不另收费').pending[0].amount,6300);
assert.equal(read(S,'水电封顶6300元。封窗另加钱。').pending[0].amount,6300);
const hand={kind:'cap',amount:6300,subject:'水电改造',text:'水电含税封顶6300元，但开槽另算'};
const cleanRev=structuredClone(base);
cleanRev.rows.find(r=>r.name===hand.subject).note='含税封顶6300元';
assert.equal(R.analyze({...S,deal:{promises:[hand]},revision:cleanRev}).checks[0].status,'review');
console.log('通过',cases.length,'种模拟备注和',limited.length*5,'种带例外的模拟回复。以上用于回归测试。');

console.log('五、同一总价，明细是否足以验证四条约定（同一模拟项目，两种输入）');
assert.equal(base.rows.length,79);
const single=sheet([['全屋打包',208378,'含施工']],208378);
const onePrice=run(single);
assert(onePrice.valid&&onePrice.isolated&&onePrice.unmatched&&onePrice.raised===null&&onePrice.reduced===null);
assert.deepEqual([onePrice.latest,onePrice.delta,onePrice.ok,onePrice.changes.length],[208378,-1840,0,0]);
assert.deepEqual(onePrice.checks.map(c=>c.status),['review','review','review','review']);
assert.match(onePrice.follow,/逐项明细/);
const uncertain=structuredClone(base);uncertain.rows[0].weak=['price'];
const stop=run(uncertain);
assert(!stop.valid&&stop.ok===0&&stop.checks.every(c=>c.status==='review'));
console.log('79行核实',parsed.ok,'条；相同总价只列1行，核实',onePrice.ok,'条；模拟单价不清，暂停核对。');
// 以下测试只使用2025与2026年公开报道中的短句，不把新闻当作完整的业主报价单。
// 中国新闻网 2025-03-14 https://www.chinanews.com/cj/2025/03-14/10383278.shtml
const paper=D.noList('报价单不让带走也不让拍照');
assert.equal(paper.scenario,'paper');assert.match(paper.draft,/改过的项目/);
// 福建日报 2026-08-26 https://fj.gov.cn/xwdt/fjyw/202608/t20260826_7204083.htm
const pay=D.noList('今天不交定金优惠就失效');
assert.equal(pay.scenario,'pay');assert.match(pay.draft,/抵哪一项/);assert.match(pay.draft,/能退/);
// 《今晚报》2026-10-12，上文已列链接。整套报价不等于单项水电封顶。
const pack=D.noList('13万是全包');
assert.equal(pack.scenario,'pack');assert.match(pack.draft,/130,000/);assert.match(pack.draft,/水电/);
assert.equal(tj.pending.length,0);assert.match(tj.draft,/130,000/);
assert.equal(D.noList('先交5000元意向金再给明细').scenario,'pay');
assert.equal(D.noList('','auto','208,378').amount,208378);
assert(D.noList('','total','-100').invalid);
assert(!D.noList('13万全包吗？').draft.includes('130,000'));
console.log('三条公开短句',paper.scenario,pay.scenario,pack.scenario,'。测试对象是回复建议，不统计真实订单识别率。');
console.log('六、试点情景，人数为假设，未实际收款。施工复核尚未上线，转介收入按零算。');
for(const extra of [0,3]){
 const total=15*4990+extra*19900;
 assert.equal(total,extra?134550:74850);
 console.log('100户初审、15户签约付费，其中'+extra+'户加购，合计收入'+(total/100).toFixed(2)+'元，未扣成本。');
}
