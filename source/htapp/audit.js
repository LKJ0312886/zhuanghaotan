'use strict';
window.auditQuote=(()=>{

// 同一套范围判断用于首审、聊天建议与改价单。保留条件原文，不能只拿前半句的数字。
function capScope(raw){
 const all=String(raw||'').normalize('NFKC').replace(/[ \t\u3000]/g,'').replace(/(\d),(?=\d{3}(?!\d))/g,'$1');
 for(const clause of all.split(/[，,。；;！!\n\r]/)){
  const t=clause.replace(/(?:不再|不需|无需|不用|不必|不会|不|免)(?:再|要)?(?:另外|另行|额外|另)?(?:计价|计费|加收|加价|收费|收取|付费|支付|增加|加钱|计算|结算|收|付|计|算|加)(?!入)/g,'')
    .replace(/(?:无|没有)(?:其他|额外)?(?:收费|费用|附加费|例外|除外项目)/g,'');
  if(/不含|未含|不包|未包|不包括|未包括|不计入|未计入|未纳入|不纳入|不在.{0,10}(?:内|范围)|除外|另(?:外|行)?(?:计|加|付|收|算|议|结算|收费|支付|报价|核算|承担|定价|购买)|自(?:费|理|购)|自行承担|额外(?:支付|收|加|计|付)|单独(?:算|结|收|计|付|报价)|加收|另需|另须|另做预算|另报价|按实另算|另外算|加钱|[+＋](?:开槽|布线|税费|打孔|辅料|人工)|仅(?:限|含|包|计|人工|材料)|只(?:限|含|包|计)|[除扣].{1,14}以外|除.{1,14}外|税外|价外|未计税|另缴|另补|不含在内|并未包含|未包含|不算在|超出.{0,8}(?:另|按实|实收)/.test(t)){
   const i=clause.search(/不含|未含|不包|未包|另|除外|自费|额外|单独|仅|不计入|加收/);
   const start=Math.max(0,i-12);
   return (start?'…':'')+clause.slice(start,start+46)+(clause.length>start+46?'…':'')
  }
 }
 return ''
}
const capWords=/封顶|上限|最多|最高|限额|不超|包死/;
const labels={'单价':'单价偏差','大额':'大额支出','开口':'结算无上限','重复':'疑似重复','漏项':'范围漏项','规格':'品牌与工艺','算术':'数量与金额'};
const src='https://www.snzsxh.com/node/25940',contract='https://zjw.sh.gov.cn/cmsres/a8/a8a5bd64710046fbb668e7006df94aca/8968879993ac73d175e152063e5a4c36.pdf';
const money=v=>v==null||!Number.isFinite(+v)?'待核':'¥'+(+v).toLocaleString('zh-CN',{maximumFractionDigits:2});
const cents=n=>Math.round((n+Number.EPSILON)*100)/100;
const has=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(+v);
const U=s=>String(s||'').toLowerCase().replace(/\s/g,'').replace(/m²|m2|平米|平方米|平方|平$|m\^2/g,'㎡').replace(/延米|^m$/g,'米');
const norm=s=>String(s||'').replace(/\s+/g,'').replace(/牆/g,'墙').replace(/膩/g,'腻').replace(/膠/g,'胶');
const priceList=[
 [6,'铲原乳胶漆及腻子','㎡',12,/铲.*腻子|腻子.*铲/],[7,'铲除墙顶抹灰层','㎡',18,/铲.*抹灰层|抹灰层.*铲/],
 [29,'墙面界面处理','㎡',8.4,/墙面界面处理/],
 [44,'普通地砖周长 (800,2400] mm','㎡',72,/地砖/],[45,'普通地砖周长 (2400,3200] mm','㎡',96,/地砖/],
 [53,'普通美缝','米',9.6,/美缝/],[57,'墙地面防水处理','㎡',18,/(?:墙|地)面防水|防水施工/],
 [59,'大理石门槛安装','块',72,/大理石门槛.*安装|安装.*大理石门槛/],
 [101,'毛墙面找平腻子两遍','㎡',30,/腻子/],[103,'贴网格布','㎡',8,/贴.*网格布/],
 [104,'墙顶乳胶漆，不含腻子','㎡',14.4,/乳胶漆/],[113,'单根电线穿管','米',3,/电线穿管|穿管.*单根电线/]
];
function refPrice(r,city){
 if(has(r.low)&&+r.low>0&&+r.high>=+r.low&&r.provider?.trim()&&r.place===city&&city!=='未选')return {lo:+r.low,hi:+r.high,source:city+' · '+r.provider,unit:r.unit,manual:true};
 const n=norm(r.name),s=norm(n+r.note);
 if(city!=='上海')return null;
 const single=/纯人工|清包工|人工费|仅人工|只含人工|只计人工|不含材料|人工单价/.test(s)&&!/包工包料|含材料|含辅材|含主材|人工[+＋及和与、]材料|(?:材料|主材|辅材)(?:单价|费|金额)[：:¥￥]?(?:[1-9]|0\.[0-9]*[1-9])|工料|不含人工|拆除清运/.test(s.replace(/不含(?:材料|主材|辅材)费?/g,''));
 for(const [no,name,u,p,re] of priceList){
  if(!re.test(n))continue;
  if([44,45].includes(no)){
   const dim=s.match(/(\d{3,4})[元]?[*xX×](\d{3,4})/);if(!dim||!/铺|贴/.test(n)||/斜铺|异形|拼花|艺术/.test(s))continue;
   const per=(+dim[1]+ +dim[2])*2;if(no===44?!(per>800&&per<=2400):!(per>2400&&per<=3200))continue;
  }
  if(no===6&&/抹灰层|墙纸/.test(n)||no===53&&/高级|环氧|彩砂/.test(s)||no===101&&(!/毛墙/.test(s)||!/(两|二|2)遍/.test(s)||!/找平/.test(s))||no===104&&/铲|腻子|套餐|机喷|拆除/.test(s)||no===113&&!/单根/.test(s))continue;
  const source='上海市室内装饰行业协会 2025 版第 '+no+' 项';
  if(U(r.unit)!==u||!single)return {blocked:true,source,p,unit:u,why:U(r.unit)!==u?'原单按“'+(r.unit||'未知')+'”计，参考价按“'+u+'”计。请先统一计量单位。':'参考价只计人工。请先拆出人工、材料和特殊工艺，再核对。'};
  return {lo:p,hi:p,source,unit:u,name};
 }
 return null;
}
// 每个墙段使用其实际施工高度。没有工程资料时不能从卫生间数量推断防水面积。
function waterproof(input={}){
 if(!input||typeof input!=='object')return null;
 const {floor,walls=[],deduct=0,extra=0,quoted}=input;
 const ok=v=>['number','string'].includes(typeof v)&&String(v).trim()!==''&&has(v)&&+v>=0;
 if(!ok(floor)||!ok(deduct)||!ok(extra)||!ok(quoted)||!Array.isArray(walls)||
    !walls.every(w=>w&&ok(w.length)&&ok(w.height)&&+w.length>0&&+w.height>0))return null;
 const wallSum=walls.reduce((n,w)=>n+w.length*w.height,0);
 const area=cents(+floor+wallSum-Number(deduct)+Number(extra));
 if(!Number.isFinite(area)||area<=0||+deduct>+floor+wallSum)return null;
 return {area,difference:cents(+quoted-area)}
}
const amountOf=r=>has(r.amount)?+r.amount:has(r.qty)&&has(r.price)?cents(r.qty*r.price):null;
const distinct=a=>[...new Set(a)];
// 柜体、封窗等按整组核对。质疑的是清单缺失的约定，整组金额不计入可谈差额。
const bigKinds=[
 {kind:'kitchen',name:'橱柜和台面',re:/橱柜|厨柜|厨房.*(?:地柜|吊柜|台面)|(?:厨房|橱柜)?地柜|石英石台面/,
  fields:n=>/台面/.test(n)&&!/橱柜|厨柜/.test(n)?
   [['台面材质',/石英石|大理石|岩板|不锈钢|人造石|实木/],['台面厚度',/\d+(?:\.\d+)?(?:mm|毫米|厘米|cm)/i],['切孔和挡水条费用',/开孔|切孔|挡水/]]:
   [['柜体板材',/颗粒板|多层板|实木|密度板|不锈钢|生态板|刨花板|瓷砖柜体|砖砌柜/],['门板材料',/门板.{0,6}(?:板|材|实木|烤漆)|(?:实木|烤漆|板)门板?|水晶板(?:柜)?门/],['抽屉和拉篮费用',/抽屉|拉篮/],['五金清单',/(五金|铰链|合页)(?:型号|清单|品牌|详见|见附件)|(?:百隆|海蒂诗|东泰)/]],
  title:'台面切孔、抽屉和拉篮怎么算？',plain:'地柜在台面下面，吊柜在墙上。报价按长度算时，做满同样的长度，抽屉数量和加装配件的价格也可能不同。',
  ask:'请在橱柜图上标出每段长度。按图做完，哪些配件或安装步骤还要加钱？请把数量、单价和总价写在旁边。',
  reply:'按标准配置包好，特殊配件再说。',follow:'能把标准配置清单发来吗？请在图上圈出我这套需要另买的配件，没选购的先不加。'},
 {kind:'cabinet',name:'定制柜体',re:/(?:^|[^洗])衣柜|书柜|鞋柜|餐边柜|玄关柜|储物柜|收纳柜|定制柜|全屋定制|定制收纳|衣帽间柜/,
  fields:()=>[['柜体和柜门的板材',/颗粒板|多层板|实木|密度板|刨花板|生态板|纤维板|不锈钢/],['板材等级',/ENF|E[01]\b|E[01]级|环保等级.{1,8}级/i],['抽屉数量和单价',/无抽屉|不做抽屉|抽屉.{0,6}\d+|[一二三四五六七八九十\d]+(?:个|只|组)?抽屉/],['五金品牌型号',/(?:五金|铰链|合页|滑轨).{0,3}(?:品牌|型号|见附件|清单)|百隆|海蒂诗|东泰/],['计价方式',/投影|展开面积|按件|按套|按个|包干/]],
  title:'柜门、抽屉和五金都算进去了吗？',plain:'投影面积按正面宽乘高算，柜内多做几个抽屉，正面面积并不会变。铰链和滑轨就是开门、拉抽屉用的五金。',
  ask:'请按每个柜子列出板材、等级、柜门、抽屉数量和五金型号，写明按什么面积收费。按图做完还需另付哪些钱？',
  reply:'我们用大牌板材，五金也都配齐。',follow:'谢谢。麻烦把柜体和门板的具体系列、抽屉数量、五金型号写进图纸附件。后面按这张图验收，价格能一起确认吗？'},
 {kind:'floor',name:'木地板',re:/木地板|强化地板|复合地板|实木地板|多层地板|竹地板/,
  fields:()=>[['品牌及型号',/型号.{1,20}|系列.{1,20}|[A-Za-z]{1,8}[- ]?\d{2,}/],['板材和厚度',/厚度.{0,4}\d|\d+(?:\.\d+)?(?:毫米|mm)/i],['切割损耗',/损耗|裁切余量|按实铺/],['铺装费用',/含铺装|含安装|包安装|包铺|安装费|铺装费|另计安装|不含安装/]],
  title:'木地板是按房间面积还是按买了多少算？',plain:'铺到墙边时要裁板，买回来的数量可能比实际铺好的面积大。要先确定裁掉的部分怎么算钱。',
  ask:'请分房间列出净面积、需购买面积和裁切损耗，标明品牌型号、厚度、铺装费。整包剩料能退吗？',
  reply:'地板都会损耗，最后按实际用量收。',follow:'请先写一个预计用量和最高用量。多出的部分先让我确认，未拆封材料怎么退也一起说明。'},
 {kind:'window',name:'封窗',re:/封窗|封阳台|阳台封闭|断桥铝窗|阳台.{0,5}(?:平开窗|推拉窗|铝合金窗)/,
  fields:()=>[['可打开的窗扇数量',/全固定|不开扇|无开启扇|(?:开启扇|活动扇|开窗|平开扇).{0,4}[零一二三四五六七八九十\d]+|[零一二三四五六七八九十\d]+(?:个|扇|樘)?(?:开启扇|开启窗|活动扇|平开扇)/],['型材系列与壁厚',/壁厚.{0,5}\d|\d+(?:\.\d+)?(?:mm|毫米)厚/i],['玻璃配置',/中空|夹胶|夹层|双层玻璃|三层玻璃|\d+\s*[+＋]\s*\d+[Aa]/],['五金型号',/五金.{0,4}(?:品牌|型号|系列|清单)|执手.{0,6}型号/],['运输吊装',/吊装|上楼|搬运/],['安装打胶',/打胶|密封胶|防水胶/]],
  title:'几扇窗能打开？吊装、打胶包不包？',plain:'固定玻璃不能打开，能打开的那一扇叫开启扇。只说“含五金”，还看不出给了几扇活动窗和哪些配件。',
  ask:'请在窗图上标清哪些能打开、共几扇，写明型材壁厚、玻璃配置和五金型号。搬运吊装、安装打胶哪些另算？麻烦报装完的总价。',
  reply:'正常安装都包，放心吧。',follow:'好的，能在报价备注里写上开启扇数量和安装范围吗？如果这栋楼需要吊装，也请先写明谁承担费用。'},
 {kind:'service',name:'设计和管理服务',re:/设计费|设计服务|方案设计|图纸设计|管理费|工程管理|项目管理|工地管理|施工管理|监理费/,
  fields:n=>/设计/.test(n)?
   [['交付图纸清单',/图纸清单|图纸目录|平面图.{0,10}立面图/],['改图次数',/(?:改图|修改|调整).{0,4}[\d一二三四五六七八九十]+次|不限次数/],['设计收费方式',/固定价|包干|按面积|元\/㎡|总价不变/]]:
   [['收费基数或固定总额',/固定价|包干|按.{0,10}(?:%|％)|计费基数|总价不变/],['巡检次数和记录',/巡检.{0,4}(?:[\d一二三四五六七八九十]+次|记录|报告)|每周.{0,4}次/],['变更后是否重算',/增项.{0,8}管理费|变更.{0,8}重算|总价不变|固定价|包干/]],
  title:'服务费包含哪些工作？改方案还收钱吗？',plain:'交底是把图纸怎么落地讲给施工人员听，巡检是去工地看施工情况。需要确认交什么成果、去几次、哪些服务单独收费。',
  ask:'能把这笔服务费对应的成果、到场安排和收费方式列清吗？如果方案或工程量改变，哪些钱会跟着变？',
  reply:'集团统一收费，所有客户都一样。',follow:'可以按统一标准核对。麻烦发我适用的收费表，写明包含哪些服务，以及变更时价款怎么算。'}
];
// 拆旧、基层处理和包管都是工序，不能只按名称里的主材归类。
const removal=/拆除|拆卸|拆旧|铲除|拆(?:原有|原|旧)?(?:实木|复合|强化|木|竹)?地板|地板拆/;
const pipeWrap=/包立管|立管包覆|包管|(?:落水管|下水管|排水管|立管|竖管)(?:砖砌|包砌|砌包|包覆|包封)|(?:包砌|包封|砖包)(?:落水管|下水管|排水管|立管|竖管)/;
const conduit=/电线(?:保护|穿线|护套|套)?管|电工(?:套)?管|穿线管|线管|线槽/;
const taxLine=/(?:^|[·:：、])(?:应计|应缴|工程|项目|开票|建筑安装工程)?(?:增值税(?:金|额)?|税金|税额|税费|规费)(?:$|[（(：:%％\d])/;
function checkMaterials(n,s){
 if(/纯人工|甲供|业主自购|不含材料|仅人工/.test(s)||removal.test(n)||pipeWrap.test(n)||/管(?:道)?(?:保温|开槽|打孔|包扎|隔音)/.test(n))return [];
 const sleeve=conduit.test(n);
 const wire=!sleeve&&/电线(?!保护管|套管|管|槽)|国标线|入户线|插座线路|照明线路|设备线路/.test(s);
 const pipe=sleeve||/水管|管材/.test(n);
 if(!wire&&!pipe&&!/乳胶漆|防水涂料|防水材料|瓷砖胶|腻子粉|开关插座|知名品牌/.test(s))return [];
 const gaps=[];
 const brand=/(?:品牌|厂家)[：:]?(?!待定|未定|不详|未知|另选|待选|未选|不限|不明|未注明)[\u4e00-\u9fa5a-zA-Z]{2,}|立邦|多乐士|(?:东方)?雨虹|伟星|公牛|德高|熊猫|起帆|中财|潜水艇|日丰|万华/.test(s);
 if(!brand||/知名品牌|一线品牌|同等档次|待选/.test(s))gaps.push('品牌');
 // 去掉“PDF 第20页”一类定位标记，避免把页码误认作型号。
 const code=s.replace(/PDF第?\d+页/gi,'').replace(/(?:型号|系列)(?:待定|未定|不详|未注明)/g,'');
 const model=/(?:型号|系列)[：:]?[\w\u4e00-\u9fa5-]{2,}|[A-Za-z]{1,8}[- ]?\d{2,}/.test(code);
 if(pipe){
  if(!/(?:[φΦØ∅]|口径|管径|直径|DN|DE|外径)[:：]?\d+|\d+(?:mm|毫米|分管|寸管)/i.test(s)&&!model)gaps.push('管径或规格');
 }else if(wire){
  if(!model&&!/(?:BV[R]?|RV[V]?|YJV)[-×*]?\d/i.test(code))gaps.push('系列或型号');
  if(!/\d+(?:\.\d+)?(?:平方|mm²|mm2|㎜²|平方毫米)/i.test(s))gaps.push('线芯截面及单位');
 }else if(!model)gaps.push('系列或型号');
 if(/乳胶漆|防水涂料/.test(s)&&!/[一二三四两1234](遍|道|底|面)|(?:底涂|面涂|涂刷)[一二三四两1234]次|厚度|mm|毫米/i.test(s))gaps.push(/乳胶漆/.test(s)?'底漆面漆遍数':'涂刷遍数或成膜厚度');
 return gaps;
}
function inspect(rows,city){
 let issues=[],stats={total:0,unknown:0,match:0,matchedValue:0,largeValue:0,unpriced:0},full=rows.map(r=>norm(r.name+' '+(r.note||''))),all=full.join('；');
 const comparableRows=new Set();
 const add=(cat,i,title,why,ask,ext={})=>issues.push({cat,i,title,why,ask,lo:0,hi:0,links:[],...ext});
 const included=(re,s)=>re.test(s.replace(/(?:瓷砖胶|背胶|垃圾清运|清运|门槛石|过门石|包立管)(?:不含|另计|另算|自理)/g,'').replace(/(?:不含|未含|未计|不包括|另计|不包)[^，。；]{0,42}/g,''));
 const missing=new Set(),groups=new Map();
 const pipeRows=rows.map((r,i)=>i).filter(i=>pipeWrap.test(norm(rows[i].name))&&!/不含|未含|另计|未计|不包/.test(norm(rows[i].name)));
 function gap(i,title,why,ask,extra){if(!missing.has(title)){add('漏项',i,title,why,ask,extra);missing.add(title)}}
 const area=s=>norm(s).match(/主卧|次卧|客餐厅|客厅|餐厅|阳台|厨房|玄关|书房|卧室|卫生间|主卫|次卫|全屋/)?.[0]||'';
 const groupsOps=[['批腻子',/批.*腻子|腻子批|刮.*腻子|腻子找平/],['挂网',/挂网|网格布/],['墙固',/墙固|界面剂/],['乳胶漆',/刷.*漆|乳胶漆/],['垃圾清运',/垃圾清运|建筑垃圾外运/],['瓷砖胶',/瓷砖胶/],['成品保护',/成品保护/]];
 const opPacks=groupsOps.map(([label,re])=>rows.map((r,i)=>i).filter(i=>/(套餐|全包|包干|综合|工程|一体|处理)/.test(rows[i].name)&&/(?:含|包含|包括|已计|包)[^。；]{0,60}/.test(full[i])&&included(re,full[i].split(/含|包括|已计/).slice(1).join(''))&&!/不含|未含|不包括|另计/.test(full[i])));
 rows.forEach((r,i)=>{
  const n=norm(r.name),s=full[i],q=has(r.qty)?+r.qty:null,p=has(r.price)?+r.price:null,a=amountOf(r);
  if(a===null)stats.unknown++;else stats.total=cents(stats.total+a);
  if(!n)return;
  const computed=r.amountDigits===1&&window.QuoteImport?.lineProduct?window.QuoteImport.lineProduct(r):cents(q*p);
  const mismatch=q!=null&&p!=null&&a!=null&&computed!=null&&Math.abs(computed-a)>.02;
  if(mismatch)add('算术',i,'数量与单价复算不符',q+' × '+p+' = '+money(computed)+'，原行合价为 '+money(a)+'，相差 '+money(cents(Math.abs(a-computed)))+'。请核实是否包含了其他费用或折扣。','请说明差异并写清优惠、税费及实际结算基数。');
  if(a==null&&!/含在|已含|已包含|不计费|赠送/.test(s))add('算术',i,'本行金额待补','数量、单价或合价缺失，暂无法计入明细总额。','请给出实际数量、单位、单价及本行总金额。');
  const ownerSupply=/(?:主材(?:由)?(?:甲供|业主自购|甲方提供)|甲供主材)/.test(s)&&!/(?:非|不含|取消|不按|改为乙供|部分)(?:主材甲供|甲供主材)/.test(s);
  const materialCost=s.match(/(?:^|[^辅])主材单价[：:¥￥]?(\d+(?:\.\d+)?)/)?.[1];
  if(ownerSupply&&materialCost>0&&q>0&&a>0&&!/已扣除|未计入|不计入|仅供参考|仅作参考/.test(s)){
   add('规格',i,'主材由谁购买？','这行写了主材由业主提供，同时列了主材单价 '+money(materialCost)+(r.unit?'/'+r.unit:'')+'。请核对是否计入本行合价。','如果主材由我购买，麻烦说明为什么列了这笔主材费，并按实际供货方重列单价和合价。',{
    plain:'甲供指业主提供材料。单价栏也可能只是列出参考价，要先对照施工方实际收取的费用。',reply:'这个只是预算里列一下。',follow:'能在明细里写清哪一笔由我自购，并把实际应付金额列在旁边吗？'
   });
  }
  const limitNote=capWords.test(s)&&capScope(s);
  if(limitNote){
   add('漏项',i,'封顶范围待确认','报价还写着“'+limitNote+'”。这部分可能还要另付。','请列出封顶价外的费用、计费方式和金额，写清全部算上后含税最多收多少。')
  }
  const settlement=s.replace(/(?:不|无需|不用|不再|不需|无需再)另(?:计|算)/g,'');
  const conditional=/另计|另算/.test(settlement)&&!/按实|暂估|预收|待定|据实/.test(settlement);
  // 尺寸和长度限制不能代替结算金额上限。
  const ownerArranged=q===0&&a===0&&/业主(?:自行)?(?:联系|向)|业主自理|甲方自行/.test(s);
  if(!ownerArranged&&/按实|据实|实做实算|多退少补|另计|另算|暂估|预收|暂定|以现场|待定|按量结算|按发生|不封顶|无上限/.test(settlement)&&!/(?:封顶|最多|限额|上限|不超(?:过)?|最高)[约为是不超人民币总价金额¥￥元：:≤]*\d+(?:\.\d+)?(?:%|％|元|万)?|\d+元(?:封顶|为上限)/.test(settlement.replace(/不封顶|无上限/g,'').replace(/\d+(?:\.\d+)?(?:mm|cm|毫米|厘米|米|㎡|m²|m2)/gi,''))){
   if(taxLine.test(n))add('开口',i,'含税总价待确认','报价没有写清最终含税应付金额。','请列出计税基数、税率、税额和含税总价，注明是否还有其他收费。',{
    plain:'先把含税应付款和报价合计放在一起看，避免重复相加。',reply:'开票时再算。',follow:'签字前能否把计算过程和含税总价写进报价？'
   });
   else if(conditional){
    const clause=settlement.split(/[，。；]/).find(t=>/另计|另算/.test(t));
    add('开口',i,'哪些做法要另收费？','备注写着“'+clause+'”。请确认本次是否选用，选用后怎么收费。','请在报价中说明“'+clause+'”的适用条件和单价，未经确认不增加费用。',{
     plain:'另计的做法可能不在本次施工范围内，先确认是否选用。',reply:'只有选这种做法才加钱。',follow:'麻烦写清目前选定的做法和总价，后续如要改变再单独确认。'
    });
   }else add('开口',i,'按实结算缺少明确上限',(a!=null?'当前列入 '+money(a)+'。':'本项尚无明确金额。')+'单据中未识别到本项的数字上限，最终工程量和超量审批需要书面约定。','请列出计量规则、预算量、固定单价及含税总上限。超限前由双方签署变更单。',{base:a>0?a:null});
  }
  const id=n+'|'+U(r.unit)+'|'+q+'|'+p+'|'+norm(r.note);
  let dup=false;
  if(q>0&&a>0&&!mismatch){
   const other=groups.get(id);
   if(other!=null){dup=true;add('重复',i,'同名同量条目重复出现','与 '+rows[other].ref+' 的项目、规格、单位、数量及单价相同。可能对应不同空间。','请标注两个施工位置并提供各自工程量，若同一处重复录入请核减本行。',{links:[other],hi:a,calc:'若两处实际相同，可核减 '+money(a)+'。不同部位则为 0 元。'})}
   if(!dup)for(let k=0;k<groupsOps.length;k++){
    const [label,re]=groupsOps[k];if(!re.test(n)||/套餐|铲|拆除|清除|剔除/.test(n))continue;
    const j=opPacks[k].find(j=>i!==j&&(!area(n)||!area(rows[j].name)||area(n)===area(rows[j].name)||area(rows[j].name)==='全屋')&&+rows[j].amount>0);
    if(j==null)continue;
    const rr=rows[j],comparable=U(rr.unit)===U(r.unit)&&+rr.qty===q&&+rr.amount>=a&&area(n)&&[area(n),'全屋'].includes(area(rr.name));
    add('重复',i,'套餐已含“'+label+'”，又被单列',rr.ref+' 的“'+rr.name+'”说明含此工序，本行另计 '+money(a)+'。请核实范围与部位。','这两行分别覆盖哪里？请提供分区工程量。若套餐已含同一工序，请从报价中核减重叠部分。',{links:[j],hi:comparable?a:0,calc:comparable?'同一面积、同一施工范围时，最多核减 '+money(a)+'。范围独立时差额为 0 元。':'对应范围或工程量尚未一致，暂不计金额。'});dup=true;break;
   }
   if(other==null)groups.set(id,i);
  }
  let ref=refPrice(r,city);
  if(ref&&ref.blocked&&(/美缝|铲|纯人工/.test(s)))add('单价',i,'先核对单位和人工范围',ref.why,'请将本项拆成人工、主材、辅材，注明可比的工程量。',{ref});
  else if(ref&&!ref.blocked&&p>0&&q>0&&a>0&&!mismatch&&!dup){
   stats.match++;stats.matchedValue=cents(stats.matchedValue+a);comparableRows.add(i);
   if(p>ref.hi){
    const lo=cents((p-ref.hi)*q),hi=cents((p-ref.lo)*q);
    add('单价',i,'单价高出参考'+(ref.manual?'上沿':'价')+' '+money(cents(p-ref.hi))+'/'+r.unit,'原单 '+money(p)+'/'+r.unit+'，'+(ref.manual?'自备同口径报价 ':'上海同工序纯人工参考 ')+money(ref.lo)+(ref.hi!==ref.lo?'～'+money(ref.hi):'')+'/'+ref.unit+'。','请解释高出的工艺或施工难度。若范围相同，请按可比单价重报，并把差异列在备注中。',{lo,hi,ref,calc:'（'+p+' − '+ref.hi+'）× '+q+' ＝ '+money(lo)+(hi!==lo?'，以参考下沿复算为 '+money(hi):'')+'。'});
   }
  }else if(/铲墙皮|铲除墙皮/.test(n))add('单价',i,'铲到哪一层，单价不同','“铲墙皮”未指明铲腻子还是抹灰层。'+(city==='上海'?'上海 2025 版第 6、7 项的纯人工参考价分别为 12、18 元/㎡。':''),'请标明铲除层次、是否含清运和基层修复，再同口径比价。');
  if(/(?:地砖|墙砖|瓷砖|大砖|大板).*(铺|贴)|(?:铺|贴).*(地砖|墙砖|瓷砖|大砖|大板)/.test(n)){
   const dims=s.match(/(\d{3,4})[×xX*](\d{3,4})(?:mm|毫米)/i);
   const maxPerimeter=s.match(/周长[^，。；]{0,20}?(?:不超过|至多|≤)(\d{3,5})(?:mm|毫米)/i);
   if(dims&&maxPerimeter){
    const length=(+dims[1]+ +dims[2])*2;
    if(length>+maxPerimeter[1])add('规格',i,'砖的尺寸与计价档位不符','按 '+dims[1]+' × '+dims[2]+' 毫米复算，周长为 '+length+' 毫米，超过本行所列的 '+maxPerimeter[1]+' 毫米上限。','请按最终选用的砖核实尺寸、适用的铺贴单价和总金额。',{
     plain:'施工方可能按瓷砖周长分档报价。周长为长与宽相加，再乘以二。',reply:'先按标准规格算。',follow:'请把实际选砖尺寸和对应的单价写进同一行，避免铺贴时再调价。'
    });
   }
   const major=/大砖|大板|大地砖|大规格|[89]00[×xX*]|1[02]00[×xX*]|[×xX*]1[02]00(?!\d)/i.test(s);
   if(major&&!included(/水泥砂浆.{0,12}(?:湿贴|干铺|粘结层)|瓷砖粘合剂|瓷砖黏合剂/,s)){
    const m=[['瓷砖胶',/瓷砖胶|粘结剂|粘接剂|瓷砖粘合剂|瓷砖黏合剂/],['背胶',/背胶/]].filter(([name,re])=>!included(re,all)).map(x=>x[0]);
    if(m.length)gap(i,'大砖铺贴的辅材边界',m.join('、')+'未找到明确计价或包含说明。是否需要取决于基面、砖材和施工方案。','请确认粘结方案。列清'+m.join('、')+'哪些需要、谁采购、是否含在铺贴价内。无需采用的也请写明。');
   }
   if(!included(/门槛石|过门石|通铺无门槛|无门槛|通铺无需/,all))gap(i,'门口收边做法未列','未找到过门石、门槛石或无门槛通铺说明。','请在图纸上标出各门洞的收口做法、数量、材料和费用归属。');
  }
  if(/卫浴|卫生间|主卫|次卫/.test(n)&&!removal.test(n)&&/墙砖|铺砖|贴砖|防水/.test(s)){
   const located=pipeRows.some(j=>area(n)&&[area(n),'全屋'].includes(area(full[j])));
   if(pipeRows.length&&!located&&!/无需包管|无立管/.test(s)){
    const j=pipeRows[0],line=rows[j];
    gap(j,'包立管覆盖哪些位置？','报价已列“'+line.name+'”'+(has(line.qty)?' '+line.qty+(line.unit||''):'')+'，还需核对是否覆盖“'+(area(n)||'卫生间')+'”。','请标出“'+line.name+'”对应的位置和根数，是否包含'+(area(n)||'卫生间')+'？检修口和饰面恢复如需另付，请单独列明。',{links:[i,...pipeRows.slice(1)]});
   }else if(!located&&!included(pipeWrap,all)&&!included(/无立管|无需包管/,all))gap(i,'包立管范围待核','卫生间有施工记录，未见包立管或无需包管的说明。','现场是否有外露立管？如有，请列包管、检修口与饰面恢复的费用。');
   if(!included(/门槛[^；]{0,8}防水|防水[^；]{0,8}门槛|门口防水|止水坎|门口止水/,all))gap(i,'门口防水收口待核','未在报价内定位到门槛石防水或门口止水节点的说明。','请明确门口防水收口做法、范围及复验是否已经计价。');
  }
  if((removal.test(n)||/敲墙|拆墙|铲墙/.test(n))&&!included(/垃圾清运|建筑垃圾|垃圾外运|渣土清运|垃圾运输|清运费|拆除含清运/,all))gap(i,'垃圾外运责任待核','有拆除工程，未定位到明确的垃圾清运费用。装袋、楼内搬运与外运可能分别计费。','请写清装袋、下楼、运出小区和处置费各由谁承担，是否包含物业收费。');
  const gaps=checkMaterials(n,s);
  const material=/防水涂料/.test(s)&&!/防水涂料/.test(n)?r.name+'所含防水涂料':r.name;
  if(gaps.includes('线芯截面及单位')&&/(?:截面|单位|线径|[0-9])[^，。；]{0,7}㎡/.test(s)){
   add('规格',i,'请核对线芯截面的单位','此行标注的截面单位为“㎡”。请对照原件和产品标识核实实际单位。','请把“'+r.name+'”的型号、线芯截面和单位写在同一行，并对照产品标识确认。');
  }else if(gaps.length)add('规格',i,material+'没写清'+gaps.slice(0,2).join('、'),'报价中还需确认'+gaps.join('、')+'。','麻烦把'+material+'的'+gaps.join('、')+'写在这行备注里，进场时我想按单子核对。');
 });
 stats.unpriced=rows.length-stats.match;
 const flagged=new Set(issues.flatMap(x=>[x.i,...x.links]));
 const byKind=new Map(),areas=[];
 const largeThreshold=Math.max(5000,Math.min(10000,stats.total*0.04));
 rows.forEach((r,i)=>{
  const n=norm(r.name),a=amountOf(r);
  if(!n||removal.test(n)||/退款|折扣|优惠/.test(n)||taxLine.test(n))return;
  if(/防水/.test(n)&&!/(?:铲|拆|胶带|插座|涂料桶|防水板|灯具|灯带|开关)/.test(n)&&U(r.unit)==='㎡'&&r.qty>0)areas.push(i);
  if(!(a>0))return;
  const floorPrep=/找平|基层处理|砂浆垫层|地板保护|地板翻新|地板打磨|地板维修/.test(n)&&!/含(?:新)?地板|含铺装|包铺装|地板供货|地板采购/.test(n);
  const spec=bigKinds.find(k=>k.re.test(n)&&!(k.kind==='floor'&&floorPrep));
  if(spec){
   if(!byKind.has(spec))byKind.set(spec,[]);
   byKind.get(spec).push(i);return;
  }
  // 自定义业务之外的单笔大额优先复核。已有专项提示或已完成核价时不重复增加。
  if(a<largeThreshold||flagged.has(i)||comparableRows.has(i)||areas.at(-1)===i)return;
  stats.largeValue=cents(stats.largeValue+a);
  const outside=/外墙|脚手架|屋顶|屋面|外立面/.test(n);
  if(outside){
   add('大额',i,'这笔费用按哪些位置和工程量计算？','单行列了 '+money(a)+'，请按部位核对工程量和计费范围。','关于“'+r.name+'”，请列出施工部位、计量方法、单价和另收费项目。',{
    amount:a,kind:'large',plain:'室外项目可按施工部位和用量核对。',reply:'都是按工程量算。',follow:'可以在图纸上标出计费部位，再把工程量计算式附上吗？'
   });
   return;
  }
  add('大额',i,'这笔大额费用能按什么清单验收？','单行报了 '+money(a)+'，没有足够依据判断单价。先确认范围与交付清单。','关于“'+r.name+'”，可以按房间列清数量、具体做法、交付内容和各项单价吗？请把另收费项目也一并标出。',{
   amount:a,kind:'large',plain:'这笔费用较大，值得先问清楚买到了什么。光看金额不能判断贵不贵。',reply:'这是个包干价，做完就行。',follow:'请把“包干”覆盖的房间和做法列在附件里。哪些情况还会另计？可以一并注明吗？'
  });
 });
 for(const [spec,ids] of byKind){
  const amount=cents(ids.reduce((a,i)=>a+amountOf(rows[i]),0));
  const gaps=ids.flatMap(i=>spec.fields(rows[i].name).filter(([,re])=>!re.test(full[i])).map(([name])=>name));
  const checks=distinct(gaps);
  if(!checks.length&&amount<largeThreshold)continue;
  const i=ids[0],note=String(rows[i].note||'').trim();
  const proof=note?'“'+rows[i].name+'”注明“'+note.slice(0,54)+(note.length>54?'…':'')+'”。':'';
  const ask='请帮我确认'+spec.name+'这 '+money(amount)+' 的费用。'+spec.ask;
  stats.largeValue=cents(stats.largeValue+amount);
  add('大额',i,spec.title,spec.name+'合计 '+money(amount)+'。'+proof+(checks.length?'请逐项核对'+checks.join('、')+'。':'单据已有相关信息，请与施工图、订单和附件核对。'),ask,{
   amount,kind:spec.kind,links:ids.slice(1),checks,plain:spec.plain,reply:spec.reply,follow:spec.follow,
   calc:ids.length>1?(ids.length<=6?ids.map(j=>money(amountOf(rows[j]))).join(' ＋ '):ids.length+' 行合计')+' ＝ '+money(amount)+'。这是报价金额，不计入可谈差额。':'这笔报价单独列示，不计入可谈差额。'
  })
 }
 if(areas.length){
  const i=areas[0],quantity=cents(areas.reduce((sum,k)=>sum+Number(rows[k].qty),0));
  if(areas.some(j=>/屋面|屋顶|外墙|外立面/.test(rows[j].name))){
   add('算术',i,'防水面积 '+quantity+' ㎡ 是怎么量的？','报价包含室外防水。请按施工部位核对净面积和附加面积。','能否分部位列出这 '+quantity+' ㎡ 的量尺记录和计算式？上翻、搭接和附加层是否另算？',{
    kind:'exteriorWaterproof',quantity,links:areas.slice(1),plain:'覆盖多层材料时，要弄清报价按施工面积还是材料用量计算。',reply:'这是按图纸算出的面积。',follow:'麻烦标明对应图纸和各部位尺寸，列清单价已含哪些做法。'
   });
  }else add('算术',i,'防水面积 '+quantity+' ㎡ 是怎么量的？','报价列了 '+quantity+' ㎡ 防水。先分清墙面、地面和不同涂刷部位，再核对是否重复算了同一处。','麻烦把这 '+quantity+' ㎡ 按房间拆开，标出地面面积、每段墙长和涂刷高度。门洞怎么扣、哪些部位另加，也请在图上标一下。',{
   kind:'waterproof',quantity,links:areas.slice(1),calc:'按约定范围逐间复算。地面面积 ＋ 各段墙长 × 对应涂刷高度的合计 − 约定扣除面积 ＋ 另计面积。',
   plain:'防水有时还会做到墙上。只知道有几间卫生间，算不出应该刷多少平方米。要先看图上到底刷了哪些地方。',
   reply:'我们一直是按这个面积估的，最后再说。',follow:'那请先标注这是估算量，写明结算时怎么量、按哪一项单价计费。超过预算时先给我看明细，好吗？'
  });
 }
 for(const x of issues)if(!x.plain)Object.assign(x,coach(x,rows[x.i]));
 let used=new Set();for(const x of issues.filter(x=>x.hi>0).sort((a,b)=>b.hi-a.hi)){
  const ids=[x.i,...x.links];if(ids.some(k=>used.has(k))){x.lo=x.hi=0;x.calc='与已列差额存在重叠，不重复累计。'}else ids.forEach(k=>used.add(k))
 }
 issues.sort((a,b)=>Object.keys(labels).indexOf(a.cat)-Object.keys(labels).indexOf(b.cat)||(a.cat==='大额'?b.amount-a.amount:a.cat==='算术'?Number(!!a.kind)-Number(!!b.kind):0)||a.i-b.i);
 const lo=cents(issues.reduce((n,x)=>n+x.lo,0)),hi=cents(issues.reduce((n,x)=>n+x.hi,0));
 const keyRows=[...new Set(issues.flatMap(x=>[x.i,...x.links]))].filter(i=>rows[i]).sort((a,b)=>a-b);
 const flaggedValue=cents(keyRows.reduce((sum,i)=>sum+Math.max(0,amountOf(rows[i])||0),0));
 return {issues,lo,hi,...stats,largeThreshold,flagged:keyRows,flaggedValue}
}
function coach(x,r){
 const s=norm(r.name+(r.note||'')),t=x.title;
 const tip=(plain,reply,follow)=>({plain,reply,follow});
 if(x.cat==='单价'){
  if(/铲/.test(s))return tip('腻子是刷漆前用来把墙刮平的层，抹灰层通常在它下面。铲到哪一层、清运怎么算，都可能影响单价。','我们的价格还包括成品保护和售后。','可以按贵公司的标准谈。麻烦把保护、清运和售后各自的范围与费用列出来，再核对报价里有没有另外收费。');
  if(/美缝/.test(s))return tip('按米算的是缝有多长，按平方米算的是铺了多大面积。砖的大小改变，缝的总长度也会变。','这个按面积算更方便。','可以按面积报价。请写清砖的尺寸、缝宽、材料和总价，方便我比较其他方案。');
  return tip('先核对两边包含的工作、材料和计量单位。单价高出参考只能说明值得问清楚。','我们做的工艺更复杂。','可以指出具体在哪些位置多做了哪些步骤吗？请把这些步骤的数量和单价拆出来。')
 }
 if(x.cat==='开口')return tip('预收就是先收一笔，完工后还可能再结算。先问清楚按什么数量计费、最多要付多少。','做完才知道用了多少，没办法提前定。','可以按实际数量结算。请先列预计数量和固定单价，再一起约定一个上限。超出之前先给我看变更明细。');
 if(x.cat==='重复')return tip(/套餐/.test(t)?'一笔钱可能已买了几道工序，其中一部分又被单独列价。先核对两行做的是不是同一个位置。':'两行很像，可能做在不同位置，也可能录了两次。请对方在图上分别标出来。','这两行是施工的不同阶段。','好的，麻烦标出每一行对应的墙面或部位，写清各做哪一步。相同部位同一步骤的费用只保留一处，可以吗？');
 if(x.cat==='漏项'){
  if(t==='封顶范围待确认')return tip('写了上限，也可能有费用没算在里面。','这笔另算，实际做多少收多少。','这笔按什么单价、多少工程量算？请把它算进去，写清含税总额最多多少。');
  if(/大砖/.test(t))return tip('瓷砖胶和背胶是不同的铺贴辅料。只看砖的长宽，没法确定需不需要、用几袋。先请施工方写明这批砖在这块地面上怎么铺。','进场看看就知道要用多少了。','麻烦先按现场条件列出需要和不需要的两种报价。要用的话，请写清每袋价格、预计用量、谁买和最高另付金额。');
  if(/立管/.test(t))return tip('立管就是从楼上穿到楼下的竖管。把它围起来、留维修小门，再贴砖，这几步可能分别收费。','包管是小事，现场顺手做。','那请把包几根、留几个检修口、贴砖算不算在内写明。若已含在总价内，备注不另收费就可以。');
  if(/防水收口/.test(t))return tip('要问的是卫生间门口和相邻地面交接的那一段，是否已经包含防水施工和检查。','卫生间的防水一起做。','请在图纸上圈出门口包含的范围，写明如何检查、费用算在哪一行。');
  if(/收边/.test(t))return tip('两个房间的地面在门口相接。有的方案连续铺过去，有的要另加一块石材或收口条。','门口怎么做等选完砖再定。','可以先按两种做法分别报材料和安装费吗？请把需要另收费的门洞数量标明。');
  return tip('把垃圾装袋、搬下楼和运出小区是几件事。报价写了拆除，仍要确认是否含最后的运走和处置。','垃圾我们会清理干净。','麻烦写清楚负责清到哪里。运出小区、物业收费和最后处置是否另付？如另收，请先把总价写下来。')
 }
 if(x.cat==='规格'){
  if(conduit.test(norm(r.name)))return tip('保护管是穿线用的管子。核对管径、材质、接头和安装范围。','用的都是标准管。','请把管径、型号和包含的配件列在报价上，方便进场核对。');
  if(/电线|入户线|插座线路|照明线路|设备线路/.test(s))return tip('线芯截面就是金属导体的粗细，常用平方毫米表示。只写“国标”还看不出买的是哪种线。','电线都会用符合要求的。','请按各条回路写清品牌、型号、线芯截面和用量，由负责施工的专业人员确认后再采购。');
  if(/防水/.test(s))return tip('有的报价写刷几遍，也有的写干透后形成的防水层厚度。需要和具体产品的施工说明一起核对。','我们用的都是柔性防水。','麻烦写明产品全名、型号和准备怎么刷。施工前可以一起核对包装与产品说明吗？');
  if(/乳胶漆/.test(s))return tip('同一个品牌也有很多系列。底漆是打底的一层，面漆是最后看到的颜色，分别刷几遍也要写明。','都是环保漆，颜色随便选。','可以把底漆、面漆的品牌型号和各刷几遍补上吗？如果深色另加钱，请在选色前先告诉我。');
  return tip('只有一句材料名称，很难确认进场的产品和报价时约定的是同一款。','我们会选同档次的。','先把约定的品牌、系列和规格列明。如果需要替换，可以把新型号和价格差发我确认后再买。')
 }
 return tip('这行数字还需要对照原件。单价乘数量对不上，也可能是折扣、税费或识别错误。','软件自动算出来的。','请把这一行的数量、单价和最终金额发给我。若有优惠或税费，能否单独列出算法？')
}
function budget(st){
 const indexes=st.audit.issues.map((x,j)=>['漏项','开口'].includes(x.cat)?j:-1).filter(j=>j>=0);
 const results=indexes.map(j=>st.supp?.[j]).filter(Boolean);
 const lo=cents(results.reduce((n,x)=>n+x.lo,0)),hi=cents(results.reduce((n,x)=>n+x.hi,0)),need=indexes.length-results.length;
 return {lo,hi,need,count:results.length,value:results.length?money(lo)+(hi===lo?'':' ～ '+money(hi)):need?'待询价':'未发现待补项'}
}
return {capScope,labels,inspect,money,amountOf,priceList,src,contract,refPrice,budget,unit:U,waterproof};
})();

