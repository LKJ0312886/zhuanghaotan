'use strict';
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const printCss=`.document{font-family:"Microsoft YaHei UI",sans-serif;font-size:15px;color:#1d352e;line-height:1.68;overflow-wrap:anywhere}.document *{box-sizing:border-box}.document h1{font-size:26px;line-height:1.5;margin:8px 0 12px}.document h2{font-size:18px;margin:13px 0 5px}.document h3{font-size:16px;margin:8px 0 4px}.document p{margin:5px 0;font-size:14px}.document .brow{letter-spacing:1.2px;font-size:12px;color:#8a522e}.docRule{border-top:2px solid #214838;padding-top:12px}.docBand{background:#f4efe4;padding:13px 17px;margin:16px 0;color:#563b24;border-left:3px solid #a85d32}.docBand b{font-size:20px}.docCase{padding:8px 0 12px;border-bottom:1px solid #dedfd7;break-inside:avoid}.docCase h3{color:#843f1b}.docNote{font-size:12px!important;color:#526158}.docCase .docNote{background:#f5f5f0;padding:5px 8px}.docSigs{margin:18px 0;display:grid;grid-template-columns:1fr 1fr;gap:14px;break-inside:avoid}.docSigs div{border:1px solid #bfcac1;padding:12px;min-height:117px;display:flex;flex-direction:column;justify-content:space-between}.document a{color:#285e4c;text-decoration:underline}.docClause{margin:12px 0;break-inside:avoid}.document h2,.document h3{break-after:avoid}.document table{width:100%;border-collapse:collapse}.document th,.document td{padding:6px 7px;font-size:13px;text-align:left;border:1px solid #d1dcd4}.document th{background:#eef3ee}.document tr{break-inside:avoid}.document .rowdata{font-size:13px}.docFoot{border-top:1px solid #bacac0;padding-top:10px;break-inside:avoid}.document .money{font-weight:700;color:#823f22}@media print{.document{font-size:11pt;line-height:1.5}.document h1{font-size:18pt}.document h2{font-size:13pt}.document h3{font-size:11pt}.document p{font-size:10.5pt}.docBand,.document th,.docCase .docNote{print-color-adjust:exact;-webkit-print-color-adjust:exact}.document .newPage{break-before:page}.document .docClause{margin:9px 0}.document .docCase{padding:5px 0 10px}.document .docsEnd{break-inside:avoid}}@media screen and (max-width:540px){.document h1{font-size:21px}.docSigs{grid-template-columns:1fr}.document th,.document td{font-size:12px;padding:3px}}`;
const printStyle=document.createElement('style');printStyle.textContent=printCss;document.head.append(printStyle);
function auditDocument(st,mode){
 const {rows,audit:a,opts:o,city}=st,{money:m,labels,src,contract}=auditQuote,e=escapeHtml;
 const b=auditQuote.budget(st),issues=a.issues,group=cat=>issues.filter(x=>x.cat===cat);
 const at=x=>e(rows[x.i].ref),name=x=>e(rows[x.i].name),refs=x=>[...x.links,x.i].map(i=>e(rows[i].ref)).join('、');
 const amount=v=>m(v).replace('¥',''),range=a.hi>0?m(a.lo)+(a.hi!==a.lo?' ～ '+m(a.hi):''):'尚无可量化差额';
 const tg=mode==='contract',h=tg?'防增项补充协议':'报价单逐项红线审计报告';
 const head=`<div class="brow">装好谈　 /　 ${tg?'双方协商稿':'签约复核'}　 /　 ${e(st.id)}${st.sample?'　　模拟报价示例':''}</div><h1>${h}</h1><p class="docRule">报价文件　${e(st.file)}　　项目地区　${e(city)}　　明细　${rows.length} 行</p>`;
 const acc=a.unknown?'已读明细小计':'报价明细合计';
 const base=`${acc} ${m(a.total)}${a.unknown?'，另有 '+a.unknown+' 行金额不完整':''}${st.declaredTotal!=null?'　　原单合计 '+m(st.declaredTotal):''}`;
 const links=`<p class="docNote">依据　<a href="${src}" target="_blank" rel="noopener">上海市室内装饰行业协会《上海市住宅装饰装修人工费参考价（2025版）》</a>　<a href="${contract}#page=5" target="_blank" rel="noopener">上海住宅装饰装修施工合同示范文本，第一条第八款</a>　<a href="${contract}#page=18" target="_blank" rel="noopener">附件六工程项目变更单</a></p>`;
 const quote=(r)=>[r.ref+(r.edited?'（已校正）':''),r.name,r.qty==null?'数量待核':r.qty+(r.unit||''),r.price==null?'单价待核':m(r.price),r.amount!=null?m(r.amount):'金额待核',r.note].filter(Boolean).map(e).join('　');
 if(!tg){
  const rev=st.revision?Revision.analyze(st):null;
  const changes=rev?.valid&&!rev.unmatched?rev.changes.map(x=>{
    const identity=row=>row?e(row.ref)+' '+e(row.name):'未对应';
    const previous=x.a?m(x.prev):'—',latest=x.b?m(x.next):'—';
    const detail=x.a&&x.b&&x.a.note!==x.b.note?'<br>原备注　'+e(x.a.note||'未填')+'<br>新备注　'+e(x.b.note||'未填'):'';
    return '<p><b>'+e(x.type)+'</b>　'+identity(x.a)+' → '+identity(x.b)+'　'+previous+' → '+latest+detail+'</p>'
  }).join(''):'';
  return head+`<div class="docBand"><b>已标价可谈差额　${range}</b><p>${base}。${a.issues.length} 处提示涉及 ${a.flagged.length} 行，去重后 ${m(a.flaggedValue)}，不计作节省。另有 ${a.match} 行符合价格比对口径，涉及 ${m(a.matchedValue)}，占已读金额 ${a.total>0?(100*a.matchedValue/a.total).toFixed(2)+'%':'待核'}，${group('开口').length} 项未明确结算上限，${group('漏项').length} 项需核实包含范围。</p></div>
  <h2>另算可能增加的预算</h2><p><b>${b.value}</b>　${b.count?'已按书面回复汇总 '+b.count+' 项。原单明细加已询补价为 '+m(a.total+b.lo)+(b.hi!==b.lo?' ～ '+m(a.total+b.hi):'')+'。':'暂未录入补价。'}尚有 ${b.need} 项待询。仅将各项明确补款的下限、上限分别求和，不与可谈差额抵扣。</p>
  <h2>核价金额怎样算</h2>${issues.filter(x=>x.hi>0).slice(0,4).map(x=>'<p>'+at(x)+'　'+e(x.calc)+'</p>').join('')}
  <p>下沿按同工序可比价格上沿复算。上沿另计同范围重叠收费，并按可比价格下沿复算。重叠行只取一笔。未定价、无上限及算术疑问另列，不预估其最终补款。</p>
  ${st.warnings.length?'<p class="docNote">导入复核　'+st.warnings.map(e).join('　')+'</p>':''}
  ${st.declaredTotal!=null&&Math.abs(st.declaredTotal-a.total)>.02?'<p class="money">原单与明细相差 '+m(Math.abs(st.declaredTotal-a.total))+'，请核实折扣、税金、漏读或重复合计。</p>':''}
  <h2>签约前的处理顺序</h2><table><thead><tr><th>风险类别</th><th>处数</th><th>建议带去谈的问题</th></tr></thead><tbody>${Object.entries(labels).filter(([c])=>group(c).length).map(([c,label])=>'<tr><td>'+label+'</td><td>'+group(c).length+'</td><td>'+({大额:'按空间核实板材、五金、安装与服务的收费范围。',单价:'按同计量单位、工艺和承包方式重报。',开口:'核实计量方法与最高结算额。',重复:'同部位同工序核减重叠，保留独立工序。',漏项:'把包含、另付、业主自购和无需施工分别写清。',规格:'品牌、系列、规格和验收方法写入附件。',算术:'核对原始数字与折扣，修正合价。'}[c])+'</td></tr>').join('')}</tbody></table>
  <p class="docNote">未命中规则的行仍需对照图纸和合同。逐条记录中的定位沿用工作表行号、页内序号或粘贴行号。</p>${links}
  <h2 class="newPage">逐项证据与询价清单</h2>${issues.map((x,j)=>`<section class="docCase"><h3>${String(j+1).padStart(2,'0')}　${labels[x.cat]}　/　${name(x)}　　${refs(x)}</h3><p><b>${e(x.title)}</b>　${e(x.why)}</p>
  ${[...x.links,x.i].map(i=>'<p class="docNote">'+quote(rows[i])+'</p>').join('')}
  ${x.ref?'<p>价格依据　'+e(x.ref.source)+'　'+(x.ref.blocked?'参考 '+m(x.ref.p)+'/'+e(x.ref.unit)+'，口径待核。':'已匹配 '+e(x.ref.name||'自备同口径报价'))+'</p>':''}
  ${x.calc?'<p class="money">'+e(x.calc)+'</p>':''}${x.base?'<p>协商试算　'+m(x.base)+' ×（1 ＋ '+o.rate+'%）＝ '+m(x.base*(1+o.rate/100))+'，作为拟议上限。</p>':''}
  <p><b>你要知道　</b>${e(x.plain)}</p><p><b>请施工方答复　</b>${e(x.ask)}</p><p><b>若对方说　</b>${e(x.reply)}　<b>再问　</b>${e(x.follow)}</p>${st.supp?.[j]?'<p>本项另付范围　'+m(st.supp[j].lo)+' 至 '+m(st.supp[j].hi)+'</p>':''}${st.answers[j]?'<p>已记录回复　'+e(st.answers[j])+'</p>':'<p class="docNote">书面回复及调整金额　______________________________________</p>'}</section>`).join('')||'<p>当前没有命中上述规则。请核对原始内容及工艺说明。</p>'}
  ${(rev||st.deal?.promises?.length)?'<section class="newPage"><h2>沟通记录与改价复审</h2><p>由业主记录或情境模拟。请结合新报价原文确认。</p>'+(st.deal?.promises||[]).map(x=>'<p>'+e(x.subject)+'　'+e(x.text)+'</p>').join('')+(rev?'<h3>'+e(rev.summary)+'</h3><p>原版 '+m(rev.orig)+'，新版 '+m(rev.latest)+'。'+(rev.valid&&rev.unmatched?e(rev.boundary):rev.valid?'明细减少 '+m(rev.reduced)+'，新增或上调 '+m(rev.raised)+'。':'请核对缺失项目或总计。')+'</p>'+(changes?'<h3>逐行变化</h3>'+changes+'<p>未对应的项目可能合并、改名或漏读，请对照原单确认。</p>':'')+(rev.fallback?'<p>以下为演示约定，请以本单书面答复为准。</p>':'')+rev.checks.map(x=>'<p><b>'+e(x.subject)+'</b>　'+e(x.why)+(x.row?'　依据　'+e(x.row.ref)+' '+e(x.row.name)+' '+e(x.row.note||''):'')+'</p>').join('')+'<h3>再次询问施工方</h3><p style="white-space:pre-line">'+e(rev.follow)+'</p>':'<p>等待导入改价单。</p>')+'</section>':''}<div class="docFoot"><p>填表人 __________________　复核人 __________________　日期 ____________</p><p class="docNote">金额取自本次导入及人工修订。上海人工费为指定版本行业参考，其他地区或其他工艺需补入同口径的报价来源。报告中的差额是议价情景，不作节省承诺。</p></div>`
 }
 const rowsOf=(cat)=>group(cat).map(x=>refs(x)+'「'+name(x)+'」').join('、');
 const glist=(cat,fn)=>group(cat).map(fn).join('。');
 const clause=(i,title,s)=>`<section class="docClause"><h3>${i}　${title}</h3><p>${s}</p></section>`;
 const caps=glist('开口',x=>at(x)+'「'+name(x)+'」'+(x.base?'按 '+m(x.base)+' 为协商基数，上浮不超过 '+o.rate+'%，含税最高结算 '+m(x.base*(1+o.rate/100)):'以双方补填的封顶额人民币 __________ 元为限'));
 const sign=`<div class="docSigs"><div><b>甲方签名</b><span>日期　______ 年 ____ 月 ____ 日</span></div><div><b>乙方签名或盖章</b><span>日期　______ 年 ____ 月 ____ 日</span></div></div>`;
 return head+`<p>甲方（业主）　${e(o.owner)||'__________________'}　　　乙方（施工方）　${e(o.builder)||'__________________'}</p><p>施工地址　${e(o.address)||'_________________________________'}　　　主合同编号　${e(o.code)||'________________'}</p>
 <p>双方就上述报价文件约定如下。签署前请逐处核对，填写空白并划去不适用的内容。本稿随双方确认的报价表一并作为主合同附件。</p>`+
 clause('一','确认报价版本与核价范围',base+'。'+(rowsOf('单价')?'对 '+rowsOf('单价')+'，双方复核工序、计量单位、材料归属和人工范围，改单由双方签认。':'双方按签字版报价的项目、数量、单位、工艺和材料范围结算。')+(rowsOf('算术')?'金额待复核行　'+rowsOf('算术')+'。':'')+'最终合同总价以双方核定并签署的主合同为准。')+
 clause('二','按实结算的约定上限',(caps?caps+'。':'另按实结算项目须先列明名称、计量方法、单价及最高总额，附双方书面确认。')+'在原施工范围内，按签认单价及双方核实的实际完成量结算，低于上限按实际结算。超过约定上限的新增工作须先按第六条办理。')+
 clause('三','同一工序不重复结算',(glist('重复',x=>refs(x)+' 的“'+name(x)+'”请划清施工部位、面积及包含关系')||'双方逐项对照套餐与单列工序')+'。同一部位同一工作已在套餐计价的，重复部分据实核减。独立工序分别列明做法及工程量。核减总额为人民币 __________ 元。')+
 clause('四','辅材及未列项目',(glist('漏项',x=>at(x)+' '+e(x.title))||'双方按施工图逐项确认辅料、收口、保护和清运范围')+'。签署前分类写明已含、另付、甲供或不适用。为完成原图纸约定施工内容所必需且未明确排除的常规辅材及工序，由乙方在原价内承担。双方新增或变更的内容按第六条办理。')+
 '<div class="newPage"></div>'+
 clause('五','材料、工艺与替换',((rowsOf('规格')||rowsOf('大额'))?'重点核对 ' +[rowsOf('规格'),rowsOf('大额')].filter(Boolean).join('、')+'。':'')+'乙方应于采购前提交品牌、系列、型号、规格、用量和工艺清单，涂饰类写明基层、底面漆遍数及验收方式。材料进场由双方核对并留存记录。任何替代应事先书面确认质量标准及价差。')+
 clause('六','新增和变更的签认','变更施工前，双方填写书面变更单，写明原因、原价、新价、增减金额、数量、工期影响及责任人。双方签署后再实施。未签认事项不得直接作为新增收费依据。出现必须立即处置的紧急情况，先采取必要措施并及时通知、留存凭证及补办确认。')+
 clause('七','复验、结算与生效','隐蔽工程在覆盖前共同核验并留存影像与工程量记录。结算时逐项对照签字报价、变更单及验收记录，扣除已付款和核减额。本附件与主合同不一致之处按双方在此明确变更的约定执行，其他事项按主合同执行。本附件经双方签字或盖章后生效，一式两份，各执一份。')+
 `<div class="docsEnd"><h3>变更签认栏</h3><table><thead><tr><th>项目与原行号</th><th>原金额</th><th>新金额</th><th>增减额</th><th>工期变化</th></tr></thead><tbody>${Array(3).fill('<tr><td>　</td><td></td><td></td><td></td><td></td></tr>').join('')}</tbody></table><h3>另行确认事项</h3><p>${e(o.extra)||'___________________________________________________________________'}</p><p>___________________________________________________________________</p><p class="docNote">上浮比例和上限为双方拟议的单项条件，请与主合同、当地规则及实际工程核对后签署。</p>${sign}</div>`;
}
function portable(title,body){
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHtml(title)+'</title><style>'+printCss+'body{margin:0;background:#f1f2ee}article{max-width:880px;padding:32px;margin:16px auto;background:white}aside{text-align:center;padding:16px;font:14px Microsoft YaHei}button{padding:8px 14px;border:1px solid #999;border-radius:5px;background:white;cursor:pointer}@media print{@page{size:A4;margin:16mm}body{background:white}aside{display:none}article{padding:0;margin:0}}</style><aside>点正文修改后，可打印或保存 PDF　<button onclick="print()">打印 / 存为 PDF</button>　<button id="saveChanges">保存修改副本</button></aside><article class="document" contenteditable="true" spellcheck="false">'+body+'</article><script>document.querySelector("article").onpaste=e=>{e.preventDefault();document.execCommand("insertText",false,e.clipboardData.getData("text/plain"))};document.getElementById("saveChanges").onclick=()=>{let a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["<!doctype html>"+document.documentElement.outerHTML],{type:"text/html;charset=utf-8"}));a.download=document.title+"-修订.html";a.click()}<\/script></html>'
}
